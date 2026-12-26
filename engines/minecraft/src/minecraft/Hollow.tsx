// The Hollow (direction.json `hollow`): a people of black glass from another sky, built from tapered boxes, no textures.
//   stalker  three blocks tall, thin, arms below its knees, no face: the head parts down the middle and burns inside
//   crawler  a four-legged hunter that runs on floors, walls and ceilings (`up`)
//   umbra    their queen: five blocks, four arms, a crown of floating splinters, a flat red blade
//   oni      (not one of them) an old swordsman come back as a six-block demon in the great armour of a samurai lord (oni3d.ts): four swords, broken chains
//   dot      (not one of them) a small copper robot whose one eye is a lamp
// Their glass drinks light: `charge` keys make the veins under it burn, past 1 they turn white, and `burst` breaks the body
// into splinters. All of them have a hole through the chest with a thin ring of light in it.
//
// Feet: every foot is planted at a place on the ground and stays there until its next step (two-bone legs reach for it),
// the steps are counted from the distance walked, so nobody can slide. Pure functions of the frame; angles in degrees.
// Each kind stands on y 0 of its own space, +z = the way it faces, its right side at -x.
import React, { useMemo } from "react";
import * as THREE from "three";
import { EASE, type EaseName } from "./direction";
import { useMcFrame } from "./mcTime";
import { oni } from "./oni3d";

type V3 = [number, number, number];
export type HollowKind = "stalker" | "crawler" | "umbra" | "oni" | "dot";
/** what a key leaves out keeps its last value. Joints: x < 0 lifts a limb to the front, z spreads it, y twists it */
export type HollowPose = {
  /** 0..1 how low it goes */ crouch?: number; /** the body's lean ahead / turn / tilt */ body?: V3; waist?: V3; head?: V3;
  /** 0..1 the head parts (oni: 0 its mask is whole, 1 a shard of it stays, 2 it is gone) */ open?: number;
  r_arm?: V3; l_arm?: V3; r_elbow?: number; l_elbow?: number; r_hand?: V3; l_hand?: V3;
  /** umbra's lower pair */ r2_arm?: V3; l2_arm?: V3; r2_elbow?: number; l2_elbow?: number; r2_hand?: V3; l2_hand?: V3;
  /** 0 = claws spread wide, 1 = closed */ claw?: number;
  /** the oni: how wide it opens its mouth, 0..1 */ jaw?: number;
  /** its feet: half their distance, how far the left one stands ahead */ stance?: V3; /** the wind in its hair and cloak: to its left, back */ wind?: V3;
  /** its four hands (right, left, and the pair behind): where each is, blocks from between the feet at scale 1 (+x = its left, +z = ahead), and the way its sword points */
  r_at?: V3; r_dir?: V3; l_at?: V3; l_dir?: V3; r2_at?: V3; r2_dir?: V3; l2_at?: V3; l2_dir?: V3;
  /** 0..1: off the ground, legs drawn up (a leap, a fall) */ air?: number;
};
export type HollowKey = { f: number; at?: V3; facing?: number; /** the surface it stands on: [0,1,0] floor (default), [0,-1,0] ceiling */ up?: V3; pose?: HollowPose; ease?: EaseName };
export type HollowSpec = {
  id: string; kind: HollowKind; keys: HollowKey[]; scale?: number; seed?: number;
  /** [frame, 0..1.5] keys: how much light its glass has drunk */ charge?: [number, number][]; /** the light's colour */ color?: string;
  /** a blow with the claws (or umbra's blade): lifts before `f`, lands on `f` */ strikes?: { f: number; arm?: "r" | "l" | "both"; /** 0..1: how far down it gets when something stops it (a sword held up) */ stop?: number }[];
  /** it breaks into splinters here */ burst?: number; /** ... which come to rest at this height (default: the lowest its feet have been) */ floor?: number;
  /** seen only between these frames */ f0?: number; f1?: number;
  /** it is still on its way at the last key (the shot cuts there): it does not slow down before the cut */ on?: boolean;
  /** [frame, 0..1] keys: dot's lamp */ lamp?: [number, number][];
  /** umbra's blade: [frame, 0..1] keys, how far it is drawn (default 1) */ blade?: [number, number][];
  /** the light along its edges (default: a cold blue); 0..1 how much */ rim?: string; rimK?: number;
};

/** the big ones with four arms: they share one skeleton and one way of moving */
const queenly = (k: HollowKind) => k === "umbra" || k === "oni";
const SIZE = (s: { kind: HollowKind; scale?: number }) => s.scale ?? (s.kind === "umbra" ? 1.62 : s.kind === "oni" ? 1.95 : 1);
const LIGHT = (s: { kind: HollowKind; color?: string }) => s.color ?? (queenly(s.kind) ? "#ff3a30" : "#dfe9ff");
const RAD = Math.PI / 180;
const c01 = (v: number) => Math.max(0, Math.min(1, v));
const sm = (t: number) => { const u = c01(t); return u * u * (3 - 2 * u); };
const rnd = (a: number, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
/** a glance: looks somewhere, holds, then turns to the next place over 5 frames; never a jump. -1..1 */
const glance = (f: number, seed: number, k: number, every = 21) => {
  const x = f / every + seed * 0.37 + k * 0.31, i = Math.floor(x), u = sm(((x - i) * every) / 5), at = (n: number) => 2 * rnd(n + seed * 7.1, k) - 1;
  return at(i - 1) + (at(i) - at(i - 1)) * u;
};
const keyed = (ks: [number, number][] | undefined, f: number, d: number) => {
  if (!ks?.length) return d;
  if (f <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (f <= ks[i][0]) { const [a, b] = [ks[i - 1], ks[i]]; return a[1] + (b[1] - a[1]) * sm((f - a[0]) / Math.max(1e-6, b[0] - a[0])); }
  return ks[ks.length - 1][1];
};

// ------------------------------------------------------------------ boxes
type Mat = "glass" | "metal" | "cloth" | "glow" | "inner" | "blade" | "lamp";
export type OniMat = "metal" | "cloth";
/** c centre, s size, r turn (rad, xyz), t / T = the lower / upper end's x and z size as a share (0 = a point) */
export type HBox = { m: Mat; c: V3; s: V3; r?: V3; t?: [number, number]; T?: [number, number]; col?: string; /** the side (-1..1 of x) that stays straight when it narrows */ ax?: number; /** ... and of z */ az?: number; /** the +z end's x and y size as a share (a point that runs forward) */ tz?: [number, number] };
type Def = { name: string; parent: string | null; at?: V3; boxes: HBox[] };
const G = (c: V3, s: V3, o: Partial<HBox> = {}): HBox => ({ m: "glass", c, s, ...o });
/** a splinter: a box that runs to a point upward (up) or downward */
const spike = (c: V3, s: V3, r: V3, up = true, m: Mat = "glass"): HBox => ({ m, c, s, r, [up ? "T" : "t"]: [0.06, 0.14] });
const two = (f: (k: 1 | -1) => HBox[]): HBox[] => [...f(1), ...f(-1)];

/** the upright ones. q = umbra */
const upright = (q: boolean): Def[] => {
  const out: Def[] = [], w = q ? 1.38 : 1.18;                                        // broader, not only bigger
  const add = (name: string, parent: string | null, at: V3, boxes: HBox[]) => out.push({ name, parent, at, boxes });
  add("pelvis", null, [0, 0, 0], [
    G([0, 0, 0], [0.26 * w, 0.24, 0.24]), ...two((k) => [G([k * 0.15 * w, 0.06, 0.02], [0.1, 0.34, 0.3], { r: [0.1, 0, -k * 0.28], T: [0.5, 0.7] }), spike([k * 0.13 * w, -0.22, 0.13], [0.11, 0.42, 0.05], [0.18, 0, k * 0.1], false)]),
    spike([0, -0.16, -0.2], [0.1, 0.5, 0.08], [0.5, 0, 0], false),
  ]);
  add("waist", "pelvis", [0, 0.1, 0], [
    ...[0, 1, 2].map((i): HBox => G([0, 0.08 + i * 0.15, -0.02 + i * 0.01], [(0.16 + 0.035 * i) * w, 0.12, 0.16 + 0.02 * i], { T: [1.18, 1.1] })),
    ...[0, 1, 2].map((i) => spike([0, 0.12 + i * 0.16, -0.16], [0.05, 0.22, 0.07], [-1.0, 0, 0])),
    ...two((k) => [G([k * 0.13 * w, 0.24, 0.05], [0.04, 0.42, 0.06], { r: [0.1, 0, -k * 0.22] })]),
  ]);
  add("chest", "waist", [0, 0.5, 0], [
    // a frame round the hole
    ...two((k) => [
      G([k * 0.27 * w, 0.32, 0], [0.17 * w, 0.66, 0.36], { t: [0.6, 0.7], T: [1.05, 0.9] }), G([k * 0.2 * w, 0.34, 0.17], [0.12 * w, 0.56, 0.1], { r: [0, k * 0.35, k * 0.1], t: [0.5, 1] }),
      ...[0, 1, 2, 3].map((i): HBox => G([k * (0.33 - 0.02 * (3 - i)) * w, 0.06 + 0.145 * i, 0.09], [0.05, 0.055, 0.34], { r: [0.1, k * 0.42, 0], T: [0.8, 1] })),
      // shards on the shoulders, longest at the back
      spike([k * 0.36 * w, 0.8, -0.05], [0.11, 0.46, 0.15], [-0.35, 0, -k * 0.42]), spike([k * 0.24 * w, 0.84, -0.14], [0.09, 0.42, 0.12], [-0.6, 0, -k * 0.2]), spike([k * 0.45 * w, 0.72, 0.02], [0.08, 0.34, 0.12], [-0.15, 0, -k * 0.8]),
      spike([k * 0.3 * w, 0.02, 0.19], [0.05, 0.34, 0.05], [0.1, 0, k * 0.12], false), spike([k * 0.2 * w, -0.02, 0.21], [0.045, 0.26, 0.045], [0.12, 0, k * 0.05], false),
      ...(q ? [G([k * 0.42 * w, 0.74, 0.02], [0.34, 0.1, 0.46], { r: [0, 0, -k * 0.35] }), spike([k * 0.62 * w, 0.95, -0.04], [0.13, 0.86, 0.2], [-0.2, 0, -k * 0.62]), spike([k * 0.5 * w, 1.0, -0.14], [0.11, 0.8, 0.16], [-0.42, 0, -k * 0.34])] : []),
    ]),
    G([0, 0.62, 0], [0.62 * w, 0.17, 0.34], { T: [0.8, 0.8] }), G([0, 0.02, 0], [0.34 * w, 0.13, 0.26], { T: [1.15, 1.1] }),
    ...[0, 1, 2, 3].map((i) => spike([0, 0.1 + 0.18 * i, -0.24], [0.06, 0.3 + 0.07 * i, 0.09], [-1.05, 0, 0])),
  ]);
  add("neck", "chest", [0, 0.7, 0.03], [G([0, 0.12, 0], [0.13 * w, 0.3, 0.13]), ...[0, 1].map((i) => spike([0, 0.08 + i * 0.13, -0.09], [0.04, 0.16, 0.05], [-1, 0, 0])), ...two((k) => [G([k * 0.07 * w, 0.1, 0.05], [0.03, 0.3, 0.04], { r: [0, 0, k * 0.12] })])]);
  add("head", "neck", [0, 0.26, 0.02], [
    G([0, 0.16, -0.1], [0.25, 0.46, 0.2], { t: [0.5, 0.6], T: [0.7, 0.6] }),
    // splinters swept back from the skull
    ...two((k) => [spike([k * 0.08, 0.42, -0.2], [0.07, 0.42, 0.12], [-0.85, 0, -k * 0.12]), spike([k * 0.13, 0.27, -0.22], [0.06, 0.34, 0.1], [-1.15, 0, -k * 0.35])]), spike([0, 0.48, -0.14], [0.06, 0.4, 0.13], [-0.62, 0, 0]),
  ]);
  // what burns inside: a sheaf of splinters, the longest in the middle
  add("core", "head", [0, 0.14, 0.0], [-3, -2, -1, 0, 1, 2, 3].flatMap((i): HBox[] => { const h = 0.27 - 0.045 * Math.abs(i), o = { m: "inner" as const, r: [0, 0, -i * 0.13] as V3 }; return [{ ...o, c: [i * 0.027, h / 2, 0.02 * (3 - Math.abs(i))], s: [0.024, h, 0.03], T: [0.05, 0.3] }, { ...o, c: [i * 0.027, -h / 2, 0.02 * (3 - Math.abs(i))], s: [0.024, h, 0.03], t: [0.05, 0.3] }]; }));
  for (const [n, k] of [["face_r", -1], ["face_l", 1]] as const) add(n, "head", [k * 0.15, 0, -0.04], [
    // one half of the blank face, hinged at the temple: a long smooth drop of glass, straight only along the seam; teeth stand behind it
    G([-k * 0.074, 0.3, 0.13], [0.15, 0.3, 0.24], { ax: -k, az: -1, t: [1, 1], T: [0.5, 0.42] }), G([-k * 0.074, 0.02, 0.13], [0.15, 0.27, 0.24], { ax: -k, az: 1, t: [0.62, 0.66], T: [1, 1] }), G([-k * 0.09, -0.21, 0.16], [0.118, 0.2, 0.17], { ax: -1 * k, az: 1, t: [0.12, 0.3], T: [0.79, 0.94] }),
    G([k * 0.0, 0.16, 0.02], [0.05, 0.44, 0.22], { t: [0.4, 0.5], T: [0.5, 0.5] }), spike([k * 0.03, -0.12, 0.05], [0.05, 0.4, 0.09], [0.15, 0, k * 0.1], false),
    ...[0, 1, 2, 3, 4, 5, 6].map((i): HBox => ({ m: "glass", c: [-k * 0.085, -0.16 + i * 0.082, 0.07 + 0.016 * Math.min(i, 6 - i)], s: [0.03, 0.12, 0.034], r: [0, 0, k * (Math.PI / 2 + 0.25 - 0.08 * i)], T: [0.05, 0.05] })),
  ]);
  const armOf = (n: string, k: 1 | -1, at: V3, z: number) => {
    add(`${n}_arm`, "chest", at, [G([0, -0.02, 0], [0.21, 0.24, 0.24], { t: [0.7, 0.8] }), G([0, -0.38, 0], [0.13 * w, 0.74, 0.15], { t: [0.62, 0.66] }), G([k * 0.05, -0.26, 0], [0.06, 0.42, 0.19], { t: [0.3, 0.6] }), spike([k * 0.09, 0.1, -0.07], [0.08, 0.4, 0.13], [-0.7, 0, -k * 0.7]), spike([0, -0.5, -0.12], [0.04, 0.34, 0.07], [-0.5, 0, 0])]);
    add(`${n}_fore`, `${n}_arm`, [0, -0.74, 0], [G([0, -0.42, 0], [0.14 * w, 0.86, 0.17], { t: [0.5, 0.55], T: [0.9, 0.9] }), spike([0, 0.12, -0.12], [0.06, 0.42, 0.09], [-0.42, 0, 0]), G([k * 0.03, -0.36, -0.1], [0.035, 0.62, 0.14], { t: [1, 0.2], T: [1, 0.3] }), ...[0, 1, 2].map((i) => spike([k * 0.02, -0.22 - i * 0.2, -0.17], [0.03, 0.3 + 0.08 * i, 0.05], [-0.9, 0, 0]))]);
    add(`${n}_hand`, `${n}_fore`, [0, -0.86, 0], [G([0, -0.07, 0], [0.15, 0.18, 0.08], { T: [0.6, 1] })]);
    for (let i = 0; i < 4; i++) add(`${n}_c${i}`, `${n}_hand`, [(i - 1.5) * 0.048, -0.14, i === 0 || i === 3 ? 0 : 0.015], [G([0, -0.13, 0], [0.036, 0.27, 0.042]), spike([0, -0.38, 0.03], [0.034, 0.3, 0.044], [-0.22, 0, 0], false)]);
    void z;
  };
  armOf("r", -1, [-0.42 * w, 0.6, 0], 0); armOf("l", 1, [0.42 * w, 0.6, 0], 0);
  if (q) { armOf("r2", -1, [-0.36 * w, 0.26, 0.02], 0); armOf("l2", 1, [0.36 * w, 0.26, 0.02], 0); }
  for (const [n, k] of [["r", -1], ["l", 1]] as const) {
    add(`${n}_thigh`, null, [0, 0, 0], [G([0, -0.34, 0], [0.18 * w, 0.72, 0.24], { t: [0.6, 0.55] }), G([k * 0.05, -0.28, 0.06], [0.07, 0.5, 0.18], { t: [0.4, 0.5] })]);
    add(`${n}_shin`, null, [0, 0, 0], [G([0, -0.33, 0], [0.12 * w, 0.7, 0.15], { t: [0.6, 0.6] }), spike([0, 0.08, 0.08], [0.09, 0.36, 0.08], [0.2, 0, 0]), G([0, -0.3, -0.07], [0.04, 0.5, 0.1], { t: [1, 0.3], T: [1, 0.3] })]);
    add(`${n}_foot`, null, [0, 0, 0], [G([0, -0.2, 0], [0.1 * w, 0.42, 0.11], { t: [0.9, 0.7] }), spike([0, 0.12, -0.05], [0.05, 0.26, 0.07], [-0.3, 0, 0])]);
    add(`${n}_toes`, null, [0, 0, 0], [G([0, 0.05, 0.02], [0.15 * w, 0.09, 0.16]), ...[-1, 0, 1].map((i): HBox => spike([i * 0.055 * w, 0.035, 0.2], [0.045, 0.3, 0.055], [Math.PI / 2 + 0.12, 0, -i * 0.2]))]);
  }
  if (q) {
    // nine splinters float round her head, a coat of long ones hangs from her hips; the blade in her upper right hand
    add("crown", "head", [0, 0.36, -0.06], Array.from({ length: 9 }, (_, i): HBox => { const a = (i / 9) * 2 * Math.PI, h = 0.34 + 0.24 * rnd(i, 3) + (Math.cos(a) < -0.3 ? 0.2 : 0); return { m: "glass", c: [Math.sin(a) * 0.36, 0.14 + h * 0.3, Math.cos(a) * 0.36], s: [0.085, h, 0.05], r: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3], T: [0.05, 0.3], t: [0.3, 0.4] }; }));
    for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * 2 * Math.PI, L = 0.75 + 0.45 * rnd(i, 8) + (Math.cos(a) < 0 ? 0.25 : 0); add(`coat${i}`, "pelvis", [Math.sin(a) * 0.24, 0.02, Math.cos(a) * 0.17], [G([0, -L / 2, 0], [0.15, L, 0.035], { r: [0, a, 0], t: [0.12, 0.5] })]); }
    add("blade", "r_hand", [0, -0.12, 0.02], [
      G([0, 0, 0], [0.07, 0.07, 0.5]), G([0, 0, 0.3], [0.13, 0.34, 0.09], { T: [0.3, 0.6], t: [0.3, 0.6] }),
      // a flat blade of light with a torn edge, white-hot along its middle
      { m: "blade", c: [0, 0, 1.25], s: [0.15, 1.9, 0.028], r: [Math.PI / 2, 0, 0], T: [0.7, 1] }, { m: "blade", c: [0, 0, 2.5], s: [0.105, 0.66, 0.026], r: [Math.PI / 2, 0, 0], T: [0.02, 1] },
      ...[0, 1, 2, 3, 4, 5].map((i): HBox => ({ m: "blade", c: [(i % 2 ? 1 : -1) * (0.075 - 0.004 * i), 0, 0.5 + i * 0.33], s: [0.07, 0.34, 0.024], r: [Math.PI / 2, 0, (i % 2 ? -1 : 1) * 0.2], T: [0.05, 1] })),
      { m: "inner", c: [0, 0, 1.45], s: [0.05, 2.2, 0.04], r: [Math.PI / 2, 0, 0], T: [0.3, 1] },
    ]);
  }
  return out;
};

const crawler = (): Def[] => {
  const out: Def[] = [], add = (name: string, parent: string | null, at: V3, boxes: HBox[]) => out.push({ name, parent, at, boxes });
  add("pelvis", null, [0, 0, 0], [
    G([0, 0.02, -0.42], [0.4, 0.34, 0.56], { t: [0.6, 0.8], T: [0.7, 0.8] }), G([0, 0.03, 0.02], [0.3, 0.24, 0.56], { T: [0.7, 1] }),
    ...[0, 1, 2, 3, 4, 5].map((i) => spike([0, 0.2, 0.42 - i * 0.2], [0.09, 0.62 - 0.07 * Math.abs(i - 1.5), 0.17], [-0.55 - 0.05 * i, 0, 0])),
    ...two((k) => [...[0, 1, 2].map((i): HBox => G([k * 0.15, -0.03, 0.16 - i * 0.18], [0.04, 0.24, 0.07], { r: [0, 0, k * 0.4], t: [0.4, 0.6] }))]),
  ]);
  add("chest", "pelvis", [0, 0.03, 0.42], [
    ...two((k) => [G([k * 0.21, 0.02, 0.05], [0.15, 0.36, 0.46], { t: [0.6, 0.7] }), spike([k * 0.24, 0.24, -0.06], [0.1, 0.44, 0.14], [-0.6, 0, -k * 0.5]), spike([k * 0.13, 0.3, -0.04], [0.09, 0.4, 0.12], [-0.8, 0, -k * 0.2])]),
    G([0, 0.2, 0.04], [0.44, 0.13, 0.42], { T: [0.7, 0.8] }), G([0, -0.17, 0.06], [0.34, 0.09, 0.34]),
  ]);
  add("neck", "chest", [0, 0.12, 0.26], [G([0, 0, 0.14], [0.2, 0.22, 0.36]), spike([0, 0.14, 0.1], [0.06, 0.4, 0.12], [-0.9, 0, 0])]);
  add("head", "neck", [0, 0.02, 0.3], [G([0, 0.05, 0], [0.24, 0.22, 0.26], { T: [0.7, 0.7] }), ...two((k) => [spike([k * 0.1, 0.15, -0.14], [0.06, 0.42, 0.1], [-1.2, 0, -k * 0.3])]), spike([0, 0.18, -0.12], [0.06, 0.46, 0.12], [-1.05, 0, 0])]);
  add("core", "head", [0, 0.03, 0.1], [-2, -1, 0, 1, 2].flatMap((i) => [-1, 0, 1].map((j): HBox => ({ m: "inner", c: [i * 0.03, j * 0.045, 0.2 - 0.03 * (Math.abs(i) + Math.abs(j))], s: [0.022, 0.42 - 0.07 * (Math.abs(i) + Math.abs(j)), 0.022], r: [Math.PI / 2 + j * 0.16, 0, -i * 0.14], T: [0.05, 0.05] }))));
  for (const [n, k] of [["face_r", -1], ["face_l", 1]] as const) add(n, "head", [k * 0.15, 0, 0.06], [
    // the jaws open sideways: each half a long smooth wedge (its length lies along z)
    { m: "glass", c: [-k * 0.074, 0.03, 0.2], s: [0.15, 0.42, 0.3], r: [Math.PI / 2, 0, 0], ax: -k, T: [0.86, 0.8], t: [1, 1] }, { m: "glass", c: [-k * 0.083, 0.0, 0.56], s: [0.13, 0.32, 0.24], r: [Math.PI / 2, 0, 0], ax: -k, T: [0.14, 0.3], t: [1, 1] },
    spike([k * 0.03, 0.12, 0.0], [0.05, 0.42, 0.1], [-1.1, 0, -k * 0.3]),
    ...[0, 1, 2, 3, 4].map((i): HBox => ({ m: "glass", c: [-k * 0.09, 0.02, 0.12 + i * 0.105], s: [0.032, 0.13, 0.036], r: [0, 0, k * (Math.PI / 2 + (i % 2 ? 0.35 : -0.3))], T: [0.05, 0.05] })),
  ]);
  for (let i = 0; i < 5; i++) add(`tail${i}`, i ? `tail${i - 1}` : "pelvis", i ? [0, 0, -0.24] : [0, 0.04, -0.62], [G([0, 0, -0.12], [0.15 - 0.022 * i, 0.13 - 0.018 * i, 0.27]), spike([0, 0.09, -0.12], [0.04, 0.2, 0.07], [-0.9, 0, 0]), ...(i === 4 ? [spike([0, 0, -0.42], [0.09, 0.5, 0.05], [-Math.PI / 2, 0, 0])] : [])]);
  for (const n of ["fr", "fl", "br", "bl"]) {
    add(`${n}_thigh`, null, [0, 0, 0], [G([0, -0.3, 0], [0.13, 0.64, 0.18], { t: [0.65, 0.6] }), spike([0, -0.5, 0.06], [0.06, 0.4, 0.08], [2.7, 0, 0])]);
    add(`${n}_shin`, null, [0, 0, 0], [G([0, -0.3, 0], [0.1, 0.62, 0.13], { t: [0.5, 0.5] }), spike([0, -0.66, 0], [0.055, 0.3, 0.07], [0, 0, 0], false)]);
  }
  return out;
};

const COP = "#c9783f", COP2 = "#8c4c28", DARK = "#2b2f38", STEELY = "#8f9bab", PAT = "#5f9d8b";
const dot = (): Def[] => {
  const M = (c: V3, s: V3, col: string, o: Partial<HBox> = {}): HBox => ({ m: "metal", c, s, col, ...o });
  const out: Def[] = [], add = (name: string, parent: string | null, at: V3, boxes: HBox[]) => out.push({ name, parent, at, boxes });
  add("pelvis", null, [0, 0, 0], [
    M([0, 0.13, 0], [0.36, 0.26, 0.32], COP), M([0, 0.0, 0], [0.3, 0.06, 0.27], COP2), M([0, 0.2, 0], [0.38, 0.03, 0.34], COP2), M([0, 0.12, 0.165], [0.18, 0.13, 0.02], DARK), ...[-1, 0, 1].map((i) => M([i * 0.05, 0.12, 0.178], [0.025, 0.09, 0.01], STEELY)),
    ...two((k) => [M([k * 0.185, 0.07, 0.1], [0.012, 0.03, 0.03], "#e8c89a"), M([k * 0.12, 0.05, -0.17], [0.07, 0.17, 0.05], STEELY)]), M([0.1, 0.24, 0.168], [0.09, 0.05, 0.012], PAT), M([-0.15, 0.03, 0.166], [0.06, 0.05, 0.01], PAT),
  ]);
  add("head", "pelvis", [0, 0.28, 0.01], [
    M([0, 0.18, 0], [0.42, 0.32, 0.36], COP), M([0, 0.36, 0], [0.34, 0.06, 0.3], COP), M([0, 0.02, 0], [0.34, 0.05, 0.3], COP2), M([0, 0.19, 0.19], [0.3, 0.27, 0.05], COP2),
    // the lamp: a dark ring and a glass
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): HBox => { const a = (i / 8) * 2 * Math.PI; return M([Math.sin(a) * 0.115, 0.19 + Math.cos(a) * 0.115, 0.235], [0.098, 0.034, 0.05], DARK, { r: [0, 0, -a] }); }),
    { m: "lamp", c: [0, 0.19, 0.222], s: [0.18, 0.18, 0.03] }, { m: "lamp", c: [0, 0.19, 0.226], s: [0.18, 0.18, 0.03], r: [0, 0, Math.PI / 4] },
    M([0, 0.32, 0.23], [0.3, 0.035, 0.1], COP2, { r: [0.25, 0, 0] }),
    ...two((k) => [M([k * 0.23, 0.18, 0], [0.05, 0.14, 0.14], STEELY), M([k * 0.262, 0.18, 0], [0.02, 0.07, 0.07], DARK)]),
    M([0.1, 0.47, -0.04], [0.018, 0.2, 0.018], STEELY), { m: "lamp", c: [0.1, 0.585, -0.04], s: [0.045, 0.045, 0.045] }, M([-0.13, 0.392, 0.08], [0.08, 0.012, 0.09], PAT),
  ]);
  for (const [n, k] of [["r", -1], ["l", 1]] as const) {
    add(`${n}_arm`, "pelvis", [k * 0.21, 0.2, 0], [M([k * 0.02, 0, 0], [0.07, 0.08, 0.08], DARK), M([k * 0.025, -0.09, 0], [0.045, 0.13, 0.05], STEELY)]);
    add(`${n}_fore`, `${n}_arm`, [k * 0.025, -0.15, 0], [M([0, -0.05, 0], [0.075, 0.12, 0.08], COP), ...two((j) => [M([j * 0.022, -0.14, 0], [0.02, 0.08, 0.045], DARK)])]);
    add(`${n}_thigh`, null, [0, 0, 0], [M([0, -0.06, 0], [0.06, 0.14, 0.06], STEELY)]);
    add(`${n}_shin`, null, [0, 0, 0], [M([0, -0.06, 0], [0.085, 0.13, 0.09], COP2)]);
    add(`${n}_toes`, null, [0, 0, 0], [M([0, 0.03, 0.03], [0.13, 0.06, 0.2], COP), M([0, 0.012, 0.03], [0.14, 0.024, 0.21], DARK)]);
  }
  return out;
};
const DEFS: Record<HollowKind, () => Def[]> = { stalker: () => upright(false), umbra: () => upright(true), crawler, dot, oni };

// ------------------------------------------------------------------ geometry + materials
const FACE: { n: V3; u: 0 | 1 | 2; v: 0 | 1 | 2 }[] = [{ n: [1, 0, 0], u: 2, v: 1 }, { n: [-1, 0, 0], u: 2, v: 1 }, { n: [0, 1, 0], u: 0, v: 2 }, { n: [0, -1, 0], u: 0, v: 2 }, { n: [0, 0, 1], u: 0, v: 1 }, { n: [0, 0, -1], u: 0, v: 1 }];
/** the boxes as one mesh; `edge` (u, v, w, h) = where on its face a point lies, in blocks (the shader draws the cut edges with it) */
export const boxGeometry = (boxes: HBox[]) => {
  const pos: number[] = [], nrm: number[] = [], edge: number[] = [], col: number[] = [], k = new THREE.Color();
  for (const b of boxes) {
    const e = new THREE.Euler(...(b.r ?? [0, 0, 0])), h = b.s.map((v) => v / 2);
    k.set(b.col ?? "#ffffff");
    for (const f of FACE) {
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => {
        const p = [f.n[0] * h[0], f.n[1] * h[1], f.n[2] * h[2]]; p[f.u] += a * h[f.u]; p[f.v] += c * h[f.v];
        if (b.tz && p[2] > 0) { p[0] *= b.tz[0]; p[1] = h[1] + (p[1] - h[1]) * b.tz[1]; }
        const end = p[1] < 0 ? b.t : b.T; if (end) { const X = (b.ax ?? 0) * h[0], Z = (b.az ?? 0) * h[2]; p[0] = X + (p[0] - X) * end[0]; p[2] = Z + (p[2] - Z) * end[1]; }
        return { p: new THREE.Vector3(...(p as V3)).applyEuler(e).add(new THREE.Vector3(...b.c)), t: [((a + 1) / 2) * b.s[f.u], ((c + 1) / 2) * b.s[f.v], b.s[f.u], b.s[f.v]] };
      });
      const out = new THREE.Vector3(...f.n).applyEuler(e), N = q[2].p.clone().sub(q[0].p).cross(q[3].p.clone().sub(q[1].p));
      if (N.lengthSq() < 1e-12) N.copy(out); else N.normalize();
      const ok = N.dot(out) > 0; if (!ok) N.negate();
      for (const i of ok ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(q[i].p.x, q[i].p.y, q[i].p.z); nrm.push(N.x, N.y, N.z); edge.push(...q[i].t); col.push(k.r, k.g, k.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("edge", new THREE.Float32BufferAttribute(edge, 4)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
};
export type GlassU = { uCharge: { value: number }; uCol: { value: THREE.Color }; uRim: { value: THREE.Color }; uSeed: { value: number } };
/** black glass: bright cut edges, a light round its outline, and veins that burn with the light it has drunk */
export const glassMat = (o: { rim?: string; rimK?: number; color?: string; seed?: number; body?: string; vein?: number; /** width of the bright cut edges, blocks */ edge?: number; fog?: boolean; /** the pattern sits on the attribute `obj`, not on the place: pieces that move keep their own */ own?: boolean } = {}) => {
  const u: GlassU = { uCharge: { value: 0 }, uCol: { value: new THREE.Color(o.color ?? "#dfe9ff") }, uRim: { value: new THREE.Color(o.rim ?? "#7f9cff").multiplyScalar(o.rimK ?? 1) }, uSeed: { value: o.seed ?? 0 } };
  const m = new THREE.MeshPhongMaterial({ color: o.body ?? "#05060a", specular: new THREE.Color("#2a3350"), shininess: 60, fog: o.fog ?? true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 edge; varying vec4 vEdge; varying vec3 vObj;" + (o.own ? "\nattribute vec3 obj;" : "")).replace("#include <begin_vertex>", `#include <begin_vertex>\nvEdge = edge; vObj = ${o.own ? "obj" : "position"};`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
uniform float uCharge, uSeed; uniform vec3 uCol, uRim; varying vec4 vEdge; varying vec3 vObj;
vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec4 pane(vec3 p){ vec3 i = floor(p - 0.5), g = p - 0.5 - i, id = vec3(0.5); float a = 9.0, b = 9.0;
  for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) for (int z = 0; z < 2; z++) { vec3 o = vec3(float(x), float(y), float(z)), h = h33(i + o + 17.0); float d = length(o + (h - 0.5) * 0.9 - g); if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d; }
  return vec4(id, b - a); }
vec4 gPane;`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
// a broken face: every pane of it leans its own way
gPane = pane(vObj * ${(o.vein ?? 7).toFixed(3)} + uSeed); normal = normalize(normal + (gPane.xyz - 0.5) * 0.62);`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
{ vec3 V = normalize(vViewPosition); float nv = clamp(abs(dot(normal, V)), 0.0, 1.0), fr = pow(1.0 - nv, 3.0);
  // what the glass mirrors: a dark ground, a pale band low in the sky, one long streak
  vec3 R = (vec4(reflect(-V, normal), 0.0) * viewMatrix).xyz; float band = exp(-pow((R.y - 0.22) * 3.4, 2.0)), streak = smoothstep(0.86, 0.99, dot(R, normalize(vec3(-0.5, 0.62, 0.6))));
  vec2 e2 = min(vEdge.xy, vEdge.zw - vEdge.xy); float ed = 1.0 - smoothstep(0.0, ${(o.edge ?? 0.009).toFixed(4)}, min(e2.x, e2.y));
  float over = clamp(uCharge - 1.0, 0.0, 1.0), ch = clamp(uCharge, 0.0, 1.0), line = 1.0 - smoothstep(0.0, 0.018 + 0.045 * ch + 0.2 * over, gPane.w), pulse = 0.5 + gPane.x, flow = smoothstep(0.62 - 0.5 * ch, 0.95 - 0.55 * ch, pane(vObj * ${((o.vein ?? 7) * 0.31).toFixed(3)} + uSeed * 1.7).x + 0.25 * gPane.y); line *= max(flow, over);
  totalEmissiveRadiance += uRim * (0.42 * fr + (0.012 + 0.16 * fr) * band + 0.22 * streak * gPane.y + 0.05 * ed) * (0.25 + 1.1 * gPane.z * gPane.z)
    + uCol * (0.004 + 0.03 * ch * pulse + 0.5 * over) * ch + mix(uCol, vec3(1.0), 0.25 * ch + 0.5 * over) * line * ch * (0.9 * ch + 0.35 + 3.0 * over) * pulse; }`);
  };
  m.customProgramCacheKey = () => `hollow-glass-${o.vein ?? 7}-${o.edge ?? 0.009}${o.own ? "-own" : ""}`;
  return { m, u };
};

type Rig = {
  root: THREE.Group; parts: Map<string, THREE.Group>; glass: ReturnType<typeof glassMat>; inner: THREE.MeshBasicMaterial; blade: THREE.MeshBasicMaterial; lamp: THREE.MeshBasicMaterial;
  ring: THREE.ShaderMaterial; ringMesh: THREE.Mesh | null; defs: Def[]; track: Track; shards: Shards | null;
};
const RING = /* glsl */ `
varying vec2 vUv; uniform vec3 col; uniform float k, t;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x);
  float ray = n2(vec2(a * 3.0 + 9.0, t * 0.03)) * 0.6 + n2(vec2(a * 9.0, t * 0.06 + 4.0)) * 0.4;
  float R = 0.52, ring = smoothstep(0.035, 0.0, abs(r - R)), cor = r > R ? exp(-(r - R) * (13.0 - 8.0 * ray)) * (1.0 - smoothstep(0.75, 1.0, r)) : 0.0;
  float disc = 1.0 - smoothstep(R - 0.02, R, r);
  vec3 c = (mix(col, vec3(1.0), 0.6) * ring * 2.2 + col * cor * 0.85) * k;
  float al = max(disc, clamp(ring + cor, 0.0, 1.0)); if (al < 0.12) discard;
  gl_FragColor = vec4(c, al); }`;
/** a small eclipse: a black disc with a ring of light (the hole in their chests, a ship's eye) */
export const eclipseMat = (color: string) => new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color(color) }, k: { value: 1 }, t: { value: 0 } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: RING, transparent: true, depthWrite: true, side: THREE.DoubleSide, toneMapped: false });

/** lacquered plates and woven cloth for the oni: a pixel grain, light from above, worn bright edges on the plates */
const yoroiMat = (cloth: boolean) => {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, specular: new THREE.Color(cloth ? "#080606" : "#5a5058"), shininess: cloth ? 4 : 34, side: cloth ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 edge; varying vec4 vEdge; varying vec3 vObj;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvEdge = edge; vObj = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vEdge; varying vec3 vObj; float yh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }").replace("#include <color_fragment>", `#include <color_fragment>
{ vec2 px = floor(vEdge.xy * 30.0), sz = vEdge.zw; float id = floor(sz.x * 97.0) + floor(sz.y * 53.0), n = yh(px + id), v = vEdge.y / max(sz.y, 1e-4); vec2 e2 = min(vEdge.xy, sz - vEdge.xy); float ed = min(e2.x, e2.y);
  ${cloth ? "float fold = yh(vec2(px.x, id)); diffuseColor.rgb *= 0.72 + 0.3 * fold + 0.16 * n + 0.14 * v;" : "diffuseColor.rgb *= 0.74 + 0.26 * n * n + 0.34 * v; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + 0.02, (1.0 - smoothstep(0.006, 0.012, ed)) * step(0.05, min(sz.x, sz.y)) * (0.35 + 0.65 * yh(px * 0.37 + id)));"} }`);
  };
  m.customProgramCacheKey = () => `yoroi-${cloth}`;
  return m;
};
const METAL = () => { const m = new THREE.MeshPhongMaterial({ vertexColors: true, specular: new THREE.Color("#8a6a50"), shininess: 40 }); return m; };
const build = (s: HollowSpec): Rig => {
  const defs = DEFS[s.kind](), root = new THREE.Group(), parts = new Map<string, THREE.Group>(), basic = () => new THREE.MeshBasicMaterial({ toneMapped: false });
  const c = LIGHT(s), glass = glassMat({ color: c, seed: (s.seed ?? 1) * 3.7, rim: s.rim, rimK: s.rimK });
  const inner = basic(), blade = basic(), lamp = basic(), metal = s.kind === "oni" ? yoroiMat(false) : METAL(), cloth = yoroiMat(true), ring = eclipseMat(c);
  const matOf: Record<Mat, THREE.Material> = { glass: glass.m, metal, cloth, glow: inner, inner, blade, lamp };
  for (const d of defs) {
    const g = new THREE.Group(); g.name = d.name; g.rotation.order = "ZXY"; if (d.at) g.position.set(...d.at);
    const by = new Map<Mat, HBox[]>(); for (const b of d.boxes) by.set(b.m, [...(by.get(b.m) ?? []), b]);
    for (const [m, bs] of by) { const mesh = new THREE.Mesh(boxGeometry(bs), matOf[m]), solid = m === "glass" || m === "metal" || m === "cloth"; mesh.castShadow = mesh.receiveShadow = solid; g.add(mesh); }
    (d.parent ? parts.get(d.parent)! : root).add(g); parts.set(d.name, g);
  }
  let ringMesh: THREE.Mesh | null = null;
  if (s.kind === "stalker" || s.kind === "umbra") {
    ringMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ring);
    const u = s.kind === "umbra"; ringMesh.position.set(0, 0.32, 0.09); ringMesh.scale.setScalar(u ? 0.92 : 0.8); ringMesh.renderOrder = 5;
    parts.get("chest")!.add(ringMesh);
  }
  root.name = `hollow ${s.id}`;
  const rig: Rig = { root, parts, glass, inner, blade, lamp, ring, ringMesh, defs, track: makeTrack(s), shards: null };
  if (s.burst !== undefined) rig.shards = makeShards(rig, s);
  return rig;
};

// ------------------------------------------------------------------ the way it goes: place, direction and distance walked, sampled every half frame
const REST: Required<HollowPose> = { crouch: 0, body: [0, 0, 0], waist: [0, 0, 0], head: [0, 0, 0], open: 0, r_arm: [4, 0, -7], l_arm: [4, 0, 7], r_elbow: -20, l_elbow: -20, r_hand: [-6, 0, 0], l_hand: [-6, 0, 0], r2_arm: [-18, 0, -26], l2_arm: [-18, 0, 26], r2_elbow: -62, l2_elbow: -62, r2_hand: [-14, 0, 0], l2_hand: [-14, 0, 0], claw: 0.35, jaw: 0.3, stance: [0.36, 0.2, 0], wind: [0.15, 0.25, 0], r_at: [-0.9, 1.45, 0.45], r_dir: [-0.3, -0.35, 0.9], l_at: [0.9, 1.45, 0.45], l_dir: [0.3, -0.35, 0.9], r2_at: [-1.15, 2.9, -0.2], r2_dir: [-0.4, 0.9, 0.15], l2_at: [1.15, 2.9, -0.2], l2_dir: [0.4, 0.9, 0.15], air: 0 };
type Track = { /** cycles of the gait gone by, and the ground speed (blocks a frame, evened out) */ cyc: number[]; spd: number[]; f0: number; at: THREE.Vector3[]; dir: THREE.Vector3[]; up: THREE.Vector3[]; dist: number[]; pose: { f: number; p: Required<HollowPose>; ease?: EaseName }[] };
const STEP = 0.5;
/** blocks a full cycle of the legs covers, at that speed */
const strideOf = (kind: HollowKind, speed: number) => (kind === "crawler" ? 1.5 + 5 * Math.min(0.25, speed) : kind === "dot" ? 0.34 + 1.2 * Math.min(0.12, speed) : (queenly(kind) ? 1.7 : 1.75) + 7 * Math.min(0.2, speed));
const makeTrack = (s: HollowSpec): Track => {
  const sc = SIZE(s);
  let at: V3 = [0, 0, 0], facing = 0, up: V3 = [0, 1, 0], pose = REST;
  const ks = [...s.keys].sort((a, b) => a.f - b.f).map((k) => { at = k.at ?? at; facing = k.facing ?? facing; up = k.up ?? up; pose = { ...pose, ...k.pose }; return { f: k.f, at, facing, up, pose, ease: k.ease }; });
  // a shot opens (and with `on` ends) in the middle of a walk: the same way goes on outside the picture
  const far = 40, longer = (a: (typeof ks)[number], b: (typeof ks)[number], out: number) => {
    const H = b.f - a.f; if (H <= 0 || Math.hypot(b.at[0] - a.at[0], b.at[2] - a.at[2]) / H < 0.01) return null;
    const e = out < 0 ? a : b; return { ...e, f: e.f + out * far, at: [0, 1, 2].map((c) => e.at[c] + ((b.at[c] - a.at[c]) / H) * out * far) as V3, ease: undefined };
  };
  if (ks.length > 1 && ks[0].f <= 0) { const k = longer(ks[0], ks[1], -1); if (k) ks.unshift(k); }
  if (ks.length > 1 && s.on) { const k = longer(ks[ks.length - 2], ks[ks.length - 1], 1); if (k) ks.push(k); }
  const n = ks.length, f0 = ks[0].f, N = Math.ceil((ks[n - 1].f - f0) / STEP) + 1, tr: Track = { cyc: [], spd: [], f0, at: [], dir: [], up: [], dist: [], pose: ks.map((k) => ({ f: k.f, p: k.pose, ease: k.ease })) };
  // a smooth line through the keys that never overshoots (Fritsch-Carlson slopes), at rest at both ends
  const slope = (i: number, v: (j: number) => number) => {
    if (i === 0 || i === n - 1) return 0;
    const d0 = (v(i) - v(i - 1)) / Math.max(1e-6, ks[i].f - ks[i - 1].f), d1 = (v(i + 1) - v(i)) / Math.max(1e-6, ks[i + 1].f - ks[i].f);
    return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
  };
  const herm = (i: number, f: number, v: (j: number) => number) => {
    if (n === 1) return v(0);
    const h = Math.max(1e-6, ks[i + 1].f - ks[i].f), t = c01((f - ks[i].f) / h), a = v(i), b = v(i + 1), e = ks[i + 1].ease;
    if (e) return a + (b - a) * EASE[e](t);
    const t2 = t * t, t3 = t2 * t;
    return a * (2 * t3 - 3 * t2 + 1) + slope(i, v) * h * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + slope(i + 1, v) * h * (t3 - t2);
  };
  let d = 0, i = 0;
  for (let j = 0; j < N; j++) {
    const f = f0 + j * STEP; while (i < n - 2 && f > ks[i + 1].f) i++;
    const p = new THREE.Vector3(...([0, 1, 2].map((c) => herm(i, f, (q) => ks[q].at[c])) as V3)), yaw = herm(i, f, (q) => ks[q].facing) * RAD;
    const w = n > 1 ? sm((f - ks[i].f) / Math.max(1e-6, ks[i + 1].f - ks[i].f)) : 0, U = new THREE.Vector3(...ks[i].up).lerp(new THREE.Vector3(...ks[Math.min(n - 1, i + 1)].up), w);
    const F = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw)), A = new THREE.Vector3(...ks[i].up).normalize(), B = new THREE.Vector3(...ks[Math.min(n - 1, i + 1)].up).normalize();
    // from the ceiling to the floor: it rolls over in the air (halfway between two opposite ways up there is no way up)
    if (A.dot(B) < -0.9) U.copy(A).applyAxisAngle(F.clone().addScaledVector(A, -F.dot(A)).normalize(), Math.PI * w);
    U.normalize();
    F.addScaledVector(U, -F.dot(U)); if (F.lengthSq() < 1e-3) F.set(0, 1, 0).addScaledVector(U, -U.y); F.normalize();
    if (j) d += p.distanceTo(tr.at[j - 1]) + F.angleTo(tr.dir[j - 1]) * 0.35;      // turning on the spot takes steps too
    tr.at.push(p); tr.dir.push(F); tr.up.push(U); tr.dist.push(d);
  }
  // the speed, evened out over a few frames, sets the length of a step; the steps are counted along the way, so a change of
  // speed never makes the legs skip
  const raw = tr.dist.map((v, j) => (tr.dist[Math.min(N - 1, j + 1)] - tr.dist[Math.max(0, j - 1)]) / Math.max(STEP, (Math.min(N - 1, j + 1) - Math.max(0, j - 1)) * STEP));
  let c = 0;
  for (let j = 0; j < N; j++) {
    let a = 0, w = 0; for (let q = -12; q <= 12; q++) { const g = Math.exp(-(q * q) / 50); a += raw[Math.max(0, Math.min(N - 1, j + q))] * g; w += g; }
    tr.spd.push(a / w / sc);
    if (j) c += (tr.dist[j] - tr.dist[j - 1]) / sc / strideOf(s.kind, (tr.spd[j] + tr.spd[j - 1]) / 2);
    tr.cyc.push(c);
  }
  return tr;
};
const sampleAt = (tr: Track, f: number) => {
  const x = Math.max(0, Math.min(tr.at.length - 1, (f - tr.f0) / STEP)), i = Math.floor(x), j = Math.min(tr.at.length - 1, i + 1), t = x - i;
  return { at: tr.at[i].clone().lerp(tr.at[j], t), dir: tr.dir[i].clone().lerp(tr.dir[j], t).normalize(), up: tr.up[i].clone().lerp(tr.up[j], t).normalize(), dist: tr.dist[i] + (tr.dist[j] - tr.dist[i]) * t, cyc: tr.cyc[i] + (tr.cyc[j] - tr.cyc[i]) * t, spd: tr.spd[i] + (tr.spd[j] - tr.spd[i]) * t };
};
/** the frame at which the legs have done `c` cycles (clamped to the track) */
const whenAt = (tr: Track, c: number) => {
  let a = 0, b = tr.cyc.length - 1;
  if (c <= 0) { while (a < b && tr.cyc[a + 1] <= 0) a++; return tr.f0 + a * STEP; }
  if (c >= tr.cyc[b]) { while (b > 0 && tr.cyc[b - 1] >= tr.cyc[b]) b--; return tr.f0 + b * STEP; }
  while (b - a > 1) { const m = (a + b) >> 1; if (tr.cyc[m] <= c) a = m; else b = m; }
  return tr.f0 + (a + (c - tr.cyc[a]) / Math.max(1e-6, tr.cyc[b] - tr.cyc[a])) * STEP;
};
/** the pose at f: each joint runs in one line through its keys; it only comes to rest where it turns back or is held */
const poseAt = (tr: Track, f: number): Required<HollowPose> => {
  const ks = tr.pose, n = ks.length; if (f <= ks[0].f) return ks[0].p; if (f >= ks[n - 1].f) return ks[n - 1].p;
  const i = ks.findIndex((k) => f <= k.f) - 1, a = ks[i], b = ks[i + 1], h = Math.max(1e-6, b.f - a.f), t = c01((f - a.f) / h), out = {} as Record<string, unknown>, e = b.ease;
  const val = (k: keyof HollowPose, c: number, q: number) => { const v = ks[q].p[k]; return Array.isArray(v) ? v[c] : (v as number); };
  const m = (k: keyof HollowPose, c: number, q: number) => {
    if (q === 0 || q === n - 1) return 0;
    const d0 = (val(k, c, q) - val(k, c, q - 1)) / Math.max(1e-6, ks[q].f - ks[q - 1].f), d1 = (val(k, c, q + 1) - val(k, c, q)) / Math.max(1e-6, ks[q + 1].f - ks[q].f);
    return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
  };
  const go = (k: keyof HollowPose, c: number) => {
    const p = val(k, c, i), q = val(k, c, i + 1); if (p === q) return p; if (e && e !== "linear") return p + (q - p) * EASE[e](t);
    const t2 = t * t, t3 = t2 * t; return p * (2 * t3 - 3 * t2 + 1) + m(k, c, i) * h * (t3 - 2 * t2 + t) + q * (3 * t2 - 2 * t3) + m(k, c, i + 1) * h * (t3 - t2);
  };
  for (const k of Object.keys(REST) as (keyof HollowPose)[]) out[k] = Array.isArray(a.p[k]) ? [0, 1, 2].map((c) => go(k, c)) : go(k, 0);
  return out as Required<HollowPose>;
};
type Basis = { at: THREE.Vector3; dir: THREE.Vector3; up: THREE.Vector3 };
const matrixOf = (b: Basis) => { const x = new THREE.Vector3().crossVectors(b.up, b.dir).normalize(), z = new THREE.Vector3().crossVectors(x, b.up); return new THREE.Matrix4().makeBasis(x, b.up, z).setPosition(b.at); };

/** where foot `i` stands at frame f, in the body's own space: planted for `duty` of its cycle, then it swings to the next place.
 *  home = where it belongs under the body, phase = its place in the cycle, stride = blocks per cycle */
const footAt = (tr: Track, f: number, inv: THREE.Matrix4, home: V3, phase: number, duty: number, lift: number, sc: number) => {
  const g0 = sampleAt(tr, f).cyc, c = g0 + phase, n = Math.floor(c), u = c - n, total = tr.cyc[tr.cyc.length - 1];
  // the body is over the middle of a stance: that is the place the foot stands on
  const place = (m: number) => { const mid = m - phase + duty / 2, g = whenAt(tr, Math.max(0, Math.min(total, mid))), b = sampleAt(tr, g); return new THREE.Vector3(...home).multiplyScalar(sc).applyMatrix4(matrixOf(b)); };
  let p = place(n), h = 0, sw = 0, roll = 0;
  if (u > duty) { const t = (u - duty) / (1 - duty), e = sm(t); p = p.lerp(place(n + 1), e); sw = t; const q = Math.sin(Math.PI * t); roll = q * q * sm(Math.min(total - g0, g0) / 0.12); h = roll * lift; }
  const q = p.applyMatrix4(inv).divideScalar(sc); q.y += h;
  return { p: q, sw, h, roll };
};
/** lay a limb part from a to b (its box hangs down -y), its front toward `pole` */
const Q = new THREE.Matrix4();
const lay = (g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, pole: THREE.Vector3) => {
  const y = a.clone().sub(b).normalize(), z = pole.clone().addScaledVector(y, -pole.dot(y)); if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize();
  g.position.copy(a); g.quaternion.setFromRotationMatrix(Q.makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
};
/** the same, but turned about its length by the plane the leg bends in (`side` = across it): it never flips round */
const layIn = (g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, side: THREE.Vector3) => {
  const y = a.clone().sub(b).normalize();
  g.position.copy(a); g.quaternion.setFromRotationMatrix(Q.makeBasis(side, y, new THREE.Vector3().crossVectors(side, y).normalize()));
};
/** the knee of a two-bone leg from a to b, bent toward `pole` */
const knee = (a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) => {
  const v = b.clone().sub(a), L = Math.min(v.length(), (l1 + l2) * 0.999), u = v.normalize(), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
  return { k: a.clone().addScaledVector(u, x).addScaledVector(p, h), end: a.clone().addScaledVector(u, L), side: new THREE.Vector3().crossVectors(p, u).normalize() };
};

const strikeOf = (s: HollowSpec, f: number, side: "r" | "l"): { up: number; down: number } => {
  let up = 0, down = 0;
  for (const k of s.strikes ?? []) if ((k.arm ?? "r") === side || k.arm === "both") {
    const t = f - k.f; if (t < -17 || t > 24) continue;
    const back = 1 - sm(k.stop === undefined ? (t - 5) / 19 : (t - 2) / 10);      // stopped: thrown back at once
    up = Math.max(up, sm((t + 17) / 11) * (k.stop === undefined ? 1 - sm((t + 6) / 8) : back)); down = Math.max(down, (k.stop ?? 1) * sm((t + 6) / 8) * back);
  }
  return { up, down };
};

/** put every part in its place for frame f */
const poseRig = (rig: Rig, s: HollowSpec, f: number) => {
  const tr = rig.track, b = sampleAt(tr, f), p = poseAt(tr, f), sc = SIZE(s), P = (n: string) => rig.parts.get(n)!;
  const M = matrixOf(b), inv = M.clone().invert(); rig.root.matrixAutoUpdate = false; rig.root.matrix.copy(M).scale(new THREE.Vector3(sc, sc, sc)); rig.root.matrixWorldNeedsUpdate = true;
  const set = (n: string, r: V3) => P(n).rotation.set(r[0] * RAD, r[1] * RAD, r[2] * RAD, "ZXY");
  const speed = b.spd, go = sm(speed / 0.06), sd = (s.seed ?? 1) * 1.7, br = Math.sin(f * 0.07 + sd), tw = (k: number, a: number) => 0.5 * glance(f, sd, k, 17 + 5 * k) * a * (0.3 + p.open);
  const F = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(0, 1, 0);
  if (s.kind === "crawler") {
    const h = 0.62 - 0.3 * p.crouch + 0.018 * br + 0.05 * go * Math.sin(b.cyc * 4 * Math.PI);
    P("pelvis").position.set(0, h + 0.1 * p.air, 0); set("pelvis", [p.body[0] + 3 * go * Math.sin(b.cyc * 2 * Math.PI), p.body[1] + 5 * go * Math.sin(b.cyc * 2 * Math.PI), p.body[2]]);
    set("chest", [p.waist[0] - 4, p.waist[1] - 9 * go * Math.sin(b.cyc * 2 * Math.PI), p.waist[2]]); P("core").visible = p.open > 0.02; P("face_r").rotation.set(0, -26 * c01(p.open) * RAD, 0); P("face_l").rotation.set(0, 26 * c01(p.open) * RAD, 0); set("neck", [-20, 0, 0]); set("head", [p.head[0] + 22 + 2 * br + tw(1, 9), p.head[1] + 5 * Math.sin(f * 0.045 + sd) + tw(2, 14), p.head[2] + tw(3, 14)]);
    for (let i = 0; i < 5; i++) set(`tail${i}`, [9 - 3 * i + 5 * Math.sin(f * 0.09 + sd - i * 0.5), 9 * Math.sin(f * 0.07 + sd * 2 - i * 0.6) + 12 * go * Math.sin(b.cyc * 2 * Math.PI - i * 0.7), 0]);
    P("pelvis").updateMatrix(); P("chest").updateMatrix();
    const cM = P("pelvis").matrix.clone().multiply(P("chest").matrix);
    for (const [n, k, front, ph] of [["fr", -1, 1, 0], ["fl", 1, 1, 0.5], ["br", -1, 0, 0.6], ["bl", 1, 0, 0.1]] as const) {
      const hip = front ? new THREE.Vector3(k * 0.26, 0, 0.1).applyMatrix4(cM) : new THREE.Vector3(k * 0.16, 0, -0.44).applyMatrix4(P("pelvis").matrix);
      const st = strikeOf(s, f, k < 0 ? "r" : "l"), home: V3 = [k * (0.62 - 0.05 * go), 0, front ? 0.92 : -0.72], w = footAt(tr, f, inv, home, ph, 0.55, 0.26, sc);
      if (p.air > 0) w.p.lerp(new THREE.Vector3(k * 0.5, front ? 0.25 : 0.1, front ? 1.15 : -1.1), p.air);
      if (front && (st.up || st.down)) w.p.lerp(new THREE.Vector3(k * 0.45, 1.5, 0.8), st.up).lerp(new THREE.Vector3(k * 0.05, 0.35, 1.5), st.down);
      const pole = new THREE.Vector3(k * 0.55, 1, front ? 0.15 : -0.35), j = knee(hip, w.p, 0.62, 0.8, pole);
      layIn(P(`${n}_thigh`), hip, j.k, j.side); layIn(P(`${n}_shin`), j.k, j.end, j.side);
    }
  } else if (s.kind === "oni") {
    const cyc = b.cyc * 2 * Math.PI, hipH = 1.5, l1 = 0.75, l2 = 0.72, low = 0.5 * p.crouch, sway = 0.06 * go * Math.sin(cyc + 0.8), bob = 0.012 * br + 0.04 * go * Math.cos(cyc * 2 + 0.4);
    P("pelvis").position.set(sway, hipH - low + bob, 0); set("pelvis", [p.body[0] + 5 * go, p.body[1], p.body[2] + 2 * go * Math.sin(cyc + 0.8)]);
    set("waist", [p.waist[0] * 0.5, p.waist[1] * 0.5 + 4 * go * Math.sin(cyc), p.waist[2] * 0.5]); set("chest", [p.waist[0] * 0.5 + 1.2 * br, p.waist[1] * 0.5, p.waist[2] * 0.5]); set("neck", [0, p.head[1] * 0.4, 0]); set("head", [p.head[0] + 0.8 * br, p.head[1] * 0.6 + 1.5 * Math.sin(f * 0.031 + sd), p.head[2]]);
    // open: 0 = the old man's face, whole; 1 = it has broken, a shard stays; 2 = nothing of him is left
    const o = Math.max(0, p.open), apart = c01(o / 0.8);
    for (const [n, k] of [["face_r", -1], ["face_l", 1]] as const) { P(n).visible = o < 0.8; P(n).rotation.set(0, k * 14 * apart * RAD, -k * 10 * apart * RAD, "ZXY"); P(n).position.set(k * (0.15 + 0.05 * apart), -0.05 * apart, 0.03 * apart); }
    P("shard").visible = o >= 0.8 && o < 1.8; P("jaw").rotation.set((3 + 27 * c01(p.jaw) + br) * RAD, 0, 0); P("jaw").visible = o > 0.1;
    // skirt, hair and cloak: they hang down in the world, the wind lifts them
    const wx = p.wind[0], wz = p.wind[1] + 1.6 * Math.min(0.25, speed);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * Math.PI, w = 17 + 24 * p.crouch + 2 * Math.sin(f * 0.05 + i * 1.9) + 9 * go; P(`skirt${i}`).rotation.set(-w * RAD, a, 0, "YXZ"); }
    const turnOf = (ns: string[]) => { const t = new THREE.Quaternion(); for (const m of ns) t.multiply(P(m).quaternion); return t.invert(); };
    const strand = (name: string, parts: number, up2: THREE.Quaternion, a: number, spread: number, k: number, ph: number) => { for (let j = 0; j < parts; j++) { const flut = Math.sin(f * 0.11 - j * 0.9 + ph) * (4 + 14 * Math.hypot(wx, wz)) * (0.5 + 0.35 * j) * k, g = P(`${name}_${j}`); if (!j) { g.rotation.set((spread + 62 * wz * k + flut * 0.5) * RAD * -Math.cos(a), 0, (spread * Math.sin(a) + 70 * wx * k + flut * 0.3) * RAD, "ZXY"); g.quaternion.premultiply(up2); } else g.rotation.set((flut + 7 * wz) * RAD, 0, (0.5 * flut + 10 * wx) * RAD, "ZXY"); } };
    const toHead = turnOf(["pelvis", "waist", "chest", "neck", "head"]), toChest = turnOf(["pelvis", "waist", "chest"]);
    const calm = turnOf(["pelvis", "waist", "chest", "neck"]).multiply(turnOf(["head"])).slerp(new THREE.Quaternion(), 0.35);
    for (let i = 0; i < 21; i++) {
      const u = (i - 10) / 10, side = Math.abs(u), a = Math.PI + u * 1.9, flut = (j: number) => Math.sin(f * 0.1 - j * 0.9 + i * 0.8) * (2 + 9 * Math.hypot(wx, wz)) * (0.4 + 0.3 * j);
      // out over the plates, then it falls; at the sides it lies on the shoulders
      const g = P(`hair${i}_0`); g.rotation.set(-(52 + 16 * side + flut(0)) * RAD, a, (60 * wx * Math.cos(a) * 0.3) * RAD, "YXZ"); g.quaternion.premultiply(calm);
      for (let j = 1; j < 4; j++) P(`hair${i}_${j}`).rotation.set(((j === 1 ? 24 : 9) * (1 - 0.9 * side) - 14 * wz * (1 - side) + flut(j)) * RAD, 0, (7 * wx * Math.cos(a)) * RAD, "ZXY");
    }
    for (let i = 0; i < 6; i++) strand(`cloak${i}`, 4, toChest, Math.PI, 9, 1, i * 0.7);
    for (const n of ["pelvis", "waist", "chest"]) P(n).updateMatrix();
    const cM = P("pelvis").matrix.clone().multiply(P("waist").matrix).multiply(P("chest").matrix), at = new THREE.Vector3(), dir = new THREE.Vector3();
    for (const n of ["r", "l", "r2", "l2"] as const) {
      const k = n[0] === "r" ? -1 : 1, own = n.length === 1, sh = (own ? new THREE.Vector3(k * 0.6, 0.6, 0) : new THREE.Vector3(k * 0.44, 0.64, -0.32)).applyMatrix4(cM);
      at.set(...p[`${n}_at`]).add(new THREE.Vector3(sway, bob + 0.012 * Math.sin(f * 0.06 + k), 0.05 * go * k * Math.sin(cyc))); dir.set(...p[`${n}_dir`]).normalize();
      const j = knee(sh, at, 0.66, 0.66, new THREE.Vector3(k * 1.0, own ? -0.55 : -0.2, own ? -0.35 : -0.7)); lay(P(`${n}_arm`), sh, j.k, F); lay(P(`${n}_fore`), j.k, j.end, F);
      // the fist closes round the grip: the blade runs out of it the way it should point, its back away from the elbow
      const back = j.end.clone().sub(j.k).normalize(), y = back.addScaledVector(dir, -back.dot(dir)); if (y.lengthSq() < 0.02) y.set(0, 1, 0).addScaledVector(dir, -dir.y); y.normalize(); if (y.y < -0.2 && Math.abs(dir.y) < 0.8) y.negate();
      const g = P(`${n}_hand`); g.position.copy(j.end); g.quaternion.setFromRotationMatrix(Q.makeBasis(new THREE.Vector3().crossVectors(y, dir), y, dir));
      if (own) { const s2 = P(`${n}_sode`), armQ = P(`${n}_arm`).quaternion, rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, k * 38 * RAD, 0)), out = toChest.clone().multiply(armQ), lift = new THREE.Quaternion().slerp(out, 0.55); s2.quaternion.copy(lift).multiply(rest); s2.position.set(k * 0.74, 0.82, 0.06); }
      else { P(`${n}_ch0`).position.copy(j.end).addScaledVector(j.k.clone().sub(j.end).normalize(), 0.1); for (let i = 0; i < 5; i++) set(`${n}_ch${i}`, [(i ? 5 : 8) * Math.sin(f * 0.07 + i * 0.6) - 20 * wz * (i ? 0.2 : 1), 0, 5 * Math.sin(f * 0.05 + i * 0.7) + 20 * wx * (i ? 0.2 : 1)]); }
    }
    P("pelvis").updateMatrix();
    for (const [n, k, ph] of [["r", -1, 0], ["l", 1, 0.5]] as const) {
      const hip = new THREE.Vector3(k * 0.22, -0.06, 0).applyMatrix4(P("pelvis").matrix), home: V3 = [k * (p.stance[0] + (0.24 - p.stance[0]) * go), 0, k * p.stance[1] * (1 - go)], w = footAt(tr, f, inv, home, ph, 0.6, 0.2, sc);
      if (p.air > 0) w.p.lerp(new THREE.Vector3(k * 0.3, 0.45 + 0.2 * k, -0.2 * k), p.air);
      const an = w.p.clone().add(new THREE.Vector3(0, 0.13, -0.06)), out = new THREE.Vector3(k * 0.55, 0, 1), j = knee(hip, an, l1, l2, out);
      lay(P(`${n}_thigh`), hip, j.k, out); lay(P(`${n}_shin`), j.k, j.end, out); P(`${n}_toes`).position.copy(w.p); P(`${n}_toes`).rotation.set(0.6 * w.roll, k * 24 * RAD * (1 - go), 0);
    }
  } else {
    const q = queenly(s.kind), isDot = s.kind === "dot", cyc = b.cyc * 2 * Math.PI;
    const hipH = isDot ? 0.24 : 1.5, l1 = isDot ? 0.13 : 0.7, l2 = isDot ? 0.13 : 0.68, runK = sm((speed - 0.08) / 0.14);
    const low = isDot ? 0.05 * p.crouch : 0.62 * p.crouch + 0.1 * runK, h = hipH - low + (isDot ? 0.004 : 0.012) * br + go * (isDot ? 0.016 : 0.045) * Math.cos(cyc * 2 + 0.4), sway = go * (isDot ? 0.02 : 0.05) * Math.sin(cyc + 0.8);
    P("pelvis").position.set(sway, h, isDot ? 0 : -0.1 * p.crouch - 0.06 * runK);
    set("pelvis", [p.body[0] + (isDot ? 4 * go : 7 * go + 16 * runK + 12 * p.crouch), p.body[1], p.body[2] + (isDot ? 7 : 2.5) * go * Math.sin(cyc + 0.8)]);
    if (isDot) set("head", [p.head[0] - 3 * go + 2 * br, p.head[1] + 4 * Math.sin(f * 0.04 + sd), p.head[2] - 5 * go * Math.sin(cyc + 0.8)]);
    else {
      set("waist", [p.waist[0] + (q ? 5 : 15) + 8 * p.crouch, p.waist[1] + 5 * go * Math.sin(cyc), p.waist[2] + 1.2 * Math.sin(f * 0.05 + sd)]); set("chest", [(q ? 6 : 17) + 2.2 * br + 6 * p.crouch, 5 * go * Math.sin(cyc), 0]);
      set("neck", [(q ? 12 : 24) + 8 * p.crouch, 0, 0]); set("head", [p.head[0] - (q ? 20 : 52) - 16 * go * 0.5 - 14 * runK - 18 * p.crouch + tw(1, 10), p.head[1] + 4 * Math.sin(f * 0.031 + sd) + tw(2, 16), p.head[2] + 3 * Math.sin(f * 0.043 + sd * 2) + tw(3, 18)]);
      const o = c01(p.open), hang = 1 + 0.05 * Math.sin(f * 0.31 + sd);
      P("face_r").rotation.set(-6 * o * RAD, -62 * o * hang * RAD, 9 * o * RAD, "ZXY"); P("face_l").rotation.set(-6 * o * RAD, 62 * o * hang * RAD, -9 * o * RAD, "ZXY"); P("core").visible = o > 0.02; P("core").scale.set(0.1 + 0.9 * o, 0.9 + 0.1 * o, 1);
    }
    for (const [n, k] of [["r", -1], ["l", 1]] as const) {
      const a = n === "r" ? p.r_arm : p.l_arm, el = n === "r" ? p.r_elbow : p.l_elbow, sw = go * (isDot ? 26 : 13 + 12 * runK) * Math.sin(cyc + (k < 0 ? 0 : Math.PI)), st = strikeOf(s, f, n);
      const mix = (x: number, u: number, d: number) => (x + (u - x) * st.up) + (d - (x + (u - x) * st.up)) * st.down;
      set(`${n}_arm`, [mix(a[0] + sw + 1.5 * br, -168, -38), mix(a[1], k * 20, -k * 28), mix(a[2] + k * (1.5 * br), k * 24, -k * 16)]); set(`${n}_fore`, [mix(el - 0.5 * Math.max(0, sw), -70, -14), 0, 0]);
      if (!isDot) {
        const hd = n === "r" ? p.r_hand : p.l_hand; set(`${n}_hand`, [mix(hd[0], 26, -20), hd[1], hd[2]]);
        const cl = c01(p.claw + 0.3 * st.down) , clawOf = (m: string) => { for (let i = 0; i < 4; i++) set(`${m}_c${i}`, [-46 * cl - 6 + 3.5 * Math.sin(f * 0.13 + i * 1.3 + sd), 0, (i - 1.5) * 11 * (1 - 0.8 * cl)]); };
        clawOf(n);
        if (q) { const a2 = n === "r" ? p.r2_arm : p.l2_arm, m = `${n}2`; set(`${m}_arm`, [a2[0] + 3 * Math.sin(f * 0.06 + k), a2[1], a2[2]]); set(`${m}_fore`, [n === "r" ? p.r2_elbow : p.l2_elbow, 0, 0]); set(`${m}_hand`, n === "r" ? p.r2_hand : p.l2_hand); clawOf(m); }
      }
    }
    P("pelvis").updateMatrix();
    for (const [n, k, ph] of [["r", -1, 0], ["l", 1, 0.5]] as const) {
      const hx = isDot ? 0.09 : q ? 0.2 : 0.14, hip = new THREE.Vector3(k * hx, isDot ? 0 : -0.04, 0).applyMatrix4(P("pelvis").matrix), home: V3 = [k * (isDot ? 0.09 : (q ? 0.27 : 0.19) + 0.12 * p.crouch), 0, isDot ? 0 : 0.1 + k * 0.1 * (1 - go)];
      const w = footAt(tr, f, inv, home, ph, 0.58 - 0.12 * runK, isDot ? 0.06 : 0.24 + 0.14 * runK, sc);
      if (p.air > 0) w.p.lerp(new THREE.Vector3(k * hx, isDot ? 0.05 : 0.55 + 0.2 * k, isDot ? 0 : 0.12 - 0.3 * k), p.air);
      if (isDot) { const an = w.p.clone(); an.y += 0.05; const j = knee(hip, an, l1, l2, F); lay(P(`${n}_thigh`), hip, j.k, F); lay(P(`${n}_shin`), j.k, j.end, F); P(`${n}_toes`).position.copy(w.p); P(`${n}_toes`).rotation.set(0.5 * w.roll, 0, 0); continue; }
      // the heel rides high behind the toes: a leg like a dog's
      const roll = w.roll, an = w.p.clone().add(new THREE.Vector3(0, 0.38 - 0.05 * roll, -0.2 - 0.16 * roll)), j = knee(hip, an, l1, l2, F);
      lay(P(`${n}_thigh`), hip, j.k, F); lay(P(`${n}_shin`), j.k, j.end, F); lay(P(`${n}_foot`), j.end, w.p.clone().add(up.clone().multiplyScalar(0.05)), F); P(`${n}_toes`).position.copy(w.p); P(`${n}_toes`).rotation.set(0.7 * roll, 0, 0);
    }
    if (q) {
      P("crown").rotation.set(0.12 * Math.sin(f * 0.03), f * 0.012, 0, "ZXY"); P("crown").position.y = 0.36 + 0.02 * Math.sin(f * 0.06);
      for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * 2 * Math.PI, spread = 11 + 4 * Math.sin(f * 0.05 + i * 1.9) + 10 * go; P(`coat${i}`).rotation.set((-Math.cos(a) * spread + 14 * go * (Math.cos(a) < 0 ? 1.4 : 0.3)) * RAD, 0, Math.sin(a) * spread * RAD, "ZXY"); }
      const bk = keyed(s.blade, f, 1); P("blade").visible = bk > 0.02; P("blade").scale.set(1, 1, Math.max(0.05, bk)); P("blade").rotation.set(-10 * RAD, 0, 0);
    }
  }
};

// ------------------------------------------------------------------ breaking
type Shards = { mesh: THREE.InstancedMesh; g: ReturnType<typeof glassMat>; o: { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; v: THREE.Vector3; ax: THREE.Vector3; w: number }[]; floor: number };
const makeShards = (rig: Rig, s: HollowSpec): Shards => {
  poseRig(rig, s, s.burst!); rig.root.updateMatrixWorld(true);
  const o: Shards["o"] = [], mid = sampleAt(rig.track, s.burst!), sc = SIZE(s), c = mid.at.clone().addScaledVector(mid.up, 1.5 * sc);
  let i = 0;
  for (const d of rig.defs) for (const b of d.boxes) {
    if (b.m !== "glass") continue;
    const L = Math.max(...b.s), n = Math.max(1, Math.min(4, Math.round(L / 0.16))), m = rig.parts.get(d.name)!.matrixWorld;
    for (let j = 0; j < n; j++) {
      i++;
      const a = b.s.indexOf(L), off = [0, 0, 0]; off[a] = ((j + 0.5) / n - 0.5) * L;
      const p = new THREE.Vector3(...(off as V3)).applyEuler(new THREE.Euler(...(b.r ?? [0, 0, 0]))).add(new THREE.Vector3(...b.c)).applyMatrix4(m), size = b.s.map((v, q) => Math.max(0.03, (q === a ? L / n : v) * (0.7 + 0.5 * rnd(i, q)))) as V3;
      const out = p.clone().sub(c), v = out.clone().normalize().multiplyScalar(0.1 + 0.26 * rnd(i, 5) ** 1.5).add(new THREE.Vector3(0.08 * (rnd(i, 6) - 0.5), 0.05 + 0.13 * rnd(i, 7), 0.08 * (rnd(i, 8) - 0.5)));
      o.push({ p, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(i, 1) * 6, rnd(i, 2) * 6, rnd(i, 3) * 6)), s: new THREE.Vector3(...size).multiplyScalar(sc), v, ax: new THREE.Vector3(rnd(i, 9) - 0.5, rnd(i, 10) - 0.5, rnd(i, 11) - 0.5).normalize(), w: 0.15 + 0.5 * rnd(i, 12) });
    }
  }
  const g = glassMat({ color: LIGHT(s), vein: 3 }), mesh = new THREE.InstancedMesh(boxGeometry([{ m: "glass", c: [0, 0, 0], s: [1, 1, 1], T: [0.25, 0.6] }]), g.m, o.length);
  mesh.frustumCulled = false; mesh.castShadow = true;
  return { mesh, g, o, floor: s.floor ?? (mid.up.y > 0.5 ? Math.min(...rig.track.at.map((p) => p.y)) : -1e9) };
};
const DAMP = 0.93, GRAV = 0.016;
const syncShards = (sh: Shards, t: number) => {
  // the splinters crumble while they fall: what lies on the ground at the end is small
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), S = new THREE.Vector3(), k = (1 - Math.pow(DAMP, t)) / (1 - DAMP);
  sh.o.forEach((o, i) => {
    p.copy(o.p).addScaledVector(o.v, k); p.y -= 0.5 * GRAV * t * t;
    const rest = sh.floor + 0.03 + 0.04 * rnd(i, 4), down = p.y < rest; let turn = o.w * t;
    if (down) { const T = (o.v.y + Math.sqrt(Math.max(0, o.v.y * o.v.y + 2 * GRAV * (o.p.y - rest)))) / GRAV; turn = o.w * Math.min(t, T); const kk = (1 - Math.pow(DAMP, Math.min(t, T + 4))) / (1 - DAMP); p.x = o.p.x + o.v.x * kk; p.z = o.p.z + o.v.z * kk; p.y = rest; }
    q.setFromAxisAngle(o.ax, turn).multiply(o.q); sh.mesh.setMatrixAt(i, M.compose(p, q, S.copy(o.s).multiplyScalar(1 - (0.5 + 0.3 * rnd(i, 13)) * sm((t - 7) / 26))));
  });
  sh.mesh.instanceMatrix.needsUpdate = true; sh.g.u.uCharge.value = 1.8 * Math.exp(-t / 9);
};

const One: React.FC<{ s: HollowSpec; f: number }> = ({ s, f }) => {
  const rig = useMemo(() => build(s), [s]);
  if (f < (s.f0 ?? -1e9) || f >= (s.f1 ?? 1e9)) return null;
  const broken = s.burst !== undefined && f >= s.burst, ch = keyed(s.charge, f, 0), c = new THREE.Color(LIGHT(s)), p = poseAt(rig.track, f), flick = 0.94 + 0.06 * Math.sin(f * 0.9 + (s.seed ?? 1));
  if (broken) { syncShards(rig.shards!, f - s.burst!); return <><primitive object={rig.shards!.mesh} /></>; }
  poseRig(rig, s, f);
  rig.glass.u.uCharge.value = ch * flick;
  const isOni = s.kind === "oni", hot = c.clone().lerp(new THREE.Color("#ffffff"), isOni ? 0.12 : 0.55);
  rig.inner.color.copy(hot).multiplyScalar((isOni ? 0.55 + 0.75 * ch : 0.5 + 3.0 * p.open + 1.2 * ch) * flick); rig.blade.color.set("#ff1c14").multiplyScalar(2.1 * flick);
  const lk = keyed(s.lamp, f, 1); rig.lamp.color.set(isOni ? "#ff8a08" : "#fff0c8").multiplyScalar(0.12 + 2.6 * lk);
  rig.ring.uniforms.k.value = 0.75 + 0.6 * ch + 0.4 * p.open; rig.ring.uniforms.t.value = f;
  const b = sampleAt(rig.track, f), sc = SIZE(s), eye = (s.kind === "dot" ? 0.78 : s.kind === "crawler" ? 0.7 : 2.6) * sc, L = b.at.clone().addScaledVector(b.up, eye).addScaledVector(b.dir, (s.kind === "dot" ? 0.5 : s.kind === "crawler" ? 1.6 : 0.75) * sc);
  const li = s.kind === "dot" ? 5 * lk : isOni ? 0.3 * ch : 2 * p.open + 2.5 * ch;
  return <><primitive object={rig.root} />{li > 0.05 && <pointLight position={[L.x, L.y, L.z]} color={s.kind === "dot" ? "#ffe2a8" : c} intensity={li * sc} distance={(s.kind === "dot" ? 9 : 7) * sc} decay={1.5} />}</>;
};
/** every one of them in the shot */
export const Hollows: React.FC<{ list?: HollowSpec[] }> = ({ list }) => { const f = useMcFrame(); return list?.length ? <>{list.map((s) => <One key={s.id} s={s} f={f} />)}</> : null; };
