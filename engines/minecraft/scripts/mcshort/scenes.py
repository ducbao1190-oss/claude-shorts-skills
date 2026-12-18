"""mcshort.scenes: long-form 16:9 (3-12 min) in scenes of 30-60 s. A scene is a project.json `section` (one keying
agent, one storyboard gate, and with render_final.mjs --scenes its own rendered parts), cut on shot boundaries.

  python scripts/mcshort/scenes.py <slug> [--min 30] [--max 60] [--write]

Prints the scenes now in project.json (seconds, shots) and flags any under --min or over --max; proposes a split
(whole shots, every scene in range when the shots allow, each near the middle of the range) and with --write puts
it in project.json `sections` (keeps the rest of the file). Shot timing comes from anim/shots.json or SHOTLIST.md.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def split(order, shots, fps, lo, hi):
    """shots in order -> [[first, last], ...]: whole shots, every scene in lo..hi s when the shots allow it, each as
    close to (lo + hi) / 2 as it can be (dynamic programming over the cut points; a scene out of range costs a lot)"""
    n, aim = len(order), (lo + hi) / 2
    t = [shots[s][0] for s in order] + [shots[order[-1]][1] + 1]

    def cost(i, j):                                     # scene = shots i..j-1
        sec = (t[j] - t[i]) / fps
        return (sec - aim) ** 2 + (0 if lo <= sec <= hi else 1e6 + 1e3 * (lo - sec if sec < lo else sec - hi))

    best, back = [0.0] + [float("inf")] * n, [0] * (n + 1)
    for j in range(1, n + 1):
        for i in range(j - 1, -1, -1):
            if (t[j] - t[i]) / fps > 2 * hi and i < j - 1:
                break                                   # longer scenes than that never win
            c = best[i] + cost(i, j)
            if c < best[j]:
                best[j], back[j] = c, i
    out, j = [], n
    while j > 0:
        i = back[j]
        out.append([order[i], order[j - 1]])
        j = i
    return out[::-1]


def describe(secs, shots, order, fps, lo, hi):
    bad, rows = 0, []
    for n, (x, y) in secs:
        ss = [s for s in order if x <= s <= y] if x in shots and y in shots else []
        if not ss:
            rows.append(f"  {n:>3}  {x}-{y}: no such shots")
            bad += 1
            continue
        sec = (shots[ss[-1]][1] + 1 - shots[ss[0]][0]) / fps
        flag = "" if lo <= sec <= hi else ("  SHORT" if sec < lo else "  LONG")
        bad += bool(flag)
        rows.append(f"  {n:>3}  {ss[0]}-{ss[-1]}  {len(ss):>2} shots  {sec:6.1f} s{flag}")
    return rows, bad


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("slug", help="the project folder name under projects/")
    ap.add_argument("--min", type=float, default=30.0, help="shortest scene, s (default 30)")
    ap.add_argument("--max", type=float, default=60.0, help="longest scene, s (default 60)")
    ap.add_argument("--write", action="store_true", help="write the proposed scenes to project.json `sections`")
    a = ap.parse_args()
    from mcshort import core
    core.init(a.slug)
    order, shots, fps = core.ORDER, core.SHOTS, core.FPS
    print(f"{a.slug}: {len(order)} shots, {core.TOTAL / fps / 60:.1f} min, aspect {core.CFG.get('aspect', '9:16')}")
    cur = sorted((int(n), v) for n, v in (core.CFG.get("sections") or {}).items())
    if cur:
        rows, bad = describe(cur, shots, order, fps, a.min, a.max)
        print(f"scenes in project.json ({len(cur)}, {bad} out of {a.min:g}-{a.max:g} s):", *rows, sep="\n")
    new = split(order, shots, fps, a.min, a.max)
    rows, bad = describe(list(enumerate(new, 1)), shots, order, fps, a.min, a.max)
    print(f"proposed ({len(new)}):", *rows, sep="\n")
    if bad:
        print(f"note: {bad} proposed scene(s) out of range (a single shot longer than {a.max:g} s, or too few shots)")
    if a.write:
        pf = core.P / "anim" / "project.json"
        if not pf.exists():
            raise SystemExit(f"scenes: no {pf} (run new_project.py first)")
        cfg = json.loads(pf.read_text(encoding="utf-8"))
        cfg["sections"] = {str(i): v for i, v in enumerate(new, 1)}
        pf.write_text(json.dumps(cfg, indent=1), encoding="utf-8", newline="\n")
        print(f"wrote {pf} sections")


if __name__ == "__main__":
    main()
