// Loose cloth on somebody's back (direction.json `cloths`): a torn scarf, a half cape. It hangs from a point behind the neck,
// drags behind the way that point came, and the wind plays with it. Pure function of the frame: every point follows where
// the neck was a moment ago, and keeps its distance from the one before it.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useMcFrame } from "./mcTime";

type V3 = [number, number, number];
export type ClothSpec = {
  actor: string; color: string; /** the hem and the worn edge (default: darker) */ trim?: string;
  /** blocks */ len?: number; w?: number; /** where it hangs from: height, how far behind the middle, to its left */ up?: number; back?: number; side?: number;
  /** blocks a frame, the way it blows */ wind?: V3; /** how much it flutters (1) */ wave?: number; seed?: number; /** 0 = a straight hem, 1 = in rags */ torn?: number; /** wider at the end by this share */ flare?: number;
  f0?: number; f1?: number;
};
const rnd = (a: number, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const N = 16;
const cloth = (s: ClothSpec) => {
  const W = 12, H = 48, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!, c = new THREE.Color(s.color).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace), t = new THREE.Color(s.trim ?? new THREE.Color(s.color).multiplyScalar(0.45)).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace), torn = s.torn ?? 0.7, sd = s.seed ?? 1;
  for (let x = 0; x < W; x++) {
    const end = H - Math.floor(torn * (3 + 16 * rnd(Math.floor(x / 2), sd) ** 1.6));
    for (let y = 0; y < end; y++) {
      if (torn > 0 && y > H * 0.4 && rnd(x * 3 + sd, Math.floor(y / 2)) < 0.05 * torn * (y / H)) continue;
      const edge = x === 0 || x === W - 1 || y >= end - 2, k = 0.92 + 0.16 * rnd(x + sd, y) + 0.1 * Math.sin(x * 1.3 + sd), q = edge ? t : c;
      g.fillStyle = `rgb(${[q.r, q.g, q.b].map((v) => Math.round(255 * Math.max(0, Math.min(1, v * k)))).join(",")})`; g.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.BufferGeometry(), idx: number[] = [], uv: number[] = [];
  for (let i = 0; i <= N; i++) { uv.push(0, 1 - i / N, 1, 1 - i / N); if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  return m;
};
const One: React.FC<{ s: ClothSpec; f: number; at: (id: string, f: number) => V3 | null; yaw: (id: string, f: number) => number }> = ({ s, f, at, yaw }) => {
  const mesh = useMemo(() => cloth(s), [s]);
  const neck = (g: number) => { const p = at(s.actor, g), a = (yaw(s.actor, g) * Math.PI) / 180; if (!p) return null; const F = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), R = new THREE.Vector3(-F.z, 0, F.x); return { p: new THREE.Vector3(...p).add(new THREE.Vector3(0, s.up ?? 1.42, 0)).addScaledVector(F, -(s.back ?? 0.2)).addScaledVector(R, -(s.side ?? 0)), F, R }; };
  const n0 = neck(f);
  if (!n0 || f < (s.f0 ?? -1e9) || f >= (s.f1 ?? 1e9)) return null;
  const L = (s.len ?? 1.2) / N, wind = new THREE.Vector3(...(s.wind ?? [0, 0, 0])), sd = (s.seed ?? 1) * 2.1, wv = s.wave ?? 1, P = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  let p = n0.p.clone(), prevN = n0; const pts = [p.clone()], sides: THREE.Vector3[] = [n0.R.clone()];
  const rest = n0.F.clone().multiplyScalar(-0.28).add(new THREE.Vector3(0, -1, 0)).normalize();
  for (let i = 1; i <= N; i++) {
    const h = neck(f - i * 0.75) ?? prevN; prevN = h;
    const d = h.p.clone().sub(n0.p), went = d.length(), pull = Math.min(1, went / (0.05 + i * 0.045));
    // the way it came, against its own weight; then the wind and the flutter that runs down it
    const dir = rest.clone().multiplyScalar(1.05 - 0.8 * pull).addScaledVector(went > 1e-4 ? d.normalize() : rest, pull * 1.3).addScaledVector(wind, 1);
    const ph = f * 0.21 - i * 0.62 + sd, live = 0.1 + 0.34 * Math.min(1, pull + wind.length()), u = i / N;
    dir.addScaledVector(n0.R, wv * live * u * (Math.sin(ph * 0.8) + 0.5 * Math.sin(ph * 1.7 + 1))); dir.y += wv * live * (Math.sin(ph) * 0.8 + 0.3 * Math.sin(ph * 2.1 + 2)) * u;
    const nx = p.clone().addScaledVector(dir.normalize(), L); const under = (at(s.actor, f)?.[1] ?? 0) + 0.04; if (nx.y < under) nx.y = under;
    p = nx; pts.push(p.clone()); sides.push(n0.R.clone().addScaledVector(new THREE.Vector3(0, 1, 0), 0.45 * live * Math.sin(ph * 0.9 + 0.7) * u).normalize());
  }
  pts.forEach((q, i) => { const w = ((s.w ?? 0.34) / 2) * (1 + (s.flare ?? 0) * (i / N)), r = sides[i]; P.setXYZ(i * 2, q.x + r.x * w, q.y + r.y * w, q.z + r.z * w); P.setXYZ(i * 2 + 1, q.x - r.x * w, q.y - r.y * w, q.z - r.z * w); });
  P.needsUpdate = true; mesh.geometry.computeVertexNormals();
  return <primitive object={mesh} />;
};
export const Cloths: React.FC<{ list?: ClothSpec[]; at: (id: string, f: number) => V3 | null; yaw: (id: string, f: number) => number }> = ({ list, at, yaw }) => { const f = useMcFrame(); return list?.length ? <>{list.map((s, i) => <One key={`${s.actor}${i}`} s={s} f={f} at={at} yaw={yaw} />)}</> : null; };
