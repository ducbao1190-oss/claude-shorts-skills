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
export type PieceBox = { c: V3; s: V3; r?: V3; block?: string; color?: string; glow?: number; /** 0..1: how much of it one sees (clear ice, glass) */ alpha?: number };
export type PieceSpec = {
  /** the pivot (a door's hinge at the floor) */ at: V3;
  boxes?: PieceBox[];
  /** or one of the sculpted weapons (mobs/weapon3d.ts), upright about its middle: a shield on somebody's back, one that leans on a wall, half of one in the air */ weapon?: string; /** its size (default 1) */ size?: number;
  /** how it stands or lies: degrees about x, y, z */ rot?: V3;
  /** [frame, degrees] keys about y, on top of rot: a door that swings */ turn?: [number, number][];
  /** [frame, x, y, z, rx, ry, rz] keys: where it is and how it is turned, in place of at and rot (a bolt in the air, an egg in somebody's hands) */
  path?: [number, number, number, number, number, number, number][];
  /** a mob's id: at, rot and path are in that mob's own frame (x to its left, z ahead of it) and go where it goes: something carried in both arms */ on?: string;
  /** the frames it is there */ f0?: number; f1?: number;
};
const RAD = Math.PI / 180;

/** a box whose texture keeps the world's size: 16 texels per block */
const boxGeo = (s: V3) => {
  const g = new THREE.BoxGeometry(...s), uv = g.getAttribute("uv") as THREE.BufferAttribute;
  const face: [number, number][] = [[s[2], s[1]], [s[2], s[1]], [s[0], s[2]], [s[0], s[2]], [s[0], s[1]], [s[0], s[1]]];
  for (let i = 0; i < uv.count; i++) { const [w, h] = face[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); }
  return g;
};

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
      const src = b.block ? tex[`block/${b.block}`] : undefined;
      let map: THREE.Texture | null = null;
      if (src) { map = src.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.NearestFilter; map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true; }
      const color = b.color ?? (src ? "#ffffff" : "#6a4a2c");
      const m = new THREE.Mesh(boxGeo(b.s), b.glow ? new THREE.MeshBasicMaterial({ map, color: new THREE.Color(color).multiplyScalar(b.glow) }) : new THREE.MeshLambertMaterial({ map, color }));
      if (b.alpha !== undefined) { const t = m.material as THREE.Material; t.transparent = true; t.opacity = b.alpha; t.depthWrite = false; }
      m.position.set(...b.c); if (b.r) m.rotation.set(b.r[0] * RAD, b.r[1] * RAD, b.r[2] * RAD);
      m.castShadow = !b.glow && b.alpha === undefined; m.receiveShadow = !b.glow;
      g.add(m);
    }
    return g;
  }, [p.boxes, p.weapon, p.size, tex]);
  useEffect(() => () => obj.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (!p.weapon) { const m = o.material as THREE.MeshLambertMaterial; m.map?.dispose(); m.dispose(); } } }), [obj, p.weapon]);
  if (f < (p.f0 ?? -1e9) || f > (p.f1 ?? 1e9)) return null;
  const on = p.path?.length ? [1, 2, 3, 4, 5, 6].map((i) => keysAt(p.path!.map((k) => [k[0], k[i]] as [number, number]), f)) : null;
  const r = on ? on.slice(3) : p.rot ?? [0, 0, 0];
  const body = <primitive object={obj} position={on ? (on.slice(0, 3) as V3) : p.at} rotation={[r[0] * RAD, (r[1] + (p.turn?.length ? keyed(p.turn, f, 0) : 0)) * RAD, r[2] * RAD, "YXZ"]} />;
  if (!p.on) return body;
  const m = mobAt?.(p.on, f);
  return m ? <group position={m.at} rotation={[0, -(m.facing ?? 0) * RAD, 0]}>{body}</group> : null;
};

export const Pieces: React.FC<{ list: PieceSpec[]; tex: Record<string, THREE.Texture>; mobAt?: MobAt }> = ({ list, tex, mobAt }) => {
  const f = useMcFrame();
  return <>{list.map((p, i) => <Piece key={i} p={p} tex={tex} f={f} mobAt={mobAt} />)}</>;
};
