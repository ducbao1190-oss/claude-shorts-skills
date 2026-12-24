// Loose pieces of a set (direction.json `pieces`): boxes in the set's own block textures (or a flat colour) that turn on
// a pivot or lie about: a plank door that slams, a shutter, a burnt-out torch on the floor. A block door with states
// (Doors.tsx) needs the game's door block; this one is built from whatever planks the set has. Pure functions of the frame.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { keyed } from "./direction";
import { useMcFrame } from "./mcTime";

type V3 = [number, number, number];
/** one box: centre and size in blocks, from the pivot; block = a texture of the set (a block's name), color = the tint, or the flat colour without a block; glow = it lights itself */
export type PieceBox = { c: V3; s: V3; r?: V3; block?: string; color?: string; glow?: number };
export type PieceSpec = {
  /** the pivot (a door's hinge at the floor) */ at: V3;
  boxes: PieceBox[];
  /** how it stands or lies: degrees about x, y, z */ rot?: V3;
  /** [frame, degrees] keys about y, on top of rot: a door that swings */ turn?: [number, number][];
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

const Piece: React.FC<{ p: PieceSpec; tex: Record<string, THREE.Texture>; f: number }> = ({ p, tex, f }) => {
  const obj = useMemo(() => {
    const g = new THREE.Group();
    for (const b of p.boxes) {
      const src = b.block ? tex[`block/${b.block}`] : undefined;
      let map: THREE.Texture | null = null;
      if (src) { map = src.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.NearestFilter; map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true; }
      const color = b.color ?? (src ? "#ffffff" : "#6a4a2c");
      const m = new THREE.Mesh(boxGeo(b.s), b.glow ? new THREE.MeshBasicMaterial({ map, color: new THREE.Color(color).multiplyScalar(b.glow) }) : new THREE.MeshLambertMaterial({ map, color }));
      m.position.set(...b.c); if (b.r) m.rotation.set(b.r[0] * RAD, b.r[1] * RAD, b.r[2] * RAD);
      m.castShadow = m.receiveShadow = !b.glow;
      g.add(m);
    }
    return g;
  }, [p.boxes, tex]);
  useEffect(() => () => obj.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const m = o.material as THREE.MeshLambertMaterial; m.map?.dispose(); m.dispose(); } }), [obj]);
  if (f < (p.f0 ?? -1e9) || f > (p.f1 ?? 1e9)) return null;
  const r = p.rot ?? [0, 0, 0];
  return <primitive object={obj} position={p.at} rotation={[r[0] * RAD, (r[1] + (p.turn?.length ? keyed(p.turn, f, 0) : 0)) * RAD, r[2] * RAD, "YXZ"]} />;
};

export const Pieces: React.FC<{ list: PieceSpec[]; tex: Record<string, THREE.Texture> }> = ({ list, tex }) => {
  const f = useMcFrame();
  return <>{list.map((p, i) => <Piece key={i} p={p} tex={tex} f={f} />)}</>;
};
