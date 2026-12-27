// Feet that stand (direction `fluidActs` with `smoothMove`, humanoids): a foot on the ground stays on its spot. When the
// body has gone on (a walk, a lunge, a change of stance) the foot is lifted and set down where it belongs next, one foot
// after the other; in the air and in a raised-knee pose it follows the pose. The hips sink just enough for both legs to
// reach. Worked out once per shot from the path and the acts, so it is the same at every output frame rate.
import * as THREE from "three";
import type { Act, ActOffsets } from "./acts";
import type { PathKey } from "../direction";
import { smoothPathAt } from "../smoothMove";
import type { Bend } from "./Mob";

type P2 = [number, number];
type Foot = { x: number[]; y: number[]; z: number[] };
type Steps = { acts?: Act[]; n: number; r: Foot; l: Foot; dy: number[] };
export type FeetNow = { r: THREE.Vector3; l: THREE.Vector3; /** how far the hips sink (blocks) */ dy: number };

const DT = 0.5, T0 = -12, LEG = 0.375, SIDE = 0.119, REACH = 0.735, STAND = 0.748;             // hip to sole: with room for a step; standing still, the legs all but straight
const c01 = (v: number) => Math.max(0, Math.min(1, v));
const sm = (v: number) => { const t = c01(v); return t * t * (3 - 2 * t); };
const smoother = (v: number) => { const t = c01(v); return t * t * t * (t * (6 * t - 15) + 10); };
const memo = new WeakMap<PathKey[], Steps>();

/** on a beam (path key `beam`: a trunk, a chain, a rope): how steeply it rises ahead at frame f; null = on the ground */
const beamAt = (keys: PathKey[], f: number): number | null => {
  const i = keys.findIndex((k) => k.f > f), a = keys[i < 0 ? keys.length - 1 : Math.max(0, i - 1)], b = i < 0 ? a : keys[i];
  if (a.beam === undefined || b.beam === undefined) return null;
  return a.beam + (b.beam - a.beam) * c01((f - a.f) / Math.max(1e-6, b.f - a.f));
};

const plan = (keys: PathKey[], acts: Act[] | undefined, actsAt: (f: number, at: THREE.Vector3, yaw: number) => ActOffsets | null, phase0: number, last: number): Steps => {
  const n = Math.ceil((last - T0) / DT) + 1, time = (i: number) => T0 + i * DT;
  const at: [number, number, number][] = [], phase: number[] = [], gait: number[] = [], hip: Record<"r" | "l", THREE.Vector3[]> = { r: [], l: [] }, want: Record<"r" | "l", THREE.Vector3[]> = { r: [], l: [] }, home: Record<"r" | "l", P2[]> = { r: [], l: [] }, lift: Record<"r" | "l", number[]> = { r: [], l: [] }, low: number[] = [], keyed: boolean[] = [];
  // the ground: the lowest the path has been round about; well above it = in the air
  const W = 14 / DT, py = Array.from({ length: n }, (_, i) => smoothPathAt(keys, time(i))!.at[1]), beam = py.map((_, i) => beamAt(keys, time(i))), ground = py.map((_, i) => { if (beam[i] !== null) return py[i]; let g = Infinity; for (let j = Math.max(0, i - W); j <= Math.min(n - 1, i + W); j++) g = Math.min(g, py[j]); return g; });
  const dir: P2[] = [];                                            // the way it faces: a beam rises or falls along it
  /** the height of what it stands on, at a spot */
  const floor = (i: number, x: number, z: number) => ground[i] + (beam[i] ?? 0) * ((x - at[i][0]) * dir[i][0] + (z - at[i][2]) * dir[i][1]);
  for (let i = 0; i < n; i++) {
    const f = time(i), p = smoothPathAt(keys, f)!, yaw0 = (-(p.facing ?? 0) * Math.PI) / 180, A = actsAt(f, new THREE.Vector3(...p.at), yaw0), b = A?.body, w = A?.legW ?? 0, yaw = yaw0 + (b?.yaw ?? 0);
    const fw: P2 = [Math.sin(yaw), Math.cos(yaw)], lf: P2 = [Math.cos(yaw), -Math.sin(yaw)], go = b?.fwd ?? 0, by = b?.lat ?? 0;
    const cx = p.at[0] + Math.sin(yaw0) * go + Math.cos(yaw0) * by, cz = p.at[2] + Math.cos(yaw0) * go - Math.sin(yaw0) * by, hy0 = p.at[1] + (b?.dy ?? 0) + 0.75;
    // both knees bent = a crouch: the hips come down until the lower foot stands
    const reach = (e: number[] | undefined, k: number | undefined) => LEG * (Math.cos(e?.[0] ?? 0) + Math.cos((e?.[0] ?? 0) + (k ?? 0)));
    const crouch = w * (1 - sm((p.at[1] - ground[i]) / 0.5)) * Math.max(0, hy0 - p.at[1] - Math.max(reach(A?.rLeg, A?.rKn), reach(A?.lLeg, A?.lKn))), hy = hy0 - crouch;
    low.push(crouch); keyed.push(!!A?.foot);
    dir.push([Math.sin(yaw0), Math.cos(yaw0)]);
    const side1 = beam[i] === null ? 1 : 0.3;                      // on a beam one foot is set in front of the other
    at.push(p.at); phase.push(((p as { stride?: number }).stride ?? 0) * 0.6662 + phase0 * 0.6662); gait.push(c01((((p as { amt?: number }).amt ?? 0) - 0.05) / 0.15) * (1 - w));
    for (const s of ["r", "l"] as const) {
      const k = s === "r" ? -1 : 1, e = s === "r" ? A?.rLeg : A?.lLeg, a = e?.[0] ?? 0, kn = (s === "r" ? A?.rKn : A?.lKn) ?? 0;
      if (A?.foot) {                                              // key poses say where the feet stand
        const [fx, fz, up] = A.foot[s], y1 = yaw0 + A.foot.spin, hx = cx + lf[0] * k * SIDE, hz = cz + lf[1] * k * SIDE;
        hip[s].push(new THREE.Vector3(hx, hy, hz)); home[s].push([hx - lf[0] * k * SIDE * (1 - side1), hz - lf[1] * k * SIDE * (1 - side1)]); lift[s].push(sm((up - 0.06) / 0.12));
        want[s].push(new THREE.Vector3(p.at[0] + Math.sin(y1) * fz + Math.cos(y1) * fx, p.at[1] + up, p.at[2] + Math.cos(y1) * fz - Math.sin(y1) * fx));
        continue;
      }
      const down = LEG * (Math.cos(a) + Math.cos(a + kn)), ahead = -LEG * (Math.sin(a) + Math.sin(a + kn)), side = -Math.sin(e?.[2] ?? 0) * down, hx = cx + lf[0] * k * SIDE, hz = cz + lf[1] * k * SIDE;
      hip[s].push(new THREE.Vector3(hx, hy, hz)); home[s].push([hx - lf[0] * k * SIDE * (1 - side1), hz - lf[1] * k * SIDE * (1 - side1)]);
      want[s].push(new THREE.Vector3(hx + fw[0] * ahead + lf[0] * side, hy - down, hz + fw[1] * ahead + lf[1] * side)); lift[s].push(w * sm((hy - down - p.at[1] - 0.08) / 0.16));
    }
  }

  const even = (a: number[], r: number) => a.map((_, i) => { let t = 0, w = 0; for (let j = -r; j <= r; j++) { const g = Math.exp(-(j * j) / (r * r * 0.4)); t += g * a[Math.max(0, Math.min(n - 1, i + j))]; w += g; } return t / w; });
  /** 1 = the foot follows the pose (in the air, a raised knee), 0 = it stands */
  const loose = (s: "r" | "l") => even(at.map((p, i) => Math.max(sm((p[1] - ground[i]) / 0.14), lift[s][i])), 3), free = { r: loose("r"), l: loose("l") };

  /** where a walking foot stands: [from, to, spot], one for every turn of the legs */
  const spots = (s: "r" | "l") => {
    const out: { a: number; b: number; p: P2 }[] = [], off = s === "r" ? 0 : Math.PI, TAU = 2 * Math.PI, C = 1.5 * Math.PI;
    for (let i = 1; i < n; i++) {
      const p0 = phase[i - 1] + off, p1 = phase[i] + off, m = Math.floor((p1 - C) / TAU);
      if (p1 <= p0 || Math.floor((p0 - C) / TAU) === m || gait[i] < 0.35) continue;
      const v = Math.hypot(at[i][0] - at[i - 1][0], at[i][2] - at[i - 1][2]) / (p1 - p0), half = beam[i] === null ? Math.min(1.35, 0.27 / Math.max(0.05, v)) : Math.min(1.75, 0.46 / Math.max(0.05, v)), mid = C + m * TAU;
      let a = i, b = i; while (a > 0 && phase[a - 1] + off > mid - half) a--; while (b < n - 1 && phase[b + 1] + off < mid + half) b++;
      out.push({ a, b, p: home[s][i] });
    }
    return out;
  };
  const foot = { r: { x: [], y: [], z: [] } as Foot, l: { x: [], y: [], z: [] } as Foot }, next = { r: spots("r"), l: spots("l") };
  type St = { p: P2; until: number; from: P2; to: P2; a: number; b: number; high: number; up?: boolean };
  const st: Record<"r" | "l", St> = { r: { p: [want.r[0].x, want.r[0].z], until: 0, from: [0, 0], to: [0, 0], a: -1, b: -1, high: 0 }, l: { p: [want.l[0].x, want.l[0].z], until: 0, from: [0, 0], to: [0, 0], a: -1, b: -1, high: 0 } };
  const gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]), spotOf = (s: "r" | "l", i: number): P2 => { const w = want[s][Math.max(0, Math.min(n - 1, Math.round(i)))]; return [w.x, w.z]; };
  for (let i = 0; i < n; i++) for (const s of ["r", "l"] as const) {
    const q = st[s], o = st[s === "r" ? "l" : "r"], fr = free[s][i];
    if (q.b >= 0 && i >= q.b) { q.p = q.to; q.a = q.b = -1; }
    // carried along by the pose once it is all the way off the ground, put down where the pose has it when it lands
    if (fr > 0.97) q.up = true; else if (fr < 0.4) q.up = false;
    if (q.up) { q.p = spotOf(s, i); q.a = q.b = -1; q.until = i; }
    else if (q.b < 0 && fr < 0.5) {
      while (next[s].length && next[s][0].b <= i) next[s].shift();
      const c = next[s][0], busy = o.b >= 0 && o.b > i, step = (to: P2, len: number, high: number, stay = 0) => { q.from = q.p; q.to = to; q.a = i; q.b = i + Math.max(6, Math.round(len)); q.high = high; q.until = q.b + stay; };
      if (c && i >= c.a) { if (gap(q.p, c.p) > 0.02 && i > c.a) step(c.p, 6, 0.1, c.b - i); else { q.until = c.b; } }
      else if (c && i >= q.until && c.a - i <= 14 / DT) { if (gap(q.p, c.p) > 0.03) step(c.p, c.a - i, 0.09 + 0.09 * c01(gap(q.p, c.p)), c.b - c.a); }
      else if (i >= q.until) {
        const err = gap(spotOf(s, i + (keyed[i] ? 3 : 5) / DT), q.p);
        if ((err > 0.1 && !busy) || err > 0.42) { const len = (keyed[i] ? Math.min(6.5, 3.5 + 4 * err) : Math.min(9, 4.5 + 5 * err)) / DT; step(spotOf(s, i + len + 1 / DT), len, 0.05 + 0.13 * c01(err / 0.6)); }
      }
    }
    let x = q.p[0], z = q.p[1], up = 0;
    if (q.b >= 0) { const u = (i - q.a) / (q.b - q.a), e = smoother(u), h = Math.sin(Math.PI * u); x = q.from[0] + (q.to[0] - q.from[0]) * e; z = q.from[1] + (q.to[1] - q.from[1]) * e; up = (beam[i] === null ? q.high : Math.max(0.17, q.high)) * h * h; }
    const v = want[s][i], fx = x + (v.x - x) * fr, fz = z + (v.z - z) * fr, y0 = floor(i, fx, fz), y = y0 + up; foot[s].x.push(fx); foot[s].z.push(fz); foot[s].y.push(Math.max(y0, y + (v.y - y) * fr));
  }
  // the hips: low enough for the legs to reach, evened out
  const sink = at.map((_, i) => Math.min(0, ...(["r", "l"] as const).map((s) => { const h = hip[s][i], d = Math.min(0.62, Math.hypot(foot[s].x[i] - h.x, foot[s].z[i] - h.z)); const R = STAND + (REACH - STAND) * gait[i]; return foot[s].y[i] + Math.sqrt(R * R - d * d) - h.y; })) - low[i]);
  return { acts, n, r: foot.r, l: foot.l, dy: even(sink, 6) };
};

/** something carries it at frame f (path key `carried`): its feet hold on to nothing */
export const carriedAt = (keys: PathKey[], f: number) => !!(keys.find((k) => k.f > f) ?? keys[keys.length - 1]).carried;

/** where both feet are at frame f */
export const feetAt = (keys: PathKey[], acts: Act[] | undefined, actsAt: (f: number, at: THREE.Vector3, yaw: number) => ActOffsets | null, phase0: number, f: number): FeetNow => {
  let s = memo.get(keys);
  const need = Math.ceil((f + 40) / 120) * 120;
  if (!s || s.acts !== acts || T0 + (s.n - 1) * DT < need) memo.set(keys, (s = plan(keys, acts, actsAt, phase0, need)));
  const x = Math.max(0, Math.min(s.n - 1, (f - T0) / DT)), i = Math.floor(x), j = Math.min(s.n - 1, i + 1), u = x - i, at = (a: number[]) => a[i] + (a[j] - a[i]) * u;
  return { r: new THREE.Vector3(at(s.r.x), at(s.r.y), at(s.r.z)), l: new THREE.Vector3(at(s.l.x), at(s.l.y), at(s.l.z)), dy: at(s.dy) };
};

const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const SOLE = [[-2.1, 6, -2.1], [2.1, 6, -2.1], [-2.1, 6, 2.1], [2.1, 6, 2.1]].map((v) => new THREE.Vector3(...(v as [number, number, number])));
/** bend a posed humanoid's legs so that its soles are on those spots (world matrices of the body already placed). A leg that slants stands
 *  on the edge of its sole: the foot comes up until its lowest corner is on the floor, so no toe or heel goes into the ground */
export const plantLegs = (parts: Map<string, THREE.Group>, feet: FeetNow) => {
  for (const [name, to] of [["right_leg", feet.r], ["left_leg", feet.l]] as const) {
    const g = parts.get(name), b = g?.userData.bend as Bend | undefined;
    if (!g?.parent || !b) continue;
    const toe = g.rotation.y, goal = to.clone(), c = new THREE.Vector3();
    for (let turn = 0; turn < 4; turn++) {
      const v = g.parent.worldToLocal(goal.clone()).sub(g.position), far = v.length(), d = Math.max(2, far > 11.6 ? 11.6 + 0.39 * (1 - Math.exp(-(far - 11.6) / 0.39)) : far), bend = 2 * Math.acos(d / 12);
      g.quaternion.setFromUnitVectors(Y, v.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(Y, toe)).multiply(new THREE.Quaternion().setFromAxisAngle(X, -bend / 2));
      b.mid.rotation.x = bend / 2; b.low.rotation.x = bend;
      g.updateWorldMatrix(false, true);
      const under = to.y - Math.min(...SOLE.map((s) => c.copy(s).applyMatrix4(b.low.matrixWorld).y));
      if (under < 0.012) break;                                    // less than a fifth of a pixel: lifting the foot for that would bend the knee by 40 degrees
      goal.y += under;
    }
  }
};
