// Shot particles (direction `particles`): small cubes like the game's particles, every one a pure function of the
// frame (seeded per spec and index), drawn as one instanced mesh per spec.
//   sparks  burst on f: hot metal sparks thrown out and up, falling, white-yellow to orange (a sword clash, an anvil)
//   dust    burst on f: grey-brown puffs rolling out along the ground and rising (a landing, a slam)
//   embers  emitter over f..f+len: glowing orange motes rising and wobbling out of an area (lava, a blaze, fire)
//   ash     emitter: grey flakes drifting down through an area (the Nether air, a basalt delta)
//   portal  emitter: purple motes drifting out of a nether portal and curling back
// A shockwave ring is the existing `shocks` (RaidFx.tsx).
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useMcFrame } from "./mcTime";

type V3 = [number, number, number];
export type ParticleKind = "sparks" | "dust" | "embers" | "ash" | "portal";
export type ParticleSpec = {
  kind: ParticleKind;
  /** a burst's frame, or an emitter's first frame */
  f: number;
  /** emitters: how long they emit (frames, default 90) */
  len?: number;
  /** where: the burst point, or the emitter area's centre (its floor for embers, its top for ash) */
  at: V3;
  /** emitters: the area size [x, y, z] in blocks (embers [4, 0.2, 4], ash [12, 6, 12], portal [2, 3, 0.4]) */
  area?: V3;
  /** a burst: how many (sparks 26, dust 16); an emitter: how many per second (embers 14, ash 20, portal 18) */
  n?: number;
  color?: string;
  /** size x (default 1) and speed x (default 1) */
  size?: number; speed?: number;
};

const LIFE: Record<ParticleKind, number> = { sparks: 16, dust: 34, embers: 70, ash: 140, portal: 40 };
const RATE: Record<ParticleKind, number> = { sparks: 26, dust: 16, embers: 14, ash: 20, portal: 18 };
const AREA: Record<ParticleKind, V3> = { sparks: [0, 0, 0], dust: [0, 0, 0], embers: [4, 0.2, 4], ash: [12, 6, 12], portal: [2, 3, 0.4] };
const COLOR: Record<ParticleKind, string> = { sparks: "#ffb43a", dust: "#8a7a68", embers: "#ff7a1e", ash: "#6a6266", portal: "#b04cff" };
const ADD = new Set<ParticleKind>(["sparks", "embers", "portal"]);
const isBurst = (k: ParticleKind) => k === "sparks" || k === "dust";

/** a stable random 0..1 per (spec, index, channel) */
const h = (s: number, i: number, c: number) => { const x = Math.sin(s * 91.7 + i * 12.9898 + c * 78.233) * 43758.5453; return x - Math.floor(x); };

type P = { p: V3; s: number; a: number };
/** particle i of spec (born at frame b) at frame f, or null when not alive */
const particle = (sp: ParticleSpec, seed: number, i: number, b: number, f: number): P | null => {
  const k = sp.kind, L = LIFE[k] * (0.7 + 0.6 * h(seed, i, 0)), t = f - b, u = t / L;
  if (t < 0 || u >= 1) return null;
  const sz = sp.size ?? 1, sv = sp.speed ?? 1, ar = sp.area ?? AREA[k];
  const off = (c: number, w: number) => (h(seed, i, c) - 0.5) * w;
  if (k === "sparks") {
    const th = h(seed, i, 1) * Math.PI * 2, el = 0.15 + h(seed, i, 2) * 1.1, v = (0.12 + 0.2 * h(seed, i, 3)) * sv;
    const d: V3 = [Math.cos(th) * Math.cos(el), Math.sin(el), Math.sin(th) * Math.cos(el)];
    return { p: [sp.at[0] + d[0] * v * t, sp.at[1] + d[1] * v * t - 0.012 * t * t, sp.at[2] + d[2] * v * t], s: 0.07 * sz * (1 - u * 0.7), a: 1 - u * u };
  }
  if (k === "dust") {
    const th = h(seed, i, 1) * Math.PI * 2, v = (0.6 + 0.9 * h(seed, i, 2)) * sv, r = v * (1 - (1 - u) * (1 - u));
    return { p: [sp.at[0] + Math.cos(th) * r, sp.at[1] + 0.08 + 0.45 * u * (0.5 + h(seed, i, 3)), sp.at[2] + Math.sin(th) * r], s: (0.14 + 0.3 * u) * sz, a: 0.6 * (1 - u) };
  }
  if (k === "embers") {
    const rise = (0.025 + 0.03 * h(seed, i, 4)) * sv * t, w = Math.sin(t * 0.13 + i) * 0.25 * u;
    const fl = 0.75 + 0.25 * Math.sin(t * 0.9 + i * 3);
    return { p: [sp.at[0] + off(1, ar[0]) + w, sp.at[1] + off(2, ar[1]) + rise, sp.at[2] + off(3, ar[2]) + Math.cos(t * 0.11 + i) * 0.2 * u], s: (0.05 + 0.04 * h(seed, i, 5)) * sz, a: fl * Math.min(1, u * 6) * (1 - u) };
  }
  if (k === "ash") {
    const fall = (0.012 + 0.012 * h(seed, i, 4)) * sv * t;
    return { p: [sp.at[0] + off(1, ar[0]) + Math.sin(t * 0.05 + i) * 0.4, sp.at[1] + ar[1] / 2 - fall, sp.at[2] + off(3, ar[2]) + Math.cos(t * 0.04 + i) * 0.4], s: 0.05 * sz, a: Math.min(1, u * 5) * (1 - u) };
  }
  // portal: out of the plane and curling back toward it, shrinking
  const out = Math.sin(u * Math.PI) * (0.5 + 0.8 * h(seed, i, 4)) * sv, sw = h(seed, i, 5) > 0.5 ? 1 : -1;
  return { p: [sp.at[0] + off(1, ar[0]) + Math.sin(u * 3) * 0.3 * sw, sp.at[1] + off(2, ar[1]) - 0.4 * u, sp.at[2] + off(3, ar[2]) + out * sw], s: 0.06 * sz * (1 - u * 0.6), a: Math.min(1, u * 5) * (1 - u) };
};

const geo = new THREE.BoxGeometry(1, 1, 1);
const tmp = new THREE.Object3D(), col = new THREE.Color();

const Emitter: React.FC<{ sp: ParticleSpec; seed: number }> = ({ sp, seed }) => {
  const f = useMcFrame();
  const k = sp.kind, burst = isBurst(k), n = sp.n ?? RATE[k];
  const dt = burst ? 0 : 30 / Math.max(0.1, n), L = LIFE[k] * 1.3;
  const cap = burst ? n : Math.ceil(L / dt) + 2;
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: !ADD.has(k), toneMapped: false,
      blending: ADD.has(k) ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: ADD.has(k) ? 1 : 0.8 }), cap);
    m.frustumCulled = false; m.renderOrder = 24; m.castShadow = false;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    return m;
  }, [k, cap]);
  useLayoutEffect(() => {
    const base = new THREE.Color(sp.color ?? COLOR[k]);
    let c = 0;
    const put = (q: P | null) => {
      if (!q || c >= cap) return;
      tmp.position.set(...q.p); tmp.scale.setScalar(Math.max(1e-4, q.s)); tmp.updateMatrix();
      mesh.setMatrixAt(c, tmp.matrix);
      // additive: the alpha is the brightness; a spark starts white-hot
      if (k === "sparks") col.copy(base).lerp(new THREE.Color("#fff6d0"), Math.max(0, q.a - 0.4)).multiplyScalar(1.6 * q.a);
      else if (ADD.has(k)) col.copy(base).multiplyScalar(1.4 * q.a);
      else col.copy(base).multiplyScalar(0.6 + 0.4 * q.a);
      mesh.setColorAt(c, col); c++;
    };
    if (burst) for (let i = 0; i < n; i++) put(particle(sp, seed, i, sp.f, f));
    else {
      const end = sp.f + (sp.len ?? 90), last = Math.floor((Math.min(f, end) - sp.f) / dt), first = Math.max(0, Math.floor((f - L - sp.f) / dt));
      for (let i = first; i <= last; i++) put(particle(sp, seed, i, sp.f + i * dt, f));
    }
    mesh.count = c;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.visible = c > 0;
  });
  return <primitive object={mesh} />;
};

export const Particles: React.FC<{ specs: ParticleSpec[] }> = ({ specs }) => (
  <>{specs.map((sp, i) => <Emitter key={i} sp={sp} seed={i * 17.3 + sp.f * 0.37 + 1} />)}</>
);
