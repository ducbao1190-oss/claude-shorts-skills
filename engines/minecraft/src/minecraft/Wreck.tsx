// Wreck: a part of a building breaks off and falls as big pieces (direction.ts `wreck`). The shot stands in the set where the
// part is already gone; `set` is the same place with the part still on it. Every block inside `box` that only `set` has
// belongs to the piece, a rigid body moved by its keys. Until `f` the ruin's own rubble in the box is not drawn, so the
// building looks whole. Pure functions of the frame.
import React, { useMemo } from "react";
import * as THREE from "three";
import { BlockMeshes, type LoadedWorld } from "./VoxelWorld";
import { useMcFrame } from "./mcTime";
import type { WorldMap } from "./Build";

type V3 = [number, number, number];
export type WreckSpec = {
  /** the set (environmentId) where the building is whole */
  set: string;
  /** the piece: a box of cells, from..to (inclusive) */
  box: [V3, V3];
  /** the frame it breaks (default 0) */
  f?: number;
  /** the point it turns about (default the middle of the box's floor) */
  pivot?: V3;
  /** [frame, dx, dy, dz, pitch, yaw, roll]: how far it has moved (blocks) and turned (deg), linear between keys; none = it stays */
  keys?: [number, number, number, number, number, number, number][];
  /** the frame it is gone (in the dust, on the ground) */
  gone?: number;
};

const cellsOf = (lw: LoadedWorld, box: [V3, V3]) => {
  const out = new Set<string>(), [a, b] = box;
  for (const bl of lw.world.blocks) for (let i = 0; i < bl.positions.length; i += 3) {
    const x = bl.positions[i], y = bl.positions[i + 1], z = bl.positions[i + 2];
    if (x >= a[0] && x <= b[0] && y >= a[1] && y <= b[1] && z >= a[2] && z <= b[2]) out.add(`${x},${y},${z}`);
  }
  return out;
};
/** the ruin's own blocks inside the boxes of the pieces that have not broken off yet at frame f */
export const wreckKeys = (specs: WreckSpec[] | undefined, f: number, lw: LoadedWorld, worlds?: WorldMap): string[] => (specs ?? []).flatMap((s) => {
  const whole = worlds?.[s.set];
  if (!whole || f >= (s.f ?? 0)) return [];
  const old = cellsOf(whole, s.box);
  return [...cellsOf(lw, s.box)].filter((k) => !old.has(k));
});

const Piece: React.FC<{ s: WreckSpec; lw: LoadedWorld; whole: LoadedWorld }> = ({ s, lw, whole }) => {
  const f = useMcFrame();
  const part = useMemo((): LoadedWorld => {
    const [a, b] = s.box, here = cellsOf(lw, s.box);
    const blocks = whole.world.blocks.map((bl) => {
      const pos: number[] = [];
      for (let i = 0; i < bl.positions.length; i += 3) {
        const x = bl.positions[i], y = bl.positions[i + 1], z = bl.positions[i + 2];
        if (x >= a[0] && x <= b[0] && y >= a[1] && y <= b[1] && z >= a[2] && z <= b[2] && !here.has(`${x},${y},${z}`)) pos.push(x, y, z);
      }
      return { ...bl, positions: pos };
    }).filter((bl) => bl.positions.length);
    return { ...whole, world: { ...whole.world, blocks } };
  }, [s, lw, whole]);
  if (s.gone !== undefined && f >= s.gone) return null;
  const p = s.pivot ?? [(s.box[0][0] + s.box[1][0] + 1) / 2, s.box[0][1], (s.box[0][2] + s.box[1][2] + 1) / 2], ks = s.keys ?? [];
  let i = 0;
  while (i + 1 < ks.length && f >= ks[i + 1][0]) i++;
  const k0 = ks[i], k1 = ks[Math.min(i + 1, ks.length - 1)], u = k0 && k1[0] > k0[0] ? Math.max(0, Math.min(1, (f - k0[0]) / (k1[0] - k0[0]))) : 0;
  const v = (j: number) => (k0 ? k0[j] + (k1[j] - k0[j]) * u : 0), rad = Math.PI / 180;
  const M = new THREE.Matrix4().makeTranslation(p[0] + v(1), p[1] + v(2), p[2] + v(3)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(v(4) * rad, v(5) * rad, v(6) * rad, "YXZ"))).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
  return <group matrixAutoUpdate={false} matrix={M}><BlockMeshes lw={part} lamps={null} /></group>;
};

export const Wrecks: React.FC<{ specs: WreckSpec[]; lw: LoadedWorld; worlds: WorldMap }> = ({ specs, lw, worlds }) => <>{specs.map((s, i) => worlds[s.set] ? <Piece key={i} s={s} lw={lw} whole={worlds[s.set]} /> : null)}</>;
