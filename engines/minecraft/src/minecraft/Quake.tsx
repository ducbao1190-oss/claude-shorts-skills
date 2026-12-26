// The ground answers a heavy blow (direction.json `quakes`): the top blocks round the point jump, one ring after the other,
// tip outward, fall back and bounce once, with dust out of the gaps, and the camera shakes (direction.ts fxShakes). The set
// itself does not change: copies of its own blocks rise out of it and sink back in. Nobody is lifted: near a mob's feet the
// ground only trembles. Pure functions of the frame.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useMcFrame } from "./mcTime";
import { blockAt, blockColor, protoOf } from "./Build";
import { PuffField, type Puff3 } from "./AnimeFx";
import { rnd, smooth, type V3 } from "./fxCommon";
import type { LoadedWorld } from "./VoxelWorld";
import type { QuakeSpec } from "./direction";

const UP = 3, DOWN = 5, BOUNCE = 5;                                // frames: thrown up, falling, a small second hop
/** height 0..1 of a block t frames after the wave reaches it */
const hop = (t: number) => (t <= 0 ? 0 : t < UP ? 1 - (1 - t / UP) ** 2 : t < UP + DOWN ? 1 - ((t - UP) / DOWN) ** 2 : t < UP + DOWN + BOUNCE ? 0.2 * (1 - ((2 * (t - UP - DOWN)) / BOUNCE - 1) ** 2) : 0);

const Quake: React.FC<{ q: QuakeSpec; lw: LoadedWorld; f: number; feet: (f: number) => V3[] }> = ({ q, lw, f, feet }) => {
  const R = q.r ?? 5, H = q.h ?? 0.4, v = q.speed ?? 0.75, end = q.f + R / v + UP + DOWN + BOUNCE + 1;
  const cells = useMemo(() => {
    const at = blockAt(lw), out: { c: V3; d: number; o: THREE.Object3D; col: THREE.Color; ax: THREE.Vector3; k: number }[] = [], y0 = Math.round(q.at[1]) - 1;
    for (let x = Math.floor(q.at[0] - R); x <= q.at[0] + R; x++) for (let z = Math.floor(q.at[2] - R); z <= q.at[2] + R; z++) {
      const dx = x + 0.5 - q.at[0], dz = z + 0.5 - q.at[2], d = Math.hypot(dx, dz); if (d > R) continue;
      for (const y of [y0 + 1, y0, y0 - 1]) {
        const b = at.get(`${x},${y},${z}`); if (!b || b.shape !== "cube" || b.layer !== "opaque") continue;
        if (!at.get(`${x},${y + 1},${z}`)) { const o = protoOf(b, lw, lw).clone(); o.traverse((m) => { m.castShadow = m.receiveShadow = true; }); out.push({ c: [x, y, z], d, o, col: new THREE.Color(blockColor(b, lw)), ax: new THREE.Vector3(dz, 0, -dx).normalize(), k: 0.55 + 0.6 * rnd(x * 7 + q.f, z) }); }
        break;
      }
    }
    return out;
  }, [q, lw, R]); // eslint-disable-line react-hooks/exhaustive-deps
  if (f < q.f || f > end) return null;
  const near = feet(f), puffs: Puff3[] = [];
  const els = cells.map((c, i) => {
    const t = f - q.f - c.d / v, fall = 1 - smooth(c.d / (R + 0.5)) * 0.85, foot = near.reduce((m, p) => Math.min(m, Math.abs(p[1] - c.c[1] - 1) < 1.2 ? Math.max(Math.abs(p[0] - c.c[0] - 0.5), Math.abs(p[2] - c.c[2] - 0.5)) : 9), 9);
    const lift = hop(t) * H * fall * c.k * smooth((foot - 0.75) / 0.7);
    if (q.dust !== false && t > 0 && t < 16 && rnd(i, 3 + q.f) < 0.4) { const u = t / 16; puffs.push({ p: [c.c[0] + rnd(i, 5), c.c[1] + 1.05 + 0.7 * Math.sqrt(u) * H * 2, c.c[2] + rnd(i, 6)], s: (0.35 + 1.0 * Math.sqrt(u)) * (0.6 + H), roll: i + u, c: c.col, a: 0.4 * (1 - u) ** 1.4 * fall }); }
    if (lift < 0.006) return null;
    return <group key={i} position={[c.c[0] + 0.5, c.c[1] + lift, c.c[2] + 0.5]} quaternion={new THREE.Quaternion().setFromAxisAngle(c.ax, 0.3 * lift * c.k)}><primitive object={c.o} /></group>;
  });
  return <>{els}{puffs.length > 0 && <PuffField puffs={puffs} order={18} />}</>;
};
export const Quakes: React.FC<{ list: QuakeSpec[]; lw: LoadedWorld; feet: (f: number) => V3[] }> = ({ list, lw, feet }) => { const f = useMcFrame(); return <>{list.map((q, i) => <Quake key={i} q={q} lw={lw} f={f} feet={feet} />)}</>; };
