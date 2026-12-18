// The Nether's flying mobs (models.ts BLAZE, GHAST, ENDER_DRAGON): their own motion on top of Mob.tsx's poseMob.
//   blaze   BlazeModel.setupAnim: three rings of rods circling at their own speeds and bobbing; drawn full bright
//   ghast   GhastModel.setupAnim: the tentacles sway; a `charge` act opens the mouth (the shooting face, slot 1)
//   dragon  the flying dragon: wings flap (DragonModel), legs trail back, the neck arcs up to the head and the tail
//           waves behind; a `roar` act opens the jaw; the eyes layer (slot 1) glows
// Parts move in model pixels (y down, the mob faces -z); `age` is in ticks like the game's ageInTicks.
import * as THREE from "three";
import type { Act } from "./acts";
import type { MobModel } from "./models";

type Pose = { age: number; seed: number; action?: string; acts?: Act[]; frame?: number };
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const t = c01(x); return t * t * (3 - 2 * t); };
const pos0 = (g: THREE.Group) => (g.userData.pos0 ??= g.position.clone()) as THREE.Vector3;

/** an act's weight 0..1 at f: in over `ein` (default 4), held `len` (default 20), out over `eout` (default 8) */
const actK = (acts: Act[] | undefined, kind: string, f: number) => {
  let k = 0;
  for (const a of acts ?? []) {
    if (a.kind !== kind) continue;
    const t = f - a.f, ein = a.ein ?? 4, len = a.len ?? 20, eout = a.eout ?? 8;
    k = Math.max(k, t < -ein ? 0 : t < 0 ? sm((t + ein) / ein) : t <= len ? 1 : 1 - sm((t - len) / eout));
  }
  return k;
};

export const NETHER_RIGS = new Set(["blaze", "ghast", "dragon"]);

/** BlazeModel.setupAnim (the game's numbers; the ring angle steps 1 rad per rod, as there) */
const poseBlaze = (parts: Map<string, THREE.Group>, age: number) => {
  const set = (i: number, x: number, y: number, z: number) => parts.get(`rod${i}`)?.position.set(x, y, z);
  let f = age * Math.PI * -0.1;
  for (let i = 0; i < 4; i++, f++) set(i, Math.cos(f) * 9, -2 + Math.cos((i * 2 + age) * 0.25), Math.sin(f) * 9);
  f = Math.PI / 4 + age * Math.PI * 0.03;
  for (let i = 4; i < 8; i++, f++) set(i, Math.cos(f) * 7, 2 + Math.cos((i * 2 + age) * 0.25), Math.sin(f) * 7);
  f = 0.47123894 + age * Math.PI * -0.05;
  for (let i = 8; i < 12; i++, f++) set(i, Math.cos(f) * 5, 11 + Math.cos((i * 1.5 + age) * 0.5), Math.sin(f) * 5);
};

/** GhastModel.setupAnim: each tentacle swings 0.4 + 0.2 sin(age * 0.3 + i) */
const poseGhast = (parts: Map<string, THREE.Group>, age: number) => {
  for (let i = 0; i < 9; i++) { const g = parts.get(`tentacle${i}`); if (g) g.rotation.x = 0.2 * Math.sin(age * 0.3 + i) + 0.4; }
};

/** the flying dragon. Flap: one beat every ~40 ticks (`glide` act: wings held out, a slow sway). Wings / legs: the
 *  game's flying angles. Neck: five segments 10 px apart from the chest up to the head; tail: twelve segments
 *  waving out behind, each pitched along its own curve */
const poseDragon = (parts: Map<string, THREE.Group>, pose: Pose) => {
  const { age, seed } = pose, fr = pose.frame ?? 0;
  const glide = actK(pose.acts, "glide", fr);
  const ph = ((age + seed * 7) / 40) * Math.PI * 2;
  const flapS = Math.sin(ph) * (1 - glide) + Math.sin(age * 0.05) * 0.15 * glide, flapC = Math.cos(ph) * (1 - glide);
  const bob = -flapS * 1.5;                       // the body lifts on the down stroke
  const r = (n: string, x: number, y = 0, z = 0) => { const g = parts.get(n); if (g) g.rotation.set(x, y, z, "ZYX"); };
  // wings (DragonModel: xRot 0.125 - cos * 0.2, yRot -0.25, zRot -(sin + 0.125) * 0.8; the tip (sin(f + 2) + 0.5) * 0.75)
  r("left_wing", 0.125 - flapC * 0.2, -0.25, -(flapS + 0.125) * 0.8);
  r("left_wing_tip", 0, 0, (Math.sin(ph + 2) * (1 - glide) + 0.5) * 0.75);
  r("right_wing", 0.125 - flapC * 0.2, 0.25, (flapS + 0.125) * 0.8);
  r("right_wing_tip", 0, 0, -(Math.sin(ph + 2) * (1 - glide) + 0.5) * 0.75);
  const f1 = flapC * 0.1;
  for (const s of ["left", "right"]) {
    r(`${s}_front_leg`, 1.3 + f1); r(`${s}_front_leg_tip`, 0.5 + f1); r(`${s}_front_foot`, 0.75 + f1);
    r(`${s}_hind_leg`, 1.0 + f1); r(`${s}_hind_leg_tip`, 0.5 + f1); r(`${s}_hind_foot`, 0.75 + f1);
  }
  for (const n of ["body", "left_wing", "right_wing", "left_front_leg", "right_front_leg", "left_hind_leg", "right_hind_leg"]) {
    const g = parts.get(n); if (g) { const p = pos0(g); g.position.set(p.x, p.y + bob, p.z); }
  }
  // neck: from the chest (0, 10, -10) forward and up; a slow sway, the head follows the last segment
  let x = 0, y = 10 + bob, z = -10, pitch = 0;
  for (let i = 0; i < 5; i++) {
    const a = -0.12 - 0.05 * i + Math.sin(age * 0.06 + seed - i * 0.35) * 0.06, yaw = Math.sin(age * 0.04 + seed * 2 - i * 0.3) * 0.05;
    x += Math.sin(yaw) * 10; y += Math.sin(a) * 10; z -= Math.cos(a) * 10;
    const g = parts.get(`neck${i}`);
    if (g) { g.position.set(x, y, z); g.rotation.set(-a, -yaw, 0, "ZYX"); }
    pitch = a;
  }
  const head = parts.get("head");
  if (head) {
    head.position.set(x, y + Math.sin(pitch) * 6, z - Math.cos(pitch) * 6 - 4);
    head.rotation.x += -pitch * 0.6;
  }
  const jaw = parts.get("jaw");
  if (jaw) jaw.rotation.x = 0.08 + 0.05 * Math.sin(age * 0.08) + 0.75 * actK(pose.acts, "roar", fr);
  // tail: from the hips (0, 10, 56) back, a travelling wave up / down and side to side
  x = 0; y = 10 + bob; z = 56;
  for (let i = 0; i < 12; i++) {
    const a = Math.sin(age * 0.09 + seed - i * 0.45) * (0.08 + i * 0.012) + 0.02 * i, yaw = Math.sin(age * 0.06 + seed * 3 - i * 0.4) * (0.04 + i * 0.01);
    x += Math.sin(yaw) * 10; y += Math.sin(a) * 10; z += Math.cos(a) * 10;
    const g = parts.get(`tail${i}`);
    if (g) { g.position.set(x, y, z); g.rotation.set(a, yaw, 0, "ZYX"); }
  }
};

/** pose a Nether rig (after poseMob's generic head look) */
export const poseNether = (model: MobModel, parts: Map<string, THREE.Group>, pose: Pose) => {
  if (model.rig === "blaze") poseBlaze(parts, pose.age);
  else if (model.rig === "ghast") poseGhast(parts, pose.age);
  else if (model.rig === "dragon") poseDragon(parts, pose);
};

export type NetherBuilt = { face?: { mats: THREE.MeshLambertMaterial[]; base: THREE.Texture; shoot: THREE.Texture } };

/** once per mob: the blaze glows (full bright: the skin is its own emissive map), the dragon's eyes layer glows and
 *  draws on top, the ghast keeps its two faces */
export const buildNether = (model: MobModel, root: THREE.Object3D, slots: THREE.Texture[]): NetherBuilt => {
  const out: NetherBuilt = {};
  const mats: THREE.MeshLambertMaterial[] = [];
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
    if (!(o as THREE.Mesh).isMesh || !m || !m.emissive) return;
    if (model.rig === "blaze") { m.emissiveMap = m.map; m.userData.glow = 0.75; m.needsUpdate = true; }
    if (model.rig === "dragon" && m.userData.slot === 1) {
      m.color.setRGB(0, 0, 0); m.emissive.setRGB(1, 1, 1); m.emissiveMap = m.map; m.emissiveIntensity = 1.8;
      m.transparent = true; m.alphaTest = 0.1; m.userData.item = true; m.needsUpdate = true; (o as THREE.Mesh).castShadow = false;
    }
    if (model.rig === "ghast" && m.userData.slot === 0) mats.push(m);
  });
  if (model.rig === "ghast" && slots[0] && mats[0]?.map) out.face = { mats, base: mats[0].map, shoot: slots[0] };
  return out;
};

/** per frame: the ghast's shooting face while a `charge` act holds */
export const syncNether = (nb: NetherBuilt, acts: Act[] | undefined, f: number) => {
  if (!nb.face) return;
  const want = actK(acts, "charge", f) > 0.5 ? nb.face.shoot : nb.face.base;
  for (const m of nb.face.mats) if (m.map !== want) { m.map = want; m.needsUpdate = true; }
};
