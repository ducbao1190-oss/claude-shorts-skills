// Loose pieces of a set (direction.json `pieces`): boxes in the set's own block textures (or a flat colour) that turn on
// a pivot or lie about: a plank door that slams, a shutter, a burnt-out torch on the floor. A block door with states
// (Doors.tsx) needs the game's door block; this one is built from whatever planks the set has. Pure functions of the frame.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { keyed, keysAt } from "./direction";
import { useMcFrame } from "./mcTime";
import { buildWeapon, weaponOf } from "./mobs/weapon3d";

type V3 = [number, number, number];
/** one box: centre and size in blocks, from the pivot; block = a texture of the set (a block's name), color = the tint, or the flat colour without a block; glow = it lights itself */
export type PieceBox = { c: V3; s: V3; r?: V3; block?: string; color?: string; glow?: number; /** 0..1: how much of it one sees (clear ice, glass) */ alpha?: number;
  /** only this one side of it: something flat that lies on a floor or a wall (flour, a scratch, a print), where the edges of a real box would show as thin lines */ only?: "+x" | "-x" | "+y" | "-y" | "+z" | "-z" };
const SIDES = ["+x", "-x", "+y", "-y", "+z", "-z"];
export type PieceSpec = {
  /** the pivot (a door's hinge at the floor) */ at: V3;
  boxes?: PieceBox[];
  /** or one of the sculpted weapons (mobs/weapon3d.ts), upright about its middle: a shield on somebody's back, one that leans on a wall, half of one in the air */ weapon?: string; /** its size (default 1) */ size?: number;
  /** how it stands or lies: degrees about x, y, z */ rot?: V3;
  /** [frame, degrees] keys about y, on top of rot: a door that swings */ turn?: [number, number][];
  /** [frame, x, y, z, rx, ry, rz] keys: where it is and how it is turned, in place of at and rot (a bolt in the air, an egg in somebody's hands) */
  path?: [number, number, number, number, number, number, number][];
  /** [frame, x, y, z, qx, qy, qz, qw] keys: the same with a turn that has no order of angles (a quaternion), straight from key to key: one limb
   *  of a figure whose joints a script has worked out (a hand that reaches a place, a head that turns all the way round) */
  bone?: [number, number, number, number, number, number, number, number][];
  /** a mob's id: at, rot and path are in that mob's own frame (x to its left, z ahead of it) and go where it goes: something carried in both arms */ on?: string;
  /** the frames it is there */ f0?: number; f1?: number;
  /** a ring that runs outwards (a ripple, the sound of a bell), upright in the x-y plane about `at` (rot [90, 0, 0] lays it flat): radius and
   *  opacity keys, the width of the line, straight. It moves on every video frame, also in slow motion; a row of short-lived pieces goes in steps */
  ring?: { r: [number, number][]; alpha: [number, number][]; w?: number; sides?: number; color?: string; glow?: number };
};
const RAD = Math.PI / 180;

/** a box whose texture keeps the world's size: 16 texels per block */
const boxGeo = (s: V3, only?: PieceBox["only"]) => {
  const g = new THREE.BoxGeometry(...s), uv = g.getAttribute("uv") as THREE.BufferAttribute;
  const face: [number, number][] = [[s[2], s[1]], [s[2], s[1]], [s[0], s[2]], [s[0], s[2]], [s[0], s[1]], [s[0], s[1]]];
  for (let i = 0; i < uv.count; i++) { const [w, h] = face[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); }
  if (only) { const k = SIDES.indexOf(only) * 6; g.clearGroups(); g.setIndex([...g.getIndex()!.array].slice(k, k + 6)); }
  return g;
};

/** where a `bone` piece is at frame f */
const boneAt = (ks: NonNullable<PieceSpec["bone"]>, f: number): { at: V3; q: THREE.Quaternion } => {
  let i = ks.findIndex((k) => f <= k[0]);
  if (i < 0) i = ks.length - 1;
  const b = ks[i], a = ks[Math.max(0, i - 1)], t = i && f < b[0] ? (f - a[0]) / Math.max(1e-6, b[0] - a[0]) : 1;
  return { at: [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * t) as V3, q: new THREE.Quaternion(a[4], a[5], a[6], a[7]).slerp(new THREE.Quaternion(b[4], b[5], b[6], b[7]), t) };
};

/** blocks whose texture has another name than the block itself (the game's own naming) */
const SIDE: Record<string, string> = { snow_block: "snow", hay_block: "hay_block_side", podzol: "podzol_top", grass_block: "grass_block_top", magma_block: "magma", bone_block: "bone_block_side", basalt: "basalt_side", dirt_path: "dirt_path_top", barrel: "barrel_side" };
type MobAt = (id: string, f: number) => { at: V3; facing?: number } | null;
const Piece: React.FC<{ p: PieceSpec; tex: Record<string, THREE.Texture>; f: number; mobAt?: MobAt }> = ({ p, tex, f, mobAt }) => {
  const obj = useMemo(() => {
    const g = new THREE.Group(), w = p.weapon ? buildWeapon(p.weapon) : null;
    if (w) {
      const up = new THREE.Group(), k = (p.size ?? 1) / 16;
      if (weaponOf(p.weapon!)?.kind !== "shield") w.obj.rotation.z = Math.PI / 4;            // out of the sprite's diagonal
      up.add(w.obj); up.updateMatrixWorld(true);
      w.obj.position.sub(new THREE.Box3().setFromObject(up).getCenter(new THREE.Vector3()));
      up.scale.setScalar(k); up.traverse((o) => { o.castShadow = o.receiveShadow = true; });
      g.add(up);
    }
    for (const b of p.boxes ?? []) {
      const src = b.block ? tex[`block/${b.block}`] ?? tex[`block/${SIDE[b.block] ?? ""}`] : undefined;
      let map: THREE.Texture | null = null;
      if (src) { map = src.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.NearestFilter; map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true; }
      const color = b.color ?? (src ? "#ffffff" : "#6a4a2c");
      const m = new THREE.Mesh(boxGeo(b.s, b.only), b.glow ? new THREE.MeshBasicMaterial({ map, color: new THREE.Color(color).multiplyScalar(b.glow) }) : new THREE.MeshLambertMaterial({ map, color }));
      if (b.alpha !== undefined) { const t = m.material as THREE.Material; t.transparent = true; t.opacity = b.alpha; t.depthWrite = false; }
      m.position.set(...b.c); if (b.r) m.rotation.set(b.r[0] * RAD, b.r[1] * RAD, b.r[2] * RAD);
      m.castShadow = !b.glow && b.alpha === undefined; m.receiveShadow = !b.glow;
      g.add(m);
    }
    return g;
  }, [p.boxes, p.weapon, p.size, tex]);
  useEffect(() => () => obj.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (!p.weapon) { const m = o.material as THREE.MeshLambertMaterial; m.map?.dispose(); m.dispose(); } } }), [obj, p.weapon]);
  if (f < (p.f0 ?? -1e9) || f > (p.f1 ?? 1e9)) return null;
  if (p.bone?.length) {
    const b = boneAt(p.bone, f);
    return <primitive object={obj} position={b.at} quaternion={b.q} />;
  }
  const on = p.path?.length ? [1, 2, 3, 4, 5, 6].map((i) => keysAt(p.path!.map((k) => [k[0], k[i]] as [number, number]), f)) : null;
  const r = on ? on.slice(3) : p.rot ?? [0, 0, 0];
  const body = <primitive object={obj} position={on ? (on.slice(0, 3) as V3) : p.at} rotation={[r[0] * RAD, (r[1] + (p.turn?.length ? keyed(p.turn, f, 0) : 0)) * RAD, r[2] * RAD, "YXZ"]} />;
  if (!p.on) return body;
  const m = mobAt?.(p.on, f);
  return m ? <group position={m.at} rotation={[0, -(m.facing ?? 0) * RAD, 0]}>{body}</group> : null;
};

const lin = (ks: [number, number][], f: number) => {
  if (f <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (f <= ks[i][0]) return ks[i - 1][1] + ((ks[i][1] - ks[i - 1][1]) * (f - ks[i - 1][0])) / Math.max(1e-6, ks[i][0] - ks[i - 1][0]);
  return ks[ks.length - 1][1];
};
/** a ring piece: a flat band whose two edges are set anew on every video frame (its line keeps its width while it grows) */
const Ring: React.FC<{ p: PieceSpec; f: number }> = ({ p, f }) => {
  const q = p.ring!, n = q.sides ?? 40;
  const mesh = useMemo(() => {
    const g = new THREE.BufferGeometry(), ix: number[] = [];
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3));
    for (let i = 0; i < n; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(q.color ?? "#ffffff").multiplyScalar(q.glow ?? 1), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    return m;
  }, [n, q.color, q.glow]);
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }, [mesh]);
  const r = lin(q.r, f), a = lin(q.alpha, f), w = q.w ?? 0.04;
  if (f < q.r[0][0] || f > q.r[q.r.length - 1][0] || a < 0.004 || r <= 0) return null;
  const at = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), r0 = Math.max(0, r - w / 2), r1 = r + w / 2;
    at.setXYZ(2 * i, r0 * c, r0 * s, 0); at.setXYZ(2 * i + 1, r1 * c, r1 * s, 0);
  }
  at.needsUpdate = true;
  (mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, a);
  const e = p.rot ?? [0, 0, 0];
  return <primitive object={mesh} position={p.at} rotation={[e[0] * RAD, e[1] * RAD, e[2] * RAD, "YXZ"]} />;
};

export const Pieces: React.FC<{ list: PieceSpec[]; tex: Record<string, THREE.Texture>; mobAt?: MobAt }> = ({ list, tex, mobAt }) => {
  const f = useMcFrame();
  return <>{list.map((p, i) => p.ring ? <Ring key={i} p={p} f={f} /> : <Piece key={i} p={p} tex={tex} f={f} mobAt={mobAt} />)}</>;
};
