// smoothMove (direction.ts `smoothMove: true`): mobs move the way a body does. The path keys are the same; between them
// the ground track is one continuous curve (a monotone cubic through the keys: no stop at every key, no overshoot, rest
// at a held key), the body turns over several frames instead of snapping (toward the way it goes when a key gives no
// facing), the legs follow the real ground speed and fade in and out, and walk and run blend. Pure functions of the frame.
// Mirrored for the checks in scripts/mccheck/check/motion.py (smooth_path_at).
import { gaitAmt, pathAt, type PathKey } from "./direction";

type V3 = [number, number, number];
const c01 = (v: number) => Math.max(0, Math.min(1, v));
const WARP = 1.5;                                                  // blocks / frame: faster is a hidden move, not a run

/** tangents (per frame) at every key for one axis: monotone cubic (Fritsch-Carlson, weighted harmonic mean) */
const tangents = (keys: PathKey[], ax: 0 | 2): number[] => {
  const n = keys.length, h: number[] = [], d: number[] = [];
  for (let i = 1; i < n; i++) { h.push(Math.max(1e-6, keys[i].f - keys[i - 1].f)); d.push((keys[i].at[ax] - keys[i - 1].at[ax]) / h[i - 1]); }
  const m = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  if (n > 1 && keys[0].f <= 0) m[0] = d[0];                        // already moving when the shot opens
  return m;
};

type Track = { mx: number[]; mz: number[] };
const tracks = new WeakMap<PathKey[], Track>();
const trackOf = (keys: PathKey[]) => {
  let t = tracks.get(keys);
  if (!t) tracks.set(keys, (t = { mx: tangents(keys, 0), mz: tangents(keys, 2) }));
  return t;
};

/** the ground point and velocity (blocks / frame) at f; null at a warp */
const ground = (keys: PathKey[], f: number): { x: number; z: number; vx: number; vz: number; warp: boolean; air: boolean; beam: boolean } => {
  const still = (k: PathKey) => ({ x: k.at[0], z: k.at[2], vx: 0, vz: 0, warp: false, air: false, beam: k.beam !== undefined });
  if (f <= keys[0].f) return still(keys[0]);
  let i = 1;
  while (i < keys.length && f >= keys[i].f) i++;
  if (i >= keys.length) return still(keys[keys.length - 1]);
  const a = keys[i - 1], b = keys[i], H = Math.max(1e-6, b.f - a.f), u = (f - a.f) / H, t = trackOf(keys);
  if (Math.hypot(b.at[0] - a.at[0], b.at[2] - a.at[2]) / H > WARP) return { ...still(a), warp: true };
  const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const d00 = (6 * u2 - 6 * u) / H, d10 = 3 * u2 - 4 * u + 1, d01 = -d00, d11 = 3 * u2 - 2 * u;
  const ax = (p: number, q: number, m0: number, m1: number) => [h00 * p + h10 * H * m0 + h01 * q + h11 * H * m1, d00 * p + d10 * m0 + d01 * q + d11 * m1];
  const [x, vx] = ax(a.at[0], b.at[0], t.mx[i - 1], t.mx[i]), [z, vz] = ax(a.at[2], b.at[2], t.mz[i - 1], t.mz[i]);
  return { x, z, vx, vz, warp: false, beam: a.beam !== undefined && b.beam !== undefined, air: !!b.arc || !!b.carried || Math.abs(b.at[1] - a.at[1]) > 1.5 };
};

// ---------------------------------------------------------------- the legs: swing amount, run share and phase per frame
type Gait = { f0: number; amt: number[]; run: number[]; phase: number[] };
const gaits = new WeakMap<PathKey[], Gait>();
const box = (a: number[], r: number) => a.map((_, i) => { let s = 0, n = 0; for (let j = i - r; j <= i + r; j++) if (j >= 0 && j < a.length) { s += a[j]; n++; } return s / n; });
const gaitOf = (keys: PathKey[]): Gait => {
  let g = gaits.get(keys);
  if (g) return g;
  const size = Math.max(0.2, keys[0].scale ?? 1);                  // a small mob has short legs: more steps for the same ground
  const f0 = Math.floor(keys[0].f) - 4, f1 = Math.ceil(keys[keys.length - 1].f) + 6, amt: number[] = [], run: number[] = [], spd: number[] = [], short: number[] = [];
  for (let f = f0; f <= f1; f++) {
    const p = ground(keys, f), v = p.air || p.warp ? 0 : Math.hypot(p.vx, p.vz) / size;
    spd.push(v); short.push(p.beam ? 1.6 : 1);                    // on a beam: short quick steps, so that one foot is always on it
    run.push(c01((v - 0.12) / 0.08));
  }
  const S = box(spd, 1), R = box(run, 3);
  for (let i = 0; i < S.length; i++) amt.push(S[i] < 0.004 ? 0 : gaitAmt(S[i], R[i] > 0.5) * c01(S[i] / 0.035));
  const A = box(amt, 2), phase = [0];
  // one leg swing covers the ground the planted foot must pass (0.75-block legs), capped at a sprint cadence
  for (let i = 1; i < A.length; i++) {
    const v = (S[i] + S[i - 1]) / 2, a = Math.max(0.12, (A[i] + A[i - 1]) / 2);
    phase.push(phase[i - 1] + Math.min(1.25, (short[i] * v * (Math.PI / 0.6662)) / Math.max(0.25, 1.5 * Math.sin(1.4 * a))));
  }
  gaits.set(keys, (g = { f0, amt: A, run: R, phase }));
  return g;
};
const sample = (a: number[], x: number) => {
  if (x <= 0) return a[0];
  if (x >= a.length - 1) return a[a.length - 1];
  const i = Math.floor(x), u = x - i;
  return a[i] + (a[i + 1] - a[i]) * u;
};

// ---------------------------------------------------------------- turning
/** the facing a mob wants at f: its keys', or the way it goes (kept through a stop); undefined = never says */
const wants = (keys: PathKey[], f: number): number | undefined => {
  let i = 0;
  while (i + 1 < keys.length && f >= keys[i + 1].f) i++;
  const a = keys[i], b = keys[i + 1];
  if (a.facing !== undefined && b?.facing !== undefined && f > a.f) {
    const k = c01(((f - a.f) / Math.max(1e-6, b.f - a.f)) * 2), e = k * k * (3 - 2 * k);
    return a.facing + ((((b.facing - a.facing) % 360) + 540) % 360 - 180) * e;
  }
  if (a.facing !== undefined) return a.facing;
  if (keys.some((k) => k.facing !== undefined)) return b?.facing ?? [...keys].reverse().find((k) => k.facing !== undefined && k.f <= f)?.facing;
  for (let g = f; g >= keys[0].f - 1; g -= 2) { const p = ground(keys, g); if (Math.hypot(p.vx, p.vz) > 0.02) return (Math.atan2(-p.vx, p.vz) * 180) / Math.PI; }
  for (let g = f; g <= keys[keys.length - 1].f; g += 2) { const p = ground(keys, g); if (Math.hypot(p.vx, p.vz) > 0.02) return (Math.atan2(-p.vx, p.vz) * 180) / Math.PI; }
  return undefined;
};
const TURN = 2.4;
const turned = (keys: PathKey[], f: number): number | undefined => {
  let s = 0, c = 0;
  for (let i = -5; i <= 5; i++) {
    const w0 = wants(keys, f + i);
    if (w0 === undefined) return undefined;
    const w = Math.exp(-(i * i) / (2 * TURN * TURN)), r = (w0 * Math.PI) / 180;
    s += Math.sin(r) * w; c += Math.cos(r) * w;
  }
  return (Math.atan2(s, c) * 180) / Math.PI;
};

export type SmoothState = NonNullable<ReturnType<typeof pathAt>> & { /** leg swing amount, 0..1 run share */ amt?: number; runK?: number };
/** pathAt with a continuous track, turn and gait */
export const smoothPathAt = (keys: PathKey[] | undefined, f: number): SmoothState | null => {
  const base = pathAt(keys, f);
  if (!base || !keys?.length) return base;
  const p = ground(keys, f), at: V3 = p.warp ? base.at : [p.x, base.at[1], p.z];
  const g = gaitOf(keys), i = f - g.f0, amt = sample(g.amt, i), runK = sample(g.run, i);
  // a small lean into a start, a stop and a turn
  const q0 = ground(keys, f >= keys[0].f ? Math.max(f - 2, keys[0].f + 1e-3) : f - 2), q1 = ground(keys, f + 2), fac = turned(keys, f), yr = ((fac ?? 0) * Math.PI) / 180;
  const axx = (q1.vx - q0.vx) / 4, azz = (q1.vz - q0.vz) / 4, ok = !p.warp && !q0.warp && !q1.warp && !p.air && fac !== undefined;
  const fwd = ok ? axx * -Math.sin(yr) + azz * Math.cos(yr) : 0, lat = ok ? axx * Math.cos(yr) + azz * Math.sin(yr) : 0;
  const lim = (v: number, m: number) => Math.max(-m, Math.min(m, v)), tilt = base.tilt ?? [0, 0];
  const lean: [number, number] = [tilt[0] + lim(fwd * 260, 7), tilt[1] + lim(lat * 260, 7)];
  return { ...base, at, facing: fac ?? base.facing, moving: amt > 0.02, tilt: Math.abs(lean[0]) + Math.abs(lean[1]) > 0.05 ? lean : base.tilt,
    gait: amt > 0.02 ? (runK > 0.5 ? "run" : "walk") : undefined, stride: sample(g.phase, i), speed: Math.hypot(p.vx, p.vz), amt, runK };
};
