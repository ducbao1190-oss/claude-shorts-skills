"""Final mix of a minecraft short or long video: voice + SFX (cues.py) + your music, the music ducked under the voice
(a sidechain on the voice's own level) and dipped at the `dip` cues (thunder_frames.json), mastered to -14 LUFS
integrated with true peak <= -1 dBTP. Writes the stems render_final.mjs muxes.

    python scripts/mcsound/mix.py <slug> [--base short] [--music FILE ...] [--loop] [--voice FILE] [--sfx DIR]
        [--out DIR] [--lufs -14] [--tp -1] [--music-lu -8] [--music-lufs -22] [--duck 9] [--dip 7] [--fade-in .5] [--fade-out 3]

Inputs (all optional but one): the voice (project.json `voice`, default projects/<slug>/audio/vo.wav), the SFX stems
(audio/build/out/sfx_main.wav + sfx_boom.wav + thunder_frames.json from cues.py), the music (--music, repeatable = a
playlist with crossfades; default every audio file in projects/<slug>/audio/music/, sorted). --loop repeats the
playlist to the end (long-form). Music is yours or licensed for the upload: nothing here makes or downloads any.
Output (default out/<slug>/final/stems/): vo.wav, sfx.wav, music.wav, mix_no_music.wav, mix.wav (24-bit 48 kHz) and
mix_report.json. The stems carry the master gain, so vo + sfx + music = mix before the limiter.

Music level: its loudness under speech sits --music-lu LU below the voice (default -8; with no voice:
--music-lufs, -22, before mastering), --duck dB lower while the voice speaks (attack 70 ms, release 450 ms), --dip dB lower from 0.1 s
before a `dip` cue, back over 1.5 s. Long inputs are measured in blocks (a 12 min mix fits in memory).
"""
import argparse, json, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / "mcshort"))
SR = 48000
AUDIO = (".wav", ".mp3", ".ogg", ".flac", ".m4a", ".aac", ".opus")


def decode(path, np):
    """any audio file -> float32 stereo [2, n] at 48 kHz (ffmpeg)"""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).T.copy()


def fit(x, n, np):
    out = np.zeros((2, n), np.float32)
    if x is not None:
        out[:, :min(n, x.shape[1])] = x[:, :n]
    return out


# ------------------------------------------------------------------ loudness (BS.1770-4), in blocks
def k_ms(x, np, sig):
    """K-weighted mean square per 100 ms (channel sum), filter state carried across 10 s chunks"""
    sos = np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1.0, -1.69065929318241, 0.73248077421585],
                    [1.0, -2.0, 1.0, 1.0, -1.99004745483398, 0.99007225036621]])
    hop, out = SR // 10, []
    zi = np.zeros((2, sos.shape[0], 2))
    for c in range(0, x.shape[1], SR * 10):
        seg = x[:, c:c + SR * 10].astype(np.float64)
        y = np.empty_like(seg)
        for ch in range(2):
            y[ch], zi[ch] = sig.sosfilt(sos, seg[ch], zi=zi[ch])
        m = len(y[0]) // hop
        if m:
            out.append((y[:, :m * hop] ** 2).reshape(2, m, hop).mean(2).sum(0))
    return np.concatenate(out) if out else np.zeros(0)


def integrated(x, np, sig):
    q = k_ms(x, np, sig)
    if len(q) < 4:
        return float("-inf")
    z = np.convolve(q, np.ones(4) / 4, "valid")            # 400 ms blocks, 75 % overlap
    L = -0.691 + 10 * np.log10(z + 1e-30)
    keep = L > -70
    if not keep.any():
        return float("-inf")
    rel = -0.691 + 10 * np.log10(z[keep].mean()) - 10
    k2 = keep & (L > rel)
    return float(-0.691 + 10 * np.log10(z[k2].mean()))


def peak4(x, np, sig):
    """4x-oversampled |peak| per sample (the true-peak detector), in chunks"""
    n, out, pad = x.shape[1], np.empty(x.shape[1], np.float32), 64
    for c in range(0, n, SR * 10):
        a, b = max(0, c - pad), min(n, c + SR * 10 + pad)
        up = np.abs(sig.resample_poly(x[:, a:b].astype(np.float64), 4, 1, axis=-1)).max(0)
        up = up[:(b - a) * 4].reshape(b - a, 4).max(1)
        out[c:min(n, c + SR * 10)] = up[c - a:c - a + min(SR * 10, n - c)]
    return out


def true_peak(x, np, sig):
    return float(20 * np.log10(peak4(x, np, sig).max() + 1e-12))


def limit(x, ceil_db, np, sig, nd):
    """look-ahead peak limiter: gain = a held (60 ms) minimum of ceil / true peak, smoothed inside the hold, so it
    never rises above what a peak needs; then trimmed until the true peak is under the ceiling"""
    look = int(0.003 * SR)
    for k in range(6):
        c = 10 ** ((ceil_db - 0.05 - 0.1 * k) / 20)
        gr = np.minimum(1.0, c / np.maximum(peak4(x, np, sig), 1e-9))
        hold = nd.minimum_filter1d(gr, 2 * look + 1 + int(0.06 * SR), mode="nearest")
        g = nd.uniform_filter1d(hold, 2 * look + 1, mode="nearest").astype(np.float32)
        y = x * g[None, :]
        if true_peak(y, np, sig) <= ceil_db:
            return y, float(max(0.0, -20 * np.log10(g.min())))
    return y, float(max(0.0, -20 * np.log10(g.min())))


# ------------------------------------------------------------------ control curves
def follow(target, att, rel, ctrl, np):
    e, out = 0.0, np.empty(len(target))
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    for i, t in enumerate(target):
        e += (t - e) * (ka if t > e else kr)
        out[i] = e
    return out


def speech(v, np, ctrl=100, floor_db=-45.0, merge=0.3):
    """0/1 per 10 ms: the voice is talking (RMS over the floor; gaps under `merge` s bridged)"""
    hop = SR // ctrl
    m = v.shape[1] // hop
    r = np.sqrt((v[:, :m * hop].astype(np.float64) ** 2).mean(0).reshape(m, hop).mean(1))
    on = 20 * np.log10(r + 1e-9) > floor_db
    idx = np.flatnonzero(on)
    if len(idx) > 1:
        for a, b in zip(idx[:-1], idx[1:]):
            if 1 < b - a <= merge * ctrl:
                on[a:b] = True
    return on.astype(float)


def to_samples(curve, n, ctrl, np):
    return np.interp(np.arange(n) / SR, np.arange(len(curve)) / ctrl, curve).astype(np.float32)


def playlist(files, n, loop, xf, np):
    """the music files end to end with `xf` s crossfades; --loop repeats them until n samples"""
    tracks = [decode(f, np) for f in files]
    w = int(xf * SR)
    out, pos, i = np.zeros((2, n), np.float32), 0, 0
    while pos < n and tracks:
        t = tracks[i % len(tracks)].copy()
        if pos > 0 and w and t.shape[1] > 2 * w:
            t[:, :w] *= np.linspace(0, 1, w, dtype=np.float32)[None, :]
            pos -= w
        if (i + 1 < len(tracks) or loop) and w and t.shape[1] > 2 * w:
            t[:, -w:] *= np.linspace(1, 0, w, dtype=np.float32)[None, :]
        k = min(t.shape[1], n - pos)
        out[:, pos:pos + k] += t[:, :k]
        pos += t.shape[1]
        i += 1
        if i >= len(tracks) and not loop:
            break
    return out, pos


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__.split("\n\n", 1)[1])
    ap.add_argument("slug")
    ap.add_argument("--base", default="short")
    ap.add_argument("--music", action="append", help="a music file (repeatable: a playlist)")
    ap.add_argument("--loop", action="store_true", help="repeat the playlist to the end (long-form)")
    ap.add_argument("--xfade", type=float, default=3.0, help="crossfade between music files, s (default 3)")
    ap.add_argument("--voice")
    ap.add_argument("--sfx", help="folder with sfx_main.wav / sfx_boom.wav / thunder_frames.json (default audio/build/out)")
    ap.add_argument("--out")
    ap.add_argument("--lufs", type=float, default=-14.0)
    ap.add_argument("--tp", type=float, default=-1.0, help="true-peak ceiling, dBTP (default -1)")
    ap.add_argument("--music-lu", type=float, default=-8.0, help="music under the voice, LU (default -8)")
    ap.add_argument("--music-lufs", type=float, default=-22.0, help="the music's loudness when there is no voice, LUFS (default -22; louder: -17)")
    ap.add_argument("--duck", type=float, default=9.0, help="extra music cut while the voice speaks, dB (default 9)")
    ap.add_argument("--dip", type=float, default=7.0, help="music cut on a `dip` cue, dB (default 7)")
    ap.add_argument("--fade-in", type=float, default=0.5)
    ap.add_argument("--fade-out", type=float, default=3.0)
    a = ap.parse_args()
    import numpy as np
    from scipy import ndimage as nd, signal as sig
    import core
    core.init(a.slug, a.base)
    P, fps = core.P, core.FPS
    n = int(round(core.TOTAL / fps * SR))
    log = lambda *s: print("mix:", *s)
    vp = Path(a.voice) if a.voice else P / core.CFG.get("voice", "audio/vo.wav")
    v = fit(decode(vp, np), n, np) if vp.exists() else None
    sd = Path(a.sfx) if a.sfx else P / "audio" / "build" / "out"
    s = np.zeros((2, n), np.float32)
    for nm in ("sfx_main.wav", "sfx_boom.wav"):
        if (sd / nm).exists():
            s += fit(decode(sd / nm, np), n, np)
    dips = json.loads((sd / "thunder_frames.json").read_text(encoding="utf-8")) if (sd / "thunder_frames.json").exists() else []
    md = P / "audio" / "music"
    files = [Path(f) for f in a.music] if a.music else sorted(p for p in md.glob("*") if p.suffix.lower() in AUDIO) if md.is_dir() else []
    if v is None and not s.any() and not files:
        raise SystemExit(f"mix: nothing to mix (no {vp}, no SFX in {sd}, no music)")
    log(f"{core.TOTAL} f = {n / SR:.1f} s; voice {'yes' if v is not None else 'NONE'}; sfx {'yes' if s.any() else 'none'}; "
        f"music {len(files)} file(s); {len(dips)} dip(s)")
    vI = integrated(v, np, sig) if v is not None else float("-inf")
    m = np.zeros((2, n), np.float32)
    if files:
        m, end = playlist(files, n, a.loop, a.xfade, np)
        if end < n:
            log(f"WARN the music ends at {end / SR:.1f} s of {n / SR:.1f} s (add files or --loop)")
        ctrl = 100
        tc = np.arange(int(n / SR * ctrl) + 2) / ctrl
        db = np.zeros(len(tc))
        if v is not None:                                # sidechain: the voice's own level keys the duck
            db -= a.duck * np.pad(follow(speech(v, np, ctrl), 0.07, 0.45, ctrl, np), (0, len(tc)))[:len(tc)]
        if dips:
            d = np.zeros(len(tc))
            for f in dips:
                t0 = f / fps - 0.1
                d[(tc >= t0) & (tc < t0 + 0.6)] = 1.0
            db -= a.dip * follow(d, 0.02, 1.5, ctrl, np)
        g = 10 ** (to_samples(db, n, ctrl, np) / 20)
        fi, fo = int(a.fade_in * SR), int(min(a.fade_out * SR, n // 2))
        if fi:
            g[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
        if fo:
            g[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
        # the music's own loudness, set --music-lu under the voice; the duck then takes it further down under speech
        mI = integrated(m, np, sig)
        want = (vI + a.music_lu) if np.isfinite(vI) else a.music_lufs
        m = m * np.float32(10 ** ((want - mI) / 20)) * g[None, :]
        log(f"music {mI:.1f} LUFS raw -> {want:.1f} under speech, ducked {a.duck:.0f} dB, dips {a.dip:.0f} dB")
    vo = v if v is not None else np.zeros((2, n), np.float32)
    pre = vo + s + m
    L0 = integrated(pre, np, sig)
    if not np.isfinite(L0):
        raise SystemExit("mix: the mix is silent")
    G, out = a.lufs - L0, None
    for it in range(4):                                  # the limiter takes a little loudness: re-aim
        mix, gr = limit(pre * np.float32(10 ** (G / 20)), a.tp, np, sig, nd)
        L = integrated(mix, np, sig)
        log(f"master {G:+.2f} dB -> {L:.2f} LUFS, max limiting {gr:.1f} dB")
        if abs(L - a.lufs) < 0.05:
            break
        G += a.lufs - L
    k = np.float32(10 ** (G / 20))
    nomus, _ = limit((vo + s) * k, a.tp, np, sig, nd)
    import dsp
    outd = Path(a.out) if a.out else core.ROOT / "out" / a.slug / "final" / "stems"
    outd.mkdir(parents=True, exist_ok=True)
    for nm, x in (("vo", vo * k), ("sfx", s * k), ("music", m * k), ("mix_no_music", nomus), ("mix", mix)):
        dsp.write_wav(str(outd / f"{nm}.wav"), x, 24)
    rep = {"lufs": round(integrated(mix, np, sig), 2), "true_peak_dbtp": round(true_peak(mix, np, sig), 2),
           "master_gain_db": round(G, 2), "max_limiting_db": round(gr, 2), "seconds": round(n / SR, 2),
           "voice_lufs": round(vI + G, 2) if np.isfinite(vI) else None,
           "music_lufs": round(integrated(m * k, np, sig), 2) if files else None,
           "sfx_lufs": round(integrated(s * k, np, sig), 2) if s.any() else None,
           "dips": len(dips), "music_files": [p.name for p in files]}
    (outd / "mix_report.json").write_text(json.dumps(rep, indent=1), encoding="utf-8")
    log(f"wrote {outd}: {rep['lufs']} LUFS, true peak {rep['true_peak_dbtp']} dBTP")


if __name__ == "__main__":
    main()
