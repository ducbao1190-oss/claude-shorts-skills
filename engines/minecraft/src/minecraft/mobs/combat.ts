// Combat acts for any humanoid (player, zombie, skeleton, piglin): poses layered on the act channels (acts.ts), the
// slash trail window, parry sparks and landing dust, the bow's draw stage, and the shot-level expansion that turns a
// knockback into a red hurt flash and a bowShoot into a flying 3D arrow (RaidFx.tsx arrows). Pure functions of the frame.
//   sprint      f..f+len: lean in, weapon arm trailing, the other arm pumping (pair it with a path gait "run")
//   swordDraw   f = the blade out: the hand reaches over the shoulder (the held gear item pops in), swings to guard
//   swordSlash  combo: n hits every `every` f (default 10) from f; `slashes` = ["right", "left", "down", "up"] per hit
//               (default right, left, down ...); a blade trail on each strike (`trail`: false, or a colour)
//   swordBlock  the blade across the face (guard) over len; parry = the same with a deflect kick and sparks on f
//   jumpSlash   f = the landing chop: crouch, jump `height` (default 1) for `len` f (default 14) in a parabola, the
//               blade overhead, chopped down on landing, a landing squat + dust; `dist` = blocks forward
//   dodgeRoll   f..f+len (default 14): tucked, a full roll toward `way` (back | forward | left | right), `dist` blocks
//   knockback   f = the hit from `target` (the attacker): red flash, thrown `dist` (default 1.4) away with a hop,
//               onto its back (`down`, default true), lies `len` f (default 20), gets up over `eout` (default 14)
//   bowShoot    f = the release at `target`: drawn over `ein` f (default 14, the bow's pulling stages), an arrow flies
//               `n` f (default by distance) with an `arc`; `hit` = a mob id it hits (that mob gets a hurt)
// The displacements (jumpSlash / dodgeRoll / knockback `dist`) stay after the act; scripts/mccheck/gate.py follows them.
import * as THREE from "three";
import type { Act, ActOffsets } from "./acts";
import type { Puff } from "./life";

export const COMBAT_KINDS = new Set<string>(["sprint", "swordDraw", "swordSlash", "swordBlock", "parry", "jumpSlash", "dodgeRoll", "knockback", "bowShoot"]);
export type SlashDir = "right" | "left" | "down" | "up";

type A4 = [number, number, number, number];
type Ch = "r" | "l" | "rl" | "ll";
export type CombatCtx = {
  set: (c: Ch, v: number[], w: number) => void;
  body: (dy: number, pitch: number, roll?: number, yaw?: number, fwd?: number, lat?: number) => void;
  o: ActOffsets;
  /** the arm angles [rx, ry, rz, elbow] that point that arm at a world point */
  aim: (side: "r" | "l", tgt: THREE.Vector3) => A4;
  at: THREE.Vector3; yawRad: number;
};

const c01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const t = c01(x); return t * t * (3 - 2 * t); };
const over = (x: number, s = 1.6) => { const t = c01(x) - 1; return 1 + t * t * ((s + 1) * t + s); };
const bump = (x: number) => (x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI));
const outQ = (x: number) => 1 - (1 - c01(x)) ** 2;
const env = (t: number, ein: number, len: number, eout: number) => (t < -ein ? 0 : t < 0 ? sm((t + ein) / ein) : t <= len ? 1 : 1 - sm((t - len) / eout));
const mix = (a: A4, b: A4, k: number): A4 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
const mir = (a: A4): A4 => [a[0], -a[1], -a[2], a[3]];

/** arm poses (right arm, model space ZYX euler + elbow; a left-handed act mirrors them) */
const GUARD: A4 = [-0.95, 0.15, 0, -0.65];
const SLASH: Record<SlashDir, { a: A4; b: A4; y0: number; y1: number; p: number }> = {
  right: { a: [-2.3, 0.9, 0.3, -1.0], b: [-0.8, -0.9, 0, -0.15], y0: -0.35, y1: 0.4, p: 0.1 },
  left: { a: [-2.2, -1.1, -0.2, -1.4], b: [-0.9, 0.9, 0.1, -0.2], y0: 0.4, y1: -0.35, p: 0.08 },
  down: { a: [-3.0, 0.1, 0, -1.2], b: [-0.45, -0.05, 0, -0.1], y0: 0, y1: 0, p: 0.2 },
  up: { a: [-0.3, -0.5, 0, -0.4], b: [-2.8, 0.4, 0, -0.5], y0: 0.2, y1: -0.2, p: -0.08 },
};
const SEQ: SlashDir[] = ["right", "left", "down"];
const BLOCK: A4 = [-1.75, -0.7, 0, -1.25];
const TUCK_ARM: A4 = [-1.0, -0.3, 0.2, -1.6];

/** the hits of a slash act: frame of each contact and its direction */
export const slashHits = (a: Act) => {
  const n = a.n ?? a.slashes?.length ?? 1, P = a.every ?? 10;
  return Array.from({ length: n }, (_, i) => ({ hf: a.f + i * P, dir: (a.slashes?.[i] ?? SEQ[i % SEQ.length]) as SlashDir }));
};
/** the strike runs from hf - 2.5 to hf + 1.5 (wound -> through) */
const STRIKE0 = 2.5, STRIKE1 = 1.5;

/** a slash act's arm pose and body twist at t (frame - a.f), or null outside it */
const slashPose = (a: Act, frame: number): { arm: A4; yaw: number; pitch: number; w: number } | null => {
  const hits = slashHits(a), last = hits[hits.length - 1], hold = a.len ?? 4;
  const w = env(frame - hits[0].hf, 8, last.hf - hits[0].hf + STRIKE1 + hold, a.eout ?? 8) * (a.amt ?? 1);
  if (w <= 0) return null;
  let i = hits.findIndex((h) => frame < h.hf + STRIKE1);
  if (i < 0) i = hits.length;
  let arm: A4, yaw: number, pitch = 0;
  if (i === hits.length) { const s = SLASH[last.dir]; arm = s.b; yaw = s.y1; }
  else {
    const h = hits[i], s = SLASH[h.dir], u = (frame - (h.hf - STRIKE0)) / (STRIKE0 + STRIKE1);
    if (u >= 0) {
      // the strike: a fast ease, the lean peaks on the contact
      const k = 1 - (1 - c01(u)) ** 3;
      arm = mix(s.a, s.b, k); yaw = s.y0 + (s.y1 - s.y0) * k; pitch = s.p * bump(u);
    } else {
      // the wind-up into this hit: from guard (first hit) or from the previous follow-through
      const prev = i ? SLASH[hits[i - 1].dir] : null;
      const from: A4 = prev ? prev.b : GUARD, y0 = prev ? prev.y1 : 0;
      const t0 = i ? hits[i - 1].hf + STRIKE1 : h.hf - STRIKE0 - 8, k = over((frame - t0) / Math.max(1, h.hf - STRIKE0 - t0), 1.2);
      arm = mix(from, s.a, k); yaw = y0 + (s.y0 - y0) * k;
    }
  }
  return { arm, yaw, pitch, w };
};

/** the knockback's flight / lying / getting up, shared with the gate (python mirrors it) */
const KB_FLIGHT = 10;
const awayLocal = (a: Act, at: THREE.Vector3, yawRad: number): [number, number] => {
  // world -> mob-local direction away from the attacker (x = its left, z = forward); no target = straight back
  if (!a.target) return [0, -1];
  let dx = at.x - a.target[0], dz = at.z - a.target[2];
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) return [0, -1];
  dx /= d; dz /= d;
  const c = Math.cos(yawRad), s = Math.sin(yawRad);
  return [dx * c - dz * s, dx * s + dz * c];
};

/** an act's move [fwd, lat] (mob-local, blocks) for this frame's yaw: from its world `move` when withCombat set one */
const moveLocal = (a: Act, yawRad: number, fallback: [number, number]): [number, number] => {
  if (!a.move) return fallback;
  const c = Math.cos(yawRad), s = Math.sin(yawRad), [x, z] = a.move;
  return [s * x + c * z, c * x - s * z];
};
/** the world move of a jumpSlash / dodgeRoll / knockback for a mob at `at` facing `facing` (deg) at the act's frame */
export const combatMove = (a: Act, at: [number, number, number], facing: number): [number, number] | null => {
  const yaw = (-facing * Math.PI) / 180, fw: [number, number] = [Math.sin(yaw), Math.cos(yaw)], lf: [number, number] = [Math.cos(yaw), -Math.sin(yaw)];
  if (a.kind === "jumpSlash") { const d = a.dist ?? 0; return d ? [fw[0] * d, fw[1] * d] : null; }
  if (a.kind === "dodgeRoll") {
    const d = a.dist ?? 2, w = a.way ?? "back";
    const v = w === "forward" ? fw : w === "back" ? [-fw[0], -fw[1]] : w === "left" ? lf : [-lf[0], -lf[1]];
    return [v[0] * d, v[1] * d];
  }
  if (a.kind === "knockback") {
    const d = a.dist ?? 1.4;
    let dx = -fw[0], dz = -fw[1];
    if (a.target) { const ex = at[0] - a.target[0], ez = at[2] - a.target[2], L = Math.hypot(ex, ez); if (L > 1e-4) { dx = ex / L; dz = ez / L; } }
    return [dx * d, dz * d];
  }
  return null;
};

/** add one combat act's pose to the channels (zombies too) */
export const combatPose = (a: Act, frame: number, x: CombatCtx) => {
  const t = frame - a.f, k = a.amt ?? 1, side = a.side ?? "r", S: Ch = side, O: Ch = side === "r" ? "l" : "r";
  const pose = (p: A4): A4 => (side === "r" ? p : mir(p)), other = (p: A4): A4 => (side === "r" ? mir(p) : p);
  const { set, body, o } = x;
  switch (a.kind) {
    case "sprint": {
      const w = env(t, a.ein ?? 4, a.len ?? 30, a.eout ?? 6) * k;
      if (w <= 0) return;
      const ph = frame * 0.55;
      set(S, pose([0.75, 0.25, 0.2, -0.35]), w);
      set(O, other([-0.6 * Math.sin(ph) - 0.2, 0.1, 0.05, -1.3]), w);
      body(0, 0.32 * w); o.head[1] += -0.25 * w;
      return;
    }
    case "swordDraw": {
      // reach behind the shoulder (t -10..-4), then out to guard with an overshoot, held len, eased out
      const w = env(t, 10, a.len ?? 20, a.eout ?? 8) * k;
      if (w <= 0) return;
      const REACH: A4 = [-2.7, -0.6, 0.5, -1.6];
      const arm = t < -4 ? mix(GUARD, REACH, sm((t + 10) / 6)) : mix(REACH, GUARD, over((t + 4) / 7, 1.8));
      set(S, pose(arm), w);
      body(0, 0.05 * bump((t + 4) / 8), 0, (side === "r" ? 1 : -1) * 0.18 * bump((t + 10) / 10));
      return;
    }
    case "swordSlash": {
      const s = slashPose(a, frame);
      if (!s) return;
      const sg = side === "r" ? 1 : -1;
      set(S, pose(s.arm), s.w);
      body(-0.03 * s.w, (0.04 + s.pitch) * s.w, 0, sg * s.yaw * s.w);
      o.head[0] += -sg * s.yaw * 0.5 * s.w;
      if (a.target) {
        const neck = new THREE.Vector3(0, 1.5, 0).add(x.at), d = new THREE.Vector3(...a.target).sub(neck).applyAxisAngle(new THREE.Vector3(0, 1, 0), -x.yawRad);
        o.look = { yaw: Math.atan2(d.x, d.z), pitch: -Math.atan2(d.y, Math.hypot(d.x, d.z)), w: 0.8 * s.w };
      }
      return;
    }
    case "swordBlock": case "parry": {
      const w = env(t + (a.kind === "parry" ? 4 : 0), 4, a.len ?? (a.kind === "parry" ? 10 : 20), a.eout ?? 8) * k;
      if (w <= 0) return;
      const kick = a.kind === "parry" && t >= 0 ? Math.exp(-t / 3) * Math.min(1, t + 0.5) : 0;
      set(S, pose([BLOCK[0] + 0.45 * kick, BLOCK[1] + 0.2 * kick, BLOCK[2], BLOCK[3] - 0.3 * kick]), w);
      set(O, other([-0.5, -0.3, 0, -0.9]), w * 0.6);
      body(-0.03 * w, 0.05 * w - 0.08 * kick, 0, 0, -0.06 * kick);
      o.head[1] += -0.05 * kick;
      return;
    }
    case "jumpSlash": {
      const L = a.len ?? 14, H = a.height ?? 1, t0 = -L - 4;
      const [mf, ml] = moveLocal(a, x.yawRad, [a.dist ?? 0, 0]);
      if (t < t0 || t > 20) {
        if (t > 20) body(0, 0, 0, 0, mf, ml);
        return;
      }
      // crouch (t0..-L), air (-L..0, a parabola), the chop on landing (0), a squat (0..6), stand (6..14)
      const air = c01((t + L) / L), crouch = t < -L ? bump((t - t0) / 8) : t > 0 ? bump(t / 12) : 0;
      body(H * 4 * air * (1 - air) * (t < 0 ? 1 : 0) - 0.3 * crouch, 0.25 * crouch + 0.12 * bump(air), 0, 0, mf * sm(air), ml * sm(air));
      if (crouch > 0) { set("rl", [-0.9 * crouch, 0.05, 0.04, 1.8 * crouch], 1); set("ll", [-0.9 * crouch, -0.05, -0.04, 1.8 * crouch], 1); }
      if (t > -L && t < 0) { const tuck = bump(air); set("rl", [-0.6 * tuck, 0.05, 0.05, 1.2 * tuck], 1); set("ll", [-0.3 * tuck, -0.05, -0.05, 0.8 * tuck], 1); }
      // the blade: up overhead on the way up, the down chop through the landing
      const D = SLASH.down, u = (t + STRIKE0) / (STRIKE0 + STRIKE1);
      const arm = t < -STRIKE0 ? mix(GUARD, D.a, sm((t + L + 4) / (L * 0.6))) : mix(D.a, D.b, 1 - (1 - c01(u)) ** 3);
      const w = env(t, L + 4, 6, 8) * k;
      set(S, pose(arm), w); set(O, other([-2.2, -0.4, 0.3, -0.6]), w * 0.7 * (t < 0 ? 1 : 0.4));
      o.head[1] += 0.2 * bump(t / 10);
      return;
    }
    case "dodgeRoll": {
      const L = a.len ?? 14, u = c01(t / L);
      if (t < -3) return;
      const way = a.way ?? "back", rot = 2 * Math.PI * sm(u);
      const d0 = a.dist ?? 2, [mf, ml] = moveLocal(a, x.yawRad, [way === "forward" ? d0 : way === "back" ? -d0 : 0, way === "left" ? d0 : way === "right" ? -d0 : 0]);
      const fwd = mf * sm(u), lat = ml * sm(u);
      const w = t < 0 ? sm((t + 3) / 3) : t <= L ? 1 : 1 - sm((t - L) / 4);
      body(-0.22 * bump(u), way === "forward" ? rot : way === "back" ? -rot : 0, way === "left" ? rot : way === "right" ? -rot : 0, 0, fwd, lat);
      if (w <= 0) return;
      set("r", TUCK_ARM, w); set("l", mir(TUCK_ARM), w);
      set("rl", [-1.9, 0.08, 0.05, 2.2], w); set("ll", [-1.9, -0.08, -0.05, 2.2], w);
      o.head[1] += 0.45 * w;
      return;
    }
    case "knockback": {
      if (t < 0) return;
      const dist = a.dist ?? 1.4, H = a.height ?? 0.4, down = a.down ?? true, lie = a.len ?? 20, up = a.eout ?? 14;
      const u = c01(t / KB_FLIGHT), [lx0, lz0] = awayLocal(a, x.at, x.yawRad), [mf, ml] = moveLocal(a, x.yawRad, [lz0 * dist, lx0 * dist]);
      const m = outQ(u), lz = mf, lx = ml;
      // the throw persists: the body ends where it was knocked to
      const hop = H * Math.sin(Math.PI * u) * (u < 1 ? 1 : 0);
      if (!down) {
        body(hop, -0.35 * bump(u * 1.2), 0, 0, lz * m, lx * m);
        set("r", [-1.6, 0.3, 0.5, -0.4], bump(u)); set("l", mir([-1.6, 0.3, 0.5, -0.4]), bump(u));
        o.head[1] += -0.2 * bump(u);
        return;
      }
      const g = t < KB_FLIGHT + lie ? 0 : sm((t - KB_FLIGHT - lie) / up);      // getting up 0..1
      const fall = sm(u) * (1 - g);
      body(hop - 0.6 * fall, -1.5 * fall, 0, 0, lz * m, lx * m);
      const fl = bump(u), lieK = sm((t - KB_FLIGHT + 2) / 4) * (1 - g);
      set("r", mix([-2.2, 0.1, 0.6, -0.3], [-0.2, 0, 1.2, -0.1], lieK), (fl + lieK) * (1 - g * 0.9));
      set("l", mir(mix([-2.2, 0.1, 0.6, -0.3], [-0.2, 0, 1.2, -0.1], lieK)), (fl + lieK) * (1 - g * 0.9));
      set("rl", [-0.6 * fl, 0.1, 0, 0.9 * fl + 0.7 * bump(g)], Math.max(fl, bump(g))); set("ll", [-0.4 * fl, -0.1, 0, 0.6 * fl + 0.7 * bump(g)], Math.max(fl, bump(g)));
      o.head[1] += 0.3 * fl - 0.35 * lieK;
      return;
    }
    case "bowShoot": {
      if (!a.target) return;
      const D = a.ein ?? 14, w = env(t, D, 6, a.eout ?? 8) * k;
      if (w <= 0) return;
      const aim = x.aim("r", new THREE.Vector3(...a.target)), pull = t < 0 ? sm((t + D) / D) : 0;
      // the game's BOW_AND_ARROW pose: both arms up at the target, the string arm turned in and drawn back
      set("r", [aim[0], aim[1] - 0.1, 0, 0], w);
      set("l", [aim[0] + 0.05, aim[1] + 0.5 + 0.15 * pull, 0, -0.25 - 0.9 * pull], w);
      body(0, -0.02 * w, 0, 0.12 * w);
      const neck = new THREE.Vector3(0, 1.5, 0).add(x.at), d = new THREE.Vector3(...a.target).sub(neck).applyAxisAngle(new THREE.Vector3(0, 1, 0), -x.yawRad);
      o.look = { yaw: Math.atan2(d.x, d.z), pitch: -Math.atan2(d.y, Math.hypot(d.x, d.z)), w: 0.95 * w };
      if (t >= 0 && t < 4) body(0, -0.05 * bump(t / 4), 0, 0, -0.03 * bump(t / 4));
      return;
    }
    default: return;
  }
};

/** the strike window of the latest slash with a trail at this frame: sample frames [s0, s1], opacity, colour */
export const slashTrailAt = (acts: Act[] | undefined, frame: number): { s0: number; s1: number; alpha: number; color: string } | null => {
  let out: { s0: number; s1: number; alpha: number; color: string } | null = null;
  for (const a of acts ?? []) {
    if (a.trail === false) continue;
    const hits = a.kind === "swordSlash" ? slashHits(a) : a.kind === "jumpSlash" ? [{ hf: a.f, dir: "down" as SlashDir }] : [];
    for (const h of hits) {
      const a0 = h.hf - STRIKE0, a1 = h.hf + STRIKE1;
      if (frame < a0 + 0.5 || frame > a1 + 6) continue;
      const s1 = Math.min(frame, a1), s0 = Math.max(a0, s1 - 4);
      const alpha = frame <= a1 ? 1 : 1 - (frame - a1) / 6;
      out = { s0, s1, alpha, color: typeof a.trail === "string" ? a.trail : "#dff6ff" };
    }
  }
  return out;
};

/** sparks off a parry and dust where a jump slash / knockback lands (mob-local: x = its left, y up, z forward) */
export const combatMotes = (acts: Act[] | undefined, frame: number, seed: number): Puff[] => {
  const out: Puff[] = [];
  const r = (s: number, k: number) => { const v = Math.sin(s * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (const a of acts ?? []) {
    const t = frame - a.f, sd = seed + a.f;
    if (a.kind === "parry" && t >= 0 && t < 12) {
      const sx = (a.side ?? "r") === "r" ? -0.15 : 0.15;
      for (let j = 0; j < 22; j++) {
        const u = t / (5 + r(sd, j) * 7);
        if (u >= 1) continue;
        const ang = r(sd, j + 20) * Math.PI * 2, sp = 0.5 + 0.8 * r(sd, j + 40);
        out.push({ p: [sx + Math.cos(ang) * sp * u, 1.6 + Math.sin(ang) * sp * u * 0.8 - 0.5 * u * u, 0.7 + 0.35 * u], s: (0.07 + 0.06 * r(sd, j + 60)) * (1 - u), g: 1, c: j % 3 ? [1, 0.85, 0.45] : [1, 1, 0.9] });
      }
    }
    const land = a.kind === "jumpSlash" ? t : a.kind === "knockback" && (a.down ?? true) ? t - KB_FLIGHT : -1;
    if (land >= 0 && land < 16) {
      for (let j = 0; j < 12; j++) {
        const u = land / (10 + r(sd, j) * 6);
        if (u >= 1) continue;
        const ang = (j / 12) * Math.PI * 2 + r(sd, j + 60), sp = 0.5 + 0.5 * r(sd, j + 80);
        out.push({ p: [Math.cos(ang) * sp * outQ(u), 0.08 + 0.25 * u, Math.sin(ang) * sp * outQ(u) + (a.kind === "knockback" ? -0.4 : 0.3)], s: 0.11 * (1 - u * u), g: 0.55 + 0.2 * r(sd, j + 100) });
      }
    }
  }
  return out;
};

/** the bow's pulling stage this frame (1..3 while drawing, 0 after the release), or undefined with no bowShoot near */
export const bowPullAt = (acts: Act[] | undefined, frame: number): number | undefined => {
  let out: number | undefined;
  for (const a of acts ?? []) {
    if (a.kind !== "bowShoot") continue;
    const D = a.ein ?? 14, t = frame - a.f;
    if (t >= -D && t < 0) out = 1 + Math.min(2, Math.floor((3 * (t + D)) / D));
    else if (t >= 0 && t < 14) out = 0;
  }
  return out;
};

/** the held gear item's pop-in scale (swordDraw: hidden until the hand is behind the shoulder), or undefined */
export const drawPopAt = (acts: Act[] | undefined, frame: number): number | undefined => {
  let out: number | undefined;
  for (const a of acts ?? []) {
    if (a.kind !== "swordDraw") continue;
    const t = frame - a.f;
    out = t < -5 ? 0.001 : Math.max(0.001, over((t + 5) / 3, 2));
  }
  return out;
};

type DirLike = { acts?: Record<string, Act[]>; arrows?: unknown[] };
/** the shot's direction with its combat expanded: a knockback adds a red hurt flash (no shove: the act moves the body),
 *  a bowShoot adds an arrow (RaidFx `arrows`) from the bow to the target. `posAt` = a mob's feet and facing (deg). */
export const withCombat = <D extends DirLike>(d: D | undefined, posAt: (id: string, f: number) => { at: [number, number, number]; facing: number } | null): D | undefined => {
  if (!d?.acts) return d;
  let acts: Record<string, Act[]> | null = null, arrows: unknown[] | null = null;
  for (const [id, list] of Object.entries(d.acts)) for (const a of list) {
    if (a.kind === "knockback" || a.kind === "jumpSlash" || a.kind === "dodgeRoll") {
      // the move fixed in world blocks at the act's frame; a knockback's red hurt flash (no shove: the act moves it)
      const p = posAt(id, a.f), mv = p ? combatMove(a, p.at, p.facing) : null;
      acts ??= { ...d.acts };
      const cur: Act[] = acts[id] ?? list, i = cur.indexOf(a);
      const next = [...cur];
      if (mv) next[i] = { ...a, move: mv };
      if (a.kind === "knockback") next.push({ kind: "hurt", f: a.f, target: a.target, dist: 0 } as Act);
      acts[id] = next;
    }
    if (a.kind === "bowShoot" && a.target) {
      const p = posAt(id, a.f);
      if (!p) continue;
      const yaw = (-p.facing * Math.PI) / 180, fw = [Math.sin(yaw), Math.cos(yaw)], lf = [Math.cos(yaw), -Math.sin(yaw)];
      // the bow: in front of the chest, a little to the right of centre
      const from: [number, number, number] = [p.at[0] + fw[0] * 0.55 - lf[0] * 0.12, p.at[1] + 1.42, p.at[2] + fw[1] * 0.55 - lf[1] * 0.12];
      let to: [number, number, number] = [...a.target];
      let dist = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      // a miss flies on past the target and sticks in the ground (the shooter's floor), at most 2.5x as far
      if (!a.hit && dist > 1e-3) {
        const dv = [(to[0] - from[0]) / dist, (to[1] - from[1]) / dist, (to[2] - from[2]) / dist];
        let L = dist * 2.5;
        if (dv[1] < -1e-3) L = Math.min(L, (p.at[1] - from[1]) / dv[1]);
        to = [from[0] + dv[0] * L, from[1] + dv[1] * L, from[2] + dv[2] * L];
        dist = L;
      }
      arrows ??= [...(d.arrows ?? [])];
      arrows.push({ f: a.f, from, to, n: a.n ?? Math.max(3, Math.round(dist / 1.5)), arc: a.height ?? Math.min(0.6, dist * 0.02), hit: a.hit, dist: a.dist ?? 0.35 });
    }
  }
  return acts || arrows ? { ...d, ...(acts ? { acts } : {}), ...(arrows ? { arrows } : {}) } : d;
};
