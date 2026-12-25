// Rain and snow that leave the shot's light alone (direction.json `fall`). `storm` (Weather.tsx) turns the whole look to a grey
// overcast; this only draws what falls: streaks or flakes made in code, blown by a wind, none under a roof, and small
// splashes where the drops land. Pure function of the frame. Blocks, story frames.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { blockAt } from "./Build";
import { useMcFrame } from "./mcTime";
import type { LoadedWorld } from "./VoxelWorld";

type V3 = [number, number, number];
export type FallSpec = {
  kind: "rain" | "snow";
  /** how many at once (rain 1100, snow 900), how far from the lens (rain 22, snow 18 blocks) */ n?: number; radius?: number;
  /** blocks a frame the wind carries them [x, z] (rain [0.12, 0.05], snow [0.03, 0.01]) */ wind?: [number, number];
  color?: string; /** 0..1 how strongly they show (rain 0.34, snow 0.85) */ k?: number;
};
const rnd = (a: number, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const wrap = (v: number, c: number, R: number) => { const w = v - c + R; return c - R + (w - Math.floor(w / (2 * R)) * 2 * R); };
const CAP = 2400;

export const Fall: React.FC<{ lw: LoadedWorld; spec: FallSpec; cam?: { pos: V3; look: V3 } | null }> = ({ lw, spec, cam }) => {
  const f = useMcFrame(), { camera } = useThree();
  const tops = useMemo(() => {
    const m = new Map<string, number>();
    for (const [key, b] of blockAt(lw)) { if (b.shape === "cross") continue; const [x, y, z] = key.split(",").map(Number), c = `${x},${z}`; if ((m.get(c) ?? -Infinity) < y + 1) m.set(c, y + 1); }
    return m;
  }, [lw]);
  const mesh = useMemo(() => {
    const g = new THREE.BufferGeometry(), idx = new Uint32Array(CAP * 6);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(CAP * 12), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(CAP * 16), 4));
    for (let i = 0; i < CAP; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, toneMapped: false, fog: false }));
    m.frustumCulled = false; m.renderOrder = 30;
    return m;
  }, []);
  const rain = spec.kind === "rain", N = Math.min(CAP - 400, spec.n ?? (rain ? 1100 : 900)), R = spec.radius ?? (rain ? 22 : 18), H = 12, [wx, wz] = spec.wind ?? (rain ? [0.12, 0.05] : [0.03, 0.01]);
  const cp = cam ? new THREE.Vector3(...cam.pos) : camera.position.clone(), look = cam ? new THREE.Vector3(...cam.look).sub(cp).normalize() : camera.getWorldDirection(new THREE.Vector3());
  const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute, col = mesh.geometry.getAttribute("color") as THREE.BufferAttribute, c = new THREE.Color(spec.color ?? (rain ? "#a9c6de" : "#eef4ff")), K = spec.k ?? (rain ? 0.34 : 0.85);
  const p = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), to = new THREE.Vector3();
  let n = 0;
  const quad = (a: THREE.Vector3, b: THREE.Vector3, s: THREE.Vector3, ka: number, kb: number) => {
    pos.setXYZ(n * 4, a.x - s.x, a.y - s.y, a.z - s.z); pos.setXYZ(n * 4 + 1, a.x + s.x, a.y + s.y, a.z + s.z); pos.setXYZ(n * 4 + 2, b.x + s.x, b.y + s.y, b.z + s.z); pos.setXYZ(n * 4 + 3, b.x - s.x, b.y - s.y, b.z - s.z);
    col.setXYZW(n * 4, c.r, c.g, c.b, ka); col.setXYZW(n * 4 + 1, c.r, c.g, c.b, ka); col.setXYZW(n * 4 + 2, c.r, c.g, c.b, kb); col.setXYZW(n * 4 + 3, c.r, c.g, c.b, kb); n++;
  };
  const top = (x: number, z: number) => tops.get(`${Math.floor(x)},${Math.floor(z)}`) ?? -Infinity;
  for (let i = 0; i < N; i++) {
    const v = rain ? 0.85 + 0.25 * rnd(i, 4) : 0.04 + 0.03 * rnd(i, 4), sw = rain ? 0 : 0.35 * Math.sin(f * 0.035 + i);
    p.set(wrap(rnd(i, 1) * 2 * R + wx * f * (rain ? 1 : 0.7 + 0.6 * rnd(i, 5)) + sw, cp.x, R), wrap(rnd(i, 2) * 2 * H - v * f, cp.y, H), wrap(rnd(i, 3) * 2 * R + wz * f + sw * 0.6, cp.z, R));
    to.copy(p).sub(cp); const far = to.length();
    if (far < 1.3 || far > R || to.dot(look) < far * 0.3 || p.y < top(p.x, p.z)) continue;
    const a = K * Math.min(1, (far - 1.3) / 1.5) * Math.min(1, (R - far) / 5) * (0.6 + 0.4 * rnd(i, 6));
    if (rain) { d.set(wx, -v, wz).multiplyScalar(0.62 + 0.5 * rnd(i, 7)); side.crossVectors(d, to).normalize().multiplyScalar(0.0045 + 0.0011 * far); quad(p, d.add(p), side, 0, a); }
    else { const s = 0.02 + 0.022 * rnd(i, 7); side.crossVectors(to, up.set(0, 1, 0)).normalize().multiplyScalar(s); d.set(0, s * 2, 0).add(p); quad(p, d, side, a, a); }
  }
  // where they land: a crown of three drops, thrown out and gone in six frames
  if (rain) for (let i = 0; i < 130 && n < CAP - 4; i++) {
    const per = 9 + Math.floor(rnd(i, 11) * 6), q = Math.floor((f + i * 3.7) / per), u = ((f + i * 3.7) / per - q) * per / 6;
    if (u > 1) continue;
    const r = 13, x = wrap(rnd(i + q * 131, 12) * 2 * r, cp.x + look.x * 9, r), z = wrap(rnd(i + q * 131, 13) * 2 * r, cp.z + look.z * 9, r), y = top(x, z);
    if (!Number.isFinite(y) || y > cp.y + 1.5) continue;
    for (let j = 0; j < 3; j++) { const an = rnd(i + q, 14 + j) * 6.28, o = 0.03 + 0.13 * u; p.set(x + Math.cos(an) * o, y + 0.02 + 0.32 * u * (1 - u), z + Math.sin(an) * o); to.copy(p).sub(cp); side.crossVectors(to, up.set(0, 1, 0)).normalize().multiplyScalar(0.016); d.set(0, 0.034, 0).add(p); quad(p, d, side, 0.75 * (1 - u), 0.75 * (1 - u)); }
  }
  mesh.geometry.setDrawRange(0, n * 6); pos.needsUpdate = true; col.needsUpdate = true;
  return <primitive object={mesh} />;
};
