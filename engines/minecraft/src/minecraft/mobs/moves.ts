// Whole-body fight animation by key poses (act `moves`): an animator's keys for the hips, the chest, both hands, the blade and both
// feet, joined by curves that never overshoot. The hips lead the arms by a frame; a key marked `hit` is reached at full speed and
// stops dead (a blow that lands or is caught). The hands are placed by where they are and where the blade points, not by angles.
import * as THREE from "three";
import type { Act, ActOffsets } from "./acts";
import { DISPLAY, displayed } from "../props/HandItems";

type V3 = [number, number, number];
/** one key pose. Places are in the fighter's own space in blocks: x = its left, y = up from the floor, z = forward (hands: as if it stood upright) */
export type MoveKey = {
  f: number;
  /** the right fist, and the way the blade points from it */
  hand?: V3; blade?: V3;
  /** 0..1: the left hand on the hilt too; else the place of the left fist */
  two?: number; left?: V3;
  /** where on the shaft that hand is, blocks along the way the blade points from the right fist (default -0.17, behind it; a spear or an oar: 0.5) */
  grip?: number;
  /** the way what the left hand holds points (a second blade); without it the game's own hold */
  blade_l?: V3;
  /** where each foot stands [x, z, height] */
  foot_r?: [number, number, number?]; foot_l?: [number, number, number?];
  /** radians: lean forward, lean to its left, the shoulders turned to its left over standing feet; spin = the whole body with the feet */
  lean?: number; tilt?: number; turn?: number; spin?: number;
  /** blocks: sink (+ = down), step forward and to its left */
  sink?: number; fwd?: number; side?: number;
  /** the head on top of "eyes on the foe": [yaw, pitch, roll] */
  head?: V3;
  /** reached at full speed, then it stands */
  hit?: boolean;
};

const CH = 24, LEAD = 0.9;
const REST: MoveKey = { f: 0, hand: [-0.3, 0.85, 0.35], blade: [0, 0.5, 1], two: 0, left: [0.36, 0.85, 0.12], grip: -0.17, foot_r: [-0.12, 0], foot_l: [0.12, 0], lean: 0, tilt: 0, turn: 0, spin: 0, sink: 0, fwd: 0, side: 0, head: [0, 0, 0] };
/** a key as one row of numbers; what it does not name stays as in the key before */
const row = (k: MoveKey): number[] => {
  const b = new THREE.Vector3(...k.blade!).normalize();
  return [...k.hand!, b.x, b.y, b.z, k.two!, ...k.left!, k.foot_r![0], k.foot_r![1], k.foot_r![2] ?? 0, k.foot_l![0], k.foot_l![1], k.foot_l![2] ?? 0, k.lean!, k.tilt!, k.turn!, k.spin!, k.sink!, k.fwd!, k.side!, 0];
};
type Track = { f: number[]; v: number[][]; head: V3[]; into: number[][]; out: number[][] };
const memo = new WeakMap<MoveKey[], Track>();
const track = (keys: MoveKey[]): Track => {
  const got = memo.get(keys);
  if (got) return got;
  let last = REST;
  const full = [...keys].sort((a, b) => a.f - b.f).map((k) => (last = { ...last, hit: false, ...k })), f = full.map((k) => k.f), v = full.map((k) => [...row(k).slice(0, CH - 1), ...k.head!, k.grip!, ...(k.blade_l ? new THREE.Vector3(...k.blade_l).normalize().toArray() : [0, 0, 0])]), n = f.length, C = v[0].length;
  const into = v.map(() => new Array(C).fill(0)), out = v.map(() => new Array(C).fill(0));
  for (let c = 0; c < C; c++) for (let i = 0; i < n; i++) {
    const a = i > 0 ? (v[i][c] - v[i - 1][c]) / (f[i] - f[i - 1]) : 0, b = i < n - 1 ? (v[i + 1][c] - v[i][c]) / (f[i + 1] - f[i]) : 0;
    // a slope that never makes the curve pass a key (Fritsch and Carlson)
    const m = a * b > 0 ? (2 * a * b) / (a + b) : 0;
    into[i][c] = full[i].hit ? 1.9 * a : m; out[i][c] = full[i].hit ? 0 : m;
  }
  const t: Track = { f, v, head: [], into, out };
  memo.set(keys, t);
  return t;
};
const at = (t: Track, x: number): number[] => {
  const n = t.f.length;
  if (x <= t.f[0]) return t.v[0];
  if (x >= t.f[n - 1]) return t.v[n - 1];
  let i = 0; while (t.f[i + 1] < x) i++;
  const h = t.f[i + 1] - t.f[i], u = (x - t.f[i]) / h, u2 = u * u, u3 = u2 * u;
  return t.v[i].map((p, c) => (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * h * t.out[i][c] + (3 * u2 - 2 * u3) * t.v[i + 1][c] + (u3 - u2) * h * t.into[i + 1][c]);
};

/** the act that rules this frame */
export const movesAt = (acts: Act[] | undefined, frame: number): Act | undefined => acts?.find((a) => a.kind === "moves" && a.keys?.length && frame >= a.f && frame <= a.f + (a.len ?? Infinity));

const UPPER = 4, FORE = 6;
/** the arm: turned from the shoulder so that the fist is on the point; the elbow bends as far as it must, and hangs down and out */
const armTo = (side: 1 | -1, sh: THREE.Vector3, to: V3): { e: V3; elbow: number; fore: THREE.Vector3 } => {
  const d = new THREE.Vector3(...to).sub(sh), D = Math.min(UPPER + FORE - 0.05, Math.max(2.6, d.length() * 16)), dir = d.normalize();
  const bend = -(Math.PI - Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + FORE * FORE - D * D) / (2 * UPPER * FORE))))), beta = Math.asin(Math.min(1, (FORE * Math.sin(-bend)) / D));
  // the plane of the bend: the elbow away from the body and down; for a raised hand out and forward, for a low one more to the back,
  // so that it never lies on the line to the fist (there the elbow would flip over)
  const rise = dir.y * dir.y * (3 - 2 * Math.abs(dir.y)), up1 = dir.y > 0 ? rise : 0, low1 = dir.y < 0 ? rise : 0;
  const pole = new THREE.Vector3((0.75 + 0.45 * up1) * side, -1 + 0.7 * up1 + 0.6 * low1, -0.35 + 1.5 * up1 - 0.6 * low1), x = new THREE.Vector3().crossVectors(dir, pole).normalize();
  const up = dir.clone().applyAxisAngle(x, beta);                  // the upper arm, on the pole's side of the line to the fist
  // the arm's own axes: it hangs along -y, bends about its x with the fist going forward (+z)
  const Y = up.clone().negate(), X = x.clone(), Z = new THREE.Vector3().crossVectors(X, Y);
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z), "ZYX");
  // body space (y up, z forward) to the model's (y down, z back)
  return { e: [e.x, -e.y, -e.z], elbow: bend, fore: dir.clone().multiplyScalar(D).addScaledVector(up, -UPPER).normalize() };
};
/** the tip of the blade, seen by one who does not turn with the shoulders */
const tipAt = (t: Track, x: number) => { const v = at(t, x), b = at(t, x + LEAD); return new THREE.Vector3(v[3], v[4], v[5]).normalize().multiplyScalar(1.1).add(new THREE.Vector3(v[0], v[1], v[2])).applyAxisAngle(UP, b[18] + b[19]); };
const UP = new THREE.Vector3(0, 1, 0), STEP = 0.5, SOFT = 1.7;
type Roll = { ref: THREE.Vector3[]; ang: number[]; f0: number };
const rolls = new WeakMap<MoveKey[], Roll>();
/** how the blade is rolled about its own length through the whole fight: held, the sharp side goes on from the forearm, away from the
 *  holder; in a cut it looks the way the blade travels. One smooth angle, measured from a side that never turns of itself. */
const rollOf = (a: Act, t: Track, sh: THREE.Vector3): Roll => {
  const got = rolls.get(a.keys!);
  if (got) return got;
  const f0 = t.f[0], n = Math.ceil((t.f[t.f.length - 1] - f0) / STEP) + 1, ref: THREE.Vector3[] = [], raw: number[] = [], w: number[] = [];
  let last = new THREE.Vector3(), now = 0;
  for (let i = 0; i < n; i++) {
    const x = f0 + i * STEP, v = at(t, x), b = at(t, x + LEAD), whole = b[18] + b[19], own = new THREE.Vector3(v[3], v[4], v[5]).normalize(), blade = own.clone().applyAxisAngle(UP, whole);
    const flat = (q: THREE.Vector3) => q.addScaledVector(blade, -q.dot(blade));
    let side = flat(armTo(-1, sh, [v[0], v[1], v[2]]).fore.add(new THREE.Vector3(0, -0.25, 0.12)).applyAxisAngle(UP, whole)), sure = side.length();
    if ((a.cuts ?? []).some(([c0, c1]) => x >= c0 && x <= c1)) {
      const go = flat(tipAt(t, x + 0.4).sub(tipAt(t, x - 0.4)));
      if (go.length() > 0.12) { sure = 1 + 14 * go.length(); side = go; }
    }
    ref.push(i ? flat(ref[i - 1].clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(last, blade))).normalize() : side.clone().normalize());
    const ang = Math.atan2(new THREE.Vector3().crossVectors(ref[i], side).dot(blade), ref[i].dot(side));
    now += Math.atan2(Math.sin(ang - now), Math.cos(ang - now)) * Math.min(1, sure * 1.6);
    raw.push(now); w.push(sure); last = blade;
  }
  const R = Math.ceil((3 * SOFT) / STEP), ang = raw.map((_, i) => {
    let p = 0, q = 0;
    for (let j = -R; j <= R; j++) { const k = Math.max(0, Math.min(n - 1, i + j)), g = Math.exp(-0.5 * ((j * STEP) / SOFT) ** 2) * (0.1 + w[k]); p += g * raw[k]; q += g; }
    return p / q;
  });
  const out: Roll = { ref, ang, f0 };
  rolls.set(a.keys!, out);
  return out;
};
/** the way the sharp side looks at key frame x, in the shoulders' own space */
const edgeOf = (r: Roll, x: number, blade: THREE.Vector3, whole: number): V3 => {
  const n = r.ang.length, u = Math.max(0, Math.min(n - 1, (x - r.f0) / STEP)), i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, i + 1), k = u - i, e = r.ref[i].clone().lerp(r.ref[j], k).applyAxisAngle(UP, -whole);
  return e.addScaledVector(blade, -e.dot(blade)).normalize().applyAxisAngle(blade, r.ang[i] + (r.ang[j] - r.ang[i]) * k).toArray() as V3;
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), soft = (v: number, m: number) => m * Math.tanh(v / m);

/** how high the hips are over a key pose: sunk as asked, and as low as its legs must have them to stand that wide (as in feet.ts) */
const hipsAt = (b: number[]): number => {
  const [turn, , sink, fwd, side] = b.slice(18, 23);
  let low = 0.75 - sink;
  for (const [i, s] of [[10, -1], [13, 1]] as const) {
    const d = Math.min(0.62, Math.hypot(b[i] - side - Math.cos(turn) * s * 0.119, b[i + 1] - fwd + Math.sin(turn) * s * 0.119));
    if (b[i + 2] <= 0.1) low = Math.min(low, b[i + 2] + Math.sqrt(0.735 * 0.735 - d * d));
  }
  return low;
};
/** the end of a low blade stops on the ground its holder stands on: the blade is lifted about the fist as far as it must be */
const overGround = (k: NonNullable<Act["keepOff"]>, hand: V3, blade: THREE.Vector3, lean: number, tilt: number, hips: number): THREE.Vector3 => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, 0, tilt, "YXZ")), h = new THREE.Vector3(hand[0], hand[1] - 0.75, hand[2]).applyQuaternion(q), d = blade.clone().applyQuaternion(q), H = h.y + hips - 0.05;
  const low = Math.max(-0.98, Math.min(0.98, -H / k.reach)), high = Math.max(-0.98, Math.min(0.98, H / k.back)), y = Math.min(Math.max(d.y, low), Math.max(low, high));
  if (y === d.y) return blade;
  const flat = Math.hypot(d.x, d.z) || 1e-6, m = Math.sqrt(1 - y * y) / flat;
  return d.set(d.x * m, y, d.z * m).applyQuaternion(q.invert()).normalize();
};
/** the hand and the blade beside the head and its hat: the fist is moved out of them, and the blade turned about the fist by the smallest angle
 *  that clears them, away from their middle; it grows from nothing as they come near, so nothing jumps */
const clearOf = (k: NonNullable<Act["keepOff"]>, hand: V3, blade: THREE.Vector3, turned: THREE.Quaternion): { hand: V3; blade: THREE.Vector3 } => {
  const inv = turned.clone().invert(), o = new THREE.Vector3(0, 1.5, 0), local = (p: THREE.Vector3) => p.sub(o).applyQuaternion(inv);
  const h = local(new THREE.Vector3(...hand)), d = blade.clone().applyQuaternion(inv), FIST = 0.13, M = 0.045;
  // how far in the fist is: up to its own half size beside a ring it goes straight out from the axis (forward when it is on it)
  let out = 0; const R = Math.max(Math.abs(h.x), Math.abs(h.z));
  for (const [a, b, r] of k.rings) out = Math.max(out, Math.max(0, Math.min(1, (h.y - a + FIST) / 0.08, (b + FIST - h.y) / 0.08)) * (r + FIST - R));
  if (out > 0) { const q = R > 0.05 ? (R + out) / R : 0; if (q) { h.x *= q; h.z *= q; } else h.z = out; }
  const top = k.rings[k.rings.length - 1][1], c = new THREE.Vector3(0, top * 0.55, 0).sub(h).normalize(), p = new THREE.Vector3();
  const hit = (v: THREE.Vector3): number => {
    for (let s = -k.back; s <= k.reach; s += 0.05) {
      if (Math.abs(s) < 0.12) continue;
      p.copy(h).addScaledVector(v, s); const w = Math.max(Math.abs(p.x), Math.abs(p.z));
      for (const [a, b, r] of k.rings) if (p.y > a - M && p.y < b + M && w < r + M) return s;
    }
    return 0;
  };
  const s0 = hit(d); let v = d;
  if (s0) {
    const ax = new THREE.Vector3().crossVectors(c, d); if (ax.length() < 1e-3) ax.set(1, 0, 0);
    ax.normalize().multiplyScalar(s0 > 0 ? 1 : -1);
    const turn = (x: number) => d.clone().applyAxisAngle(ax, x);
    let hi = 0.06; while (hi < 1.9 && hit(turn(hi))) hi += 0.06;
    if (hi < 1.9) { let lo = hi - 0.06; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (hit(turn(m))) lo = m; else hi = m; } v = turn(hi); }
  }
  return { hand: h.applyQuaternion(turned).add(o).toArray() as V3, blade: v.clone().applyQuaternion(turned).normalize() };
};

export const movesPose = (a: Act, frame: number, armY: number): ActOffsets => {
  const t = track(a.keys!), v = at(t, frame - a.f), b = at(t, frame - a.f + LEAD), life = Math.sin(frame * 0.17 + a.f) * 0.012;
  const [lean, tilt, turn, spin, sink, fwd, side] = b.slice(16, 23), hd = v.slice(23, 26), two = v[6], off = a.keepOff;
  let hand = v.slice(0, 3) as V3, blade = new THREE.Vector3(v[3], v[4], v[5]).normalize();
  if (off && !off.under) blade = overGround(off, hand, blade, lean, tilt, hipsAt(b));
  if (off && frame >= (off.from ?? -1e9) && frame <= (off.to ?? 1e9)) ({ hand, blade } = clearOf(off, hand, blade, new THREE.Quaternion().setFromEuler(new THREE.Euler(soft(-lean * 0.75, 0.7) + hd[1], soft(-wrap(turn + spin), 1.15) + hd[0], hd[2] - soft(tilt, 0.6) * 0.5, "YXZ"))));
  const hilt = new THREE.Vector3(...hand).addScaledVector(blade, v[26]), left = new THREE.Vector3(v[7], v[8], v[9]).lerp(hilt, two);
  const sh = (s: 1 | -1) => new THREE.Vector3((s * 5) / 16, 1.5 - armY / 16, 0), R = armTo(-1, sh(-1), hand), L = armTo(1, sh(1), left.toArray() as V3), whole = turn + spin, toe = soft(turn * 0.85, 1.1);
  // a second blade: its sharp side goes on from the forearm
  const bl = new THREE.Vector3(v[27], v[28], v[29]), other = bl.length() > 0.2 ? bl.normalize() : null, el = other && L.fore.clone().add(new THREE.Vector3(0, -0.25, 0.12));
  return {
    r: R.e, l: L.e, rW: 1, lW: 1, rE: R.elbow, lE: L.elbow, head: [0, 0], headRoll: hd[2] - soft(tilt, 0.6) * 0.5, rLeg: [0, toe, 0], lLeg: [0, toe, 0], rKn: 0, lKn: 0, legW: a.stride ? 0 : 1,
    body: { dy: -sink + life * 0.5, pitch: lean + life, roll: tilt, yaw: whole, fwd, lat: side },
    look: { yaw: soft(-wrap(whole), 1.15) + hd[0], pitch: soft(-lean * 0.75, 0.7) + hd[1], w: 1 },
    digits: { rThumb: 0, lThumb: 0, rFinger: 0, lFinger: 0 },
    wrist: blade.toArray() as V3, edge: edgeOf(rollOf(a, t, sh(-1)), frame - a.f, blade, whole), wristL: other?.toArray() as V3 | undefined, edgeL: other && el ? el.addScaledVector(other, -el.dot(other)).normalize().toArray() as V3 : undefined, foot: a.stride ? undefined : { spin, r: v.slice(10, 13) as V3, l: v.slice(13, 16) as V3 },
  };
};

/** the way a blade points in the hand frame when the game holds it: up the diagonal of the item */
const HOLD = Object.fromEntries((["r", "l"] as const).map((h) => { const m = displayed(new THREE.Group(), DISPLAY.handheld, h === "l").matrix; return [h, { along: new THREE.Vector3(1, 1, 0).transformDirection(m), edge: new THREE.Vector3(1, -1, 0).transformDirection(m) }]; })) as Record<"r" | "l", { along: THREE.Vector3; edge: THREE.Vector3 }>;
const basis = (y: THREE.Vector3, x: THREE.Vector3) => { const X = x.clone().addScaledVector(y, -x.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(X, y, new THREE.Vector3().crossVectors(X, y)); };
/** turn what a hand holds (`side`) about the fist until it points along `dir` with its sharp side to `edge` (body space); without `dir` it goes back to the game's hold */
export const turnHeld = (low: THREE.Object3D | undefined, bendAt: number, root: THREE.Object3D, dir?: V3, edge?: V3, side: "r" | "l" = "r") => {
  for (const frame of low?.children ?? []) {
    const u = frame.userData as { rest?: THREE.Matrix4 };
    if (frame.name !== `hand_${side}` || (!dir && !u.rest)) continue;
    u.rest ??= frame.matrix.clone();
    frame.matrix.copy(u.rest);
    if (dir) {
      low!.updateWorldMatrix(true, false);
      const inv = new THREE.Matrix4().copy(low!.matrixWorld).invert(), into = (d: V3) => new THREE.Vector3(d[0], -d[1], -d[2]).transformDirection(root.matrixWorld).transformDirection(inv), rest = HOLD[side].along.clone().transformDirection(u.rest), want = into(dir);
      const p = 9 - bendAt, q = edge ? basis(want, into(edge)).multiply(basis(rest, HOLD[side].edge.clone().multiplyScalar(frame.children.some((c) => c.visible && c.userData.single) ? -1 : 1).transformDirection(u.rest)).transpose()) : new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(rest, want));
      frame.matrix.makeTranslation(0, p, 0).multiply(q).multiply(new THREE.Matrix4().makeTranslation(0, -p, 0)).multiply(u.rest);
    }
    frame.matrixWorldNeedsUpdate = true;
  }
};
