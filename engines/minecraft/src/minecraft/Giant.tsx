// Stone giants (direction.json `giants`): a colossus about eleven blocks tall at scale 1, built out of the set's own
// block textures (stone, cobble, moss at world size), with a full rig: waist, head, shoulders, elbows, wrists, hands
// with four fingers and a thumb that close, hips and knees. Runes and eyes that wake and go dark, cracks that spread,
// limbs that break off, snow that settles on it. Pure functions of the frame; angles in degrees.
//
// Rest pose: standing, arms down, palms to the front. +z = the way it faces, +y up, its right hand at -x. Joints turn
// about z, then x, then y (Rz Rx Ry): x < 0 lifts a limb to the front, z spreads it, y twists it about its own length.
import React, { useMemo } from "react";
import * as THREE from "three";
import { EASE, type EaseName } from "./direction";
import { useMcFrame } from "./mcTime";

type V3 = [number, number, number];
type V4 = [number, number, number, number];
/** a pose: every joint a key leaves out keeps its last value. `hip` = the pelvis' height over the ground (standing 5.4),
 *  `curl` 0 (open hand) .. 1 (fist) */
export type GiantPose = {
  hip?: number; body?: V3; waist?: V3; head?: V3;
  r_arm?: V3; l_arm?: V3; r_elbow?: number; l_elbow?: number; r_wrist?: V3; l_wrist?: V3; r_curl?: number; l_curl?: number;
  /** the fingers one by one, on top of the curl: [first, second, third, fourth], e.g. [0, 0.3, 0, 0] = only the second one bends */
  r_fingers?: V4; l_fingers?: V4;
  r_leg?: V3; l_leg?: V3; r_knee?: number; l_knee?: number;
};
export type GiantKey = { f: number; pose?: GiantPose; at?: V3; facing?: number; /** how the giant gets to this key (default "inOut") */ ease?: EaseName };
export type GiantSpec = {
  id: string; at: V3; /** Minecraft yaw: 0 = +z, 90 = -x */ facing: number; scale?: number; seed?: number;
  keys: GiantKey[];
  /** [frame, 0..1+] keys: how much the eyes and the runes burn (0 = plain dead stone) */
  eyes?: [number, number][]; runes?: [number, number][];
  /** [frame, 0..1] keys: how far the cracks have spread; crackGlow = their light (default: the runes') */
  crack?: [number, number][]; crackGlow?: [number, number][];
  /** [frame, 0..1] keys: snow lying on it; moss 0..1 (one number) = how overgrown it is */
  snow?: [number, number][]; moss?: number;
  /** a part that breaks off on frame f (it and all that hangs on it) */
  gone?: Partial<Record<GiantPart, number>>;
  /** a cloth band tied round the middle joint of a hand's finger from frame f on (a gift): block texture, e.g. "red_wool" */
  band?: { hand: "r" | "l"; finger: number; f?: number; block?: string }[];
  /** arrows that stay in the stone from frame f on: a part (or a finger, "r_f1" / "r_g1"), the place in that part's own space, the way they flew */
  stuck?: { part: string; at: V3; dir: V3; f?: number; /** it snaps off here */ f1?: number }[];
  /** a finger split by a black crack (what a band covers), its middle joint, on the palm's side */
  wound?: { hand: "r" | "l"; finger: number }[];
  color?: string; /** the light its eyes throw (default 1; 0 = none) */ light?: number;
};
export type GiantPart = "pelvis" | "torso" | "head" | "r_arm" | "l_arm" | "r_fore" | "l_fore" | "r_hand" | "l_hand" | "r_leg" | "l_leg" | "r_shin" | "l_shin";

const RAD = Math.PI / 180;
const REST: Required<GiantPose> = { hip: 5.4, body: [0, 0, 0], waist: [0, 0, 0], head: [0, 0, 0], r_arm: [0, 0, -6], l_arm: [0, 0, 6], r_elbow: -8, l_elbow: -8, r_wrist: [0, 0, 0], l_wrist: [0, 0, 0], r_curl: 0.25, l_curl: 0.25, r_fingers: [0, 0, 0, 0], l_fingers: [0, 0, 0, 0],
  r_leg: [0, 0, -3], l_leg: [0, 0, 3], r_knee: 3, l_knee: 3 };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** [frame, value] keys, eased between */
const keyed = (ks: [number, number][] | undefined, f: number, d: number) => {
  if (!ks?.length) return d;
  if (f <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (f <= ks[i][0]) { const [a, b] = [ks[i - 1], ks[i]], t = clamp01((f - a[0]) / Math.max(1e-6, b[0] - a[0])); return a[1] + (b[1] - a[1]) * EASE.inOut(t); }
  return ks[ks.length - 1][1];
};

/** where the giant is and how it holds itself at frame f */
export const giantAt = (s: GiantSpec, f: number): { at: V3; facing: number; pose: Required<GiantPose> } => {
  let pose: Required<GiantPose> = REST, at = s.at, facing = s.facing;
  const full = s.keys.map((k) => { pose = { ...pose, ...k.pose }; at = k.at ?? at; facing = k.facing ?? facing; return { f: k.f, pose, at, facing, ease: k.ease }; });
  if (!full.length) return { at: s.at, facing: s.facing, pose: REST };
  if (f <= full[0].f) return full[0];
  const i = full.findIndex((k) => f <= k.f);
  if (i < 0) return full[full.length - 1];
  const a = full[i - 1], b = full[i], t = EASE[b.ease ?? "inOut"](clamp01((f - a.f) / Math.max(1e-6, b.f - a.f)));
  const L = (p: number, q: number) => p + (q - p) * t, L3 = <T extends number[]>(p: T, q: T) => p.map((v, i) => L(v, q[i])) as T;
  const out = {} as Record<string, unknown>;
  for (const k of Object.keys(REST) as (keyof GiantPose)[]) { const p = a.pose[k], q = b.pose[k]; out[k] = Array.isArray(p) ? L3(p as number[], q as number[]) : L(p as number, q as number); }
  return { at: L3(a.at, b.at), facing: L(a.facing, b.facing), pose: out as Required<GiantPose> };
};

// ------------------------------------------------------------------ the body, box by box (blocks; each part in its own joint's space)
type Stone = "stone" | "andesite" | "cobblestone" | "mossy_cobblestone" | "stone_bricks" | "cracked_stone_bricks" | "deepslate_bricks" | "moss_block" | "snow";
type GBox = { t: Stone | "glow" | "eye" | "crack"; c: V3; s: V3; r?: V3; shade?: number };
const rnd = (seed: number) => { let s = seed * 9301 + 49297; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; };
const M: Stone[] = ["stone", "stone", "andesite", "cobblestone", "cobblestone", "mossy_cobblestone"];

/** a rough block of stone: one core and lumps of other stones breaking its faces and edges */
const rock = (R: () => number, c: V3, s: V3, n = 5, t: Stone = "stone", keep?: "front"): GBox[] => {
  const out: GBox[] = [{ t, c, s, shade: 1.12 + 0.12 * R() }];
  for (let i = 0; i < n; i++) {
    const w = s.map((v) => Math.max(0.28, v * (0.28 + 0.34 * R()))) as V3, ax = Math.floor(R() * 3), sd = R() < 0.5 ? -1 : 1, p = [0, 1, 2].map((k) => (R() - 0.5) * (s[k] - w[k] * 0.8)) as V3;
    if (keep === "front" && ax === 2 && sd > 0) continue;
    p[ax] = sd * (s[ax] / 2 - w[ax] / 2 + 0.05 + 0.13 * R());
    out.push({ t: M[Math.floor(R() * M.length)], c: [c[0] + p[0], c[1] + p[1], c[2] + p[2]], s: w, shade: 0.98 + 0.3 * R() });
  }
  return out;
};
/** a jagged crack over a face at depth z, from (x, y) on, kept inside `box` [x0, y0, x1, y1]; thin bars in the order they open */
const crackOn = (R: () => number, x: number, y: number, z: number, L: number, a0: number, box: [number, number, number, number]): GBox[] => {
  const out: GBox[] = [];
  const run = (px: number, py: number, a: number, len: number, w: number) => {
    while (len > 0.05) {
      const l = 0.22 + 0.2 * R(), nx = px + Math.cos(a) * l, ny = py + Math.sin(a) * l;
      if (nx < box[0] || nx > box[2] || ny < box[1] || ny > box[3]) return;
      out.push({ t: "crack", c: [(px + nx) / 2, (py + ny) / 2, z], s: [l + w * 0.6, w, 0.05], r: [0, 0, a] });
      if (R() < 0.3 && len > 0.6) run(nx, ny, a + (R() < 0.5 ? 1 : -1) * (0.7 + 0.5 * R()), len * 0.45, w * 0.7);
      px = nx; py = ny; len -= l; a += (R() - 0.5) * 1.5; w *= 0.93;
    }
  };
  run(x, y, a0, L, 0.1);
  return out;
};
const ARM = 2.7, FORE = 2.9, THIGH = 2.3, SHIN = 2.75, HAND = 1.9, FING = [0.95, 1.05, 1.0, 0.85];
type PartDef = { name: string; parent: string | null; at: V3; boxes: GBox[]; moss: GBox[]; snow: GBox[] };
const defs = (seed: number): PartDef[] => {
  const R = rnd(seed), out: PartDef[] = [];
  const add = (name: string, parent: string | null, at: V3, boxes: GBox[], moss: GBox[] = [], snow: GBox[] = []) => out.push({ name, parent, at, boxes, moss, snow });
  const cap = (x: number, y: number, z: number, w: number, d: number, n = 4, t: Stone = "moss_block", h = 0.16): GBox[] => Array.from({ length: n }, () => {
    const a = w * (0.35 + 0.35 * R()), b = d * (0.35 + 0.35 * R()); return { t, c: [x + (R() - 0.5) * (w - a), y + h * (0.2 + 0.4 * R()), z + (R() - 0.5) * (d - b)] as V3, s: [a, h * (0.8 + R()), b] as V3, shade: 0.85 + 0.25 * R() }; });
  add("pelvis", null, [0, 0, 0], [...rock(R, [0, 0.1, 0], [3.0, 1.3, 2.0], 5, "cobblestone"), { t: "deepslate_bricks", c: [0, 0.35, 0], s: [3.25, 0.4, 2.25] }]);
  add("torso", "pelvis", [0, 0.6, 0], [
    ...rock(R, [0, 0.75, 0], [2.7, 1.7, 1.9], 5, "cobblestone"),
    ...rock(R, [0, 2.75, 0.1], [4.6, 2.7, 2.7], 9, "stone", "front"),
    { t: "stone_bricks", c: [0, 2.75, 1.42], s: [3.3, 1.9, 0.26] }, { t: "deepslate_bricks", c: [0, 2.75, 1.53], s: [1.5, 1.5, 0.14] },
    { t: "glow", c: [0, 2.75, 1.63], s: [0.62, 0.62, 0.12], r: [0, 0, Math.PI / 4] }, ...[-1, 1].flatMap((k): GBox[] => [{ t: "glow", c: [k * 1.15, 2.75, 1.57], s: [0.62, 0.14, 0.1] }, { t: "glow", c: [k * 1.42, 3.1, 1.57], s: [0.14, 0.84, 0.1] }]),
    { t: "glow", c: [0, 1.62, 0.99], s: [0.14, 0.7, 0.12] },
    ...rock(R, [0, 4.0, -0.35], [3.2, 0.7, 1.9], 3, "mossy_cobblestone"),
    ...crackOn(R, -0.4, 3.4, 1.6, 2.4, 2.4, [-2.2, 1.5, 2.2, 4.0]), ...crackOn(R, 0.5, 2.3, 1.6, 2.2, -0.6, [-2.2, 1.5, 2.2, 4.0]), ...crackOn(R, 0.7, 3.5, 1.6, 1.6, 0.4, [-2.2, 1.5, 2.2, 4.0]), ...crackOn(R, 0.3, 0.2, 0.98, 1.5, 1.2, [-1.3, 0, 1.3, 1.5]),
  ], [...cap(0, 4.15, 0.1, 4.6, 2.5, 7), ...cap(-1.6, 4.35, -0.4, 1.6, 1.5, 3), { t: "moss_block", c: [-1.7, 3.5, 1.5], s: [0.9, 1.1, 0.14] }, { t: "moss_block", c: [1.9, 1.9, 1.45], s: [0.6, 0.8, 0.14] }], cap(0, 4.24, 0.1, 4.7, 2.6, 8, "snow", 0.24));
  add("head", "torso", [0, 4.3, 0.45], [
    ...rock(R, [0, 0.95, 0.15], [2.1, 1.9, 2.0], 4, "stone", "front"),
    { t: "cobblestone", c: [0, 1.52, 1.22], s: [2.24, 0.42, 0.5], shade: 0.92 },                                             // the brow
    { t: "stone", c: [0, 0.86, 1.4], s: [0.52, 0.95, 0.52], shade: 1.04 },                                                   // the nose
    { t: "andesite", c: [0, 0.2, 1.1], s: [1.7, 0.42, 0.42], shade: 0.86 },                                                  // the jaw
    ...[-1, 1].flatMap((k): GBox[] => [{ t: "deepslate_bricks", c: [k * 0.62, 1.12, 1.15], s: [0.66, 0.42, 0.06], shade: 0.4 }, { t: "eye", c: [k * 0.62, 1.12, 1.19], s: [0.46, 0.24, 0.05] }]),
    ...crackOn(R, 1.0, 1.68, 1.49, 1.2, -2.7, [-1.1, 1.33, 1.1, 1.71]), ...crackOn(R, -0.45, 0.88, 1.17, 1.0, -2.2, [-1.0, 0.05, -0.3, 0.9]),
  ], [...cap(0, 1.92, 0.1, 2.1, 2.0, 5), { t: "moss_block", c: [0.95, 1.3, 0.2], s: [0.3, 1.1, 1.1] }, { t: "moss_block", c: [-0.7, 1.72, 1.35], s: [0.7, 0.2, 0.5] }], cap(0, 2.0, 0.2, 2.2, 2.2, 5, "snow", 0.24));
  for (const [q, k] of [["r", -1], ["l", 1]] as const) {
    add(`${q}_arm`, "torso", [k * 2.85, 3.55, 0], [
      ...rock(R, [k * 0.15, 0.1, 0], [1.9, 1.75, 2.1], 6, "cobblestone"), ...rock(R, [k * 0.05, -1.5, 0], [1.25, 2.5, 1.3], 4, "stone"),
      { t: "glow", c: [k * 0.15, 0.2, 1.17], s: [0.5, 0.5, 0.1], r: [0, 0, Math.PI / 4] }, ...crackOn(R, 0, -0.6, 0.7, 1.7, -1.4, [-0.6, -2.7, 0.6, -0.3]),
    ], cap(k * 0.15, 1.0, 0, 1.9, 2.0, 5), cap(k * 0.15, 1.05, 0, 2.0, 2.1, 5, "snow", 0.24));
    add(`${q}_fore`, `${q}_arm`, [0, -ARM, 0], [
      ...rock(R, [0, -1.45, 0], [1.75, 2.5, 1.75], 7, "stone"), { t: "deepslate_bricks", c: [0, -2.5, 0], s: [1.95, 0.45, 1.95] }, { t: "stone_bricks", c: [0, -0.25, 0], s: [1.45, 0.7, 1.45] },
      { t: "glow", c: [k * 0.99, -1.5, 0], s: [0.1, 1.3, 0.16] }, { t: "glow", c: [0, -1.5, -0.99], s: [0.16, 1.3, 0.1] }, ...crackOn(R, 0.2, -0.5, 0.99, 2.0, -1.8, [-0.8, -2.7, 0.8, 0]), ...crackOn(R, -0.4, -2.2, 0.99, 1.1, 1.1, [-0.8, -2.7, 0.8, 0]),
    ], [{ t: "moss_block", c: [0, -1.0, 0.92], s: [1.1, 1.1, 0.14] }, { t: "moss_block", c: [k * 0.5, -1.9, 0.92], s: [0.6, 0.6, 0.14] }], cap(0, -1.45, 0, 0.1, 0.1, 0));
    add(`${q}_hand`, `${q}_fore`, [0, -FORE, 0], [
      { t: "stone", c: [0, -0.95, -0.08], s: [2.15, 1.95, 0.72] }, { t: "cobblestone", c: [0, -0.7, -0.42], s: [1.8, 1.2, 0.3] }, { t: "andesite", c: [k * 0.72, -0.62, 0.22], s: [0.66, 1.05, 0.22] }, { t: "cobblestone", c: [-k * 0.5, -1.62, 0.2], s: [1.0, 0.42, 0.16], shade: 0.95 },
      ...crackOn(R, -0.5, -0.3, 0.32, 1.5, -1.0, [-1.0, -1.85, 1.0, 0]),
    ], [{ t: "moss_block", c: [-0.55, -0.42, 0.3], s: [0.7, 0.55, 0.1] }, { t: "moss_block", c: [0.2, -1.5, 0.27], s: [0.55, 0.4, 0.08] }], []);
    FING.forEach((L, i) => {
      const x = (i - 1.5) * 0.54 * -k;
      add(`${q}_f${i}`, `${q}_hand`, [x, -HAND, 0.02], [{ t: i % 2 ? "cobblestone" : "stone", c: [0, -L / 2, 0], s: [0.49, L, 0.52], shade: 0.9 + 0.12 * R() }, { t: "andesite", c: [0, -0.1, -0.06], s: [0.54, 0.34, 0.54] }], i === 1 ? [{ t: "moss_block", c: [0, -0.5, 0.27], s: [0.4, 0.5, 0.06] }] : []);
      add(`${q}_g${i}`, `${q}_f${i}`, [0, -L, 0], [{ t: i % 2 ? "stone" : "andesite", c: [0, -L * 0.42, 0], s: [0.45, L * 0.88, 0.47], shade: 0.9 + 0.12 * R() }]);
    });
    add(`${q}_t0`, `${q}_hand`, [k * 1.02, -0.55, 0.05], [{ t: "cobblestone", c: [0, -0.42, 0], s: [0.55, 0.95, 0.56] }]);
    add(`${q}_t1`, `${q}_t0`, [0, -0.86, 0], [{ t: "stone", c: [0, -0.34, 0], s: [0.48, 0.75, 0.48] }]);
    add(`${q}_leg`, "pelvis", [k * 0.95, -0.2, 0], [...rock(R, [0, -1.15, 0], [1.45, 2.2, 1.6], 5, "stone"), ...crackOn(R, 0.1, -0.4, 0.84, 1.5, -1.6, [-0.65, -2.2, 0.65, 0])], [{ t: "moss_block", c: [0, -1.2, 0.8], s: [0.9, 1.1, 0.12] }]);
    add(`${q}_shin`, `${q}_leg`, [0, -THIGH, 0], [...rock(R, [0, -1.1, 0], [1.6, 2.1, 1.75], 6, "cobblestone"), { t: "deepslate_bricks", c: [0, -0.1, 0.55], s: [1.3, 0.85, 0.85] }, ...rock(R, [0, -SHIN + 0.36, 0.3], [1.9, 0.72, 2.5], 4, "stone"),
      { t: "glow", c: [0, -1.25, 0.95], s: [0.14, 1.0, 0.1] }], [{ t: "moss_block", c: [0, 0.3, 0.6], s: [1.2, 0.12, 0.8] }, ...cap(0, -SHIN + 0.72, 0.8, 1.8, 1.2, 2)], [{ t: "snow", c: [0, 0.36, 0.6], s: [1.3, 0.2, 0.9] }, ...cap(0, -SHIN + 0.74, 0.8, 1.9, 1.3, 3, "snow", 0.24)]);
  }
  return out;
};

const FACE: { n: V3; u: 0 | 1 | 2; v: 0 | 1 | 2 }[] = [{ n: [1, 0, 0], u: 2, v: 1 }, { n: [-1, 0, 0], u: 2, v: 1 }, { n: [0, 1, 0], u: 0, v: 2 }, { n: [0, -1, 0], u: 0, v: 2 }, { n: [0, 0, 1], u: 0, v: 1 }, { n: [0, 0, -1], u: 0, v: 1 }];
/** the boxes of one texture as one mesh: block pictures at world size (a texel is 1/16 block), a shade per box */
const geometry = (boxes: GBox[], R: () => number) => {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], col: number[] = [];
  for (const b of boxes) {
    const e = new THREE.Euler(...(b.r ?? [0, 0, 0])), h = b.s.map((v) => v / 2), k = b.shade ?? 1;
    for (const f of FACE) {
      const n = new THREE.Vector3(...f.n), ou = Math.floor(R() * 16) / 16, ov = Math.floor(R() * 16) / 16;
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => { const p = [f.n[0] * h[0], f.n[1] * h[1], f.n[2] * h[2]]; p[f.u] += a * h[f.u]; p[f.v] += c * h[f.v]; return { p: new THREE.Vector3(...(p as V3)).applyEuler(e).add(new THREE.Vector3(...b.c)), t: [ou + ((a + 1) / 2) * b.s[f.u], ov + ((c + 1) / 2) * b.s[f.v]] }; });
      const N = n.clone().applyEuler(e), ok = q[1].p.clone().sub(q[0].p).cross(q[2].p.clone().sub(q[0].p)).dot(N) > 0;
      for (const i of ok ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(q[i].p.x, q[i].p.y, q[i].p.z); nrm.push(N.x, N.y, N.z); uv.push(q[i].t[0], q[i].t[1]); col.push(k, k, k); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
};
const FALLBACK: Record<Stone, string> = { stone: "#7d7d7d", andesite: "#888889", cobblestone: "#7a7a7a", mossy_cobblestone: "#6d765e", stone_bricks: "#7a797a", cracked_stone_bricks: "#767576", deepslate_bricks: "#464647", moss_block: "#596d2d", snow: "#f4fbfb" };

type Rig = { root: THREE.Group; parts: Map<string, THREE.Group>; glow: THREE.MeshBasicMaterial; eye: THREE.MeshBasicMaterial; crack: THREE.MeshBasicMaterial; cracks: { g: THREE.BufferGeometry; n: number }[]; snow: THREE.Mesh[]; bands: THREE.Group[]; stuck: THREE.Group[] };
const buildGiant = (s: GiantSpec, tex: Record<string, THREE.Texture>): Rig => {
  const R = rnd((s.seed ?? 7) + 100), basic = () => new THREE.MeshBasicMaterial({ fog: true });
  const glow = basic(), eye = basic(), crack = basic(), mats = new Map<string, THREE.Material>();
  const matOf = (t: Stone) => {
    let m = mats.get(t);
    if (!m) {
      const src = tex[`block/${t}`];
      if (src) { const c = src.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.needsUpdate = true; m = new THREE.MeshLambertMaterial({ map: c, vertexColors: true }); }
      else m = new THREE.MeshLambertMaterial({ color: FALLBACK[t] ?? "#a02722", vertexColors: true });
      mats.set(t, m);
    }
    return m;
  };
  const root = new THREE.Group(), parts = new Map<string, THREE.Group>(), cracks: Rig["cracks"] = [], snow: THREE.Mesh[] = [];
  const moss = s.moss ?? 1;
  for (const d of defs(s.seed ?? 7)) {
    const g = new THREE.Group(); g.position.set(...d.at); g.rotation.order = "ZXY";
    const put = (list: GBox[], isSnow = false) => {
      const by = new Map<string, GBox[]>();
      for (const b of list) by.set(b.t, [...(by.get(b.t) ?? []), b]);
      for (const [t, bs] of by) {
        const lit = t === "glow" || t === "eye" || t === "crack", geo = geometry(bs, R), mesh = new THREE.Mesh(geo, t === "glow" ? glow : t === "eye" ? eye : t === "crack" ? crack : matOf(t as Stone));
        mesh.castShadow = mesh.receiveShadow = !lit;
        if (t === "crack") cracks.push({ g: geo, n: bs.length });
        if (isSnow) snow.push(mesh);
        g.add(mesh);
      }
    };
    put(d.boxes); put(d.moss.filter((_, i) => (i + 0.5) / Math.max(1, d.moss.length) < moss)); put(d.snow, true);
    (d.parent ? parts.get(d.parent)! : root).add(g); parts.set(d.name, g);
  }
  // a band: a ring of four strips round the finger, a knot and two loose ends
  const bands = (s.band ?? []).map((b) => {
    const g = new THREE.Group(), k = 0.62, h = 0.26, y = -0.3, m = matOf((b.block ?? "red_wool") as Stone);
    const strip = (c: V3, z: V3, r?: V3) => { const o = new THREE.Mesh(geometry([{ t: "stone", c, s: z, r }], R), m); o.castShadow = o.receiveShadow = true; g.add(o); };
    strip([0, y, k / 2], [k + 0.08, h, 0.08]); strip([0, y, -k / 2], [k + 0.08, h, 0.08]); strip([k / 2, y, 0], [0.08, h, k]); strip([-k / 2, y, 0], [0.08, h, k]);
    strip([0.05, y, k / 2 + 0.09], [0.2, 0.2, 0.14]); strip([-0.1, y - 0.32, k / 2 + 0.09], [0.16, 0.6, 0.05], [0, 0, -0.35]); strip([0.17, y - 0.28, k / 2 + 0.1], [0.16, 0.5, 0.05], [0, 0, 0.4]);
    parts.get(`${b.hand}_g${b.finger}`)!.add(g);
    return g;
  });
  for (const w of s.wound ?? []) {
    const z = 0.218, bar = (x: number, y: number, l: number, a: number, k: number): GBox => ({ t: "crack", c: [x, y, z], s: [k, l, 0.05], r: [0, 0, a] });
    const o = new THREE.Mesh(geometry([bar(0.02, -0.06, 0.14, 0.45, 0.035), bar(-0.01, -0.18, 0.15, -0.6, 0.05), bar(0.02, -0.3, 0.16, 0.7, 0.065), bar(0.02, -0.43, 0.16, -0.65, 0.06), bar(-0.01, -0.56, 0.16, 0.55, 0.045), bar(0.03, -0.69, 0.14, -0.5, 0.03), bar(0.13, -0.25, 0.14, 1.15, 0.03), bar(-0.11, -0.4, 0.14, -1.2, 0.03), bar(0.14, -0.5, 0.12, -1.0, 0.025)], R), new THREE.MeshBasicMaterial({ color: "#0b0c0e" }));
    parts.get(`${w.hand}_g${w.finger}`)!.add(o);
  }
  // arrows in the stone: a third of the shaft is in it, the feathers stand out
  const wood = new THREE.MeshLambertMaterial({ color: "#6b4a2c" }), plume = new THREE.MeshLambertMaterial({ color: "#e8e4da" });
  const stuck = (s.stuck ?? []).map((a) => {
    const g = new THREE.Group(), shaft = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.8), wood); shaft.position.z = -0.28; g.add(shaft);
    for (const r of [0, Math.PI / 2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.02, 0.2), plume); p.position.z = -0.6; p.rotation.z = r; g.add(p); }
    g.traverse((o) => { o.castShadow = true; });
    g.position.set(...a.at); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...a.dir).normalize());
    parts.get(a.part)!.add(g);
    return g;
  });
  return { root, parts, glow, eye, crack, cracks, snow, bands, stuck };
};

const DARK = new THREE.Color("#3d4648");
const Giant: React.FC<{ s: GiantSpec; tex: Record<string, THREE.Texture>; f: number }> = ({ s, tex, f }) => {
  const rig = useMemo(() => buildGiant(s, tex), [s.id, s.seed, s.moss, tex, s.band, s.stuck, s.wound]); // eslint-disable-line react-hooks/exhaustive-deps
  const { at, facing, pose: p } = giantAt(s, f), P = (n: string) => rig.parts.get(n)!;
  const set = (n: string, r: V3) => P(n).rotation.set(r[0] * RAD, r[1] * RAD, r[2] * RAD, "ZXY");
  P("pelvis").position.y = p.hip; set("pelvis", p.body); set("torso", p.waist); set("head", p.head);
  for (const [q, k] of [["r", -1], ["l", 1]] as const) {
    const c = q === "r" ? p.r_curl : p.l_curl, own = q === "r" ? p.r_fingers : p.l_fingers;
    set(`${q}_arm`, q === "r" ? p.r_arm : p.l_arm); set(`${q}_fore`, [q === "r" ? p.r_elbow : p.l_elbow, 0, 0]); set(`${q}_hand`, q === "r" ? p.r_wrist : p.l_wrist);
    set(`${q}_leg`, q === "r" ? p.r_leg : p.l_leg); set(`${q}_shin`, [q === "r" ? p.r_knee : p.l_knee, 0, 0]);
    FING.forEach((_, i) => { const e = clamp01(c * 1.08 - 0.03 * i + own[i]); set(`${q}_f${i}`, [-82 * e - 6, 0, (i - 1.5) * k * 3 * (1 - e)]); set(`${q}_g${i}`, [-88 * e - 5, 0, 0]); });
    set(`${q}_t0`, [-62 * c - 12, 0, k * (42 - 58 * c)]); set(`${q}_t1`, [-42 * c - 4, 0, -k * 30 * c]);
  }
  rig.bands.forEach((m, i) => { m.visible = f >= (s.band![i].f ?? -1e9); });
  rig.stuck.forEach((m, i) => { const a = s.stuck![i]; m.visible = f >= (a.f ?? -1e9) && f < (a.f1 ?? 1e9); });
  for (const [n, f0] of Object.entries(s.gone ?? {})) P(n).visible = f < f0!;
  const tint = new THREE.Color(s.color ?? "#64e0ff"), burn = (m: THREE.MeshBasicMaterial, k: number, hot: number) => m.color.copy(DARK).lerp(tint, clamp01(k * 1.4)).multiplyScalar(1 + hot * Math.max(0, k));
  const flick = 0.95 + 0.05 * Math.sin(f * 0.31), ek = keyed(s.eyes, f, 0) * flick, rk = keyed(s.runes ?? s.eyes, f, 0) * flick;
  burn(rig.eye, ek, 1.6); burn(rig.glow, rk, 0.8); burn(rig.crack, keyed(s.crackGlow, f, rk), 0.6);
  if (keyed(s.crackGlow, f, rk) < 0.05) rig.crack.color.set("#23272a");
  const ck = keyed(s.crack, f, 0), sn = keyed(s.snow, f, 0);
  for (const c of rig.cracks) c.g.setDrawRange(0, Math.round(c.n * ck) * 36);
  for (const m of rig.snow) m.visible = sn > 0.02;
  if (sn > 0.02) for (const m of rig.snow) m.scale.y = 1;
  const kS = s.scale ?? 1;
  return (
    <group position={at} rotation={[0, -facing * RAD, 0]} scale={kS}>
      <primitive object={rig.root} />
      {(s.light ?? 1) > 0 && ek > 0.02 && <pointLight position={[0, p.hip + 5.6, 3.4]} color={tint} intensity={5 * ek * (s.light ?? 1)} distance={16} decay={1.5} />}
    </group>
  );
};

/** every giant of the shot */
export const Giants: React.FC<{ list?: GiantSpec[]; tex: Record<string, THREE.Texture> }> = ({ list, tex }) => {
  const f = useMcFrame();
  return list?.length ? <>{list.map((s) => <Giant key={s.id} s={s} tex={tex} f={f} />)}</> : null;
};
