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
const REST: MoveKey = { f: 0, hand: [-0.3, 0.85, 0.35], blade: [0, 0.5, 1], two: 0, left: [0.36, 0.85, 0.12], foot_r: [-0.12, 0], foot_l: [0.12, 0], lean: 0, tilt: 0, turn: 0, spin: 0, sink: 0, fwd: 0, side: 0, head: [0, 0, 0] };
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
  const full = [...keys].sort((a, b) => a.f - b.f).map((k) => (last = { ...last, hit: false, ...k })), f = full.map((k) => k.f), v = full.map((k) => [...row(k).slice(0, CH - 1), ...k.head!]), n = f.length, C = v[0].length;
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
const armTo = (side: 1 | -1, sh: THREE.Vector3, to: V3): { e: V3; elbow: number } => {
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
  return { e: [e.x, -e.y, -e.z], elbow: bend };
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), soft = (v: number, m: number) => m * Math.tanh(v / m);

export const movesPose = (a: Act, frame: number, armY: number): ActOffsets => {
  const t = track(a.keys!), v = at(t, frame - a.f), b = at(t, frame - a.f + LEAD), life = Math.sin(frame * 0.17 + a.f) * 0.012;
  const [lean, tilt, turn, spin, sink, fwd, side] = b.slice(16, 23), hd = v.slice(23, 26), hand = v.slice(0, 3) as V3, blade = new THREE.Vector3(v[3], v[4], v[5]).normalize(), two = v[6];
  const hilt = new THREE.Vector3(...hand).addScaledVector(blade, -0.17), left = new THREE.Vector3(v[7], v[8], v[9]).lerp(hilt, two);
  const sh = (s: 1 | -1) => new THREE.Vector3((s * 5) / 16, 1.5 - armY / 16, 0), R = armTo(-1, sh(-1), hand), L = armTo(1, sh(1), left.toArray() as V3), whole = turn + spin, toe = soft(turn * 0.85, 1.1);
  return {
    r: R.e, l: L.e, rW: 1, lW: 1, rE: R.elbow, lE: L.elbow, head: [0, 0], headRoll: hd[2] - soft(tilt, 0.6) * 0.5, rLeg: [0, toe, 0], lLeg: [0, toe, 0], rKn: 0, lKn: 0, legW: a.stride ? 0 : 1,
    body: { dy: -sink + life * 0.5, pitch: lean + life, roll: tilt, yaw: whole, fwd, lat: side },
    look: { yaw: soft(-wrap(whole), 1.15) + hd[0], pitch: soft(-lean * 0.75, 0.7) + hd[1], w: 1 },
    digits: { rThumb: 0, lThumb: 0, rFinger: 0, lFinger: 0 },
    wrist: blade.toArray() as V3, foot: a.stride ? undefined : { spin, r: v.slice(10, 13) as V3, l: v.slice(13, 16) as V3 },
  };
};

/** the way a blade points in the hand frame when the game holds it: up the diagonal of the item */
const ALONG = new THREE.Vector3(1, 1, 0).transformDirection(displayed(new THREE.Group(), DISPLAY.handheld, false).matrix);
/** turn what the right hand holds about the fist until it points along `dir` (body space); without `dir` it goes back to the game's hold */
export const turnHeld = (low: THREE.Object3D | undefined, bendAt: number, root: THREE.Object3D, dir?: V3) => {
  for (const frame of low?.children ?? []) {
    const u = frame.userData as { rest?: THREE.Matrix4 };
    if (frame.name !== "hand_r" || (!dir && !u.rest)) continue;
    u.rest ??= frame.matrix.clone();
    frame.matrix.copy(u.rest);
    if (dir) {
      low!.updateWorldMatrix(true, false);
      const rest = ALONG.clone().transformDirection(u.rest), want = new THREE.Vector3(dir[0], -dir[1], -dir[2]).transformDirection(root.matrixWorld).transformDirection(new THREE.Matrix4().copy(low!.matrixWorld).invert());
      const p = 9 - bendAt, q = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(rest, want));
      frame.matrix.makeTranslation(0, p, 0).multiply(q).multiply(new THREE.Matrix4().makeTranslation(0, -p, 0)).multiply(u.rest);
    }
    frame.matrixWorldNeedsUpdate = true;
  }
};
