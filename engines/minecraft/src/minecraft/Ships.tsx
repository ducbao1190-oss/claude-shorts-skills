// The Hollow's ships (direction.json `ships`), black glass like their makers.
//   ring    a disc of rings that turn against each other round an eye like an eclipse; long threads of glass hang from it.
//           `beam` lets a column of light down that lifts what stands in it
//   mother  the same, as wide as a city: the dark disc that stands before the sun (corona keys)
//   dart    a small hunter: a splinter with two wings
// Pure functions of the frame, angles in degrees. `at` = the middle of the disc; blocks.
import React, { useMemo } from "react";
import * as THREE from "three";
import { boxGeometry, eclipseMat, glassMat, type HBox } from "./Hollow";
import { useMcFrame } from "./mcTime";

type V3 = [number, number, number];
type K = [number, number][];
export type ShipSpec = {
  id: string; kind: "ring" | "mother" | "dart"; r?: number; seed?: number; color?: string;
  /** [frame, x, y, z, yaw?, pitch?, roll?] */ keys: [number, number, number, number, number?, number?, number?][];
  /** 0..1.5: how hard its lights burn */ glow?: K; /** 0..1: the eye opens */ eye?: K; /** degrees a frame */ spin?: number;
  /** 0..1: the column of light below it, down to y = beamY (0), beamR blocks wide there */ beam?: K; beamY?: number; beamR?: number; /** draws up (default) or lies still */ lift?: number;
  /** light it has drunk: the hull cracks open and burns */ charge?: K;
  /** 0..2: the ring of sunlight round it (mother) */ corona?: K; coronaColor?: string;
  rim?: string; rimK?: number; f0?: number; f1?: number; bob?: number; /** a dart with a board to stand on */ deck?: boolean;
  /** from this frame on it is in pieces: every splinter of the hull goes its own way, turning, and slowly down */ burst?: number;
};
const RAD = Math.PI / 180, c01 = (v: number) => Math.max(0, Math.min(1, v)), sm = (t: number) => { const u = c01(t); return u * u * (3 - 2 * u); };
const rnd = (a: number, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const keyed = (ks: K | undefined, f: number, d: number) => {
  if (!ks?.length) return d;
  if (f <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (f <= ks[i][0]) { const [a, b] = [ks[i - 1], ks[i]]; return a[1] + (b[1] - a[1]) * sm((f - a[0]) / Math.max(1e-6, b[0] - a[0])); }
  return ks[ks.length - 1][1];
};
/** a Catmull-Rom line through the keys, still at both ends */
const wayAt = (ks: ShipSpec["keys"], f: number): number[] => {
  const v = (i: number, c: number) => (ks[Math.max(0, Math.min(ks.length - 1, i))][c] ?? 0) as number;
  if (f <= ks[0][0]) return [1, 2, 3, 4, 5, 6].map((c) => v(0, c));
  if (f >= ks[ks.length - 1][0]) return [1, 2, 3, 4, 5, 6].map((c) => v(ks.length - 1, c));
  const i = ks.findIndex((k) => f <= k[0]) - 1, h = ks[i + 1][0] - ks[i][0], t = (f - ks[i][0]) / h;
  const sl = (j: number, c: number) => (j <= 0 || j >= ks.length - 1 ? 0 : (v(j + 1, c) - v(j - 1, c)) / (ks[j + 1][0] - ks[j - 1][0]));
  return [1, 2, 3, 4, 5, 6].map((c) => { const t2 = t * t, t3 = t2 * t; return v(i, c) * (2 * t3 - 3 * t2 + 1) + sl(i, c) * h * (t3 - 2 * t2 + t) + v(i + 1, c) * (3 * t2 - 2 * t3) + sl(i + 1, c) * h * (t3 - t2); });
};

/** one ring: n plates from r0 to r1 wide, some missing, some raised; lights in the gaps between them */
const ring = (n: number, r0: number, r1: number, y: number, h: number, seed: number, detail = 2, gap = 0.12): { hull: HBox[]; light: HBox[] } => {
  const hull: HBox[] = [], light: HBox[] = [], w = r1 - r0;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * 2 * Math.PI, R = (r0 + r1) / 2, arc = ((2 * Math.PI) / n) * r1, k = rnd(seed, i), at = (r: number, dy: number, off = 0): V3 => { const b = a + off / R; return [Math.sin(b) * r, y + dy, Math.cos(b) * r]; };
    if (k < gap) { light.push({ m: "glow", c: at(R, 0), s: [arc * 0.05, h * 0.2, w * 0.8], r: [0, a, 0] }); continue; }
    const up = h * (0.25 * (k - 0.5));
    hull.push({ m: "glass", c: at(R, up), s: [arc * 0.95, h * (0.7 + 0.5 * k), w * (0.86 + 0.2 * k)], r: [0, a, 0], T: [0.86, 0.72], t: [0.9, 0.7] });
    for (let j = 0; j < detail; j++) {
      const u = rnd(seed + 7, i * 9 + j), s = rnd(seed + 9, i * 9 + j), under = s < 0.6 ? -1 : 1;
      hull.push({ m: "glass", c: at(r0 + w * (0.2 + 0.6 * u), up + under * h * 0.5, arc * (s - 0.5) * 0.6), s: [arc * (0.1 + 0.25 * u), h * (0.3 + 0.9 * s * s), w * (0.12 + 0.3 * s)], r: [0, a, 0], ...(under < 0 ? { t: [0.4, 0.4] as [number, number] } : { T: [0.4, 0.4] as [number, number] }) });
    }
    if (k > 0.5) light.push({ m: "glow", c: at(R + w * 0.1, up - h * 0.42), s: [arc * 0.5, h * 0.12, w * 0.035], r: [0, a, 0] });
    if (k > 0.78) light.push({ m: "glow", c: at(r1 * 0.995, up), s: [arc * 0.34, h * 0.07, w * 0.05], r: [0, a, 0] });
  }
  return { hull, light };
};
const beamFrag = /* glsl */ `
varying vec2 vUv; uniform vec3 col; uniform float k, t, lift;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ float y = vUv.y, a = vUv.x * 6.2831;
  float s = n2(vec2(vUv.x * 40.0, y * 3.0 - t * 0.05 * lift)) * 0.6 + n2(vec2(vUv.x * 90.0, y * 8.0 - t * 0.11 * lift)) * 0.4, ringy = smoothstep(0.93, 1.0, sin(y * 34.0 - t * 0.28 * lift));
  float al = (0.10 + 0.34 * pow(s, 2.2) + 0.16 * ringy) * (0.45 + 0.55 * y) * smoothstep(0.0, 0.05, y) * k;
  gl_FragColor = vec4(mix(col, vec3(1.0), 0.45) * al * 1.6, 1.0); }`;
const add = (frag: string, u: Record<string, unknown>) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
const coronaFrag = /* glsl */ `
varying vec2 vUv; uniform vec3 col; uniform float k, t;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p); vec2 d = p / max(r, 0.001); float R = 0.4;
  float ray = n2(d * 5.0 + 3.0 + t * 0.004) * 0.55 + n2(d * 13.0 + 8.0 - t * 0.006) * 0.3 + n2(d * 31.0) * 0.15, x = max(0.0, r - R);
  float c = exp(-x * (16.0 - 13.0 * ray)) * smoothstep(R - 0.05, R, r) * (1.0 - smoothstep(0.7, 1.0, r)), hot = exp(-x * 60.0) * smoothstep(R - 0.02, R, r);
  gl_FragColor = vec4((col * c * 1.1 + mix(col, vec3(1.0), 0.7) * hot * 2.4) * k, 1.0); }`;

type Rig = { root: THREE.Group; spins: { g: THREE.Group; w: number }[]; petals: THREE.Group[]; threads: THREE.Group[]; glass: ReturnType<typeof glassMat>; light: THREE.MeshBasicMaterial; eye: THREE.ShaderMaterial | null; eyeMesh: THREE.Mesh | null; beam: THREE.ShaderMaterial | null; beamMesh: THREE.Group | null; cor: THREE.ShaderMaterial | null; corMesh: THREE.Mesh | null };
const build = (s: ShipSpec): Rig => {
  const big = s.kind === "mother", R = s.r ?? (big ? 90 : s.kind === "dart" ? 2 : 9), seed = s.seed ?? 3, c = s.color ?? "#e8f0ff";
  const glass = glassMat({ color: c, vein: 4 / R, edge: 0.0035 * R, rim: s.rim ?? "#7f9cff", rimK: s.rimK ?? 1, seed, fog: !big, own: s.burst !== undefined }), light = new THREE.MeshBasicMaterial({ toneMapped: false, fog: !big }), root = new THREE.Group();
  const rig: Rig = { root, spins: [], petals: [], threads: [], glass, light, eye: null, eyeMesh: null, beam: null, beamMesh: null, cor: null, corMesh: null };
  const put = (g: THREE.Object3D, hull: HBox[], li: HBox[]) => { if (hull.length) { const m = new THREE.Mesh(boxGeometry(hull), glass.m); m.castShadow = !big; m.receiveShadow = true; g.add(m); } if (li.length) g.add(new THREE.Mesh(boxGeometry(li), light)); };
  if (s.kind === "dart") {
    const B = (c0: V3, sz: V3, o: Partial<HBox> = {}): HBox => ({ m: "glass", c: c0, s: sz, ...o }), hull: HBox[] = [B([0, 0, 0.1 * R], [0.34 * R, 1.5 * R, 0.24 * R], { r: [Math.PI / 2, 0, 0], T: [0.05, 0.2], t: [0.6, 0.7] }), B([0, 0.1 * R, -0.3 * R], [0.2 * R, 0.9 * R, 0.2 * R], { r: [Math.PI / 2 - 0.2, 0, 0], T: [0.1, 0.2] })], li: HBox[] = [];
    for (const k of [-1, 1]) { hull.push(B([k * 0.46 * R, 0, -0.18 * R], [0.12 * R, 1.25 * R, 0.05 * R], { r: [Math.PI / 2, 0, k * 0.95], T: [0.1, 0.3] }), B([k * 0.62 * R, 0.0, 0.1 * R], [0.1 * R, 1.3 * R, 0.05 * R], { r: [Math.PI / 2, 0, -k * 0.14], T: [0.02, 0.2], t: [0.3, 0.5] }), B([k * 0.26 * R, 0.2 * R, -0.5 * R], [0.06 * R, 0.7 * R, 0.16 * R], { r: [-0.6, 0, -k * 0.6], T: [0.1, 0.2] })); li.push({ m: "glow", c: [k * 0.13 * R, 0, -0.68 * R], s: [0.08 * R, 0.08 * R, 0.08 * R] }); }
    li.push({ m: "glow", c: [0, 0.06 * R, 0.4 * R], s: [0.04 * R, 0.06 * R, 0.5 * R] });
    if (s.deck) {                                                       // a board on its back for those who ride it: top = R * (0.15 - 0.0733 * z / R), from -0.46 R to 0.5 R
      const at = (x: number, z: number, dy: number): V3 => [x * R, (0.15 - 0.0733 * z + dy) * R, z * R];
      hull.push(B(at(0, 0.02, -0.0105), [0.32 * R, 0.96 * R, 0.021 * R], { r: [Math.PI / 2 + 0.0733, 0, 0], T: [0.74, 1], t: [0.86, 1] }));
      for (const k of [-1, 1]) li.push({ m: "glow", c: at(k * 0.137, -0.02, -0.006), s: [0.008 * R, 0.012 * R, 0.84 * R], r: [0.0733, -k * 0.02, 0] });
    }
    put(root, hull, li); return rig;
  }
  const rings: [number, number, number, number, number, number, number][] = big
    ? [[14, 0.13, 0.27, -0.035, 0.05, 0.05, 5], [28, 0.29, 0.44, -0.02, 0.045, -0.035, 7], [44, 0.46, 0.62, -0.005, 0.05, 0.022, 8], [60, 0.64, 0.8, 0.0, 0.04, -0.016, 8], [84, 0.82, 1.0, 0.012, 0.035, 0.012, 7]]
    : [[10, 0.2, 0.46, -0.02, 0.13, 0.9, 2], [16, 0.5, 0.74, 0.01, 0.12, -0.55, 3], [26, 0.78, 1.0, 0.03, 0.08, 0.35, 3]];
  rings.forEach(([n, a, b, y, h, w, det], i) => { const g = new THREE.Group(), q = ring(n, a * R, b * R, y * R, h * R, seed + i * 13, det, big ? 0.07 : 0.14); put(g, q.hull, q.light); root.add(g); rig.spins.push({ g, w }); });
  // the frame that holds the rings: spokes above, a cluster of splinters on top
  const top: HBox[] = [], tl: HBox[] = [], ns = big ? 12 : 6;
  for (let i = 0; i < ns; i++) { const g = new THREE.Group(), L = 0.8 * R; g.rotation.y = (i / ns) * 2 * Math.PI; put(g, [{ m: "glass", c: [0, 0.075 * R, L * 0.52], s: [0.05 * R, L, 0.05 * R], r: [Math.PI / 2 + 0.05, 0, 0], T: [0.4, 0.5] }], []); root.add(g); }
  for (let i = 0; i < (big ? 46 : 13); i++) { const a = rnd(seed, i + 60) * 6.283, d = Math.sqrt(rnd(seed, i + 90)) * 0.26 * R, h = R * (0.12 + 0.34 * rnd(seed, i + 30) ** 2) * (1.15 - d / (0.3 * R)); top.push({ m: "glass", c: [Math.sin(a) * d, 0.06 * R + h / 2, Math.cos(a) * d], s: [0.05 * R, h, 0.06 * R], r: [Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22], T: [0.06, 0.12] }); }
  put(root, top, tl);
  // the eye below: an eclipse behind eight petals
  rig.eye = eclipseMat(c); rig.eyeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), rig.eye); rig.eyeMesh.rotation.x = Math.PI / 2; rig.eyeMesh.position.y = -0.05 * R; rig.eyeMesh.scale.setScalar(0.62 * R * (big ? 0.72 : 1)); rig.eyeMesh.renderOrder = 6; root.add(rig.eyeMesh);
  for (let i = 0; i < 8; i++) { const g = new THREE.Group(), a = (i / 8) * 2 * Math.PI, e = (big ? 0.14 : 0.22) * R; g.position.set(Math.sin(a) * e, -0.06 * R, Math.cos(a) * e); g.rotation.set(0, a, 0, "YXZ"); put(g, [{ m: "glass", c: [0, -0.012 * R, -e * 0.5], s: [e * 0.72, e, 0.03 * R], r: [-Math.PI / 2, 0, 0], T: [0.04, 0.4] }], []); root.add(g); rig.petals.push(g); }
  // threads of glass
  const nt = big ? 90 : 34, groups = 6, lists: HBox[][] = Array.from({ length: groups }, () => []), tip: HBox[][] = Array.from({ length: groups }, () => []);
  for (let i = 0; i < nt; i++) { const a = (i / nt) * 2 * Math.PI + rnd(seed, i), rr = R * (0.52 + 0.44 * rnd(seed + 2, i)), L = R * (big ? 0.05 + 0.2 * rnd(seed + 3, i) ** 2 : 0.18 + 0.62 * rnd(seed + 3, i) ** 2), w = R * (big ? 0.0055 : 0.011); lists[i % groups].push({ m: "glass", c: [Math.sin(a) * rr, -0.03 * R - L / 2, Math.cos(a) * rr], s: [w, L, w], r: [0, a, 0], t: [0.2, 0.2] }); if (i % 3 === 0) tip[i % groups].push({ m: "glow", c: [Math.sin(a) * rr, -0.03 * R - L, Math.cos(a) * rr], s: [w * 0.8, w * 3, w * 0.8] }); }
  lists.forEach((l, i) => { const g = new THREE.Group(); put(g, l, tip[i]); root.add(g); rig.threads.push(g); });
  if (s.beam) {
    rig.beam = add(beamFrag, { col: new THREE.Color(c), k: 0, t: 0, lift: s.lift ?? 1 }); rig.beamMesh = new THREE.Group();
    const r0 = 0.2 * R, r1 = s.beamR ?? 0.5 * R; for (const q of [1, 0.72, 0.42]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0 * q, r1 * q, 1, 40, 1, true), rig.beam); m.position.y = -0.5; m.renderOrder = 24; m.frustumCulled = false; rig.beamMesh.add(m); }
  }
  if (s.corona) { rig.cor = add(coronaFrag, { col: new THREE.Color(s.coronaColor ?? "#ffd9a0"), k: 0, t: 0 }); rig.corMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), rig.cor); rig.corMesh.rotation.x = Math.PI / 2; rig.corMesh.position.y = 0.05 * R; rig.corMesh.scale.setScalar((2 * R) / 0.8); rig.corMesh.renderOrder = 2; root.add(rig.corMesh); }
  return rig;
};
// ------------------------------------------------------------------ breaking up
type Loose = { m: THREE.Mesh; p0: Float32Array; n0: Float32Array; c: Float32Array; v: Float32Array; ax: Float32Array };
/** every box of the ship as a piece of its own: where its middle is, where it is thrown, how it turns */
const loosen = (rig: Rig, R: number, seed: number): Loose[] => {
  const out: Loose[] = [];
  rig.root.updateMatrixWorld(true);
  rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry.getAttribute("edge")) return;
    const p0 = new Float32Array(m.geometry.getAttribute("position").array), n0 = new Float32Array(m.geometry.getAttribute("normal").array), n = p0.length / 108, c = new Float32Array(n * 3), v = new Float32Array(n * 3), ax = new Float32Array(n * 4), inv = new THREE.Matrix4().copy(m.matrixWorld).invert(), w = new THREE.Vector3(), q = seed + out.length * 7.3;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 108; j++) c[i * 3 + (j % 3)] += p0[i * 108 + j] / 36;
      w.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]).applyMatrix4(m.matrixWorld);
      const k = 0.45 + 0.8 * rnd(q, i), h = Math.hypot(w.x, w.z) / R;
      w.multiplyScalar(k / R).add(new THREE.Vector3((rnd(q, i + 0.3) - 0.5) * 0.5, (rnd(q, i + 0.6) - 0.5) * 0.7 + 0.25 * (1 - h), (rnd(q, i + 0.9) - 0.5) * 0.5)).transformDirection(inv).multiplyScalar(k * R * 0.011);
      v.set([w.x, w.y, w.z], i * 3); w.set(rnd(q, i + 0.2) - 0.5, rnd(q, i + 0.4) - 0.5, rnd(q, i + 0.8) - 0.5).normalize(); ax.set([w.x, w.y, w.z, 0.006 + 0.03 * rnd(q, i + 0.1)], i * 4);
    }
    m.geometry.setAttribute("obj", new THREE.BufferAttribute(p0, 3));
    out.push({ m, p0, n0, c, v, ax });
  });
  return out;
};
/** t frames after the break: thrown out fast, then drifting, and slowly down */
const spread = (ls: Loose[], t: number, root: THREE.Object3D, turn: THREE.Quaternion) => {
  const d = 34 * (1 - Math.exp(-t / 34)) + 0.18 * t, fall = 0.0022 * t * t, q = new THREE.Quaternion(), g = new THREE.Vector3(), a = new THREE.Vector3(), w = new THREE.Vector3();
  for (const l of ls) {
    const P = l.m.geometry.getAttribute("position") as THREE.BufferAttribute, N = l.m.geometry.getAttribute("normal") as THREE.BufferAttribute;
    q.identity(); for (let o: THREE.Object3D | null = l.m; o && o !== root; o = o.parent) q.premultiply(o.quaternion); q.premultiply(turn).invert(); g.set(0, -fall, 0).applyQuaternion(q);
    for (let i = 0; i < l.c.length / 3; i++) {
      q.setFromAxisAngle(a.set(l.ax[i * 4], l.ax[i * 4 + 1], l.ax[i * 4 + 2]), l.ax[i * 4 + 3] * (t + 20 * (1 - Math.exp(-t / 12))));
      const cx = l.c[i * 3], cy = l.c[i * 3 + 1], cz = l.c[i * 3 + 2], x = cx + l.v[i * 3] * d + g.x, y = cy + l.v[i * 3 + 1] * d + g.y, z = cz + l.v[i * 3 + 2] * d + g.z;
      for (let j = 0; j < 36; j++) {
        const o = i * 108 + j * 3; w.set(l.p0[o] - cx, l.p0[o + 1] - cy, l.p0[o + 2] - cz).applyQuaternion(q); P.setXYZ(o / 3, x + w.x, y + w.y, z + w.z);
        w.set(l.n0[o], l.n0[o + 1], l.n0[o + 2]).applyQuaternion(q); N.setXYZ(o / 3, w.x, w.y, w.z);
      }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
};
const Ship: React.FC<{ s: ShipSpec; f: number }> = ({ s, f }) => {
  const rig = useMemo(() => { const q = build(s); return Object.assign(q, { loose: s.burst !== undefined ? loosen(q, s.r ?? (s.kind === "mother" ? 90 : s.kind === "dart" ? 2 : 9), s.seed ?? 3) : null }); }, [s]), gone = s.burst !== undefined && f >= s.burst, turnF = gone ? s.burst! : f, R = s.r ?? (s.kind === "mother" ? 90 : s.kind === "dart" ? 2 : 9);
  if (f < (s.f0 ?? -1e9) || f >= (s.f1 ?? 1e9)) return null;
  const [x, y0, z, yaw, pitch, roll] = wayAt(s.keys, f), ph = s.seed ?? 1, y = y0 + (s.bob ?? (s.kind === "ring" ? 0.12 : 0)) * Math.sin(f * 0.05 + ph), gl = keyed(s.glow, f, 1), ch = keyed(s.charge, f, 0), eye = keyed(s.eye, f, 0), bm = keyed(s.beam, f, 0), c = new THREE.Color(s.color ?? "#e8f0ff"), fl = 0.95 + 0.05 * Math.sin(f * 0.7 + ph);
  for (const q of rig.spins) q.g.rotation.y = turnF * q.w * (s.spin ?? 1) * RAD;
  rig.petals.forEach((g) => { g.rotation.x = -eye * 1.25; });
  rig.threads.forEach((g, i) => { g.rotation.set(0.02 * Math.sin(f * 0.04 + i), 0, 0.02 * Math.cos(f * 0.033 + i * 2)); });
  rig.glass.u.uCharge.value = ch; rig.light.color.copy(c).multiplyScalar((0.15 + 1.9 * gl + 2 * ch) * fl);
  if (rig.eye) { rig.eye.uniforms.k.value = (0.5 + 1.1 * eye + 0.8 * bm + ch) * gl; rig.eye.uniforms.t.value = f; }
  if (rig.beam && rig.beamMesh) { rig.beam.uniforms.k.value = bm; rig.beam.uniforms.t.value = f; rig.beamMesh.visible = bm > 0.01; rig.beamMesh.scale.set(0.35 + 0.65 * c01(bm), Math.max(0.1, y - 0.06 * R - (s.beamY ?? 0)), 0.35 + 0.65 * c01(bm)); }
  if (rig.cor) { rig.cor.uniforms.k.value = keyed(s.corona, f, 1); rig.cor.uniforms.t.value = f; }
  if (rig.loose) {
    if (gone) rig.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).frustumCulled = false; });
    spread(rig.loose, gone ? f - s.burst! : 0, rig.root, new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * RAD, -yaw * RAD, roll * RAD, "YXZ")));
    if (rig.eyeMesh) rig.eyeMesh.visible = !gone;
    if (rig.beamMesh && gone) rig.beamMesh.visible = false;
  }
  const li = s.kind === "ring" ? 10 * eye * gl + 26 * bm : 0;
  return <>
    <group position={[x, y, z]} rotation={new THREE.Euler(pitch * RAD, -yaw * RAD, roll * RAD, "YXZ")}><primitive object={rig.root} /></group>
    {rig.beamMesh && <group position={[x, y - 0.06 * R, z]}><primitive object={rig.beamMesh} /></group>}
    {bm > 0.02 && <pointLight position={[x, (s.beamY ?? 0) + 2.6, z]} color={c} intensity={li * 1.2} distance={(s.beamR ?? 0.5 * R) * 4.5} decay={1.3} />}
    {li > 0.1 && <pointLight position={[x, y - 0.35 * R, z]} color={c} intensity={li} distance={R * 3} decay={1.4} />}
  </>;
};
/** every ship of the shot */
export const Ships: React.FC<{ list?: ShipSpec[] }> = ({ list }) => { const f = useMcFrame(); return list?.length ? <>{list.map((s) => <Ship key={s.id} s={s} f={f} />)}</> : null; };
