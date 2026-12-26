// Cloth, hair and small things that hang: a sculpted box with a `hang` (armor3d.ts) turns about a hinge instead of being stuck
// to the body. The hinge follows the body, the hanging end follows the hinge a little later: it is pulled to where it would
// hang, held back by the air, and swings past when the body stops. Mob.tsx plays the last frames again for every picture, so
// any frame renders the same alone.
import * as THREE from "three";
import type { V3 } from "./armor3d";
import type { Bend } from "./Mob";

export type Hang = {
  /** the hinge, in the part's pixels (y down, front -z), and how far below it the end hangs (px) */ at: V3; len: number;
  /** how far it may turn, rad: x = to the back (+) or front (-), z = to its left (+) or right (-) */ x: [number, number]; z: [number, number];
  /** pushed out by a thigh that lifts under it */ leg?: "r" | "l" | "back";
  /** hangs from the end of this one: a chain */ after?: Hang;
  /** how fast it answers (rad/s, default 13) and how much it wants to hang straight down in the world (0..1, default 0.6) */ w?: number; g?: number };
export type Hung = { hang: Hang; group: THREE.Group; mesh: THREE.Mesh };
type Cloth = { h: Hung; part: string; tip: THREE.Vector3; vel: THREE.Vector3 };

const DT = 1 / 30, STEPS = 28, DRAG = 0.62;
const soft = (v: number, lo: number, hi: number) => {              // a stop with a little give, so that nothing hits its limit in one frame
  const k = 0.12;
  return v > hi ? hi + k * Math.tanh((v - hi) / (3 * k)) : v < lo ? lo - k * Math.tanh((lo - v) / (3 * k)) : v;
};
const inRoot = (o: THREE.Object3D, root: THREE.Object3D) => {
  const m = new THREE.Matrix4();
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) { p.updateMatrix(); m.premultiply(p.matrix); }
  return m;
};

/** turn every visible hanging piece of these parts for this frame. `at(s)` poses the parts as on frame s and gives the matrix root -> world */
export const swingCloth = (parts: Map<string, THREE.Group>, root: THREE.Object3D, frame: number, seed: number, at: (s: number) => THREE.Matrix4) => {
  const all: Cloth[] = [];
  for (const [part, g] of parts) for (const h of (g.userData.hung as Hung[] | undefined) ?? []) if (h.mesh.visible) all.push({ h, part, tip: new THREE.Vector3(), vel: new THREE.Vector3() });
  if (!all.length) return;
  const legs = ["right_leg", "left_leg"].map((n) => parts.get(n)?.rotation.x ?? 0);
  const saved: [THREE.Object3D, THREE.Euler, THREE.Vector3][] = [];
  const keep = (o: THREE.Object3D) => saved.push([o, o.rotation.clone(), o.position.clone()]);
  for (const g of parts.values()) { keep(g); const b = g.userData.bend as Bend | undefined; if (b) { keep(b.mid); keep(b.low); } }
  const down = new THREE.Vector3(0, -1, 0), pin = new THREE.Vector3(), rest = new THREE.Vector3(), out = new Map<Hang, { x: number; z: number }>();
  for (let i = 0; i <= STEPS; i++) {
    const world = at(frame - STEPS + i), mats = new Map<string, THREE.Matrix4>();
    for (const c of all) {
      let m = mats.get(c.part);
      if (!m) mats.set(c.part, (m = inRoot(parts.get(c.part)!, root).premultiply(world)));
      const a = c.h.hang, w = a.w ?? 13;
      pin.set(...a.at).applyMatrix4(m);
      const len = rest.set(a.at[0], a.at[1] + a.len, a.at[2]).applyMatrix4(m).distanceTo(pin);
      rest.sub(pin).normalize().lerp(down, a.g ?? 0.6);
      if (rest.lengthSq() < 0.01) rest.set(0, -1, 0);
      rest.normalize().multiplyScalar(len).add(pin);
      if (i === 0) c.tip.copy(rest);
      else {
        c.vel.addScaledVector(rest.sub(c.tip), w * w * DT).multiplyScalar(1 / (1 + DRAG * w * DT));
        // the wind of its own speed makes it flutter
        const t = (frame - STEPS + i) * 0.62 + seed + a.at[0] * 1.3 + a.len * 0.4, sp = Math.min(6, c.vel.length());
        c.vel.x += Math.sin(t) * sp * 0.05; c.vel.z += Math.cos(t * 1.13) * sp * 0.05;
        c.tip.addScaledVector(c.vel, DT);
        // a cord does not stretch
        c.tip.sub(pin); const l = c.tip.length() || 1; c.tip.multiplyScalar(len / l).add(pin);
      }
      if (i === STEPS) {
        const v = c.tip.clone().applyMatrix4(m.clone().invert()).sub(new THREE.Vector3(...a.at)), y = Math.max(0.15 * a.len, v.y);
        out.set(a, { x: Math.atan2(v.z, y), z: Math.atan2(v.x, y) });
      }
    }
  }
  for (const [o, r, p] of saved) { o.rotation.copy(r); o.position.copy(p); }
  for (const { h: { hang: a, group } } of all) {
    const v = out.get(a)!, x: [number, number] = [...a.x], prev = a.after ? out.get(a.after) : undefined;
    if (a.leg === "r" || a.leg === "l") x[1] = Math.min(x[1], 0.8 * legs[a.leg === "r" ? 0 : 1] + 0.12);
    if (a.leg === "back") x[0] = Math.max(x[0], 0.8 * Math.max(...legs) - 0.12);
    if (x[0] > x[1]) x[0] = x[1] = a.leg === "back" ? x[0] : x[1];
    v.x = soft(v.x, x[0], x[1]); v.z = soft(v.z, ...a.z);
    group.rotation.set(v.x - (prev?.x ?? 0), 0, -(v.z - (prev?.z ?? 0)));
  }
};
