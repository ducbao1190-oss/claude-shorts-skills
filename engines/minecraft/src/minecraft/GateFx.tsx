// Gates to other places (direction.ts `anime`, kind "gate"): a spark bursts, floating rune stones fly out into a ring, and
// the far land shows inside it with real depth (the view shifts as the lens moves). People walk out of the ring's plane:
// give an army side `gate`, or a lead mob `throughGate`, and whoever is still behind the plane is not drawn.
// Everything is drawn by our own shader and canvases (no textures). Pure functions of the frame.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { hdr, mat, setU, type SparkBurst } from "./AnimeFx";
import { c01, rnd, smooth, type V3 } from "./fxCommon";

export type GatePlace = "forest" | "city" | "village" | "nether" | "snow";
export type GateSpec = { kind: "gate"; f: number; color?: string;
  /** the ground point under the gate, and the yaw it faces (0 = +z) */
  at: V3; stand?: number; r?: number;
  /** when it closes (absent = stays open), frames it takes to open (default 24) */
  f1?: number; open?: number;
  /** the land seen through it */
  place?: GatePlace;
  /** 0..1: shapes of people walking up behind it */
  crowd?: number;
  /** light it throws on the ground and the people (0 = none; for the far ones), sparks off the rim */
  light?: number; sparks?: boolean; seed?: number };

type Look = { color: string; top: string; hor: string; far: string; near: string; g1: string; g2: string; path: string; lit: string; acc: string; stone: string;
  /** what blows out of it: colours, how many, fall (blocks / frame^2, below 0 = rises), size */
  air: { c: string[]; n: number; g: number; s: number } };
const LOOK: Record<GatePlace, Look> = {
  forest: { color: "#46ff7c", acc: "#2f6b3c", air: { c: ["#7fd84a", "#4f9e34", "#c8e070"], n: 46, g: 0.0006, s: 0.09 }, top: "#2f7fb4", hor: "#a4d8b0", far: "#4c8a68", near: "#143c26", g1: "#4b8a3a", g2: "#3d7430", path: "#8a6a44", lit: "#ffd27a", stone: "#7d8a78" },
  city: { color: "#ffbe2e", acc: "#2f56a8", air: { c: ["#ffd76a", "#fff0b0"], n: 46, g: -0.0002, s: 0.05 }, top: "#4a78c4", hor: "#f2cf92", far: "#a88c7c", near: "#5c4c4c", g1: "#a89c88", g2: "#958a78", path: "#c8b48c", lit: "#ffdf80", stone: "#c9bda0" },
  village: { color: "#22e4d6", acc: "#a8482a", air: { c: ["#ffd0e0", "#ffffff", "#f6a8c4"], n: 50, g: 0.0004, s: 0.08 }, top: "#2f86dc", hor: "#a8e0f0", far: "#7a9c7c", near: "#8a6a48", g1: "#6cab48", g2: "#5c983e", path: "#b08c58", lit: "#ffd070", stone: "#8d9a9c" },
  nether: { color: "#ff3a1c", acc: "#3a1014", air: { c: ["#ff8a2a", "#ffc04a", "#ff5a1a"], n: 70, g: -0.0009, s: 0.055 }, top: "#1c060c", hor: "#9c2c14", far: "#4c1214", near: "#1a070a", g1: "#5e2020", g2: "#471616", path: "#7a3020", lit: "#ffa030", stone: "#4a3438" },
  snow: { color: "#a4dcff", acc: "#f4f9ff", air: { c: ["#ffffff", "#e4f0ff"], n: 230, g: 0.0007, s: 0.07 }, top: "#3f74c4", hor: "#c4dcf4", far: "#86a2cc", near: "#3c567c", g1: "#eef4fc", g2: "#dbe6f4", path: "#c2d0e2", lit: "#ffe0a0", stone: "#a8b8cc" },
};
const PLACES: GatePlace[] = ["forest", "city", "village", "nether", "snow"];
/** the ring's middle stands this share of its radius over the ground: the bottom arc is under the earth, so people walk out level */
export const GATE_UP = 0.8;

const viewFrag = /* glsl */ `
uniform vec3 col, top, hor, far, near, g1, g2, path, lit, acc, cam; uniform float R, gy, k, clear, t, crowd, seed; uniform int place;
float tree(float x, float h, float cell, float H0, float H1, float s){
  float c = floor(x / cell), u = (fract(x / cell) - 0.5) * cell - (h21(vec2(c, s)) - 0.5) * cell * 0.4, H = mix(H0, H1, h21(vec2(c, s + 3.0)));
  float half_ = (1.0 - floor(h / 2.0) * 2.0 / H) * cell * 0.46 - mod(floor(h), 2.0) * 0.6;
  return h < 1.6 ? step(abs(u), 0.5) : step(floor(abs(u) + 0.5), half_) * step(h, H);
}
// x along the skyline in blocks, h over the ground: how solid it is there (.x), a lit window or lava (.y), its roof or snow (.z)
vec3 land(float x, float h, float s, float big){
  float bx = floor(x);
  if (place == 0) return vec3(tree(x, h, 6.0 * big, 9.0 * big, 17.0 * big, s), 0.0, 0.0);
  if (place == 1 || place == 2) {
    bool city = place == 1; float cell = city ? 9.0 : 12.0, c = floor(x / cell), r = h21(vec2(c, s)), u = abs(floor((fract(x / cell) - 0.5) * cell + 0.5));
    float w = city ? 2.0 + floor(r * 2.0) : 3.0 + floor(r * 2.0), H = city ? (8.0 + floor(h21(vec2(c, s + 2.0)) * 15.0)) * big : 4.0 + floor(r * 2.9);
    float roof = city ? (r > 0.45 ? H + (w - u) * 2.0 : H + mod(bx, 2.0)) : H + (w + 1.0 - u);
    float a = step(u, w + (h > H && r > 0.45 ? 1.0 : 0.0)) * step(h, roof);
    if (city) a = max(a, step(h, 6.0 * big + mod(bx, 2.0)));
    else a = max(a, tree(x + 5.0, h, 11.0, 6.0, 10.0, s + 9.0));
    float win = step(0.72, h21(vec2(bx, floor(h) + s * 7.0))) * step(mod(floor(h), 3.0), 0.5) * step(1.0, h) * step(h, H - 1.0) * step(u, w - 1.0);
    float top_ = step(H, h) * step(u, w + 1.0) * step(h, roof) * (city && r <= 0.45 ? 0.0 : 1.0);
    return vec3(a, win * a * (1.0 - top_), top_);
  }
  if (place == 3) {
    float n = vn(vec2(bx * 0.13, s)), H = floor(3.0 + 30.0 * n * n * n * big), roof = 30.0 * big - floor(22.0 * vn(vec2(bx * 0.17, s + 8.0)) * big);
    float fall = step(0.94, h21(vec2(bx, s + 4.0))) * step(h, 22.0 * big) * (0.55 + 0.45 * h21(vec2(bx, floor(h * 0.5))));
    return vec3(max(step(h, H), max(step(roof, h), fall)), fall, 0.0);
  }
  float m = abs(fract(x * 0.021 / big + s * 0.37) - 0.5) * 2.0, H = floor((6.0 + 26.0 * m + 6.0 * vn(vec2(bx * 0.3, s))) * big);
  return vec3(step(h, H), 0.0, smoothstep(0.42, 0.5, h / H + (h21(vec2(bx, floor(h))) - 0.5) * 0.22));
}
float man(vec2 q, float s){
  float c = floor(q.x / 1.9), v = (fract(q.x / 1.9) - 0.5) * 1.9 + (h21(vec2(c, s)) - 0.5) * 0.7, u = abs(v), g = sin(t * 0.22 + c * 2.1 + s), h = q.y - 0.06 * abs(g), on = step(0.3, h21(vec2(c, s + 5.0)));
  float b = h < 0.0 ? 0.0 : h < 0.75 ? step(u, 0.25) * step(0.035, u) * step(0.13 * max(0.0, v > 0.0 ? g : -g), h) : h < 1.45 ? step(u, 0.5) * (1.0 - step(0.25, u) * step(u, 0.29)) : h < 1.98 ? step(u, 0.26) : 0.0;
  float pole = step(abs(v - 0.56), 0.04) * step(0.3, h) * step(h, 2.7) * step(0.6, h21(vec2(c, s + 6.0)));
  return max(b, pole) * on;
}
void main(){
  vec2 p = (vUv - 0.5) * 2.4 * R; float rr = length(p) / R, a = atan(p.y, p.x);
  float ragged = (vn(vec2(cos(a), sin(a)) * 4.0 + vec2(40.0, 40.0 + t * 0.12)) - 0.5) * 0.07 + (vn(vec2(cos(a), sin(a)) * 11.0 + vec2(90.0, 60.0 + t * 0.2)) - 0.5) * 0.03;
  if (rr > k * (0.985 + ragged)) discard;
  // from afar or high up a true window shows a few blown-up blocks: the lens is taken nearer and level, so the land stays readable
  vec3 c0 = vec3(cam.xy, max(abs(cam.z), 0.05)); float dist = length(c0), low = gy + 0.42 * R, mid = 0.5 * (low + 0.3 * R), span = 0.3 * R - mid;
  vec3 c1 = c0 * (2.6 * R / dist); c1 = vec3(0.7 * R * tanh(c1.x / (1.4 * R)), mid + span * tanh((c1.y - mid) / (2.0 * span)), 2.4 * R);
  c0 = mix(c0, c1, smoothstep(2.6, 5.0, dist / R));
  vec3 d = normalize(vec3(p, 0.0) - c0); float dz = max(-d.z, 0.02);
  // the sky, then the land in three depths, then the ground
  vec3 c = mix(hor, top, smoothstep(0.0, 0.85, d.y / dz));
  c += hor * 0.22 * exp(-dot(d.xy / dz - vec2(0.25, 0.3), d.xy / dz - vec2(0.25, 0.3)) * 7.0);
  float s = -1.0;
  if (d.y < -0.0005) {
    s = (gy - p.y) / d.y; vec2 g = vec2(p.x + d.x * s, dz * s);
    vec3 e = mix(g1, g2, h21(floor(g + seed))); e = mix(e, path * (0.9 + 0.2 * h21(floor(g) + 3.0)), step(abs(floor(g.x) + 0.5), 2.6));
    if (place == 3) e = mix(e, lit * 1.05, step(0.7, vn(floor(g) * 0.33 + 4.0)) * step(4.0, abs(g.x)) * exp(-max(g.y, 0.0) * 0.03));
    c = mix(e, hor, 1.0 - exp(-max(g.y, 0.0) * 0.012));
  }
  for (int i = 0; i < 3; i++) {
    float z = i == 0 ? 95.0 : i == 1 ? 48.0 : 22.0, big = i == 0 ? 1.9 : i == 1 ? 1.15 : 0.8;
    vec2 q = p + d.xy * (z / dz); float h = q.y - gy;
    // the nearest row leaves the road open
    if (h < 0.0 || (i == 2 && abs(q.x) < 8.0)) continue;
    vec3 l = land(q.x + seed * 13.0, place == 4 && i == 2 ? h / max(0.02, smoothstep(6.0, 26.0, abs(q.x))) : h, seed + float(i) * 11.0, big);
    float hz = i == 0 ? 0.62 : i == 1 ? 0.3 : 0.06;
    vec3 b = mix(near, far, i == 0 ? 0.9 : i == 1 ? 0.5 : 0.12) * (0.88 + 0.24 * h21(floor(q)));
    b = mix(b, acc * (0.85 + 0.3 * h21(floor(q) + 9.0)), l.z * 0.9);
    c = mix(c, mix(mix(b, hor, hz), lit * 1.4, l.y * 0.8), l.x);
  }
  // people walking up to it
  if (crowd > 0.0) for (int i = 3; i >= 0; i--) {
    float z = float(i) * 3.6 + 3.6 - mod(t * 0.075, 3.6), row = float(i) + floor(t * 0.075 / 3.6);
    vec2 q = p + d.xy * (z / dz); q.y -= gy;
    float w = man(q, row * 3.7 + seed) * step(abs(q.x), 1.0 + R * 0.42) * smoothstep(0.0, 0.9, z) * crowd;
    c = mix(c, mix(near * 0.3, mix(far, hor, 0.5), clamp(z * 0.052, 0.0, 0.8)), w);
  }
  // the gate's own light: it fills the ring as it opens, then stays as a skin round the edge with slow ripples
  float A = a + rr * 3.4 - t * 0.035, sw = fbm(vec2(cos(A), sin(A)) * (1.7 + 0.5 * rr) + vec2(20.0, 20.0 + rr * 2.2 - t * 0.04)), rip = pow(0.5 + 0.5 * sin(rr * 26.0 - t * 0.35 + sw * 5.0), 8.0);
  float edge = pow(clamp(rr / max(k, 0.01), 0.0, 1.0), 7.0), skin = clamp(edge * (0.5 + 0.7 * sw) + 0.02 + rip * 0.07 * (0.4 + rr), 0.0, 1.0);
  float fill = mix(1.0, skin, clear);
  vec3 en = col * (0.16 + 2.3 * sw * sw + 0.7 * edge) + vec3(1.0) * pow(sw, 4.0) * 2.0 * (1.0 - clear);
  gl_FragColor = vec4(mix(c * 0.92, en, fill), 1.0);
  #include <colorspace_fragment>
}`;
const rimFrag = /* glsl */ `
uniform vec3 col; uniform float R, k, t, amt;
void main(){
  vec2 p = (vUv - 0.5) * 2.0 * 1.55; float rr = length(p), a = atan(p.y, p.x), kk = max(k, 0.02);
  float n = fbm(vec2(cos(a), sin(a)) * 3.4 + vec2(30.0 + t * 0.05, 30.0 + rr * 3.0 - t * 0.09)), n2 = vn(vec2(cos(a), sin(a)) * 9.0 + vec2(60.0 - t * 0.13, 60.0 + t * 0.13));
  float d = rr - kk * (0.985 + (n - 0.5) * 0.05);
  float line = exp(-d * d * 1600.0) * (1.1 + n2), soft = exp(-abs(d) * 11.0) * 0.38 * (0.5 + n), tongue = smoothstep(0.0, 0.02, d) * exp(-max(d, 0.0) * 13.0 / (0.35 + n2)) * 0.6 * n;
  float out_ = 1.0 - smoothstep(1.35, 1.54, rr);
  gl_FragColor = vec4((mix(col, vec3(2.4), clamp(line * 0.42, 0.0, 0.75)) * line + col * (soft + tongue)) * amt * out_, 1.0);
}`;
const glowFrag = /* glsl */ `
uniform vec3 col; uniform float k, t;
void main(){ vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y); float d = length(vec2(p.x, p.y)); float a = pow(max(1.0 - d, 0.0), 2.0) * (0.9 + 0.1 * sin(t * 0.4)); gl_FragColor = vec4(col * a * k, 1.0); }`;

const STONES = 18;
/** one face of a rune stone, 16 x 24 pixels: the stone's own shades and a made-up rune (black = no light) */
const stoneTex = (seed: number, col: string) => {
  const W = 64, H = 24, mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return [c, c.getContext("2d")!] as const; }, [a, g] = mk(), [b, e] = mk(), base = new THREE.Color(col), hs = { h: 0, s: 0, l: 0 };
  base.getHSL(hs);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x % 16, rim = u === 0 || y === 0 ? 0.1 : u === 15 || y === H - 1 ? -0.14 : 0, q = rnd(seed + x + y * 71, 1), chip = rnd(seed + (x >> 2) + (y >> 2) * 17, 2) < 0.16 ? -0.08 : 0;
    g.fillStyle = `#${new THREE.Color().setHSL(hs.h, hs.s, c01(hs.l + rim + chip + (q - 0.5) * 0.09)).getHexString()}`; g.fillRect(x, y, 1, 1);
  }
  e.fillStyle = "#000"; e.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) {
    const px = (x: number, y: number) => { for (const [dx, dy, l] of [[0, 0, 1], [1, 0, 0.35], [-1, 0, 0.35], [0, 1, 0.35], [0, -1, 0.35]]) { if (l === 1) { e.fillStyle = "#fff"; e.fillRect(i * 16 + x, y, 1, 1); } } g.fillStyle = "#101010"; g.fillRect(i * 16 + x, y, 1, 1); };
    for (let y = 5; y < 19; y++) px(8, y);
    for (let j = 0; j < 3; j++) { const y = 6 + j * 4, sd = rnd(seed + i * 9 + j, 3) < 0.5 ? -1 : 1, L = 2 + Math.floor(rnd(seed + i * 9 + j, 4) * 3), up = rnd(seed + i * 9 + j, 5) < 0.5 ? 0 : 1; for (let m = 1; m <= L; m++) px(8 + sd * m, y + up * m); }
  }
  return [a, b].map((c, i) => { const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
};
/** a unit stone; its instance picks one of four rune faces (attribute `face`) */
const stoneMesh = (seed: number, look: Look, color: string, shadow: boolean) => {
  const geo = new THREE.BoxGeometry(1, 1, 1), [map, emissiveMap] = stoneTex(seed, look.stone);
  geo.setAttribute("face", new THREE.InstancedBufferAttribute(new Float32Array(STONES).map((_, i) => Math.floor(rnd(seed + i, 7) * 4)), 1));
  const m = new THREE.MeshLambertMaterial({ map, emissiveMap, emissive: new THREE.Color(color) });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("void main() {", "attribute float face;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n vMapUv.x = (vMapUv.x + face) * 0.25; vEmissiveMapUv.x = (vEmissiveMapUv.x + face) * 0.25;"); };
  const im = new THREE.InstancedMesh(geo, m, STONES + 1);
  im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false;   // a far gate's ring of shadow on a roof reads as a second ring
  return im;
};
const airMesh = (look: Look) => {
  const im = new THREE.InstancedMesh(PL, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), look.air.n);
  for (let i = 0; i < look.air.n; i++) im.setColorAt(i, new THREE.Color(look.air.c[i % look.air.c.length]));
  im.frustumCulled = false; return im;
};
const PL = new THREE.PlaneGeometry(1, 1), D = Math.PI / 180;
const openAt = (s: GateSpec, f: number) => {
  const n = s.open ?? 24, u = (f - s.f) / n, back = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
  return { k: u <= 0 ? 0 : (u >= 1 ? 1 : c01(back(u)) + (u > 0.55 ? 0.05 * Math.sin(((u - 0.55) / 0.45) * Math.PI) : 0)) * (s.f1 === undefined ? 1 : 1 - smooth((f - s.f1) / 12)), clear: smooth((f - s.f - n * 0.75) / (n * 0.9)), flash: u < 0 ? 0 : Math.exp(-u * 2.6) };
};
/** sparks: the burst it opens with, then a few thrown off the turning rim */
export const gateSparks = (s: GateSpec): SparkBurst[] => {
  const r = s.r ?? 4, yaw = -(s.stand ?? 0) * D, color = s.color ?? LOOK[s.place ?? "forest"].color, cy = s.at[1] + r * GATE_UP, fw: V3 = [Math.sin(yaw), 0, Math.cos(yaw)], rt: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const out: SparkBurst[] = [{ f: s.f, at: [s.at[0], cy, s.at[2]], n: 60, dir: [fw[0] * 0.3, 0.2, fw[2] * 0.3], speed: 0.16 * r, size: 0.011 * r, spread: 1, color, len: 24, y0: s.at[1] }];
  if (s.sparks === false) return out;
  const n = s.open ?? 24, end = Math.min((s.f1 ?? s.f + 900) - 2, s.f + 900);
  for (let i = 0, f = s.f + 5; f < end; i++, f += f < s.f + n + 10 ? 1 : 4) {
    const a = rnd((s.seed ?? 3) + i, 11) * 2 * Math.PI, k = openAt(s, f).k * r, y = Math.sin(a) * k;
    if (cy + y < s.at[1]) continue;
    const tx = -Math.sin(a), ty = Math.cos(a);
    out.push({ f, at: [s.at[0] + rt[0] * Math.cos(a) * k + fw[0] * 0.2, cy + y, s.at[2] + rt[2] * Math.cos(a) * k + fw[2] * 0.2], n: 4, dir: [rt[0] * tx * 0.9 + fw[0] * 0.35, ty * 0.9, rt[2] * tx * 0.9 + fw[2] * 0.35], speed: 0.07 * r, size: 0.008 * r, spread: 0.35, color, len: 16, y0: s.at[1] });
  }
  return out;
};

export const Gate: React.FC<{ s: GateSpec; f: number }> = ({ s, f }) => {
  const { camera } = useThree();
  const place = s.place ?? "forest", look = LOOK[place], color = s.color ?? look.color, r = s.r ?? 4, seed = s.seed ?? Math.abs(Math.round(s.at[0] * 3 + s.at[2] * 7)) % 97, cy = r * GATE_UP, yaw = -(s.stand ?? 0) * D;
  const m = useMemo(() => {
    const c = (x: string) => new THREE.Color(x);
    const view = mat({ frag: viewFrag, add: false, uniforms: { col: hdr(color, 1.5), top: c(look.top), hor: c(look.hor), far: c(look.far), near: c(look.near), g1: c(look.g1), g2: c(look.g2), path: c(look.path), lit: c(look.lit), acc: c(look.acc), cam: new THREE.Vector3(0, 0, 9), R: r, gy: -cy, k: 0, clear: 0, t: 0, crowd: s.crowd ?? 0, seed: (seed % 13) + 1, place: PLACES.indexOf(place) } });
    // the view is solid: it writes depth, so the lens, the haze and the motion blur take it for a real surface
    view.transparent = false; view.depthWrite = true;
    return { view, rim: mat({ frag: rimFrag, uniforms: { col: hdr(color, 1.9), R: r, k: 0, t: 0, amt: 1 } }), floor: mat({ frag: glowFrag, uniforms: { col: hdr(color, 0.32), k: 0, t: 0 } }), stones: stoneMesh(seed * 5 + 3, look, color, s.light !== 0), air: airMesh(look) };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { k, clear, flash } = openAt(s, f), on = f >= s.f && k > 0.004;
  useLayoutEffect(() => {
    const cam = camera.position.clone().sub(new THREE.Vector3(s.at[0], s.at[1] + cy, s.at[2])).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
    setU(m.view, { cam, k, clear, t: f, crowd: (s.crowd ?? 0) * clear }); setU(m.rim, { k, t: f, amt: (1 + 1.6 * flash) * Math.min(1, k * 3) }); setU(m.floor, { k: k * (1 + flash), t: f });
    (m.stones.material as THREE.MeshLambertMaterial).emissiveIntensity = 2.2 + 2.5 * flash + 0.25 * Math.sin(f * 0.13 + seed);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = s.open ?? 24;
    for (let i = 0; i < STONES; i++) {
      // each stone flies out on its own beat, tumbling, and settles into the slowly turning ring
      const u = c01((f - s.f - 2 - 5 * rnd(seed + i, 1)) / (n * 0.95)), fly = 1 - (1 - u) ** 3, close = s.f1 === undefined ? 1 : 1 - smooth((f - s.f1) / 12), a = ((i + 0.5) / STONES) * 2 * Math.PI + (f - s.f) * 0.0035 + (1 - fly) * 2.4;
      const bob = 0.02 * r * Math.sin(f * 0.07 + i * 1.9), R = (r * 1.13 + bob) * fly * close, tum = (1 - fly) * (rnd(seed + i, 2) - 0.5) * 14, L = ((2 * Math.PI * r * 1.13) / STONES) * (0.66 + 0.2 * rnd(seed + i, 3)), sz = Math.min(1, fly * 1.6) * close;
      q.setFromEuler(e.set(tum + 0.06 * Math.sin(f * 0.05 + i), tum * 0.7 + 0.08 * Math.sin(f * 0.043 + i * 2.3), a - Math.PI / 2, "ZYX"));
      m.stones.setMatrixAt(i, M.compose(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0.02 * r + 0.03 * r * Math.sin(f * 0.06 + i * 2.7)), q, new THREE.Vector3(L * sz, r * 0.19 * (0.85 + 0.3 * rnd(seed + i, 4)) * sz, r * 0.13 * sz)));
    }
    // what blows through from the other side: snow, leaves, petals, embers
    const A = look.air, T = 78, cen = camera.quaternion, inv = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -yaw, 0));
    for (let i = 0; i < A.n; i++) {
      const L = T * (0.6 + 0.4 * rnd(i, 21)), g0 = s.f + 6 + rnd(i, 22) * L, n_ = Math.floor((f - g0) / L), a = f - g0 - n_ * L, j = i + n_ * 7.13;
      if (f < g0 || (s.f1 !== undefined && f - a > s.f1)) { m.air.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
      const th = rnd(j, 23) * 2 * Math.PI, rr = Math.sqrt(rnd(j, 24)) * r * 0.86, sp = r * (0.018 + 0.03 * rnd(j, 25)), d = (1 - Math.pow(0.985, a)) / 0.015, w = 0.35 * Math.sin(a * 0.09 + j);
      const y = Math.max(-cy + 0.05, Math.sin(th) * rr + (rnd(j, 26) - 0.4) * 0.012 * r * a - 0.5 * A.g * r * a * a + 0.4 * w), z = A.s * Math.min(1.6, 0.5 + r * 0.13) * (0.5 + 0.8 * rnd(j, 27)) * Math.min(1, a / 5, (L - a) / 16);
      q.copy(inv).multiply(cen).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a * 0.08 * (rnd(j, 28) - 0.5) * 2 + j));
      m.air.setMatrixAt(i, M.compose(new THREE.Vector3(Math.cos(th) * rr * (1 + a * 0.006) + w, y, 0.05 + sp * d), q, new THREE.Vector3(z, z, z)));
    }
    m.air.instanceMatrix.needsUpdate = true;
    m.stones.count = STONES; m.stones.instanceMatrix.needsUpdate = true;
  });
  const li = s.light ?? 1;
  return <group position={[s.at[0], s.at[1] + cy, s.at[2]]} rotation={[0, yaw, 0]}>
    {/* the lamp stays mounted: a light that comes and goes would rebuild every shader of the set mid-shot */}
    {li > 0 && <pointLight position={[0, -cy * 0.35, 1.6]} color={color} intensity={on ? li * r * 2.6 * k * (1 + 2.5 * flash) : 0} distance={r * 5} decay={1.3} />}
    <group visible={on}>
      <mesh geometry={PL} material={m.view} scale={[2.4 * r, 2.4 * r, 1]} />
      <mesh geometry={PL} material={m.rim} scale={[3.1 * r, 3.1 * r, 1]} position={[0, 0, 0.06]} renderOrder={21} />
      <primitive object={m.stones} />
      {li > 0 && <primitive object={m.air} />}
      {li > 0 && <mesh geometry={PL} material={m.floor} rotation={[Math.PI / 2, 0, 0]} position={[0, -cy + 0.05, r * 1.1]} scale={[r * 3.4, r * 2.2, 1]} renderOrder={19} />}
    </group>
  </group>;
};

// ------------------------------------------------------------------ whoever is behind the gate's plane is not drawn
/** the plane a gate at [x, z] (or [x, y, z]) facing `yaw` cuts with; `side` in front of it is kept */
export const gatePlane = (at: number[], facing: number): THREE.Plane => {
  const a = -facing * D, n = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), z = at[at.length - 1];
  return new THREE.Plane(n, -(n.x * at[0] + n.z * z) - 0.02);
};
export const clipTo = (m: THREE.Material | THREE.Material[], plane: THREE.Plane | null) => {
  for (const x of Array.isArray(m) ? m : [m]) { x.clippingPlanes = plane ? [plane] : null; x.clipShadows = !!plane; }
};
