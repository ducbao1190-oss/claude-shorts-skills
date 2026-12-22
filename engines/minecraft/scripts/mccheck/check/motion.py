"""Python ports of src/minecraft/direction.ts (camAt, pathAt, seg, EASE) and McShort's MovingCam, so the staging gate
evaluates the same camera and the same figure positions the render uses. Keep in step with direction.ts.

Conventions (checked in src/minecraft/mobs/Mob.tsx: yawRad = -facing; the model faces +z after its root flip):
  facing 0 faces +z, -90 faces +x, 90 faces -x, 180 faces -z.   forward(facing) = (-sin f, 0, cos f)
"""
import math

C01 = lambda v: max(0.0, min(1.0, v))

EASE = {
    "linear": lambda t: t,
    "inOut": lambda t: 4 * t ** 3 if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2,
    "cubicOut": lambda t: 1 - (1 - t) ** 3,
    "expoOut": lambda t: 1.0 if t >= 1 else 1 - 2 ** (-10 * t),
    "expoIn": lambda t: 0.0 if t <= 0 else 2 ** (10 * t - 10),
    "backOut": lambda t: 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2,
    "easeInOut": lambda t: 4 * t ** 3 if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2,
    "easeOut": lambda t: 1 - (1 - t) ** 3,
    "easeIn": lambda t: t ** 3,
    "instant": lambda t: 1.0 if t >= 1 else 0.0,
}

# direction.ts COMBAT_SHAKE: the camera jolt [amp, len] of the combat acts that land a hit
COMBAT_SHAKE = {"jumpSlash": (0.14, 8), "knockback": (0.1, 7), "parry": (0.05, 5)}


def story_frame(keys, f):
    """direction.ts storyFrame: the story frame at output frame f under `timeScale` [frame, speed] keys (slow motion)"""
    if not keys:
        return f
    if f <= 0:
        return f * keys[0][1]
    ks = sorted(keys, key=lambda k: k[0])
    t, prev, v = 0.0, 0.0, ks[0][1]
    for kf, kv in ks:
        if kf <= prev:
            v = kv
            continue
        end, slope = min(kf, f), (kv - v) / (kf - prev)
        if end > prev:
            t += (v + v + slope * (end - prev)) / 2 * (end - prev)
        if f <= kf:
            return t
        prev, v = kf, kv
    return t + v * (f - prev)


def video_frame(keys, s):
    """the inverse of story_frame: the output frame where story frame s plays (a sound cue on a slow-motion act)"""
    if not keys or s <= 0:
        return s if not keys else s / max(sorted(keys, key=lambda k: k[0])[0][1], 1e-6)
    lo, hi = 0.0, 1.0
    while story_frame(keys, hi) < s and hi < 1e6:   # a speed-0 tail never reaches s
        hi *= 2
    for _ in range(50):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if story_frame(keys, mid) < s else (lo, mid)
    return hi


# direction.ts HITSTOP: the default freeze (frames) of a hit under a shot's `hitstop`
HITSTOP = {"swordSlash": 2, "parry": 3, "knockback": 3, "jumpSlash": 4}


def hitstop_hits(d):
    """direction.ts hitstopHits: [story frame, frames] of the hits that freeze the picture, sorted, 1 f apart merged"""
    if not d or not d.get("hitstop"):
        return []
    hs, allh = d["hitstop"], []
    for lst in (d.get("acts") or {}).values():
        for a in lst:
            k = HITSTOP.get(a.get("kind"))
            if k is None or a.get("hitstop") is False:
                continue
            ah = a.get("hitstop")
            L = ah if isinstance(ah, (int, float)) and not isinstance(ah, bool) else \
                hs if isinstance(hs, (int, float)) and not isinstance(hs, bool) else k
            if a["kind"] == "swordSlash":
                if not a.get("target") and not a.get("hit"):
                    continue
                n = a.get("n") or len(a.get("slashes") or []) or 1
                allh += [[a["f"] + i * (a.get("every") or 10), L] for i in range(n)]
            else:
                allh.append([a["f"], L])
    allh.sort(key=lambda h: h[0])
    out = []
    for h in allh:
        if out and h[0] - out[-1][0] <= 1:
            out[-1][1] = max(out[-1][1], h[1])
        else:
            out.append(list(h))
    return out


def eff_time_scale(d):
    """direction.ts effTimeScale: the shot's timeScale with the hit-stop freezes put in (None = real time)"""
    hits = hitstop_hits(d)
    base = sorted(d["timeScale"], key=lambda k: k[0]) if d and d.get("timeScale") else None
    if not hits:
        return base

    def speed(o):
        if not base:
            return 1
        if o <= base[0][0]:
            return base[0][1]
        for i in range(1, len(base)):
            if o <= base[i][0]:
                (f0, v0), (f1, v1) = base[i - 1], base[i]
                return v0 + (v1 - v0) * (o - f0) / (f1 - f0) if f1 > f0 else v1
        return base[-1][1]

    out, shift, j = [], 0, 0
    for s, L in hits:
        o = video_frame(base, s)
        while base and j < len(base) and base[j][0] <= o:
            out.append([base[j][0] + shift, base[j][1]])
            j += 1
        v = speed(o)
        out += [[o + shift, v], [o + shift, 0], [o + shift + L, 0], [o + shift + L, v]]
        shift += L
    while base and j < len(base):
        out.append([base[j][0] + shift, base[j][1]])
        j += 1
    return out


class Cam(tuple):
    """cam_at's (pos, look, fov), plus .roll (degrees, the dutch angle)"""
    roll = 0.0


def lerp(a, b, k):
    return a + (b - a) * k


def lerp3(a, b, k):
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]


def seg(keys, f):
    """(prev key, next key, eased k, raw) like direction.ts seg"""
    if f <= keys[0]["f"]:
        return keys[0], keys[0], 1.0, 1.0
    for i in range(1, len(keys)):
        if f < keys[i]["f"]:
            raw = C01((f - keys[i - 1]["f"]) / (keys[i]["f"] - keys[i - 1]["f"]))
            return keys[i - 1], keys[i], EASE[keys[i].get("ease", "inOut")](raw), raw
    return keys[-1], keys[-1], 1.0, 1.0


def keys_at(keys, f):
    """linear [frame, value] keys (holds outside)"""
    if f <= keys[0][0]:
        return keys[0][1]
    for i in range(1, len(keys)):
        if f < keys[i][0]:
            f0, v0 = keys[i - 1]
            f1, v1 = keys[i]
            return v0 + (v1 - v0) * (f - f0) / (f1 - f0)
    return keys[-1][1]


def hash_id(s):
    h = 2166136261
    for c in s:
        h = ((h ^ ord(c)) * 16777619) & 0xFFFFFFFF
    return h % 997


def _cam_raw(d, f):
    a, b, k, _ = seg(d["cam"], f)
    pos, look = lerp3(a["pos"], b["pos"], k), lerp3(a["look"], b["look"], k)
    fov = lerp(a["fov"], b["fov"], k)
    roll = lerp(a.get("roll", 0), b.get("roll", 0), k)
    for s in d.get("shake") or []:
        if s["f"] <= f < s["f"] + s["len"]:
            e = (1 - (f - s["f"]) / s["len"]) ** 2 * s["amp"]
            look[0] += math.sin(f * 1.3) * e
            look[1] += math.cos(f * 1.7) * e
            look[2] += math.sin(f * 1.1 + 1) * e * 0.6
    return pos, look, fov, roll


def fx_shakes(d):
    out = []
    for b in d.get("bolts") or []:
        if b.get("shake") is not False:
            amp, ln = b.get("shake") or [0.35, 9]
            out.append((b["f"], amp, ln))
    for b in d.get("booms") or []:
        if b.get("shake") is not False and b["f"] >= 0:
            amp, ln = b.get("shake") or [0.32, 10]
            out.append((b["f"], amp, ln))
    for acts in (d.get("acts") or {}).values():
        for a in acts:
            if a.get("kind") in COMBAT_SHAKE and a.get("shake") is not False:
                amp, ln = a.get("shake") or COMBAT_SHAKE[a["kind"]]
                out.append((a["f"], amp, ln))
    return out


CAM_SMOOTH = 2.0


def cam_at(d, f, seed=0):
    """direction.ts camAt: keys eased, gaussian smoothing (never across a cut), handheld drift, fx shakes, rumble"""
    if not d.get("cam"):
        return None
    is_cut = lambda k: k.get("cut") or k.get("ease") == "instant"
    for k in d["cam"]:
        if is_cut(k) and k["f"] - 1 < f < k["f"]:
            f = k["f"] - 1
    cuts = [k["f"] for k in d["cam"] if is_cut(k)]

    def side(g):
        for c in cuts:
            if f < c and g >= c:
                return c - 1
            if f >= c and g < c:
                return c
        return g

    R = math.ceil(CAM_SMOOTH * 2)
    pos, look, fov, roll, ws = [0.0] * 3, [0.0] * 3, 0.0, 0.0, 0.0
    for i in range(-R, R + 1):
        w = math.exp(-(i * i) / (2 * CAM_SMOOTH * CAM_SMOOTH))
        p, l, fv, rl = _cam_raw(d, side(f + i))
        for j in range(3):
            pos[j] += p[j] * w
            look[j] += l[j] * w
        fov += fv * w
        roll += rl * w
        ws += w
    pos, look, fov, roll = [v / ws for v in pos], [v / ws for v in look], fov / ws, roll / ws
    pos[0] += math.sin(f / 23 + seed) * 0.015
    pos[1] += math.sin(f / 29 + seed * 1.7) * 0.012
    for f0, amp, ln in fx_shakes(d):
        u = f - f0
        if u < 0 or u >= ln:
            continue
        e = amp * (1 - u / ln) ** 2
        n = lambda a, b, c: (math.sin(u * a + f0) + 0.55 * math.sin(u * b + f0 * 1.7) + 0.3 * math.sin(u * c + 2.1)) / 1.85
        look[0] += n(2.1, 3.7, 5.3) * e
        look[1] += n(2.6, 4.1, 5.9) * e
        look[2] += n(1.9, 3.3, 4.7) * e * 0.5
        pos[0] += n(1.7, 2.9, 4.4) * e * 0.12
        pos[1] += n(2.3, 3.1, 4.9) * e * 0.12
        roll += n(1.3, 2.2, 3.9) * e * 4
    ru = keys_at(d["rumble"], f) if d.get("rumble") else 0
    if ru > 0:
        n = lambda a, b, c: (math.sin(f * a + seed) + 0.6 * math.sin(f * b + seed * 2.1) + 0.35 * math.sin(f * c + 1.3)) / 1.95
        look[0] += n(1.31, 2.27, 3.71) * ru
        look[1] += n(1.73, 2.91, 4.13) * ru
        look[2] += n(1.07, 2.53, 3.29) * ru * 0.6
        pos[0] += n(0.93, 1.87, 3.07) * ru * 0.25
        pos[1] += n(1.19, 2.39, 3.53) * ru * 0.25
    c = Cam((pos, look, fov))
    c.roll = roll
    return c


def moving_cam(cam, f, n, seed):
    """McShort MovingCam: a set camera (no direction keys) that settles in and creeps"""
    pos, look = cam["position"], cam["lookAt"]
    fw = [look[i] - pos[i] for i in range(3)]
    dist = math.sqrt(sum(v * v for v in fw)) or 1e-6
    fw = [v / dist for v in fw]
    sd = [-fw[2], 0.0, fw[0]]          # fwd x up(0,1,0)
    sl = math.hypot(sd[0], sd[2])
    sd = [1.0, 0.0, 0.0] if sl < 1e-6 else [sd[0] / sl, 0.0, sd[2] / sl]
    settle = 1 - EASE["cubicOut"](C01(f / 16))
    creep = EASE["inOut"](C01(f / max(1, n)))
    dr = 1 if seed % 2 else -1
    back = dist * (0.06 * settle - 0.045 * creep)
    lat = dist * (0.035 * dr * settle - 0.02 * dr * creep) + math.sin(f / 41 + seed) * dist * 0.004
    p = [pos[i] - fw[i] * back + sd[i] * lat for i in range(3)]
    p[1] += math.sin(f / 53 + seed * 1.3) * dist * 0.003
    return p, list(look), cam["fov"]


def path_at(keys, f):
    """direction.ts pathAt: at (with jump arc), facing (turns over the first third of a segment), hidden, scale,
    plus `seg` info the checker uses (airborne: an arc or a height change between the keys)"""
    if not keys:
        return None
    if isinstance(keys, SmoothKeys):
        return smooth_path_at(keys, f)
    a, b, k, raw = seg(keys, f)
    at = lerp3(a["at"], b["at"], k)
    arc = b.get("arc") if a is not b else None
    if arc:
        at[1] += 4 * arc * raw * (1 - raw)
    fa, fb = a.get("facing"), b.get("facing")
    if fa is not None and fb is not None:
        facing = lerp(fa, fb, C01(raw * 3))
    else:
        facing = fa if fa is not None else fb
    hidden = bool(b.get("hidden") if raw >= 1 else a.get("hidden"))
    sa, sb = a.get("scale"), b.get("scale")
    scale = None if sa is None and sb is None else lerp(1 if sa is None else sa, 1 if sb is None else sb, k)
    in_between = a is not b and 0 < raw < 1
    airborne = in_between and (bool(arc) or abs(b["at"][1] - a["at"][1]) > 0.05)
    return {"at": at, "facing": facing, "hidden": hidden, "scale": scale, "airborne": airborne, "tilt": a.get("tilt") or b.get("tilt")}


class SmoothKeys(list):
    """path keys of a `smoothMove` shot: path_at() follows src/minecraft/smoothMove.ts for them"""

    def tangents(self, ax):
        n = len(self)
        h = [max(1e-6, self[i]["f"] - self[i - 1]["f"]) for i in range(1, n)]
        s = [(self[i]["at"][ax] - self[i - 1]["at"][ax]) / h[i - 1] for i in range(1, n)]
        m = [0.0] * n
        for i in range(1, n - 1):
            if s[i - 1] * s[i] > 0:
                w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
                m[i] = (w1 + w2) / (w1 / s[i - 1] + w2 / s[i])
        if n > 1 and self[0]["f"] <= 0:
            m[0] = s[0]
        return m

    def ground(self, f):
        """x, z, vx, vz on the continuous track (None across a warp)"""
        if not hasattr(self, "_m"):
            self._m = (self.tangents(0), self.tangents(2))
        if f <= self[0]["f"] or f >= self[-1]["f"]:
            k = self[0] if f <= self[0]["f"] else self[-1]
            return k["at"][0], k["at"][2], 0.0, 0.0
        i = next(j for j in range(1, len(self)) if f < self[j]["f"])
        a, b = self[i - 1], self[i]
        H = max(1e-6, b["f"] - a["f"])
        if math.hypot(b["at"][0] - a["at"][0], b["at"][2] - a["at"][2]) / H > 1.5:
            return None
        u = (f - a["f"]) / H
        out = []
        for ax, m in ((0, self._m[0]), (2, self._m[1])):
            p, q, m0, m1 = a["at"][ax], b["at"][ax], m[i - 1], m[i]
            out.append(((2 * u**3 - 3 * u**2 + 1) * p + (u**3 - 2 * u**2 + u) * H * m0 + (3 * u**2 - 2 * u**3) * q + (u**3 - u**2) * H * m1,
                        (6 * u**2 - 6 * u) / H * (p - q) + (3 * u**2 - 4 * u + 1) * m0 + (3 * u**2 - 2 * u) * m1))
        return out[0][0], out[1][0], out[0][1], out[1][1]

    def wants(self, f):
        i = 0
        while i + 1 < len(self) and f >= self[i + 1]["f"]:
            i += 1
        a, b = self[i], self[i + 1] if i + 1 < len(self) else None
        fa, fb = a.get("facing"), b.get("facing") if b else None
        if fa is not None and fb is not None and f > a["f"]:
            k = C01((f - a["f"]) / max(1e-6, b["f"] - a["f"]) * 2)
            return fa + ((fb - fa + 540) % 360 - 180) * k * k * (3 - 2 * k)
        if fa is not None:
            return fa
        if any(k.get("facing") is not None for k in self):
            if fb is not None:
                return fb
            back = [k["facing"] for k in self if k.get("facing") is not None and k["f"] <= f]
            return back[-1] if back else None
        steps = [f - 2 * j for j in range(int((f - self[0]["f"]) / 2) + 1)] + [f + 2 * j for j in range(int((self[-1]["f"] - f) / 2) + 1)]
        for g in steps:
            p = self.ground(g)
            if p and math.hypot(p[2], p[3]) > 0.02:
                return yaw_of(p[2], p[3])
        return None


def smooth_path_at(keys, f):
    out = path_at(list(keys), f)
    p = keys.ground(f)
    if p:
        out["at"] = [p[0], out["at"][1], p[1]]
    s = c = 0.0
    for i in range(-5, 6):
        w0 = keys.wants(f + i)
        if w0 is None:
            return out
        w = math.exp(-(i * i) / (2 * 2.4 * 2.4))
        s += math.sin(math.radians(w0)) * w
        c += math.cos(math.radians(w0)) * w
    out["facing"] = math.degrees(math.atan2(s, c))
    return out


def forward(facing):
    y = math.radians(facing)
    return -math.sin(y), math.cos(y)


def yaw_of(dx, dz):
    """the facing (Minecraft yaw) that looks along (dx, dz)"""
    return math.degrees(math.atan2(-dx, dz))


def ang_diff(a, b):
    return abs((a - b + 180) % 360 - 180)


# the picture's aspect: "9:16" (shorts, the default) or "16:9" (YouTube); plan.json "aspect" says which
ASPECTS = {"9:16": (1080, 1920), "16:9": (1920, 1080)}


def aspect_size(name):
    """(width, height) of an aspect name; unknown names fail loudly"""
    if name not in ASPECTS:
        raise SystemExit(f"unknown aspect {name!r}: use one of {', '.join(ASPECTS)}")
    return ASPECTS[name]


def set_aspect(name):
    """make every View project onto this aspect (the gate calls it with plan.json's aspect)"""
    View.W, View.H = aspect_size(name or "9:16")


class View:
    """a pinhole camera: three.js PerspectiveCamera fov is VERTICAL, aspect W / H (set_aspect), up = +y"""
    W, H = 1080, 1920

    def __init__(self, pos, look, fov, roll=0.0):
        self.pos, self.fov = pos, fov
        fw = [look[i] - pos[i] for i in range(3)]
        n = math.sqrt(sum(v * v for v in fw)) or 1e-9
        self.fw = [v / n for v in fw]
        rt = [-self.fw[2], 0.0, self.fw[0]]        # fw x (0,1,0)
        n = math.hypot(rt[0], rt[2])
        self.rt = [1.0, 0.0, 0.0] if n < 1e-6 else [rt[0] / n, 0.0, rt[2] / n]
        f, r = self.fw, self.rt
        self.up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
        if roll:                                   # dutch angle (direction.ts CamKey.roll): + turns the picture clockwise
            c, s, r0, u0 = math.cos(math.radians(roll)), math.sin(math.radians(roll)), self.rt, self.up
            self.rt = [c * r0[i] + s * u0[i] for i in range(3)]
            self.up = [-s * r0[i] + c * u0[i] for i in range(3)]
        self.th = math.tan(math.radians(fov) / 2)
        self.tw = self.th * self.W / self.H

    def depth(self, p):
        return sum((p[i] - self.pos[i]) * self.fw[i] for i in range(3))

    def project(self, p):
        """(sx, sy, z): screen 0..1 (y down) and depth along the lens; None when z <= 0.05"""
        d = [p[i] - self.pos[i] for i in range(3)]
        z = sum(d[i] * self.fw[i] for i in range(3))
        if z <= 0.05:
            return None
        sx = sum(d[i] * self.rt[i] for i in range(3)) / z / self.tw
        sy = sum(d[i] * self.up[i] for i in range(3)) / z / self.th
        return 0.5 + sx / 2, 0.5 - sy / 2, z

    def ray(self, sx, sy):
        """unit world direction through screen point (sx, sy) in 0..1"""
        x, y = (sx - 0.5) * 2 * self.tw, (0.5 - sy) * 2 * self.th
        v = [self.fw[i] + self.rt[i] * x + self.up[i] * y for i in range(3)]
        n = math.sqrt(sum(c * c for c in v))
        return [c / n for c in v]
