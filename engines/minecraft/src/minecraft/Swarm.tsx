// Many small things at once, instanced (direction.json `swarms`), and the crystal heart of a ship (`hearts`).
//   lantern  a paper sky lantern, lit from inside; the light can be lit or put out in a wave
//   pod      a cocoon of glass with a sleeper in it
//   person   a small plain figure, limp in the air (for the distance: near the lens use real mobs)
//   star     a point of light (a star, a far window, a lamp seen from very high)
// Pure functions of the frame. Blocks, story frames.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { boxGeometry, glassMat, type HBox } from "./Hollow";
import { useMcFrame } from "./mcTime";

type V3 = [number, number, number];
type K = [number, number][];
export type SwarmSpec = {
  id: string; kind: "lantern" | "pod" | "person" | "star"; seed?: number; size?: number; color?: string;
  /** the exact places ... */ at?: V3[];
  /** ... or n of them in a box ... */ n?: number; from?: V3; to?: V3;
  /** ... or in rows on the inside of a round wall: middle [x, z], radius, y of the first and the last row, how many rows, how many in a row, between angles a0 and a1 (deg, 0 = +z) */
  wall?: { c: [number, number]; r: number; y0: number; y1: number; rows: number; n: number; a0?: number; a1?: number };
  /** the whole swarm is carried: [frame, dx, dy, dz] keys */ keys?: [number, number, number, number][];
  /** blocks a frame each of them goes, from frame f0 on (one after another over `spread` frames); it swings by `sway` */ rise?: V3; f0?: number; spread?: number; sway?: number;
  /** they are drawn to a point, one after another over `spread` frames, each within `len` frames, and are gone there; near = the nearest go first */ pull?: { f: number; to: V3; len?: number; spread?: number; near?: boolean };
  /** they do not sink below this height */ floor?: number;
  /** [frame, 0..1.5] keys: how bright (lantern, star, the lamp in a pod) */ lit?: K;
  /** light runs over them from a point: lit (or put out: off) at f + distance / speed */ wave?: { f: number; at: V3; speed: number; off?: boolean };
  /** this share of them goes out, in any order, between f and f + len */ out?: { f: number; len: number; share?: number };
  /** pod: the glass opens here and the sleeper is seen no more */ open?: number;
  /** pod: only the glass (a real mob stands in it) */ empty?: boolean;
  /** the light on people and unlit paper: colour and strength */ tone?: [string, number];
  /** so many real lights at the lit ones nearest to `lightAt` */ lights?: number; lightAt?: V3; lightI?: number;
  f1?: number; f2?: number;
};
export type HeartSpec = {
  id: string; at: V3; r?: number; color?: string; seed?: number;
  /** [frame, 0..2] keys: the light it has drunk (over 1 it cracks) */ charge?: K;
  /** frames between two beats */ beat?: number;
  /** where its arteries of light run to */ to?: V3[]; /** 1 = the light flows to the heart, -1 = away */ flow?: number;
  /** it breaks here */ burst?: number;
};
const c01 = (v: number) => Math.max(0, Math.min(1, v)), sm = (t: number) => { const u = c01(t); return u * u * (3 - 2 * u); };
const rnd = (a: number, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const keyed = (ks: K | undefined, f: number, d: number) => {
  if (!ks?.length) return d;
  if (f <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (f <= ks[i][0]) { const [a, b] = [ks[i - 1], ks[i]]; return a[1] + (b[1] - a[1]) * sm((f - a[0]) / Math.max(1e-6, b[0] - a[0])); }
  return ks[ks.length - 1][1];
};
const carried = (ks: SwarmSpec["keys"], f: number): V3 => {
  if (!ks?.length) return [0, 0, 0];
  const one = (c: 1 | 2 | 3) => keyed(ks.map((k) => [k[0], k[c]] as [number, number]), f, 0);
  return [one(1), one(2), one(3)];
};

// ------------------------------------------------------------------ geometry
/** a box with a part number in `part` (0 paper, 1 rim, 2 flame / 0 skin, 1 shirt, 2 trousers, 3 hair, 4 boots) */
const merged = (bs: { c: V3; s: V3; p: number; top?: number; r?: V3 }[]) => {
  const pos: number[] = [], nor: number[] = [], part: number[] = [];
  for (const b of bs) {
    const g = new THREE.BoxGeometry(...b.s).toNonIndexed(), p = g.getAttribute("position") as THREE.BufferAttribute;
    if (b.top) for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * b.top, p.getY(i), p.getZ(i) * b.top);
    if (b.r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...b.r)));
    g.translate(...b.c); g.computeVertexNormals();
    pos.push(...(g.getAttribute("position").array as unknown as number[])); nor.push(...(g.getAttribute("normal").array as unknown as number[]));
    for (let i = 0; i < p.count; i++) part.push(b.p);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute("part", new THREE.Float32BufferAttribute(part, 1));
  return o;
};
const lanternGeo = () => merged([
  { c: [0, 0.42, 0], s: [0.56, 0.72, 0.56], p: 0, top: 1.16 }, { c: [0, 0.05, 0], s: [0.58, 0.05, 0.58], p: 1 }, { c: [0, 0.79, 0], s: [0.66, 0.04, 0.66], p: 1 },
  ...[0.27, 0.52].map((y) => ({ c: [0, y, 0] as V3, s: [0.585 + y * 0.09, 0.022, 0.585 + y * 0.09] as V3, p: 1 })), { c: [0, 0.0, 0], s: [0.14, 0.1, 0.14], p: 2 },
]);
/** a sleeper: the head to one side, arms a little off, knees loose; the middle of the body at 0 */
const figureGeo = () => merged([
  { c: [0.03, 0.62, 0.03], s: [0.5, 0.5, 0.5], p: 0, r: [0.22, 0, -0.14] }, { c: [0.035, 0.75, -0.0], s: [0.54, 0.28, 0.54], p: 3, r: [0.22, 0, -0.14] }, { c: [0, 0, 0], s: [0.5, 0.75, 0.26], p: 1 },
  ...([1, -1] as const).flatMap((k) => [{ c: [k * 0.41, 0.02, 0.05] as V3, s: [0.23, 0.72, 0.24] as V3, p: 1, r: [-0.16, 0, k * 0.2] as V3 }, { c: [k * 0.5, -0.36, 0.12] as V3, s: [0.22, 0.14, 0.23] as V3, p: 0, r: [-0.16, 0, k * 0.2] as V3 },
    { c: [k * 0.13, -0.68, 0.04 + 0.04 * k] as V3, s: [0.24, 0.68, 0.25] as V3, p: 2, r: [-0.1 - 0.12 * k, 0, k * 0.05] as V3 }, { c: [k * 0.15, -1.03, 0.0] as V3, s: [0.25, 0.14, 0.27] as V3, p: 4, r: [0.12, 0, 0] as V3 }]),
]);
/** the cocoon: a long eight-sided drop of glass round (0, 0, 0), 3 high */
const shellGeo = () => { const g = new THREE.LatheGeometry([[0.02, -1.72], [0.42, -1.3], [0.74, -0.6], [0.82, 0.15], [0.7, 0.85], [0.4, 1.35], [0.1, 1.75], [0.02, 1.9]].map(([x, y]) => new THREE.Vector2(x, y)), 8).toNonIndexed(); g.computeVertexNormals(); return g; };

// ------------------------------------------------------------------ materials
const lanternMat = () => new THREE.ShaderMaterial({
  uniforms: { col: { value: new THREE.Color() }, tone: { value: new THREE.Color() } }, toneMapped: false,
  vertexShader: "attribute float part, aLit; varying float vP, vL; varying vec3 vO, vN; void main(){ vP = part; vL = aLit; vO = position; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
  fragmentShader: `varying float vP, vL; varying vec3 vO, vN; uniform vec3 col, tone;
void main(){ vec3 paper = vec3(0.93, 0.86, 0.72), rim = vec3(0.34, 0.2, 0.12); float sh = 0.62 + 0.38 * vN.y + 0.16 * vN.x;
  vec3 c = (vP < 0.5 ? paper : vP < 1.5 ? rim : vec3(0.2)) * tone * sh; float h = clamp(vO.y / 0.8, 0.0, 1.0);
  // the flame stands low: the paper is hottest there and turns to deep orange at the top
  if (vP < 0.5) c += mix(mix(vec3(1.0, 0.86, 0.55), col, 0.35) * 1.75, col * vec3(1.0, 0.62, 0.42) * 0.72, smoothstep(0.0, 1.0, h)) * vL; else if (vP < 1.5) c += col * 0.35 * vL; else c += vec3(1.0, 0.9, 0.62) * 2.4 * vL;
  gl_FragColor = vec4(c, 1.0); }`,
});
const figureMat = () => new THREE.ShaderMaterial({
  uniforms: { col: { value: new THREE.Color() }, tone: { value: new THREE.Color() } },
  vertexShader: "attribute float part, aLit; attribute vec3 aCloth, aLow; varying vec3 vC, vN; varying float vL, vY; void main(){ vL = aLit; vY = position.y; vC = part < 0.5 ? vec3(0.80, 0.58, 0.44) : part < 1.5 ? aCloth : part < 2.5 ? aLow : part < 3.5 ? aLow * 0.55 : vec3(0.13, 0.1, 0.09); vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
  fragmentShader: "varying vec3 vC, vN; varying float vL, vY; uniform vec3 col, tone; void main(){ float s = 0.5 + 0.32 * vN.y + 0.18 * vN.x; gl_FragColor = vec4(vC * tone * s + vC * col * vL * (0.55 + 0.25 * vN.y) * (0.65 + 0.35 * vY), 1.0); }",
});
const shellMat = () => new THREE.ShaderMaterial({
  uniforms: { col: { value: new THREE.Color() } }, transparent: true, depthWrite: false, toneMapped: false,
  vertexShader: "attribute float aLit; varying vec3 vN, vV, vO; varying float vL; void main(){ vL = aLit; vO = position; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
  fragmentShader: "varying vec3 vN, vV, vO; varying float vL; uniform vec3 col; void main(){ float nv = abs(dot(normalize(vN), vV)), fr = pow(1.0 - nv, 2.4), st = smoothstep(0.9, 1.0, abs(dot(normalize(vN), normalize(vec3(-0.5, 0.5, 0.7))))); float y = clamp((vO.y + 1.7) / 3.6, 0.0, 1.0); vec3 c = vec3(0.35, 0.48, 0.85) * (0.10 + 0.75 * fr) + vec3(0.8, 0.9, 1.0) * 0.45 * st + col * vL * (0.10 + 0.5 * fr) * (1.0 - 0.5 * y); gl_FragColor = vec4(c, clamp(0.16 + 0.75 * fr + 0.4 * st, 0.0, 0.92)); }",
});
/** soft halos, and the whole thing for a star: round points that keep at least a pixel */
const pointMat = (star: boolean) => new THREE.ShaderMaterial({
  uniforms: { col: { value: new THREE.Color() }, px: { value: 1080 }, size: { value: 1 } }, transparent: true, depthWrite: false, toneMapped: false,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: `attribute float aLit; varying float vL; uniform float px, size; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float s = size * projectionMatrix[1][1] * px * 0.5 / max(0.1, -p.z); gl_PointSize = clamp(s, ${star ? "2.2" : "1.0"}, 420.0); vL = aLit * min(1.0, s / ${star ? "1.4" : "2.0"}); }`,
  fragmentShader: `varying float vL; uniform vec3 col; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = ${star ? "exp(-r * r * 5.0)" : "pow(1.0 - r, 2.4) * 0.34"}; gl_FragColor = vec4(${star ? "mix(col, vec3(1.0), 0.4 * a) * 1.5" : "col"} * a * vL, 1.0); }`,
});

type Item = { at: V3; yaw: number; k: number; tilt: number };
const placesOf = (s: SwarmSpec): Item[] => {
  const sd = s.seed ?? 1, it = (at: V3, i: number, yaw?: number): Item => ({ at, yaw: yaw ?? rnd(i, sd + 4) * 6.283, k: rnd(i, sd + 5), tilt: rnd(i, sd + 6) - 0.5 });
  if (s.at) return s.at.map((p, i) => it(p, i));
  if (s.wall) {
    const w = s.wall, out: Item[] = [], a0 = ((w.a0 ?? 0) * Math.PI) / 180, a1 = ((w.a1 ?? 360) * Math.PI) / 180;
    for (let r = 0; r < w.rows; r++) for (let i = 0; i < w.n; i++) { const a = a0 + ((i + 0.5 + 0.5 * (r % 2)) / w.n) * (a1 - a0), y = w.y0 + ((w.y1 - w.y0) * r) / Math.max(1, w.rows - 1); out.push(it([w.c[0] - Math.sin(a) * w.r, y, w.c[1] + Math.cos(a) * w.r], r * w.n + i, a + Math.PI)); }
    return out;
  }
  const [a, b] = [s.from ?? [0, 0, 0], s.to ?? [0, 0, 0]];
  return Array.from({ length: s.n ?? 0 }, (_, i) => it([0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * rnd(i * 3 + c, sd + c)) as V3, i));
};
const CLOTH = ["#8a3b32", "#3c5a8a", "#6b7a3a", "#b08a4a", "#6a4a78", "#3f7a72", "#a8a29a", "#8a5a34"], LOW = ["#3a3f52", "#4a3a2c", "#2f3a34", "#54483c", "#3a2e40"];

const Swarm: React.FC<{ s: SwarmSpec; f: number; px: number }> = ({ s, f, px }) => {
  const rig = useMemo(() => {
    const items = placesOf(s), n = items.length, group = new THREE.Group(), lit = new THREE.InstancedBufferAttribute(new Float32Array(n), 1), meshes: THREE.InstancedMesh[] = [], pts = new THREE.BufferGeometry(), sd = s.seed ?? 1;
    const inst = (g: THREE.BufferGeometry, m: THREE.Material) => { g.setAttribute("aLit", lit); const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; meshes.push(q); group.add(q); return q; };
    if (s.kind === "lantern") inst(lanternGeo(), lanternMat());
    if ((s.kind === "pod" && !s.empty) || s.kind === "person") {
      const g = figureGeo(), pick = (l: string[], by: number) => new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((_, i) => new THREE.Color(l[Math.floor(rnd(i, sd + by) * l.length)]).toArray())), 3);
      g.setAttribute("aCloth", pick(CLOTH, 21)); g.setAttribute("aLow", pick(LOW, 22)); inst(g, figureMat());
    }
    if (s.kind === "pod") inst(shellGeo(), shellMat()).renderOrder = 12;
    pts.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); pts.setAttribute("aLit", new THREE.BufferAttribute(new Float32Array(n), 1));
    const halo = s.kind === "person" ? null : new THREE.Points(pts, pointMat(s.kind === "star")); if (halo) { halo.frustumCulled = false; halo.renderOrder = 14; group.add(halo); }
    let order: number[] = items.map((q) => q.k);
    if (s.pull?.near) { const d = items.map((q) => Math.hypot(q.at[0] - s.pull!.to[0], q.at[2] - s.pull!.to[2])), m = Math.max(1e-6, ...d); order = d.map((v, i) => 0.85 * (v / m) + 0.15 * items[i].k); }
    return { items, group, lit, meshes, pts, halo, order };
  }, [s]);
  if (f < (s.f1 ?? -1e9) || f >= (s.f2 ?? 1e9)) return null;
  const { items, lit, pts, meshes, order } = rig, size = s.size ?? 1, off = carried(s.keys, f), all = keyed(s.lit, f, 1), P = pts.getAttribute("position") as THREE.BufferAttribute, L = pts.getAttribute("aLit") as THREE.BufferAttribute;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sway = s.sway ?? (s.kind === "lantern" ? 0.25 : s.kind === "person" ? 0.2 : 0), places: { p: V3; l: number }[] = [];
  items.forEach((it, i) => {
    const t = Math.max(0, f - (s.f0 ?? 0) - it.k * (s.spread ?? 0)), ph = it.k * 40, go = (c: number) => (s.rise?.[c] ?? 0) * (t - 12 * (1 - Math.exp(-t / 12))) * (0.8 + 0.4 * it.k);
    const p: V3 = [it.at[0] + off[0] + go(0) + sway * Math.sin(f * 0.031 + ph), it.at[1] + off[1] + go(1) + sway * 0.4 * Math.sin(f * 0.023 + ph * 1.7), it.at[2] + off[2] + go(2) + sway * Math.cos(f * 0.027 + ph * 0.7)];
    let sc = size * (s.kind === "star" ? 1 : 0.92 + 0.16 * it.k), l = all, turn = 0;
    if (s.floor !== undefined && p[1] < s.floor) p[1] = s.floor;
    if (s.pull) {
      const u = c01((f - s.pull.f - order[i] * (s.pull.spread ?? 40)) / (s.pull.len ?? 40)), v = u * u * (0.35 + 0.65 * u), a = v * (2.2 + 2 * it.k), dx = p[0] - s.pull.to[0], dz = p[2] - s.pull.to[2], w = 1 - Math.pow(u, 1.6);
      p[0] = s.pull.to[0] + (dx * Math.cos(a) - dz * Math.sin(a)) * w; p[2] = s.pull.to[2] + (dx * Math.sin(a) + dz * Math.cos(a)) * w; p[1] += (s.pull.to[1] - p[1]) * v; turn = v * 6; sc *= u >= 1 ? 0 : 1 - 0.75 * u * u * u;
    }
    if (s.wave) { const d = Math.hypot(it.at[0] - s.wave.at[0], it.at[1] - s.wave.at[1], it.at[2] - s.wave.at[2]), u = sm((f - s.wave.f - d / s.wave.speed - 6 * it.k) / 9); l *= s.wave.off ? 1 - u : u * (1 + 0.6 * Math.sin(Math.PI * c01((f - s.wave.f - d / s.wave.speed - 6 * it.k) / 24))); }
    if (s.out && rnd(i, 77) < (s.out.share ?? 1)) l *= 1 - sm((f - s.out.f - rnd(i, 78) * s.out.len) / 5);
    if (s.kind === "lantern") l *= 0.9 + 0.1 * Math.sin(f * 0.21 + ph) + 0.05 * Math.sin(f * 0.53 + ph * 2);
    if (s.kind === "star") l *= (0.35 + 0.65 * rnd(i, 9)) * (0.88 + 0.12 * Math.sin(f * 0.12 + ph));
    if (s.kind === "pod" && !s.empty) l *= 0.75 + 0.25 * Math.sin(f * 0.05 + ph);
    if (sc <= 0) l = 0;
    if (s.kind === "person") e.set(0.5 * it.tilt + 0.16 * Math.sin(f * 0.02 + ph), it.yaw + turn + f * 0.004 * it.tilt, 0.7 * it.tilt + 0.14 * Math.cos(f * 0.024 + ph)); else if (s.kind === "pod") e.set(0, it.yaw, 0.1 * it.tilt); else e.set(0.07 * Math.sin(f * 0.05 + ph), it.yaw + 0.004 * f * it.tilt + turn, 0.07 * Math.cos(f * 0.043 + ph));
    m.compose(new THREE.Vector3(...p), q.setFromEuler(e), new THREE.Vector3(sc, sc, sc));
    if (meshes.length) { meshes[0].setMatrixAt(i, m); if (meshes[1]) meshes[1].setMatrixAt(i, m); if (s.open !== undefined && f >= s.open) meshes[meshes.length - 1].setMatrixAt(i, m.clone().scale(new THREE.Vector3(1e-4, 1e-4, 1e-4))); }
    lit.setX(i, l); P.setXYZ(i, p[0], p[1] + (s.kind === "lantern" ? 0.35 * sc : 0), p[2]); L.setX(i, l); places.push({ p, l });
  });
  lit.needsUpdate = P.needsUpdate = L.needsUpdate = true;
  const col = new THREE.Color(s.color ?? (s.kind === "star" ? "#dfe8ff" : s.kind === "pod" ? "#ffb877" : "#ffa24a")), tone = new THREE.Color(s.tone?.[0] ?? "#8fa6dc").multiplyScalar(s.tone?.[1] ?? 0.35);
  for (const g of meshes) { g.instanceMatrix.needsUpdate = true; const u = (g.material as THREE.ShaderMaterial).uniforms; u.col.value.copy(col); if (u.tone) u.tone.value.copy(tone); }
  if (rig.halo) { const u = (rig.halo.material as THREE.ShaderMaterial).uniforms; u.col.value.copy(col); u.px.value = px; u.size.value = size * (s.kind === "star" ? 1 : s.kind === "pod" ? 3.2 : 3.4); }
  const near = s.lights ? places.filter((q) => q.l > 0.05).map((q) => ({ ...q, d: Math.hypot(...q.p.map((v, c) => v - (s.lightAt ?? [0, 0, 0])[c])) })).sort((a, b) => a.d - b.d).slice(0, s.lights) : [];
  return <><primitive object={rig.group} />{Array.from({ length: s.lights ?? 0 }, (_, i) => <pointLight key={i} position={near[i]?.p ?? [0, -500, 0]} color={col} intensity={near[i] ? (s.lightI ?? 5) * near[i].l : 0} distance={11} decay={1.5} />)}</>;
};

// ------------------------------------------------------------------ the heart
const NOISE = "float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }";
const addMat = (frag: string, vert?: string) => new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color() }, k: { value: 1 }, t: { value: 0 }, flow: { value: 1 } }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: vert ?? "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: NOISE + frag });
const Heart: React.FC<{ s: HeartSpec; f: number }> = ({ s, f }) => {
  const R = s.r ?? 5, sd = s.seed ?? 2;
  const rig = useMemo(() => {
    const root = new THREE.Group(), glass = glassMat({ color: s.color ?? "#ffd2a0", vein: 1.6 / R * 3, edge: 0.004 * R, seed: sd }), rings: THREE.Group[] = [], spikes: HBox[] = [], shards: { p: V3; v: V3; q: number }[] = [];
    // splinters all round the light, the longest up and down
    for (let i = 0; i < 74; i++) {
      const y = 1 - (2 * (i + 0.5)) / 74, a = i * 2.39996, w = Math.sqrt(1 - y * y), d: V3 = [Math.cos(a) * w, y, Math.sin(a) * w], L = R * (0.42 + 0.5 * rnd(i, sd) + 0.55 * Math.pow(Math.abs(y), 3)), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d)));
      spikes.push({ m: "glass", c: d.map((v) => v * (0.5 * R + L / 2)) as V3, s: [R * (0.1 + 0.1 * rnd(i, sd + 1)), L, R * (0.09 + 0.09 * rnd(i, sd + 2))], r: [e.x, e.y, e.z], T: [0.04, 0.1], t: [0.6, 0.6] });
    }
    const body = new THREE.Mesh(boxGeometry(spikes), glass.m); body.castShadow = true; root.add(body);
    [1.75, 2.15, 2.6].forEach((rr, j) => { const g = new THREE.Group(), bs: HBox[] = [], n = 16 + j * 6; for (let i = 0; i < n; i++) if (rnd(i, sd + 30 + j) > 0.18) { const a = (i / n) * 2 * Math.PI; bs.push({ m: "glass", c: [Math.sin(a) * rr * R, 0, Math.cos(a) * rr * R], s: [((2 * Math.PI) / n) * rr * R * 0.8, R * (0.05 + 0.07 * rnd(i, 3)), R * (0.12 + 0.12 * rnd(i, 4))], r: [0, a, 0], T: [0.7, 0.5], t: [0.8, 0.5] }); } g.add(new THREE.Mesh(boxGeometry(bs), glass.m)); rings.push(g); root.add(g); });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62 * R, 5), addMat("varying vec3 vP; varying float vF; uniform vec3 col; uniform float k, t; void main(){ vec3 d = normalize(vP); float n = vn(d.xy * 3.0 + t * 0.02) * 0.6 + vn(d.zy * 7.0 - t * 0.03) * 0.4; gl_FragColor = vec4(mix(col, vec3(1.0), 0.1 + 0.55 * n * n) * (0.25 + 0.85 * n) * (0.3 + 0.8 * vF) * k, 1.0); }", "varying vec3 vP; varying float vF; void main(){ vP = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }"));
    root.add(core);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat("varying vec2 vUv; uniform vec3 col; uniform float k; void main(){ float r = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(col * pow(max(0.0, 1.0 - r), 2.6) * 0.5 * k, 1.0); }", "varying vec2 vUv; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(modelMatrix[0].xyz); p.xy += position.xy * s; gl_Position = projectionMatrix * p; }")); halo.frustumCulled = false; halo.renderOrder = 13; root.add(halo);
    const tubes = (s.to ?? []).map((to, i) => {
      const a = new THREE.Vector3(0, 0, 0), b = new THREE.Vector3(...to).sub(new THREE.Vector3(...s.at)), mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3((rnd(i, 5) - 0.5) * 6, -b.length() * (0.06 + 0.1 * rnd(i, 6)), (rnd(i, 7) - 0.5) * 6)), c = new THREE.CatmullRomCurve3([a, mid, b]);
      const dark = new THREE.Mesh(new THREE.TubeGeometry(c, 26, 0.032 * R, 5), glass.m), li = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.04 * R, 6), addMat("varying vec2 vUv; uniform vec3 col; uniform float k, t, flow; void main(){ float p = fract(vUv.x * 2.5 + t * 0.022 * flow); gl_FragColor = vec4(mix(col, vec3(1.0), 0.3) * (0.07 + 1.1 * pow(p, 9.0)) * k, 1.0); }"));
      dark.geometry.setAttribute("edge", new THREE.Float32BufferAttribute(new Float32Array(dark.geometry.getAttribute("position").count * 4).fill(9), 4));
      root.add(dark, li); return li;
    });
    const n = 260, chips = new THREE.InstancedMesh(boxGeometry([{ m: "glass", c: [0, 0, 0], s: [1, 1, 1], T: [0.25, 0.6] }]), glass.m, n); chips.frustumCulled = false; root.add(chips);
    for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, w = Math.sqrt(1 - y * y), d: V3 = [Math.cos(a) * w, y, Math.sin(a) * w], k = 0.5 + rnd(i, 8); shards.push({ p: d.map((v) => v * R * (0.6 + 0.9 * rnd(i, 9))) as V3, v: d.map((v) => v * k * 0.085 * R) as V3, q: rnd(i, 10) }); }
    return { root, glass, body, rings, core, halo, tubes, chips, shards };
  }, [s, R, sd]);
  const c = new THREE.Color(s.color ?? "#ffb060"), ch = keyed(s.charge, f, 0.4), T = s.beat ?? 34, u = (f % T) / T, beat = Math.exp(-u * 7) + 0.6 * Math.exp(-Math.max(0, u - 0.22) * 9) * (u > 0.22 ? 1 : 0), gone = s.burst !== undefined && f >= s.burst, b = gone ? f - s.burst! : 0, dead = gone ? Math.exp(-b / 26) : 1;
  rig.glass.u.uCharge.value = Math.min(1.6, ch * (0.85 + 0.15 * beat)) * (gone ? 0.35 * dead : 1);
  rig.body.visible = rig.core.visible = !gone; rig.body.scale.setScalar(1 + 0.022 * beat * (0.5 + ch)); rig.core.scale.setScalar(1 + 0.05 * beat);
  rig.rings.forEach((g, i) => { g.rotation.set(0.25 * Math.sin(i * 2 + f * 0.004), f * [0.011, -0.007, 0.005][i] * (1 + ch), 0.3 * Math.cos(i * 1.7)); g.visible = !gone; });
  for (const m of [rig.core, rig.halo, ...rig.tubes]) { const q = (m.material as THREE.ShaderMaterial).uniforms; q.col.value.copy(c); q.t.value = f; q.flow.value = s.flow ?? 1; }
  (rig.core.material as THREE.ShaderMaterial).uniforms.k.value = (0.25 + 0.75 * ch) * (0.8 + 0.35 * beat); (rig.halo.material as THREE.ShaderMaterial).uniforms.k.value = (0.3 + 0.9 * ch) * (0.8 + 0.3 * beat) * (gone ? 3 * dead : 1); rig.halo.scale.setScalar(R * (3.6 + 2.4 * ch));
  for (const m of rig.tubes) (m.material as THREE.ShaderMaterial).uniforms.k.value = gone ? 0 : 0.25 + 0.9 * ch;
  rig.chips.visible = gone;
  if (gone) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); rig.shards.forEach((k, i) => { const d = 26 * (1 - Math.exp(-b / 26)); e.set(b * 0.11 * (k.q - 0.3), b * 0.09, i); const z = R * (0.05 + 0.16 * k.q * k.q); m.compose(new THREE.Vector3(k.p[0] + k.v[0] * d, k.p[1] + k.v[1] * d - 0.006 * b * b * 0.5, k.p[2] + k.v[2] * d), q.setFromEuler(e), new THREE.Vector3(z, z * 2.6, z * 0.6)); rig.chips.setMatrixAt(i, m); }); rig.chips.instanceMatrix.needsUpdate = true; }
  return <group position={s.at}><primitive object={rig.root} /><pointLight color={c} intensity={(6 + 26 * ch) * (0.8 + 0.3 * beat) * (gone ? 4 * dead : 1) * (R / 5)} distance={R * 13} decay={1.25} /></group>;
};
/** every swarm and heart of the shot */
export const Swarms: React.FC<{ list?: SwarmSpec[]; hearts?: HeartSpec[] }> = ({ list, hearts }) => {
  const f = useMcFrame(), px = useThree((s) => s.size.height * s.viewport.dpr);
  return list?.length || hearts?.length ? <>{list?.map((s) => <Swarm key={s.id} s={s} f={f} px={px} />)}{hearts?.map((s) => <Heart key={s.id} s={s} f={f} />)}</> : null;
};
