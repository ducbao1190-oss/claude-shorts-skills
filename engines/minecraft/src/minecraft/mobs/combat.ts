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
//   flinch      f = struck: the head snaps back, the chest rocks back half a step and springs back, arms out (~12 f);
//               swordSlash / jumpSlash `hit` = <mob> add one per unparried hit (withCombat), with a red flash + pain face
//   stance      f..f+len: the ready pose, feet apart on bent knees, chest turned, weapon in guard, a light bounce
//   cheer       f..f+len: a watcher's weapon arm pumps up, with small hops (`every` = the beat, default 14 f)
// A swordSlash with `power` (0..1) is a full-body blow. Illagers (vindicator, pillager, evoker) take all of these too.
// The displacements (jumpSlash / dodgeRoll / knockback `dist`) stay after the act; scripts/mccheck/gate.py follows them.
import * as THREE from "three";
import type { Act, ActOffsets } from "./acts";
import type { Puff } from "./life";

export const COMBAT_KINDS = new Set<string>(["sprint", "swordDraw", "swordSlash", "swordBlock", "parry", "jumpSlash", "dodgeRoll", "knockback", "bowShoot", "flinch", "stance", "cheer", "raiseBlade"]);
export type SlashDir = "right" | "left" | "down" | "up" | "cutR" | "cutL";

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
  // level cuts at the chest: the blade lies flat and turns round the body, straight ahead on the contact (use with `flow`)
  cutR: { a: [-0.62, 1.5, 0.2, -0.55], b: [-0.55, -1.05, 0, -0.12], y0: -0.6, y1: 0.6, p: 0.08 },
  cutL: { a: [-0.72, -1.5, -0.1, -0.7], b: [-0.55, 1.1, 0.1, -0.12], y0: 0.6, y1: -0.6, p: 0.08 },
};
const SEQ: SlashDir[] = ["right", "left", "down"];
const BLOCK: A4 = [-1.75, -0.7, 0, -1.25];
/** the braced guard (power): the forearm out in front, the blade upright across the face */
const BRACE: A4 = [-1.05, -0.75, 0.15, -0.6];
const TUCK_ARM: A4 = [-1.0, -0.3, 0.2, -1.6];

/** the hits of a slash act: frame of each contact and its direction */
export const slashHits = (a: Act) => {
  const n = a.n ?? a.slashes?.length ?? 1, P = a.every ?? 10;
  return Array.from({ length: n }, (_, i) => ({ hf: a.f + i * P, dir: (a.slashes?.[i] ?? SEQ[i % SEQ.length]) as SlashDir }));
};
/** the strike runs from hf - 2.5 to hf + 1.5 (wound -> through) */
const STRIKE0 = 2.5, STRIKE1 = 1.5;

/** how far a strike carries past its end pose (the follow-through), settling back over a few frames */
const OVERSHOOT = 0.14;
const strikeK = (u: number) => (1 + OVERSHOOT) * (1 - (1 - c01(u)) ** 3);
/** a blow caught on a guard: half way through at the contact, thrown back a little, then held there */
const clashK = (dt: number, c?: number) => (dt < 0 ? (c ?? 0.52) * sm((dt + STRIKE0) / STRIKE0) : (c ?? 0.52) - (c === undefined ? 0.3 : 0.1) * Math.exp(-dt / 5) * Math.min(1, dt / 1.5));
/** where a level cut or an overhead one meets the guard: the blade points at the other fighter */
const CATCH: Partial<Record<SlashDir, number>> = { cutR: 0.5, cutL: 0.5 };
const settleK = (dt: number) => 1 + OVERSHOOT * Math.exp(-Math.max(0, dt) / 2.5);
const mixY = (y0: number, y1: number, k: number) => y0 + (y1 - y0) * k;

/** `flow`: the strike runs from hf - 4 to hf + 3; it gathers speed from nothing, is fastest at the contact and dies away */
const FLOW0 = 4, FLOW1 = 3, flowK = (u: number) => 1 - (1 - c01(u) ** 2) ** 3;
const flowPose = (a: Act, frame: number, hits: { hf: number; dir: SlashDir }[]) => {
  const last = hits[hits.length - 1], ein = a.ein ?? 12, w = env(frame - hits[0].hf, ein, last.hf - hits[0].hf + FLOW1 + (a.len ?? 3), a.eout ?? 13) * (a.amt ?? 1);
  if (w <= 0) return null;
  let arm: A4 = SLASH[hits[0].dir].a, yaw = SLASH[hits[0].dir].y0 * 1.25, coil = 0, pitch = 0, lunge = 0;
  hits.forEach((h, i) => {
    const s = SLASH[h.dir], t = frame - h.hf, k = flowK((t + FLOW0) / (FLOW0 + FLOW1)), t0 = i ? hits[i - 1].hf + FLOW1 - 1 : h.hf - ein;
    if (t < -FLOW0 - 0.001 ? frame >= t0 : i === 0 || t >= -FLOW0) {
      if (i && t < -FLOW0) { const v = sm((frame - t0) / Math.max(1, h.hf - FLOW0 - t0)), q = SLASH[hits[i - 1].dir]; arm = mix(q.b, s.a, v); yaw = mixY(q.y1, s.y0 * 1.25, v); }
      else { arm = mix(s.a, s.b, k); yaw = mixY(s.y0 * 1.25, s.y1, k); }
    }
    coil = Math.max(coil, sm((frame - t0) / Math.max(1, h.hf - FLOW0 - t0)) * (1 - sm((t + FLOW0) / 4)));
    const b = bump((t + FLOW0) / (FLOW0 + FLOW1 + 4)); pitch += s.p * b * b;
    lunge = Math.max(lunge, sm((t + 6) / 7) * (1 - sm((t - 2) / 13)));
  });
  return { arm, yaw, pitch, w, lunge, coil };
};

/** a slash act's arm pose, body twist, lunge and wind-up coil at t (frame - a.f), or null outside it.
 *  Each hit: the wind-up coils the shoulders past the start pose and sinks the hips, the strike whips through in
 *  ~4 f with a step in (the lunge returns after), the blade carries past the end pose and settles. */
const slashPose = (a: Act, frame: number): { arm: A4; yaw: number; pitch: number; w: number; lunge: number; coil: number } | null => {
  const hits = slashHits(a), last = hits[hits.length - 1], hold = a.len ?? 4;
  const w = a.flow ? 1 : env(frame - hits[0].hf, 8, last.hf - hits[0].hf + STRIKE1 + hold, a.eout ?? 8) * (a.amt ?? 1);
  if (w <= 0) return null;
  if (a.flow) return flowPose(a, frame, hits);
  const caught = (h: { hf: number }) => !!a.clash?.some((c) => Math.abs(c - h.hf) <= 1.5);
  /** how far hit h has swung (0 wound .. 1 through) after its strike began */
  const swung = (h: { hf: number; dir: SlashDir }) => (caught(h) ? clashK(frame - h.hf, a.catch ?? CATCH[h.dir]) : settleK(frame - h.hf - STRIKE1));
  let i = hits.findIndex((h) => frame < h.hf + STRIKE1);
  if (i < 0) i = hits.length;
  let arm: A4, yaw: number, pitch = 0, coil = 0;
  if (i === hits.length) { const s = SLASH[last.dir], k = swung(last); arm = mix(s.a, s.b, k); yaw = mixY(s.y0, s.y1, k); }
  else {
    const h = hits[i], s = SLASH[h.dir], u = (frame - (h.hf - STRIKE0)) / (STRIKE0 + STRIKE1);
    if (u >= 0) {
      // the strike: a fast ease past the end pose, the lean peaks on the contact
      const k = caught(h) ? clashK(frame - h.hf, a.catch ?? CATCH[h.dir]) : strikeK(u);
      arm = mix(s.a, s.b, k); yaw = mixY(s.y0 * 1.25, s.y1, k); pitch = s.p * bump(u);
      coil = 1 - c01(u * 2);
    } else {
      // the wind-up into this hit: from guard (first hit) or from the previous follow-through, coiled 25 % past
      const prev = i ? SLASH[hits[i - 1].dir] : null;
      const pk = prev ? swung(hits[i - 1]) : 0;
      const from: A4 = prev ? mix(prev.a, prev.b, pk) : GUARD, y0 = prev ? mixY(prev.y0, prev.y1, pk) : 0;
      const t0 = i ? hits[i - 1].hf + STRIKE1 : h.hf - STRIKE0 - 8, k = over((frame - t0) / Math.max(1, h.hf - STRIKE0 - t0), 1.2);
      arm = mix(from, s.a, k); yaw = y0 + (s.y0 * 1.25 - y0) * k;
      coil = sm((frame - t0) / Math.max(1, h.hf - STRIKE0 - t0));
    }
  }
  // the step in: up to the contact (hf - 3 .. hf + 1), back over 8 f (a combo keeps stepping on every hit)
  let lunge = 0;
  for (const h of hits) {
    const t = frame - h.hf;
    lunge = Math.max(lunge, t < -3 || t > 9 ? 0 : t <= 1 ? sm((t + 3) / 4) : 1 - sm((t - 1) / 8));
  }
  return { arm, yaw, pitch, w, lunge, coil };
};

/** legs apart front to back with both feet on the floor: `lead` steps in front, s = 0..1 (1 = a deep lunge); returns
 *  the hip drop (blocks) */
const split = (set: CombatCtx["set"], lead: "r" | "l", s: number, w: number): number => {
  const fA = -0.95 * s, fK = 0.85 * s, bA = 0.62 * s, bK = 0.12 * s, F: Ch = lead === "r" ? "rl" : "ll", B: Ch = lead === "r" ? "ll" : "rl";
  const out = lead === "r" ? 1 : -1;
  set(F, [fA, 0.05 * out, 0.06 * out * s, fK], w); set(B, [bA, -0.25 * out * s, -0.1 * out * s, bK], w);
  const hang = (a: number, k: number) => 0.375 * (Math.cos(a) + Math.cos(a + k));
  return -(0.75 - Math.max(hang(fA, fK), hang(bA, bK))) * w;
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

/** how far a mob's jump slashes, rolls and knockbacks have carried it by frame `f` (world blocks, from withCombat's
 *  `move`; the same curves as combatPose): what follows an actor (an aura, a dash streak) adds it to the mob's path */
export const combatShift = (acts: Act[] | undefined, f: number): [number, number, number] => {
  const out: [number, number, number] = [0, 0, 0];
  for (const a of acts ?? []) {
    if (!a.move || (a.kind !== "jumpSlash" && a.kind !== "dodgeRoll" && a.kind !== "knockback")) continue;
    const t = f - a.f, L = a.len ?? 14, u = a.kind === "jumpSlash" ? c01((t + L) / L) : c01(t / (a.kind === "dodgeRoll" ? L : KB_FLIGHT)), m = a.kind === "knockback" ? outQ(u) : sm(u);
    out[0] += a.move[0] * m; out[2] += a.move[1] * m;
    if (u > 0 && u < 1) out[1] += a.kind === "jumpSlash" ? (a.height ?? 1) * 4 * u * (1 - u) : a.kind === "knockback" ? (a.height ?? 0.4) * Math.sin(Math.PI * u) : 0;
  }
  return out;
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
      const sg = side === "r" ? 1 : -1, pw = a.power ?? 0;
      const L = (a.lunge ?? 0.25 + 0.35 * pw) * s.lunge;
      if (pw > 0) {
        // a full-body blow: from a wide base into a deep lunge, the shoulders far round and back through, leaning in
        const drop = split(set, side === "r" ? "l" : "r", (0.45 + 0.55 * s.lunge) * pw, s.w);
        body(drop - 0.05 * s.coil * pw * s.w, (0.2 * s.lunge - 0.06 * s.coil) * pw * s.w, -sg * 0.12 * s.yaw * 2 * pw * s.w, sg * s.yaw * 0.9 * pw * s.w);
      }
      set(S, pose(s.arm), s.w);
      // the off arm swings back against the strike (balance), the hips sink on the wind-up, the chest leans into the hit
      set(O, other([0.35 - 0.5 * s.lunge, -0.2, 0.25 + 0.15 * s.coil, -0.5]), s.w * 0.7);
      body((-0.03 - 0.07 * s.coil - 0.04 * s.lunge) * s.w, (0.04 + s.pitch - 0.05 * s.coil + 0.1 * s.lunge) * s.w, 0, sg * s.yaw * s.w, L * s.w);
      // the step: the off-side foot leads (a right-handed slash steps in on the left), the back knee bends
      if (s.lunge > 0.01 && pw <= 0) {
        set(side === "r" ? "ll" : "rl", [-0.55 * s.lunge, 0, 0, 0.45 * s.lunge], s.w);
        set(side === "r" ? "rl" : "ll", [0.4 * s.lunge, 0, 0, 0.25 * s.lunge], s.w);
      }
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
      const g0 = mix(BLOCK, BRACE, a.power ?? 0);
      set(S, pose([g0[0] + 0.45 * kick, g0[1] + 0.2 * kick, g0[2], g0[3] - 0.3 * kick]), w);
      set(O, other([-0.5, -0.3, 0, -0.9]), w * 0.6);
      body(-0.03 * w, 0.05 * w - 0.08 * kick, 0, 0, -0.06 * kick);
      if (a.power) {
        // braced: a wide base under the guard, driven back and down by the blow, the off hand behind the blade
        const pw = a.power, sg = side === "r" ? 1 : -1, drop = split(set, side === "r" ? "l" : "r", (0.6 + 0.2 * kick) * pw, w);
        body(drop - 0.05 * kick * pw, (0.1 - 0.16 * kick) * pw * w, 0, -sg * 0.3 * pw * w, -0.16 * kick * pw);
        o.head[0] += sg * 0.3 * pw * w;
        set(O, other([-1.35, -0.55, 0, -0.9]), w * 0.8 * pw);
      }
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
    case "stance": {
      const w = env(t, a.ein ?? 6, a.len ?? 40, a.eout ?? 6) * k;
      if (w <= 0) return;
      const b = Math.sin(frame * 0.24 + a.f), sg = side === "r" ? 1 : -1;
      const drop = split(set, side === "r" ? "l" : "r", 0.5 + 0.05 * b, w);
      set(S, pose([-1.15 + 0.05 * b, -0.25, 0.1, -0.95]), w); set(O, other([-0.75 - 0.05 * b, -0.35, 0.15, -1.2]), w);
      body(drop, (0.12 + 0.015 * b) * w, 0, sg * -0.38 * w);
      o.head[0] += sg * 0.38 * w; o.head[1] += -0.08 * w;
      return;
    }
    case "cheer": {
      const w = env(t, 5, a.len ?? 60, 8) * k;
      if (w <= 0) return;
      const B = a.every ?? 14, u = (((t % B) + B) % B) / B, hop = bump(u * 1.6), pump = Math.sin(u * 2 * Math.PI);
      set(S, pose([-2.7 - 0.3 * pump, 0.1, 0.15, -0.35 + 0.3 * pump]), w); set(O, other([-0.9 - 0.4 * pump, -0.2, 0.3, -1.1]), w);
      set("rl", [-0.12 * hop, 0, 0.05, 0.3 * hop], w); set("ll", [-0.05 * hop, 0, -0.05, 0.2 * hop], w);
      body(0.13 * hop * w, -0.05 * w);
      return;
    }
    case "raiseBlade": {
      const w = env(t, a.ein ?? 12, a.len ?? 40, a.eout ?? 10) * k;
      if (w <= 0) return;
      const b = Math.sin(frame * 0.2 + a.f) * 0.02;
      // the forearm bent back a quarter turn less than the arm is raised: the blade stands straight up over the head
      set(S, pose([-2.35 + b, 0.1, -0.12, 0.72]), w); set(O, other([0.25, 0, 0.35, -0.5]), w);
      set("rl", [0.12, 0.1, 0.08, 0.05], w); set("ll", [-0.18, -0.1, -0.08, 0.12], w);
      body(0, -0.05 * w); o.head[1] += -0.12 * w;
      return;
    }
    case "flinch": {
      if (t < 0 || t > 14) return;
      // a 1.5 f snap, then a springy decay; `side` = the side the blow comes from (default its right)
      const j = (t < 1.5 ? sm(t / 1.5) : Math.exp(-(t - 1.5) / 3.5) * Math.cos((t - 1.5) * 0.35)) * k;
      const sg = (a.side ?? "r") === "r" ? 1 : -1;
      body(-0.04 * Math.abs(j), -0.24 * j, 0.07 * sg * j, 0.18 * sg * j, -(a.dist ?? 0.16) * j);
      o.head[1] += -0.4 * j; o.head[0] += 0.2 * sg * j;
      set("r", [-0.7, 0, 0.75, -0.5], Math.abs(j) * 0.85); set("l", mir([-0.7, 0, 0.75, -0.5]), Math.abs(j) * 0.85);
      set("rl", [-0.35 * j, 0, 0, 0.5 * Math.abs(j)], Math.abs(j));
      return;
    }
    case "bowShoot": {
      if (!a.target) return;
      const D = a.ein ?? 14, w = env(t, D, 6, a.eout ?? 8) * k;
      if (w <= 0) return;
      const aim = x.aim("r", new THREE.Vector3(...a.target)), pull = t < 0 ? sm((t + D) / D) : 0;
      // the game's BOW_AND_ARROW pose: both arms up at the target, the string arm turned in and drawn back
      set("r", [aim[0], aim[1] - 0.1, 0, 0], w);
      // aimed steeply up, the string arm stays below the chin (raised as high as the bow arm it would go through the face)
      const steep = sm((-aim[0] - 1.75) / 0.6);
      set("l", [aim[0] + 0.05 + 1.3 * steep, aim[1] + 0.5 + 0.15 * pull, 0, -0.25 - (0.9 + 0.75 * steep) * pull], w);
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
    for (const [c0, c1] of (a.kind === "moves" && a.cuts) || []) {
      const a0 = a.f + c0, a1 = a.f + c1;
      if (frame < a0 + 0.5 || frame > a1 + 5) continue;
      const s1 = Math.min(frame, a1);
      out = { s0: Math.max(a0, s1 - 3.5), s1, alpha: frame <= a1 ? 1 : 1 - (frame - a1) / 5, color: typeof a.trail === "string" ? a.trail : "#dff6ff" };
    }
    const hits = a.kind === "swordSlash" ? slashHits(a) : a.kind === "jumpSlash" ? [{ hf: a.f, dir: "down" as SlashDir }] : [];
    for (const h of hits) {
      const a0 = h.hf - (a.flow ? FLOW0 - 0.5 : STRIKE0), a1 = h.hf + (a.flow ? FLOW1 - 0.5 : STRIKE1);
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
    if (a.kind === "parry" && a.trail !== false && t >= 0 && t < 12) {
      const sx = (a.side ?? "r") === "r" ? -0.15 : 0.15;
      const pw = a.power ?? 0;
      for (let j = 0; j < 22 + 26 * pw; j++) {
        const u = t / (5 + r(sd, j) * 7);
        if (u >= 1) continue;
        const ang = r(sd, j + 20) * Math.PI * 2, sp = (0.5 + 0.8 * r(sd, j + 40)) * (1 + 0.8 * pw * r(sd, j + 80));
        out.push({ p: [sx + Math.cos(ang) * sp * u, 1.6 + Math.sin(ang) * sp * u * 0.8 - 0.5 * u * u, 0.7 + 0.35 * u], s: (0.07 + 0.06 * r(sd, j + 60)) * (1 - u), g: 1, c: j % 3 ? [1, 0.85, 0.45] : [1, 1, 0.9] });
      }
    }
    if (a.kind === "flinch" && t >= 0 && t < 10) {
      // the game's crit stars: pale gold flecks burst off the chest toward the blow and fall
      for (let j = 0; j < 16; j++) {
        const u = t / (6 + r(sd, j) * 5);
        if (u >= 1) continue;
        const ang = r(sd, j + 20) * Math.PI * 2, sp = 0.5 + 0.7 * r(sd, j + 40);
        out.push({ p: [Math.cos(ang) * sp * outQ(u), 1.25 + Math.sin(ang) * sp * 0.7 * outQ(u) - 0.6 * u * u, 0.35 + 0.5 * outQ(u) * r(sd, j + 50)], s: (0.06 + 0.05 * r(sd, j + 60)) * (1 - u), g: 1, c: j % 4 ? [1, 0.9, 0.6] : [1, 1, 1] });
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

type EmoKey = import("./face").EmotionKey;
type DirLike = { acts?: Record<string, Act[]>; arrows?: unknown[]; emotion?: Record<string, EmoKey[]> };

/** the frames a slash / jump slash strikes `hit` and that mob does not parry or block (within 3 f) */
export const landedHits = (a: Act, acts: Record<string, Act[]>): number[] => {
  if (!a.hit || (a.kind !== "swordSlash" && a.kind !== "jumpSlash")) return [];
  const fs = a.kind === "swordSlash" ? slashHits(a).map((h) => h.hf) : [a.f];
  const def = acts[a.hit] ?? [];
  return fs.filter((f) => !def.some((b) => (b.kind === "parry" || b.kind === "swordBlock" || b.kind === "dodgeRoll") && (b.kind === "swordBlock" ? f >= b.f - 4 && f <= b.f + (b.len ?? 20) : Math.abs(b.f - f) <= 3)));
};
/** the shot's direction with its combat expanded: a knockback adds a red hurt flash (no shove: the act moves the body),
 *  a bowShoot adds an arrow (RaidFx `arrows`) from the bow to the target. `posAt` = a mob's feet and facing (deg). */
export const withCombat = <D extends DirLike>(d: D | undefined, posAt: (id: string, f: number) => { at: [number, number, number]; facing: number } | null): D | undefined => {
  if (!d?.acts) return d;
  let acts: Record<string, Act[]> | null = null, arrows: unknown[] | null = null, emotion: Record<string, EmoKey[]> | null = null;
  // hit reactions: a flinch + a red flash (no shove) + a pain face on every landed hit (a knockback takes over its own);
  // the flinch and the face start 1 f before the contact, so a hit-stop freeze holds the snap, not the calm before it
  const struck: Record<string, number[]> = {};
  for (const [id, list] of Object.entries(d.acts)) for (const a of list) {
    const fs = landedHits(a, d.acts), v = a.hit;
    if (!fs.length || !v) continue;
    const from = posAt(id, a.f)?.at;
    for (const f of fs) {
      if ((d.acts[v] ?? []).some((b) => b.kind === "knockback" && b.f >= f && b.f <= f + 3)) continue;
      acts ??= { ...d.acts };
      const left = a.kind === "swordSlash" && slashHits(a).find((h) => h.hf === f)?.dir.endsWith("L") || slashHits(a).find((h) => h.hf === f)?.dir === "left";
      acts[v] = [...(acts[v] ?? []), { kind: "flinch", f: f - 1, side: left ? "l" : "r" } as Act, { kind: "hurt", f, target: from, dist: 0 } as Act];
      (struck[v] ??= []).push(f);
    }
  }
  for (const [v, fs] of Object.entries(struck)) {
    // the pain face over each hit (f - 1 .. f + 14), then back to whatever the mob's own keys say there
    const own = [...(d.emotion?.[v] ?? [])].sort((x, y) => x.f - y.f);
    const at = (f: number): EmoKey => [...own].reverse().find((e) => e.f <= f) ?? own[0] ?? { f: 0, emotion: "neutral" };
    const wins = fs.sort((x, y) => x - y).map((f) => [f - 1, f + 14] as [number, number]);
    const inWin = (f: number) => wins.some(([a0, a1]) => f >= a0 && f <= a1);
    const out: EmoKey[] = [{ ...at(0), f: Math.min(0, own[0]?.f ?? 0) }, ...own.filter((e) => !inWin(e.f))];
    for (const [a0, a1] of wins) {
      out.push({ f: a0, emotion: "pain", len: 1 });
      if (!inWin(a1 + 1)) out.push({ ...at(a1), f: a1, len: 6 });
    }
    emotion ??= { ...(d.emotion ?? {}) };
    emotion[v] = out.sort((x, y) => x.f - y.f);
  }
  // blade on blade: a full-body blow that another mob parries on the frame is caught there, not swung through
  for (const [id, list] of Object.entries(d.acts)) list.forEach((a, i) => {
    if (a.kind !== "swordSlash" || !a.power || a.clash) return;
    const met = slashHits(a).map((h) => h.hf).filter((f) => Object.entries(d.acts!).some(([o, l]) => o !== id && l.some((b) => b.kind === "parry" && Math.abs(b.f - f) <= 1)));
    if (!met.length) return;
    acts ??= { ...d.acts };
    const next = [...(acts[id] ?? list)];
    next[i] = { ...next[i], clash: met };
    acts[id] = next;
  });
  for (const [id, list] of Object.entries(d.acts)) for (const a of list) {
    if (a.kind === "knockback" || a.kind === "jumpSlash" || a.kind === "dodgeRoll") {
      // the move fixed in world blocks at the act's frame; a knockback's red hurt flash (no shove: the act moves it)
      const p = posAt(id, a.f), mv = p ? combatMove(a, p.at, p.facing) : null;
      acts ??= { ...d.acts };
      const cur: Act[] = acts[id] ?? list, i = cur.indexOf(a);
      if (i < 0) continue;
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
  return acts || arrows || emotion ? { ...d, ...(acts ? { acts } : {}), ...(arrows ? { arrows } : {}), ...(emotion ? { emotion } : {}) } : d;
};
