// AnimeFx: the big hand-drawn-style battle effects (direction.ts `anime`): energy slashes, impact stars, spark streaks,
// ground shocks and glowing cracks, auras, magic circles, bolts, orbs, light pillars, dash streaks, arrow volleys, smoke
// plumes, and over the picture speed lines, colour flashes and one-frame impact pictures. All drawn by our own shaders and
// canvases (no textures). Colours run past 1 so the bloom picks them up. Pure functions of the frame (fractional frames fine).
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import { useMcFrame } from "./mcTime";
import { c01, rnd, smooth, softDot, type V3 } from "./fxCommon";
import { Gate, gateSparks, type GateSpec } from "./GateFx";
import type { ArmorPiece } from "./mobs/armor";
import { buildSculpted, isSculpted } from "./mobs/armor3d";
import { buildWeapon } from "./mobs/weapon3d";

type Base = { f: number; color?: string };
export type AnimeSpec = Base & (
  /** a crescent of light: centre `at`, radius r, swept over `sweep` degrees in `dur` frames, turned by yaw / pitch / roll
   *  (deg; 0 0 0 = flat over the ground, opening toward +z); `fly` moves it (blocks / frame) as a flying slash */
  | { kind: "slash"; at: V3; r?: number; width?: number; yaw?: number; pitch?: number; roll?: number; sweep?: number; dur?: number; fly?: V3; flip?: boolean }
  /** a blow lands: a star flash, a ring and n spark streaks thrown along dir */
  | { kind: "hit"; at: V3; size?: number; n?: number; dir?: V3; speed?: number; /** false = no ring and star, only the sparks */ ring?: boolean }
  | { kind: "sparks"; at: V3; n?: number; dir?: V3; speed?: number; size?: number; spread?: number; len?: number; /** the height they fall to and bounce on (default 0) */ y0?: number }
  /** a ground shock wave: a ring of light, a wall of dust and blocks thrown up */
  | { kind: "shock"; at: V3; r?: number; dur?: number; debris?: number; colors?: string[]; dust?: string; /** the pieces stay where they fell (in a later shot: the same spec with an f far back) */ stay?: boolean; /** no piece comes to rest inside these ground boxes [x0, z0, x1, z1]: where people stand and walk */ clear?: [number, number, number, number][] }
  /** glowing cracks running out from a point in `dur` frames (7); they cool to a dark scar; stand = on a wall that faces this yaw;
   *  arms = how many run out (8); 2 or 3 = one torn line, up and down; air = no scar stays (a tear in the air, a wall that falls) */
  | { kind: "crack"; at: V3; r?: number; hold?: number; seed?: number; stand?: number; dur?: number; arms?: number; air?: boolean }
  /** a flame of power round a mob, f .. f1 */
  | { kind: "aura"; actor?: string; at?: V3; f1: number; size?: number; h?: number; k?: number }
  /** a magic circle: flat on the ground, or standing (stand = the yaw it faces) */
  | { kind: "circle"; at: V3; actor?: string; f1: number; r?: number; stand?: number; seed?: number }
  | { kind: "bolt"; from: V3; to: V3; dur?: number; w?: number; forks?: number }
  /** a laser shot: a dart of light from -> to, `speed` blocks a frame (5), `len` long; it lands with sparks unless hit = false; muzzle = a flare
   *  where it starts (default true); light = it lights what it passes (use it on a few) */
  | { kind: "laser"; from: V3; to: V3; speed?: number; len?: number; w?: number; hit?: boolean; muzzle?: boolean; light?: number }
  /** a standing beam, f .. f1: it shoots out in `grow` frames (4), rings run along it; to1 = its end sweeps there by f1 */
  | { kind: "ray"; from: V3; to: V3; to1?: V3; f1: number; w?: number; grow?: number; coil?: boolean }
  /** a burning head that flies along [frame, x, y, z] keys (any curve: a spiral) and drags `tail` frames of light and smoke */
  | { kind: "missile"; keys: [number, number, number, number][]; tail?: number; w?: number; light?: number }
  /** a ball of power flying from -> to by f1 (arc = height), then a hit there */
  | { kind: "orb"; from: V3; to: V3; f1: number; size?: number; arc?: number; burst?: boolean }
  /** a splinter of crystal: at `at` (keys: [frame, x, y, z]), turning; lit = [frame, 0..1] keys (0 = gone out: grey stone) */
  | { kind: "shard"; at: V3 | [number, number, number, number][]; f1?: number; size?: number; lit?: [number, number][]; spin?: number; light?: number }
  | { kind: "pillar"; at: V3; f1: number; r?: number; h?: number }
  /** pairs of eyes opening in the dark, row after row away from `at` (front middle, at eye height): `rows` rows of `n` pairs, `gap` apart, `deep`
   *  between the rows, a new row every `every` frames; facing = the way they look (deg, 0 = +z); body = black figures that rise out of
   *  the ground with them */
  | { kind: "eyes"; at: V3; rows?: number; n?: number; gap?: number; deep?: number; every?: number; facing?: number; size?: number; seed?: number; rise?: number; body?: boolean }
  /** a sculpted weapon (mobs/weapon3d.ts) nobody holds: its lowest point at `at`, upright, turned by rot (deg: lean, yaw, roll) */
  | { kind: "weapon"; id: string; at: V3; f1?: number; rot?: V3; size?: number }
  /** a piece of a sculpted armour set (default the helmet) nobody wears: keys [frame, x, y, z, lean, yaw, roll] (deg; y = its underside), it
   *  turns and moves between them; lit = false: its glowing eyes are out */
  | { kind: "armor"; tier: string; piece?: ArmorPiece; keys: [number, number, number, number, number, number, number][]; f1?: number; size?: number; lit?: boolean }
  /** light streaks behind a dashing mob between f and f1 */
  | { kind: "dash"; actor: string; f1: number; len?: number; h?: number }
  /** n arrows from a box round `from` to a box round `to`, in the air dur frames; puff = the colour of the smoke they turn into there */
  | { kind: "volley"; from: V3; to: V3; n?: number; dur?: number; spread?: number; high?: number; stagger?: number; fire?: boolean; puff?: string; /** frames the shafts stay where they came down (default 60; 0 = gone with the hit, for a target that keeps its own: Giant.tsx `stuck`) */ stay?: number }
  /** a burst of dust in the air (a wall breaks): `n` puffs thrown out of a ball of radius r in `dur` frames */
  | { kind: "dust"; at: V3; r?: number; n?: number; dur?: number; fall?: number; k?: number }
  /** a standing column of smoke (a burning house far off). `f` > 0: it starts to climb there; else it has always stood */
  | { kind: "smoke"; at: V3; h?: number; r?: number; glow?: number }
  /** a gate to another place: a ring of floating rune stones bursts from a spark and the far land shows in it (GateFx.tsx) */
  | GateSpec
  /** over the picture */
  | { kind: "lines"; f1: number; k?: number; at?: [number, number]; inner?: number }
  | { kind: "flash"; dur?: number; k?: number }
  /** the anime impact picture: `dur` key frames (default 2) of hard black and white with torn focus lines */
  | { kind: "impact"; dur?: number; at?: [number, number]; ink?: string }
);
type ActorAt = (id: string, f: number) => V3 | null;

export const hdr = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k);
export const mat = (o: { frag: string; uniforms: Record<string, unknown>; add?: boolean; vert?: string; both?: boolean }) => new THREE.ShaderMaterial({
  uniforms: Object.fromEntries(Object.entries(o.uniforms).map(([k, v]) => [k, new THREE.Uniform(v)])),
  vertexShader: o.vert ?? "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: NOISE + o.frag.replace("void main(){", "void paint(){") + FINITE_OUT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  // light is added to the picture's colour only: plain additive blending also piles up the picture's alpha, and the
  // finish then shows the whole quad as a pale square on bright ground (snow)
  ...(o.add === false ? { blending: THREE.NormalBlending } : { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), toneMapped: false,
});
// Antialiasing on a real GPU samples a little outside a triangle, so a uv that should stop at 0 comes out below it and
// pow() of it is not a number. One such pixel becomes a big black block once the bloom has spread it: only finite,
// positive light may leave a shader here.
const FINITE_OUT = /* glsl */ `
float finite(float x){ return x >= 0.0 && x <= 1000.0 ? x : 0.0; }
void main(){ paint(); gl_FragColor = vec4(finite(gl_FragColor.r), finite(gl_FragColor.g), finite(gl_FragColor.b), finite(gl_FragColor.a)); }
`;
const NOISE = /* glsl */ `
varying vec2 vUv;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return vn(p)*0.55 + vn(p*2.1+7.3)*0.3 + vn(p*4.3+1.7)*0.15; }
`;
export const setU = (m: THREE.ShaderMaterial, u: Record<string, unknown>) => { for (const [k, v] of Object.entries(u)) m.uniforms[k].value = v; };
const PLANE = new THREE.PlaneGeometry(1, 1);
const D = Math.PI / 180;

// ------------------------------------------------------------------ slash
const arcGeo = (r: number, width: number, sweep: number) => {
  const N = 64, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = (u - 0.5) * sweep * D, w = width * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.02)), 0.75);
    for (const [v, rr] of [[0, r - w], [1, r]] as const) { pos.push(Math.sin(a) * rr, 0, Math.cos(a) * rr); uv.push(u, v); }
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
};
const slashFrag = /* glsl */ `
uniform vec3 col; uniform float head, tail, fade, seed;
void main(){
  float u = clamp(vUv.x, 0.0, 1.0), v = clamp(vUv.y, 0.0, 1.0);
  float on = smoothstep(tail - 0.02, tail + 0.28, u) * (1.0 - smoothstep(head - 0.02, head, u));
  float streak = vn(vec2(u * 5.0 + seed, v * 16.0)) * 0.7 + 0.3 * vn(vec2(u * 9.0, v * 34.0 + seed));
  float body = pow(v, 1.6) * (0.35 + 0.9 * streak);
  float edge = smoothstep(0.80, 0.95, v) * (1.0 - smoothstep(0.985, 1.0, v));
  float torn = smoothstep(fade * 1.25 - 0.25, fade * 1.25, streak * 0.8 + v * 0.35);
  float lead = smoothstep(head - 0.12, head, u);
  vec3 c = col * body * 1.5 + mix(col, vec3(1.0), 0.75) * edge * 2.4 + vec3(1.0) * lead * body * 1.2;
  gl_FragColor = vec4(c * on * torn, 1.0);
}`;
const Slash: React.FC<{ s: Extract<AnimeSpec, { kind: "slash" }>; f: number }> = ({ s, f }) => {
  const r = s.r ?? 3, sweep = s.sweep ?? 200, dur = s.dur ?? 9, t = f - s.f;
  const geo = useMemo(() => arcGeo(r, s.width ?? r * 0.42, sweep), [r, s.width, sweep]);
  const m = useMemo(() => mat({ frag: slashFrag, uniforms: { col: hdr(s.color ?? "#6fd4ff", 1.7), head: 0, tail: 0, fade: 0, seed: (s.f * 1.7) % 10 } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  if (t < 0 || t > dur) return null;
  const u = t / dur, k = s.fly ? 1 : 1 - Math.pow(1 - Math.min(1, t / (dur * 0.42)), 3);
  setU(m, { head: 0.02 + 1.05 * k, tail: s.fly ? -0.3 : -0.3 + 1.0 * smooth(c01((u - 0.2) / 0.8)), fade: smooth(c01((u - (s.fly ? 0.7 : 0.45)) / (s.fly ? 0.3 : 0.55))) });
  const p: V3 = s.fly ? [s.at[0] + s.fly[0] * t, s.at[1] + s.fly[1] * t, s.at[2] + s.fly[2] * t] : s.at, g = 1 + 0.12 * u;
  return <group position={p} rotation={new THREE.Euler((s.pitch ?? 0) * D, -(s.yaw ?? 0) * D, (s.roll ?? 0) * D, "YXZ")} scale={[s.flip ? -g : g, g, g]}><mesh geometry={geo} material={m} frustumCulled={false} renderOrder={27} /></group>;
};

// ------------------------------------------------------------------ billboards
const Board: React.FC<{ at: V3; w: number; h?: number; m: THREE.Material; order?: number; roll?: number; upright?: boolean; pull?: number }> = ({ at, w, h, m, order = 28, roll = 0, upright, pull = 0 }) => {
  const { camera } = useThree();
  const ref = React.useRef<THREE.Mesh>(null);
  useLayoutEffect(() => {
    const o = ref.current;
    if (!o) return;
    const cp = camera.position;
    if (upright) o.rotation.set(0, Math.atan2(cp.x - at[0], cp.z - at[2]), 0);
    else { o.quaternion.copy(camera.quaternion); if (roll) o.rotateZ(roll); }
    // nearer the lens than the body it belongs to, so the body does not cut it
    const d = new THREE.Vector3(cp.x - at[0], cp.y - at[1], cp.z - at[2]), L = d.length();
    o.position.set(...at).addScaledVector(d, Math.max(-0.6, Math.min(0.5, pull / Math.max(0.01, L))));
  });
  return <mesh ref={ref} geometry={PLANE} material={m} scale={[w, h ?? w, 1]} frustumCulled={false} renderOrder={order} />;
};

const starFrag = /* glsl */ `
uniform vec3 col; uniform float u, seed;
void main(){
  vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x);
  float n = 0.0;
  for (int i = 0; i < 9; i++) { float fi = float(i), A = 6.2831 * (fi + 0.7 * h21(vec2(fi, seed))) / 9.0, L = 0.45 + 0.55 * h21(vec2(seed, fi));
    float d = abs(atan(sin(a - A), cos(a - A))); float reach = L * (0.5 + 0.7 * u);
    n += smoothstep(0.16, 0.0, d * (0.25 + r * 2.2)) * smoothstep(reach, reach * 0.2, r); }
  float grow = 1.0 - pow(max(0.0, 1.0 - u), 3.0);
  float core = exp(-r * r * mix(26.0, 70.0, u)) * 2.2;
  float ring = smoothstep(0.055 * (1.0 - u) + 0.008, 0.0, abs(r - grow * 0.86)) * (1.0 - u);
  float k = 1.0 - smoothstep(0.35, 1.0, u);
  vec3 c = mix(col, vec3(1.0), 0.65) * (core + n * 1.4) * k + col * ring * 1.6;
  gl_FragColor = vec4(c, 1.0);
}`;
const Star: React.FC<{ at: V3; f: number; t: number; size: number; color: string; dur?: number }> = ({ at, t, size, color, f, dur = 7 }) => {
  const m = useMemo(() => mat({ frag: starFrag, uniforms: { col: hdr(color, 2.0), u: 0, seed: (f * 0.37) % 7 } }), [color, f]);
  if (t < 0 || t > dur) return null;
  setU(m, { u: t / dur });
  return <Board at={at} w={size * 2} m={m} order={29} pull={0.6} roll={f} />;
};

// ------------------------------------------------------------------ spark streaks (one buffer for many bursts)
export type SparkBurst = { f: number; at: V3; n: number; dir?: V3; speed: number; size: number; spread: number; color: string; len: number; y0?: number };
const G = 0.028;
export const SparkField: React.FC<{ bursts: SparkBurst[]; f: number }> = ({ bursts, f }) => {
  const live = bursts.filter((b) => f >= b.f && f < b.f + b.len);
  const cap = useMemo(() => {
    const ev = bursts.flatMap((b) => [[b.f, b.n], [b.f + b.len, -b.n]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let c = 0, m = 1; for (const [, n] of ev) { c += n; m = Math.max(m, c); } return m;
  }, [bursts]);
  const { camera } = useThree();
  const mesh = useMemo(() => {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(cap * 12), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(cap * 12), 3));
    for (let i = 0; i < cap; i++) { const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
    m.frustumCulled = false; m.renderOrder = 28;
    return m;
  }, [cap]);
  useLayoutEffect(() => {
    const P = mesh.geometry.getAttribute("position") as THREE.BufferAttribute, C = mesh.geometry.getAttribute("color") as THREE.BufferAttribute;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), side = new THREE.Vector3(), col = new THREE.Color(), hot = new THREE.Color("#fffbe8");
    let k = 0;
    for (const s of live) {
      const dir = new THREE.Vector3(...(s.dir ?? [0, 0.4, 0])), y0 = s.y0 ?? 0;
      for (let i = 0; i < s.n && k < cap; i++) {
        const q = s.f * 3.1 + s.at[0] * 7.7 + s.at[2] * 5.3 + i * 1.37, life = s.len * (0.45 + 0.55 * rnd(q, 1)), t = f - s.f;
        if (t > life) continue;
        const th = rnd(q, 2) * 2 * Math.PI, ph = Math.acos(2 * rnd(q, 3) - 1), sp = s.speed * (0.3 + rnd(q, 4) ** 1.5 * 1.2);
        const v = new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)).multiplyScalar(s.spread).add(dir).multiplyScalar(sp);
        const at = (g: number, o: THREE.Vector3) => { const d = (1 - Math.pow(0.88, Math.max(0, g))) / 0.12; o.set(s.at[0] + v.x * d, s.at[1] + v.y * d - 0.5 * G * g * g, s.at[2] + v.z * d); if (o.y < y0 + 0.03) o.y = y0 + 0.03 + 0.25 * Math.abs(Math.sin((o.y - y0) * 3)) * Math.max(0, 1 - g / life); };
        at(t, a); at(t - 2.2, b);
        const u = t / life, w = Math.min(s.size * (1 - u * 0.8) * (0.3 + 0.7 * rnd(q, 5) ** 2), 0.0045 * a.distanceTo(camera.position));
        side.copy(a).sub(b).cross(camera.position.clone().sub(a)).normalize().multiplyScalar(w);
        if (!Number.isFinite(side.x) || side.lengthSq() < 1e-10) side.set(w, 0, 0);
        P.setXYZ(k * 4, a.x + side.x, a.y + side.y, a.z + side.z); P.setXYZ(k * 4 + 1, a.x - side.x, a.y - side.y, a.z - side.z);
        P.setXYZ(k * 4 + 2, b.x - side.x * 0.2, b.y - side.y * 0.2, b.z - side.z * 0.2); P.setXYZ(k * 4 + 3, b.x + side.x * 0.2, b.y + side.y * 0.2, b.z + side.z * 0.2);
        col.set(s.color).lerp(hot, Math.max(0, 0.6 - u * 1.8)).multiplyScalar(3.2 * (1 - u) ** 0.8);
        for (const j of [0, 1]) C.setXYZ(k * 4 + j, col.r, col.g, col.b);
        for (const j of [2, 3]) C.setXYZ(k * 4 + j, col.r * 0.15, col.g * 0.12, col.b * 0.1);
        k++;
      }
    }
    mesh.geometry.setDrawRange(0, k * 6); mesh.visible = k > 0;
    P.needsUpdate = true; C.needsUpdate = true;
  });
  return <primitive object={mesh} />;
};

// ------------------------------------------------------------------ soft puffs (dust, smoke), instanced, facing the lens
export type Puff3 = { p: V3; s: number; a: number; c: THREE.Color; roll?: number };
const PUFF_CAP = 1400;
export const PuffField: React.FC<{ puffs: Puff3[]; order?: number }> = ({ puffs, order = 23 }) => {
  const { camera } = useThree();
  const cap = Math.min(PUFF_CAP, Math.max(1, Math.ceil(puffs.length / 256) * 256));
  const mesh = useMemo(() => {
    const g = PLANE.clone(), al = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    g.setAttribute("alpha", al);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { map: { value: softDot() } },
      vertexShader: "attribute float alpha; varying vec2 vUv; varying vec4 vC; void main(){ vUv = uv; vC = vec4(instanceColor, alpha); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: `${NOISE.replace("varying vec2 vUv;", "varying vec2 vUv; varying vec4 vC;")} void main(){ vec2 p = vUv - 0.5; float n = fbm(vUv * 3.0 + vC.a * 9.0); float r = length(p) * 2.0 + (n - 0.5) * 0.7; float a = smoothstep(1.0, 0.15, r); float lit = 0.82 + 0.36 * smoothstep(-0.4, 0.5, p.y + (n - 0.5) * 0.4); gl_FragColor = vec4(vC.rgb * lit, a * vC.a); }` });
    const im = new THREE.InstancedMesh(g, m, cap);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    im.frustumCulled = false; im.renderOrder = order;
    return im;
  }, [cap, order]);
  useLayoutEffect(() => {
    // far first, so near puffs cover far ones
    const cp = camera.position, list = puffs.filter((p) => p.a > 0.004 && p.s > 0.01).map((p) => ({ p, d: (p.p[0] - cp.x) ** 2 + (p.p[1] - cp.y) ** 2 + (p.p[2] - cp.z) ** 2 })).sort((a, b) => b.d - a.d).slice(-cap);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), al = mesh.geometry.getAttribute("alpha") as THREE.InstancedBufferAttribute;
    list.forEach(({ p, d }, i) => {
      q.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(z, p.roll ?? 0));
      mesh.setMatrixAt(i, M.compose(new THREE.Vector3(...p.p), q, new THREE.Vector3(p.s, p.s, p.s)));
      mesh.setColorAt(i, p.c); al.setX(i, p.a * c01((Math.sqrt(d) - p.s * 0.6) / 1.5));   // never a wall right on the lens
    });
    mesh.count = list.length; mesh.visible = list.length > 0;
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; al.needsUpdate = true;
  });
  return <primitive object={mesh} />;
};

// ------------------------------------------------------------------ shock
const ringFrag = /* glsl */ `
uniform vec3 col; uniform float u, seed;
void main(){
  vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x);
  float R = 1.0 - pow(max(0.0, 1.0 - u), 2.6), n = fbm(vec2(a * 3.0 + seed, r * 4.0 - u * 5.0));
  float w = 0.05 + 0.2 * (1.0 - u);
  float band = smoothstep(R * 0.95 - w, R * 0.95, r) * (1.0 - smoothstep(R * 0.95, R * 0.95 + 0.03, r));
  float rays = smoothstep(0.62, 0.9, vn(vec2(a * 14.0 + seed, 1.0))) * smoothstep(R * 0.2, R * 0.9, r) * step(r, R) * (1.0 - u);
  float k = pow(max(0.0, 1.0 - u), 1.3);
  gl_FragColor = vec4((mix(col, vec3(1.0), 0.45 * (1.0 - u)) * band * (0.6 + 0.9 * n) * 1.7 + col * rays * 0.7) * k, 1.0);
}`;
const Shock: React.FC<{ s: Extract<AnimeSpec, { kind: "shock" }>; f: number }> = ({ s, f }) => {
  const r = s.r ?? 5, dur = s.dur ?? 18, t = f - s.f, cols = s.colors ?? ["#7a6a55", "#8d7a5f", "#6a5a48", "#5f7a3c"], nb = s.debris ?? 26;
  const m = useMemo(() => mat({ frag: ringFrag, uniforms: { col: hdr(s.color ?? "#ffd9a0", 1.8), u: 0, seed: s.f % 9 } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const boxes = useMemo(() => {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: "#ffffff" }), Math.max(1, nb));
    im.count = nb; im.castShadow = true; im.frustumCulled = false;
    for (let i = 0; i < nb; i++) im.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    return im;
  }, [nb]); // eslint-disable-line react-hooks/exhaustive-deps
  const { camera } = useThree(), L = s.stay ? Infinity : 44, on = t >= 0 && t < L;
  useLayoutEffect(() => {
    if (!on) return;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < nb; i++) {
      const g = s.f + i * 3.7, a = rnd(g, 1) * 2 * Math.PI, sp = (0.04 + 0.13 * rnd(g, 2)) * Math.sqrt(r / 5), vy = (0.22 + 0.3 * rnd(g, 3)) * Math.sqrt(r / 5), sz = 0.08 + 0.26 * rnd(g, 4) ** 2;
      const T = (2 * vy) / 0.034, tt = Math.min(t, T), d0 = 0.15 * r * rnd(g, 5);
      const ex = s.at[0] + Math.cos(a) * (d0 + sp * T), ez = s.at[2] + Math.sin(a) * (d0 + sp * T), gone = s.clear?.some(([x0, z0, x1, z1]) => ex > x0 - sz && ex < x1 + sz && ez > z0 - sz && ez < z1 + sz);
      const y = Math.max(sz * 0.3, vy * tt - 0.017 * tt * tt + 0.1);
      q.setFromEuler(new THREE.Euler(tt * 0.3 * (rnd(g, 6) - 0.5) * 2, tt * 0.25 * rnd(g, 7), tt * 0.3 * (rnd(g, 8) - 0.5)));
      const at = new THREE.Vector3(s.at[0] + Math.cos(a) * (d0 + sp * tt), s.at[1] + y, s.at[2] + Math.sin(a) * (d0 + sp * tt)), k = (gone ? 0 : sz) * (s.stay ? 1 : 1 - smooth((t - L + 10) / 10)) * c01((at.distanceTo(camera.position) - 0.8) / 2);
      boxes.setMatrixAt(i, M.compose(at, q, new THREE.Vector3(k, k, k)));
    }
    boxes.instanceMatrix.needsUpdate = true;
  });
  if (!on) return null;
  if (t <= dur) setU(m, { u: c01(t / dur) });
  const puffs: Puff3[] = [], N = Math.round(16 + r * 4), base = new THREE.Color(s.dust ?? "#cdb797");
  for (let i = 0; i < N && t < 40; i++) {
    const g = s.f + i * 1.9, a = (i / N + 0.05 * rnd(g, 1)) * 2 * Math.PI, u = c01(t / (22 + 14 * rnd(g, 2))), d = r * (0.25 + 0.75 * (1 - (1 - u) ** 2.4)) * (0.8 + 0.3 * rnd(g, 3));
    puffs.push({ p: [s.at[0] + Math.cos(a) * d, s.at[1] + 0.3 + r * 0.16 * u * (0.4 + rnd(g, 4)), s.at[2] + Math.sin(a) * d], s: r * (0.22 + 0.4 * u) * (0.7 + 0.6 * rnd(g, 5)), a: 0.36 * (1 - u) ** 1.2 * c01(t / 1.5), c: base, roll: rnd(g, 6) * 6 });
  }
  return <>
    {t <= dur && <mesh geometry={PLANE} material={m} position={[s.at[0], s.at[1] + 0.09, s.at[2]]} rotation={[-Math.PI / 2, 0, 0]} scale={[r * 2.1, r * 2.1, 1]} renderOrder={22} />}
    <PuffField puffs={puffs} /><primitive object={boxes} />
  </>;
};

// ------------------------------------------------------------------ cracks
const crackTex = (seed: number, arms = 8) => {
  const S = 512, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const g = cv.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, S, S); g.lineCap = "square"; g.strokeStyle = "#fff";
  let q = seed * 13.7;
  const few = arms < 4, R = () => { q += 1.13; return rnd(q, 3); };
  const go = (x: number, y: number, a: number, w: number, n: number) => {
    for (let i = 0; i < n && w > 0.6; i++) {
      const L = few ? 10 + 14 * R() : 14 + 20 * R(), b = a + (R() - 0.5) * (few ? 1.9 : 1.1), nx = x + Math.cos(b) * L, ny = y + Math.sin(b) * L;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      if (R() < (few ? 0.2 : 0.42) && w > 1.6) go(nx, ny, b + (R() < 0.5 ? -1 : 1) * (0.5 + 0.6 * R()), w * (few ? 0.45 : 0.62), Math.round(n * (few ? 0.35 : 0.55)));
      x = nx; y = ny; w *= few ? 0.93 : 0.88; a += (R() - 0.5) * 0.25;
    }
  };
  for (let i = 0; i < arms; i++) go(S / 2, S / 2, (few ? Math.PI / 2 : 0) + (i / arms) * 2 * Math.PI + (R() - 0.5) * 0.5, (few ? 13 : 9) + 5 * R(), few ? 14 : 12);
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; return t;
};
const crackFrag = (glow: boolean) => /* glsl */ `
uniform sampler2D map; uniform vec3 col; uniform float grow, heat;
void main(){
  vec2 q = floor(vUv * 160.0) / 160.0 + 0.003;
  float l = texture2D(map, q).r, r = length(vUv - 0.5) * 2.0;
  float on = l * (1.0 - smoothstep(grow - 0.05, grow, r)) * (1.0 - smoothstep(0.85, 1.0, r));
  ${glow ? "float soft = texture2D(map, vUv + 0.004).r * 0.3; gl_FragColor = vec4((mix(col, vec3(1.0, 0.95, 0.85), heat * 0.6 * (1.0 - r)) * on * 1.6 + col * soft * step(r, grow)) * heat, 1.0);" : "gl_FragColor = vec4(vec3(0.05, 0.035, 0.03), on * 0.85);"}
}`;
const Crack: React.FC<{ s: Extract<AnimeSpec, { kind: "crack" }>; f: number }> = ({ s, f }) => {
  const t = f - s.f, r = s.r ?? 4, hold = s.hold ?? 70;
  const [a, b] = useMemo(() => {
    const map = crackTex(s.seed ?? s.f + 1, s.arms), u = { map, col: hdr(s.color ?? "#ff8a2a", 2.2), grow: 0, heat: 1 };
    return [mat({ frag: crackFrag(false), uniforms: u, add: false }), mat({ frag: crackFrag(true), uniforms: u })];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (t < 0) return null;
  const grow = 1.05 * (1 - (1 - c01(t / (s.dur ?? 7))) ** 3), heat = t < (s.dur ?? 7) + 3 ? 1 : Math.max(0, 1 - (t - (s.dur ?? 7) - 3) / hold) ** 1.5;
  setU(a, { grow }); setU(b, { grow, heat });
  return <group position={[s.at[0], s.at[1], s.at[2]]} rotation={s.stand === undefined ? [-Math.PI / 2, 0, 0] : [0, (-s.stand * Math.PI) / 180, 0]} scale={[r * 2, r * 2, 1]}>
    {!s.air && <mesh geometry={PLANE} material={a} position={[0, 0, 0.03]} renderOrder={20} />}{heat > 0.01 && <mesh geometry={PLANE} material={b} position={[0, 0, 0.045]} renderOrder={21} />}
  </group>;
};

// ------------------------------------------------------------------ a weapon standing or lying in the world
const Loose: React.FC<{ s: Extract<AnimeSpec, { kind: "weapon" }>; f: number }> = ({ s, f }) => {
  const obj = useMemo(() => {
    const w = buildWeapon(s.id), up = new THREE.Group();
    if (!w) return up;
    w.obj.rotation.z = Math.PI / 4;                                    // out of the sprite's diagonal
    if (w.frames) w.frames[0].visible = true;
    up.add(w.obj); up.updateMatrixWorld(true); w.obj.position.y = -new THREE.Box3().setFromObject(up).min.y;
    up.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    return up;
  }, [s.id]);
  if (f < s.f || (s.f1 !== undefined && f > s.f1)) return null;
  const [x, y, z] = (s.rot ?? [0, 0, 0]).map((d) => (d * Math.PI) / 180), k = (s.size ?? 1) / 16;
  return <primitive object={obj} position={s.at} rotation={[x, -y, z, "YXZ"]} scale={k} />;
};

// ------------------------------------------------------------------ a helmet rolling away
const LooseArmor: React.FC<{ s: Extract<AnimeSpec, { kind: "armor" }>; f: number }> = ({ s, f }) => {
  const obj = useMemo(() => {
    const top = new THREE.Group(), part = new THREE.Group(), names = ["head", "body", "left_arm", "right_arm", "left_leg", "right_leg"];
    if (!isSculpted(s.tier)) return top;
    buildSculpted(new Map(names.map((n) => [n, part])), s.tier, s.piece ?? "helmet");
    part.rotation.x = Math.PI;                                         // the models are built y down, face to -z
    part.traverse((o) => { if (s.lit === false && o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial) o.material.color.set("#1a1622"); });
    top.add(part); top.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(top), mid = box.getCenter(new THREE.Vector3());
    part.position.set(-mid.x, -mid.y, -mid.z); top.userData.half = (box.max.y - box.min.y) / 2;
    return top;
  }, [s.tier, s.piece, s.lit]);
  const ks = s.keys, i = ks.findIndex((k) => f <= k[0]), b = ks[i < 0 ? ks.length - 1 : i], a = ks[Math.max(0, (i < 0 ? ks.length : i) - 1)];
  if (f < s.f || (s.f1 !== undefined && f > s.f1)) return null;
  const u = b[0] > a[0] ? Math.max(0, Math.min(1, (f - a[0]) / (b[0] - a[0]))) : 1, v = a.map((p, j) => p + (b[j] - p) * u), k = (s.size ?? 1) / 16, d = Math.PI / 180;
  return <primitive object={obj} position={[v[1], v[2] + (obj.userData.half ?? 0) * k, v[3]]} rotation={[v[4] * d, -v[5] * d, v[6] * d, "YXZ"]} scale={k} />;
};

// ------------------------------------------------------------------ aura
const auraFrag = /* glsl */ `
uniform vec3 col; uniform float t, k, seed, front;
void main(){
  vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
  float n = fbm(vec2(p.x * 3.2 + seed, p.y * 2.6 - t * 0.16)), n2 = fbm(vec2(p.x * 7.0 - seed, p.y * 5.0 - t * 0.27));
  float w = mix(0.62, 0.16, smoothstep(0.05, 1.0, p.y + (n - 0.5) * 0.5)) + (n2 - 0.5) * 0.22;
  float shell = smoothstep(w + 0.05, w - 0.02, abs(p.x)) * smoothstep(w - 0.42, w - 0.02, abs(p.x) + 0.12 * p.y);
  float tongues = smoothstep(0.52, 0.72, n + 0.22 * n2 - 0.38 * p.y + 0.12);
  float top = 1.0 - smoothstep(0.55, 0.98, p.y + (n - 0.5) * 0.6), foot = smoothstep(0.0, 0.16, p.y - 0.12 * p.x * p.x);
  float edge = smoothstep(0.10, 0.0, abs(abs(p.x) - w));
  vec3 c = col * (shell * 0.55 + tongues * shell * 0.8) + mix(col, vec3(1.0), 0.6) * edge * 0.8;
  float mid = mix(1.0, smoothstep(0.10, 0.34, abs(p.x)), front);
  gl_FragColor = vec4(c * top * foot * k * mid * (1.0 - 0.45 * front), 1.0);
}`;
const Aura: React.FC<{ s: Extract<AnimeSpec, { kind: "aura" }>; f: number; actorAt: ActorAt }> = ({ s, f, actorAt }) => {
  const [m, m2] = useMemo(() => [0, 1].map((front) => mat({ frag: auraFrag, uniforms: { col: hdr(s.color ?? "#58c8ff", 1.35), t: 0, k: 0, seed: (s.f % 11) + front * 3.3, front } })), []); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (s.actor && actorAt(s.actor, f)) || s.at;
  if (!at || f < s.f || f > s.f1 + 8) return null;
  const k = smooth((f - s.f) / 5) * (1 - smooth((f - s.f1) / 8)) * (s.k ?? 1), sz = s.size ?? 1, h = (s.h ?? 3.1) * sz, bursts: SparkBurst[] = [];
  for (const q of [m, m2]) setU(q, { t: f, k: k * (0.85 + 0.15 * Math.sin(f * 0.9)) });
  for (let i = Math.max(0, Math.floor((f - s.f) / 2) - 9); i <= Math.floor((Math.min(f, s.f1) - s.f) / 2); i++) {
    const a = rnd(i, 7) * 6.28, r = (0.5 + 0.6 * rnd(i, 8)) * sz;
    bursts.push({ f: s.f + i * 2, at: [at[0] + Math.cos(a) * r, at[1] + 0.1, at[2] + Math.sin(a) * r], n: 2, dir: [0, 1, 0], speed: 0.16 * sz, size: 0.02 * sz, spread: 0.18, color: s.color ?? "#58c8ff", len: 17 });
  }
  return <><Board at={[at[0], at[1] + h * 0.46, at[2]]} w={2.7 * sz} h={h} m={m} upright pull={-0.55} order={25} /><Board at={[at[0], at[1] + h * 0.4, at[2]]} w={2.2 * sz} h={h * 0.86} m={m2} upright pull={0.4} order={26} /><SparkFieldLoose bursts={bursts} f={f} /></>;
};
/** sparks whose list changes every frame */
const SparkFieldLoose: React.FC<{ bursts: SparkBurst[]; f: number }> = ({ bursts, f }) => {
  const pad = useMemo(() => [{ f: -1e6, at: [0, 0, 0] as V3, n: 40, speed: 0, size: 0, spread: 0, color: "#000", len: 1 }], []);
  return <SparkField bursts={bursts.length ? bursts : pad} f={f} key={bursts.length} />;
};

// ------------------------------------------------------------------ magic circle
const circleTex = (seed: number) => {
  const S = 512, cv = document.createElement("canvas"); cv.width = S; cv.height = S;
  const g = cv.getContext("2d")!, C = S / 2; g.fillStyle = "#000"; g.fillRect(0, 0, S, S); g.strokeStyle = "#fff"; g.lineJoin = "miter";
  const ring = (r: number, w: number) => { g.lineWidth = w; g.beginPath(); g.arc(C, C, r, 0, 7); g.stroke(); };
  ring(244, 5); ring(228, 2); ring(186, 4); ring(112, 3); ring(98, 2);
  const poly = (n: number, r: number, a0: number, step: number) => { g.lineWidth = 3.5; g.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + ((i * step) % n) * 2 * Math.PI / n; g[i ? "lineTo" : "moveTo"](C + Math.cos(a) * r, C + Math.sin(a) * r); } g.stroke(); };
  poly(6, 186, 0, 1); poly(3, 186, 0, 1); poly(3, 186, Math.PI, 1); poly(8, 98, 0.2, 3);
  // made-up runes round the band
  for (let i = 0; i < 22; i++) {
    g.save(); g.translate(C, C); g.rotate((i / 22) * 2 * Math.PI); g.translate(0, -207); g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 12);
    for (let j = 0; j < 3; j++) { const y = -10 + 9 * j, d = rnd(seed + i * 5 + j, 1) < 0.5 ? -8 : 8; if (rnd(seed + i * 5 + j, 2) < 0.75) { g.moveTo(0, y); g.lineTo(d, y + (rnd(seed + i * 5 + j, 3) < 0.5 ? 0 : 7)); } }
    g.stroke(); g.restore();
  }
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.fillStyle = "#000"; g.arc(C + Math.cos(a) * 186, C + Math.sin(a) * 186, 17, 0, 7); g.fill(); g.lineWidth = 3; g.stroke(); }
  return new THREE.CanvasTexture(cv);
};
const circleFrag = /* glsl */ `
uniform sampler2D map; uniform vec3 col; uniform float t, k;
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(p.x*c - p.y*s, p.x*s + p.y*c); }
void main(){
  vec2 p = vUv - 0.5; float r = length(p) * 2.0;
  float dir = r > 0.74 ? 1.0 : r > 0.42 ? -1.6 : 2.4;
  float l = texture2D(map, rot(p, t * 0.02 * dir) + 0.5).r;
  float open = 1.0 - smoothstep(k * 1.15 - 0.1, k * 1.15, r);
  float haze = (1.0 - smoothstep(0.0, 1.0, r)) * 0.16 + smoothstep(0.75, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r)) * 0.22;
  gl_FragColor = vec4((mix(col, vec3(1.0), 0.35) * l * 1.3 + col * haze) * open * min(1.0, k * 1.6), 1.0);
}`;
const Circle: React.FC<{ s: Extract<AnimeSpec, { kind: "circle" }>; f: number; actorAt: ActorAt }> = ({ s, f, actorAt }) => {
  const m = useMemo(() => mat({ frag: circleFrag, uniforms: { map: circleTex(s.seed ?? s.f + 3), col: hdr(s.color ?? "#b56bff", 1.9), t: 0, k: 0 } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  if (f < s.f || f > s.f1 + 8) return null;
  const at = (s.actor && actorAt(s.actor, f)) || s.at, r = s.r ?? 2.2;
  setU(m, { t: f, k: smooth((f - s.f) / 9) * (1 - smooth((f - s.f1) / 8)) });
  return s.stand === undefined
    ? <mesh geometry={PLANE} material={m} position={[at[0], at[1] + 0.07, at[2]]} rotation={[-Math.PI / 2, 0, 0]} scale={[r * 2, r * 2, 1]} renderOrder={22} />
    : <mesh geometry={PLANE} material={m} position={at} rotation={[0, -s.stand * D, 0]} scale={[r * 2, r * 2, 1]} renderOrder={26} />;
};

// ------------------------------------------------------------------ ribbons facing the lens (bolts, dash streaks, tails)
/** soft: brightest down its middle, nothing at its edges */
type Line3 = { pts: V3[]; w: (u: number) => number; c: (u: number) => THREE.Color; soft?: boolean };
const Ribbons: React.FC<{ lines: Line3[]; cap?: number }> = ({ lines, cap = 900 }) => {
  const { camera } = useThree();
  const mesh = useMemo(() => {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (const n of ["position", "color"]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(cap * 12), 3));
    for (let i = 0; i < cap; i++) { const k = i * 4; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
    m.frustumCulled = false; m.renderOrder = 28; return m;
  }, [cap]);
  useLayoutEffect(() => {
    const P = mesh.geometry.getAttribute("position") as THREE.BufferAttribute, C = mesh.geometry.getAttribute("color") as THREE.BufferAttribute;
    let k = 0;
    const v = (p: V3) => new THREE.Vector3(...p);
    for (const L of lines) for (const half of L.soft ? [1, -1] : [0]) for (let i = 0; i + 1 < L.pts.length && k < cap; i++, k++) {
      const n = L.pts.length - 1;
      [i, i + 1].forEach((j, e) => {
        const p = v(L.pts[j]), d = v(L.pts[Math.min(n, j + 1)]).sub(v(L.pts[Math.max(0, j - 1)])), s = d.cross(camera.position.clone().sub(p)).normalize().multiplyScalar(L.w(j / n)), c = L.c(j / n);
        if (half) { P.setXYZ(k * 4 + e * 2, p.x + s.x * half, p.y + s.y * half, p.z + s.z * half); P.setXYZ(k * 4 + e * 2 + 1, p.x, p.y, p.z); C.setXYZ(k * 4 + e * 2, 0, 0, 0); C.setXYZ(k * 4 + e * 2 + 1, c.r, c.g, c.b); return; }
        P.setXYZ(k * 4 + e * 2, p.x + s.x, p.y + s.y, p.z + s.z); P.setXYZ(k * 4 + e * 2 + 1, p.x - s.x, p.y - s.y, p.z - s.z);
        C.setXYZ(k * 4 + e * 2, c.r, c.g, c.b); C.setXYZ(k * 4 + e * 2 + 1, c.r, c.g, c.b);
      });
    }
    mesh.geometry.setDrawRange(0, k * 6); mesh.visible = k > 0; P.needsUpdate = true; C.needsUpdate = true;
  });
  return <primitive object={mesh} />;
};
const jag = (a: V3, b: V3, seed: number, amp: number, n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n, e = Math.sin(Math.PI * Math.min(1, u * 1.15)) * amp + (i && i < n ? amp * 0.25 : 0), o = (k: number) => (i === 0 || i === n ? 0 : (rnd(seed + i * 1.31, k) - 0.5) * 2 * e);
  return [a[0] + (b[0] - a[0]) * u + o(1), a[1] + (b[1] - a[1]) * u + o(2) * 0.4, a[2] + (b[2] - a[2]) * u + o(3)];
});
const Bolt: React.FC<{ s: Extract<AnimeSpec, { kind: "bolt" }>; f: number }> = ({ s, f }) => {
  const t = f - s.f, dur = s.dur ?? 9;
  if (t < 0 || t > dur) return null;
  const L = Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1], s.to[2] - s.from[2]), seed = s.f + Math.floor(t / 2) * 17.3, w = s.w ?? 0.14, k = (1 - t / dur) * (Math.floor(t) % 3 === 1 ? 0.6 : 1);
  const main = jag(s.from, s.to, seed, L * 0.07, Math.max(8, Math.round(L * 1.1))), lines: Line3[] = [], c = s.color ?? "#9fd0ff";
  // dying: the bolt gets thinner and its core takes the bolt's colour (a dim white core reads as grey)
  const live = 1 - t / dur, thin = 0.2 + 0.8 * live, core = `#${new THREE.Color("#ffffff").lerp(new THREE.Color(c), 1 - live).getHexString()}`;
  const add = (pts: V3[], q: number) => { lines.push({ pts, w: (u) => w * 3.2 * thin * q * (1 - 0.6 * u), c: () => hdr(c, 0.55 * k) }); lines.push({ pts, w: (u) => w * thin * q * (1 - 0.6 * u), c: () => hdr(core, 3.4 * Math.sqrt(k)) }); };
  add(main, 1);
  for (let i = 0; i < (s.forks ?? 4); i++) {
    const p = main[Math.floor((0.15 + 0.7 * rnd(seed + i, 5)) * (main.length - 1))], l = L * (0.12 + 0.2 * rnd(seed + i, 6)), a = rnd(seed + i, 7) * 6.28;
    add(jag(p, [p[0] + Math.cos(a) * l, p[1] - l * 0.7, p[2] + Math.sin(a) * l], seed + 90 + i, l * 0.12, 6), 0.45);
  }
  return <><Ribbons lines={lines} />{t < dur * 0.7 && <pointLight position={[s.to[0], s.to[1] + 1, s.to[2]]} color={c} intensity={60 * k} distance={16} decay={1.4} />}</>;
};
const lerp3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const dist3 = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
export const laserLands = (s: { f: number; from: V3; to: V3; speed?: number }) => s.f + dist3(s.from, s.to) / (s.speed ?? 5);
const Laser: React.FC<{ s: Extract<AnimeSpec, { kind: "laser" }>; f: number }> = ({ s, f }) => {
  const L = dist3(s.from, s.to), v = s.speed ?? 5, c = s.color ?? "#3fe6ff", len = Math.min(L, s.len ?? 2.4), w = s.w ?? 0.075, t = f - s.f, T = L / v;
  if (t < 0 || t > T + len / v + 6) return null;
  const head = Math.min(L, t * v + 0.4), tail = Math.max(0, Math.min(L, t * v + 0.4 - len)), pts = Array.from({ length: 6 }, (_, i) => lerp3(s.from, s.to, (tail + ((head - tail) * i) / 5) / L)), mid = lerp3(s.from, s.to, head / L);
  const fly = head - tail > 0.02;
  return <>{fly && <Ribbons cap={40} lines={[{ pts, w: (u) => w * 6 * Math.sin(Math.PI * (0.12 + 0.8 * u)), c: () => hdr(c, 0.9), soft: true }, { pts, w: (u) => w * 1.7 * Math.sin(Math.PI * (0.1 + 0.8 * u)), c: () => hdr(c, 2.6) }, { pts, w: (u) => w * 0.8 * Math.sin(Math.PI * (0.1 + 0.8 * u)), c: () => hdr("#ffffff", 4) }]} />}
    {s.muzzle !== false && <Star at={s.from} f={s.f} t={t} size={0.42 + w * 3} color={c} dur={4} />}
    {(s.light ?? 0) > 0 && fly && <pointLight position={mid} color={c} intensity={10 * s.light!} distance={8} decay={1.5} />}</>;
};
const Missile: React.FC<{ s: Extract<AnimeSpec, { kind: "missile" }>; f: number }> = ({ s, f }) => {
  const f0 = s.keys[0][0], f1 = s.keys[s.keys.length - 1][0], T = s.tail ?? 16, w = s.w ?? 0.12, c = s.color ?? "#ff6a4a", h = Math.min(f, f1), e = Math.max(f0, f - T);
  if (f < f0 || e >= f1) return null;
  const at = (q: number): V3 => { const j = Math.max(1, s.keys.findIndex((k) => k[0] >= q)), a = s.keys[j - 1], b = s.keys[j]; const o = s.keys[Math.max(0, j - 2)], n = s.keys[Math.min(s.keys.length - 1, j + 1)], u = c01((q - a[0]) / (b[0] - a[0])), u2 = u * u, u3 = u2 * u; return [1, 2, 3].map((c) => 0.5 * (2 * a[c] + (b[c] - o[c]) * u + (2 * o[c] - 5 * a[c] + 4 * b[c] - n[c]) * u2 + (3 * a[c] - o[c] - 3 * b[c] + n[c]) * u3)) as V3; }, pts = Array.from({ length: 56 }, (_, i) => at(e + ((h - e) * i) / 55)), head = at(h);
  return <><Ribbons cap={260} lines={[{ pts, w: (u) => w * 5.5 * (1.25 - u) * Math.min(1, u * 4), c: (u) => hdr("#8a8fa0", 0.05 + 0.16 * u), soft: true }, { pts, w: (u) => w * 3 * u, c: (u) => hdr(c, 0.2 + 1.6 * u * u), soft: true }, { pts, w: (u) => w * u * u, c: (u) => hdr("#ffffff", 3.5 * u * u) }]} />
    {f <= f1 && <Star at={head} f={Math.floor(f / 2)} t={1.4 + (f % 2) * 0.4} size={w * 5} color={c} />}
    {(s.light ?? 0) > 0 && f <= f1 && <pointLight position={head} color={c} intensity={9 * s.light!} distance={9} decay={1.5} />}</>;
};
const Ray: React.FC<{ s: Extract<AnimeSpec, { kind: "ray" }>; f: number }> = ({ s, f }) => {
  const t = f - s.f, out = f - s.f1, c = s.color ?? "#3fe6ff", w = (s.w ?? 0.16) * (out > 0 ? Math.max(0, 1 - out / 7) : 1) * (0.9 + 0.1 * Math.sin(f * 2.3));
  if (t < 0 || out > 7) return null;
  const end = s.to1 ? lerp3(s.from, s.to1, 0) && lerp3(s.to, s.to1, smooth(c01(t / Math.max(1, s.f1 - s.f)))) : s.to, reach = c01((t + 0.5) / (s.grow ?? 4)), to = lerp3(s.from, end, reach), n = 26, pts = Array.from({ length: n }, (_, i) => lerp3(s.from, to, i / (n - 1))), L = dist3(s.from, to);
  const d = new THREE.Vector3(to[0] - s.from[0], to[1] - s.from[1], to[2] - s.from[2]).normalize(), a = new THREE.Vector3(0, 1, 0).cross(d); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); const b = a.clone().cross(d);
  const coil = (ph: number): V3[] => { const m = Math.min(160, Math.max(20, Math.round(L * 5))); return Array.from({ length: m }, (_, i) => { const u = i / (m - 1), g = u * L * 1.5 - f * 0.9 + ph, r = w * (1.9 + 0.7 * Math.sin(u * 23 + f * 0.3)) * Math.min(1, u * 6 + 0.1), p = lerp3(s.from, to, u); return [p[0] + (a.x * Math.cos(g) + b.x * Math.sin(g)) * r, p[1] + (a.y * Math.cos(g) + b.y * Math.sin(g)) * r, p[2] + (a.z * Math.cos(g) + b.z * Math.sin(g)) * r]; }); };
  const run = (u: number, i: number) => 1 + 0.5 * Math.max(0, Math.sin(u * L * 1.1 - f * 1.1 + i)) ** 6;
  return <><Ribbons cap={700} lines={[{ pts, w: (u) => w * 4.4 * run(u, 0), c: () => hdr(c, 0.8), soft: true }, { pts, w: (u) => w * 2.4 * run(u, 0), c: () => hdr(c, 3), soft: true }, { pts, w: () => w * 1.2, c: () => hdr("#ffffff", 5), soft: true }, ...(s.coil !== false ? [0, 2.1, 4.2].map((ph): Line3 => ({ pts: coil(ph), w: () => w * 0.22, c: () => hdr(c, 2.2) })) : [])]} />
    <Star at={s.from} f={s.f} t={1.6 + 0.8 * Math.sin(f * 1.3)} size={w * 7} color={c} />{reach >= 1 && <Star at={to} f={s.f + Math.floor(f / 2)} t={1.2 + (f % 2)} size={w * 10} color={c} />}
    <pointLight position={to} color={c} intensity={60 * w} distance={12} decay={1.5} /><pointLight position={s.from} color={c} intensity={30 * w} distance={8} decay={1.5} /></>;
};
const orbFrag = /* glsl */ `
uniform vec3 col; uniform float t;
void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x);
  float n = fbm(vec2(a * 2.0 + t * 0.2, r * 5.0 - t * 0.3));
  float c = smoothstep(0.42, 0.30, r + (n - 0.5) * 0.12), halo = exp(-r * r * 5.5) * 0.9 * (1.0 - smoothstep(0.8, 1.0, r)), arcs = smoothstep(0.06, 0.0, abs(r - 0.5 - (n - 0.5) * 0.35)) * 0.8;
  gl_FragColor = vec4(mix(col, vec3(1.0), 0.75) * c * 1.5 + col * (halo + arcs * (1.0 - smoothstep(0.7, 1.0, r))), 1.0); }`;
const Orb: React.FC<{ s: Extract<AnimeSpec, { kind: "orb" }>; f: number }> = ({ s, f }) => {
  const c = s.color ?? "#b56bff", sz = s.size ?? 0.6, m = useMemo(() => mat({ frag: orbFrag, uniforms: { col: hdr(c, 1.7), t: 0 } }), [c]);
  if (f < s.f || f > s.f1) return null;
  const at = (g: number): V3 => { const u = c01((g - s.f) / (s.f1 - s.f)); return [s.from[0] + (s.to[0] - s.from[0]) * u, s.from[1] + (s.to[1] - s.from[1]) * u + 4 * (s.arc ?? 0) * u * (1 - u), s.from[2] + (s.to[2] - s.from[2]) * u]; };
  setU(m, { t: f });
  const p = at(f), n = 14, tail = (o: number, ph: number): V3[] => Array.from({ length: n }, (_, i) => { const g = f - i * 0.7, q = at(g), r = o * sz * (i / n); return [q[0] + Math.cos(g * 1.1 + ph) * r, q[1] + Math.sin(g * 1.1 + ph) * r, q[2] + Math.cos(g * 0.8 + ph) * r]; });
  return <><Board at={p} w={sz * 3.4} m={m} /><Ribbons cap={80} lines={[0, 2.1, 4.2].map((ph): Line3 => ({ pts: tail(ph ? 0.8 : 0, ph), w: (u) => sz * (ph ? 0.12 : 0.42) * (1 - u), c: (u) => hdr(c, 1.5 * (1 - u) ** 1.5) }))} />
    <pointLight position={p} color={c} intensity={14 * sz} distance={9} decay={1.5} /></>;
};
const shardGeo = (() => {
  // six sides, a long point up, a short one down, the waist a little off true
  const n = 6, ring = Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * 2 * Math.PI, r = 0.3 + 0.07 * Math.sin(i * 2.4); return [Math.cos(a) * r, 0.08 * Math.sin(i * 1.7) - 0.1, Math.sin(a) * r * 0.8]; }), pos: number[] = [];
  for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; pos.push(0.06, 0.95, 0, ...q, ...p, -0.04, -0.7, 0, ...p, ...q); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
})();
const haloFrag = /* glsl */ `
uniform vec3 col; uniform float k, t;
void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x), ray = pow(0.5 + 0.5 * cos(a * 4.0), 24.0) * exp(-r * 3.4);
  gl_FragColor = vec4(col * k * (exp(-r * r * 9.0) * 0.9 + ray * 0.8) * smoothstep(1.0, 0.6, r) * (0.92 + 0.08 * sin(t * 0.23)), 1.0); }`;
/** [frame, ...values] keys, eased */
const keyed = (ks: number[][], f: number): number[] => {
  const i = ks.findIndex((q) => q[0] > f);
  if (i <= 0) return (i === 0 ? ks[0] : ks[ks.length - 1]).slice(1);
  const a = ks[i - 1], b = ks[i], u = smooth((f - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u);
};
const Shard: React.FC<{ s: Extract<AnimeSpec, { kind: "shard" }>; f: number }> = ({ s, f }) => {
  const c = s.color ?? "#eef6ff", sz = s.size ?? 0.4;
  const m = useMemo(() => ({ body: new THREE.MeshPhongMaterial({ flatShading: true, shininess: 60, specular: new THREE.Color("#8899aa") }), halo: mat({ frag: haloFrag, uniforms: { col: hdr(c, 0.8), k: 0, t: 0 } }) }), [c]);
  if (f < s.f || (s.f1 !== undefined && f > s.f1)) return s.light ? <pointLight intensity={0} color={c} /> : null;
  const p = (Array.isArray(s.at[0]) ? keyed(s.at as number[][], f) : s.at) as V3, k = s.lit ? keyed(s.lit, f)[0] : 1;
  m.body.color.set("#5a6470").lerp(new THREE.Color(c), 0.25 + 0.6 * k); m.body.emissive.set(c).multiplyScalar(0.04 + 0.85 * k); setU(m.halo, { k, t: f });
  return <><mesh geometry={shardGeo} material={m.body} position={p} scale={sz} rotation={[0.25, (f - s.f) * (s.spin ?? 0.05), 0.12]} castShadow />
    <Board at={p} w={sz * 3.4} m={m.halo} pull={0.2} />{s.light ? <pointLight position={p} color={c} intensity={s.light * k} distance={14} decay={1.5} /> : null}</>;
};
const pillarFrag = /* glsl */ `
uniform vec3 col; uniform float t, k;
void main(){ float x = abs(vUv.x - 0.5) * 2.0, n = fbm(vec2(vUv.x * 9.0, vUv.y * 3.0 - t * 0.22));
  float c = smoothstep(0.34 * k, 0.1 * k, x) * 1.8, h = smoothstep(k, 0.0, x) * (0.35 + 0.8 * n);
  gl_FragColor = vec4((mix(col, vec3(1.0), 0.8) * c + col * h) * k * smoothstep(1.0, 0.7, vUv.y) * smoothstep(0.0, 0.01, vUv.y), 1.0); }`;
const Pillar: React.FC<{ s: Extract<AnimeSpec, { kind: "pillar" }>; f: number }> = ({ s, f }) => {
  const m = useMemo(() => mat({ frag: pillarFrag, uniforms: { col: hdr(s.color ?? "#8fe0ff", 1.5), t: 0, k: 0 } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  if (f < s.f || f > s.f1 + 10) return null;
  const h = s.h ?? 40; setU(m, { t: f, k: smooth((f - s.f) / 4) * (1 - smooth((f - s.f1) / 10)) });
  return <Board at={[s.at[0], s.at[1] + h / 2, s.at[2]]} w={(s.r ?? 1.5) * 2} h={h} m={m} upright order={26} />;
};
const EYE = new THREE.BoxGeometry(0.17, 0.085, 0.03);
/** the black figure behind a pair of eyes, its eyes at the origin */
const SHADE = (() => {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
  const all = [box(0.52, 0.52, 0.5, 0, 0.02, -0.28), box(0.95, 0.24, 0.42, 0, -0.38, -0.3), box(0.62, 0.8, 0.34, 0, -0.75, -0.3), box(0.54, 0.7, 0.32, 0, -1.4, -0.3), box(0.1, 0.42, 0.1, -0.22, 0.42, -0.3), box(0.1, 0.42, 0.1, 0.22, 0.42, -0.3), box(0.07, 2.6, 0.07, 0.62, -0.35, -0.15), box(0.34, 0.4, 0.05, 0.72, 0.75, -0.15)];
  const g = new THREE.BufferGeometry();
  for (const k of ["position", "normal"]) g.setAttribute(k, new THREE.Float32BufferAttribute(all.flatMap((b) => [...b.getAttribute(k).array]), 3));
  return g;
})();
const Eyes: React.FC<{ s: Extract<AnimeSpec, { kind: "eyes" }>; f: number }> = ({ s, f }) => {
  const rows = s.rows ?? 6, n = s.n ?? 14, gap = s.gap ?? 1.7, deep = s.deep ?? 2.4, every = s.every ?? 8, seed = s.seed ?? 5, sz = s.size ?? 1;
  const mesh = useMemo(() => {
    const im = new THREE.InstancedMesh(EYE, new THREE.MeshBasicMaterial({ color: hdr(s.color ?? "#c45cff", 2.4), toneMapped: false, fog: false }), rows * n * 2);
    im.frustumCulled = false; return im;
  }, [rows, n, s.color]);
  const dark = useMemo(() => {
    if (!s.body) return null;
    const im = new THREE.InstancedMesh(SHADE, new THREE.MeshLambertMaterial({ color: "#17121f" }), rows * n);
    im.frustumCulled = false; im.castShadow = true; return im;
  }, [rows, n, !!s.body]);
  useLayoutEffect(() => {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), a = (-(s.facing ?? 0) * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const id = seed + r * 97 + i, t = f - s.f - r * every - rnd(id, 1) * every * 1.1, cyc = 70 + 90 * rnd(id, 2), b = ((f + 200 * rnd(id, 3)) % cyc) / 2.2;
      const lid = t <= 0 ? 0 : Math.min(1, t / 4) * (t > 12 && b < 2 ? Math.abs(b - 1) : 1);
      const x = (i - (n - 1) / 2 + (r % 2 ? 0.5 : 0) + (rnd(id, 4) - 0.5) * 0.5) * gap, z = -r * deep - rnd(id, 5) * 0.8, y = (rnd(id, 6) - 0.5) * 0.22 + r * (s.rise ?? 0);
      if (dark) { const up = t <= -10 ? 0 : smooth((t + 10) / 12); dark.setMatrixAt(r * n + i, M.compose(new THREE.Vector3(s.at[0] + x * cos + z * sin, s.at[1] + y - (1 - up) * 2.6 * sz, s.at[2] - x * sin + z * cos), q, new THREE.Vector3(sz, sz, sz))); }
      for (const k of [-1, 1]) {
        const ex = x + k * 0.17 * sz;
        mesh.setMatrixAt((r * n + i) * 2 + (k > 0 ? 1 : 0), M.compose(new THREE.Vector3(s.at[0] + ex * cos + z * sin, s.at[1] + y, s.at[2] - ex * sin + z * cos), q, new THREE.Vector3(sz, Math.max(1e-4, lid * sz), sz)));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (dark) dark.instanceMatrix.needsUpdate = true;
  });
  return <>{f >= s.f && <primitive object={mesh} />}{dark && f >= s.f - 10 && <primitive object={dark} />}</>;
};
const Dash: React.FC<{ s: Extract<AnimeSpec, { kind: "dash" }>; f: number; actorAt: ActorAt }> = ({ s, f, actorAt }) => {
  if (f < s.f || f > s.f1 + 7) return null;
  const len = s.len ?? 7, k = 1 - c01((f - s.f1) / 7), c = s.color ?? "#8fdcff", head = Math.min(f, s.f1 + 1), n = 16, lines: Line3[] = [];
  for (let j = 0; j < 7; j++) {
    const y = (s.h ?? 1.8) * (0.1 + 0.13 * j), l = len * (0.55 + 0.45 * rnd(j + s.f, 2));
    const pts = Array.from({ length: n }, (_, i): V3 => { const g = Math.max(s.f, head - (l * i) / n), p = actorAt(s.actor, g) ?? [0, -50, 0]; return [p[0], p[1] + y, p[2]]; });
    lines.push({ pts, w: (u) => (j % 3 ? 0.018 : 0.06) * Math.min(1, u * 8) * (1 - u * 0.9), c: (u) => hdr(j % 3 ? "#ffffff" : c, 1.3 * k * (1 - u) ** 1.3) });
  }
  return <Ribbons lines={lines} cap={130} />;
};

// ------------------------------------------------------------------ volley and smoke
const Volley: React.FC<{ s: Extract<AnimeSpec, { kind: "volley" }>; f: number }> = ({ s, f }) => {
  const n = s.n ?? 40, dur = s.dur ?? 34, sp = s.spread ?? 8, H = s.high ?? 10, st = s.stagger ?? 10;
  const mesh = useMemo(() => {
    const shaft = new THREE.BoxGeometry(0.05, 0.05, 0.95), im = new THREE.InstancedMesh(shaft, new THREE.MeshLambertMaterial({ color: s.fire ? "#ffb060" : "#6b4a2c", emissive: s.fire ? "#ff7a20" : "#000000" }), n);
    im.castShadow = true; im.frustumCulled = false; return im;
  }, [n, s.fire]);
  const fly = Array.from({ length: n }, (_, i) => {
    const q = s.f + i * 2.3, t0 = s.f + st * rnd(q, 1), d = (k: number) => (rnd(q, k) - 0.5) * 2 * sp;
    const a: V3 = [s.from[0] + d(2), s.from[1], s.from[2] + d(3) * 0.4], b: V3 = [s.to[0] + d(4), s.to[1], s.to[2] + d(5)], h = H * (0.85 + 0.3 * rnd(q, 6));
    const at = (g: number): V3 => { const u = c01((g - t0) / dur); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 4 * h * u * (1 - u), a[2] + (b[2] - a[2]) * u]; };
    return { at, t0 };
  });
  useLayoutEffect(() => {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1);
    fly.forEach(({ at, t0 }, i) => {
      const g = Math.min(f, t0 + dur - 0.2), p = new THREE.Vector3(...at(g)), d = new THREE.Vector3(...at(g + 0.15)).sub(new THREE.Vector3(...at(g - 0.15))).normalize();
      const on = f >= t0 && f < t0 + dur + (s.stay ?? (s.puff ? 0 : 60)) ? 1 : 0.0001;
      mesh.setMatrixAt(i, M.compose(p, q.setFromUnitVectors(z, d), new THREE.Vector3(on, on, on)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (f < s.f || f > s.f + st + dur + 60) return null;
  const lines = fly.filter(({ t0 }) => f > t0 && f < t0 + dur).map(({ at }): Line3 => ({ pts: [0, 1, 2, 3].map((i) => at(f - i * 0.9)), w: (u) => (s.fire ? 0.09 : 0.03) * (1 - u), c: (u) => hdr(s.color ?? (s.fire ? "#ff9a3a" : "#fff0d8"), (s.fire ? 2.2 : 0.55) * (1 - u)) }));
  const puffs: Puff3[] = [];
  if (s.puff) {
    const c = new THREE.Color(s.puff);
    fly.forEach(({ at, t0 }, i) => {
      const t = f - t0 - dur, p = at(t0 + dur);
      if (t < 0 || t > 34) return;
      for (let j = 0; j < 4; j++) { const q = i * 5.1 + j * 1.7, u = t / 34, a = rnd(q, 1) * 6.28, d = 0.55 * (1 - (1 - u) ** 2) * (0.4 + rnd(q, 2)); puffs.push({ p: [p[0] + Math.cos(a) * d, p[1] + 0.25 + (0.3 + 0.9 * rnd(q, 3)) * u, p[2] + Math.sin(a) * d], s: 0.35 + 0.75 * u, a: 0.75 * (1 - u) ** 1.3 * c01(t / 1.5), c, roll: rnd(q, 4) * 6 }); }
    });
  }
  return <><primitive object={mesh} /><Ribbons lines={lines} cap={n * 3 + 3} />{s.puff && <PuffField puffs={puffs} />}</>;
};
const smokePuffs = (s: Extract<AnimeSpec, { kind: "smoke" }>, f: number): Puff3[] => {
  const h = s.h ?? 18, r = s.r ?? 2.4, N = 26, out: Puff3[] = [], dark = new THREE.Color(s.color ?? "#3a3036"), hot = new THREE.Color("#ff8a3c");
  for (let i = 0; i < N; i++) {
    const u = ((i + f * 0.045) / N) % 1, id = i, w = 1 - u, up = s.f > 0 ? c01(((f - s.f) / 45 - u) * 5) : 1;
    if (!up) continue;
    out.push({ p: [s.at[0] + 0.3 * h * u * u + Math.sin(id * 2.1 + u * 5) * r * 0.35, s.at[1] + h * u, s.at[2] + Math.cos(id * 1.7 + u * 4) * r * 0.35], s: r * (1 + 2.6 * u), a: 0.62 * up * Math.min(1, u * 9) * w ** 0.8, c: dark.clone().lerp(hot, (s.glow ?? 0.7) * Math.max(0, 1 - u * 6)).lerp(new THREE.Color("#b08a84"), u * 0.4), roll: id * 1.3 + u * 1.5 });
  }
  return out;
};

const dustPuffs = (s: Extract<AnimeSpec, { kind: "dust" }>, f: number): Puff3[] => {
  const r = s.r ?? 5, n = s.n ?? 40, dur = s.dur ?? 60, t = f - s.f, c = new THREE.Color(s.color ?? "#8d8a94"), out: Puff3[] = [];
  if (t < 0) return out;
  for (let i = 0; i < n; i++) {
    const q = s.f + i * 2.3, L = dur * (0.55 + 0.45 * rnd(q, 1)), u = t / L;
    if (u >= 1) continue;
    const a = rnd(q, 2) * 6.283, e = (rnd(q, 3) - 0.35) * 2, d = r * (0.25 + 0.95 * (1 - (1 - u) ** 2.6)) * (0.5 + 0.6 * rnd(q, 4));
    out.push({ p: [s.at[0] + Math.cos(a) * d, s.at[1] + e * d * 0.7 - (s.fall ?? 0.35) * r * u * u, s.at[2] + Math.sin(a) * d], s: r * (0.22 + 0.42 * u) * (0.7 + 0.6 * rnd(q, 5)), a: (s.k ?? 0.62) * (1 - u) ** 1.1 * c01(t / 1.5), c: c.clone().multiplyScalar(0.8 + 0.4 * rnd(q, 6)), roll: rnd(q, 7) * 6 });
  }
  return out;
};

// ------------------------------------------------------------------ the scene layer
const is = <K extends AnimeSpec["kind"]>(k: K) => (s: AnimeSpec): s is Extract<AnimeSpec, { kind: K }> => s.kind === k;
export const AnimeLayer: React.FC<{ specs: AnimeSpec[]; actorAt: ActorAt }> = ({ specs, actorAt }) => {
  const f = useMcFrame();
  const bursts = useMemo(() => specs.flatMap((s): SparkBurst[] => s.kind === "hit" ? [{ f: s.f, at: s.at, n: s.n ?? 34, dir: s.dir, speed: s.speed ?? 0.42, size: 0.03 * (s.size ?? 1) ** 0.5, spread: 0.75, color: s.color ?? "#ffb648", len: 18 }]
    : s.kind === "sparks" ? [{ f: s.f, at: s.at, n: s.n ?? 24, dir: s.dir, speed: s.speed ?? 0.35, size: s.size ?? 0.035, spread: s.spread ?? 0.5, color: s.color ?? "#ffb648", len: s.len ?? 16, y0: s.y0 }]
    : s.kind === "orb" && s.burst !== false ? [{ f: s.f1, at: s.to, n: 46, speed: 0.5, size: 0.05, spread: 1, color: s.color ?? "#b56bff", len: 20 }]
    : s.kind === "laser" && s.hit !== false ? [{ f: laserLands(s), at: s.to, n: 16, dir: [(s.from[0] - s.to[0]) / dist3(s.from, s.to) * 0.6, 0.35, (s.from[2] - s.to[2]) / dist3(s.from, s.to) * 0.6], speed: 0.3, size: 0.03, spread: 0.7, color: s.color ?? "#3fe6ff", len: 13 }]
    : s.kind === "ray" ? Array.from({ length: Math.max(1, Math.floor((s.f1 - s.f) / 3)) }, (_, i): SparkBurst => { const g = s.f + (s.grow ?? 4) + i * 3, e = s.to1 ? lerp3(s.to, s.to1, smooth(c01((g - s.f) / Math.max(1, s.f1 - s.f)))) : s.to; return { f: g, at: e, n: 9, speed: 0.36, size: 0.035, spread: 1, color: s.color ?? "#3fe6ff", len: 12 }; })
    : s.kind === "gate" ? gateSparks(s) : []), [specs]);
  const smoke = specs.filter(is("smoke")), dust = specs.filter(is("dust"));
  return <>
    {specs.map((s, i) => {
      switch (s.kind) {
        case "slash": return <Slash key={i} s={s} f={f} />;
        case "hit": return s.ring === false ? null : <Star key={i} at={s.at} f={s.f} t={f - s.f} size={1.15 * (s.size ?? 1)} color={s.color ?? "#ffb648"} />;
        case "shock": return <Shock key={i} s={s} f={f} />;
        case "crack": return <Crack key={i} s={s} f={f} />;
        case "aura": return <Aura key={i} s={s} f={f} actorAt={actorAt} />;
        case "circle": return <Circle key={i} s={s} f={f} actorAt={actorAt} />;
        case "bolt": return <React.Fragment key={i}><Bolt s={s} f={f} /><Star at={s.to} f={s.f} t={f - s.f} size={1.8} color={s.color ?? "#9fd0ff"} /></React.Fragment>;
        case "laser": return <React.Fragment key={i}><Laser s={s} f={f} />{s.hit !== false && <Star at={s.to} f={s.f} t={f - laserLands(s)} size={0.62 + 3 * (s.w ?? 0.075)} color={s.color ?? "#3fe6ff"} />}</React.Fragment>;
        case "missile": return <Missile key={i} s={s} f={f} />;
        case "ray": return <Ray key={i} s={s} f={f} />;
        case "orb": return <React.Fragment key={i}><Orb s={s} f={f} />{s.burst !== false && <Star at={s.to} f={s.f1} t={f - s.f1} size={2.2 * (s.size ?? 0.6) + 0.6} color={s.color ?? "#b56bff"} dur={9} />}</React.Fragment>;
        case "shard": return <Shard key={i} s={s} f={f} />;
        case "eyes": return <Eyes key={i} s={s} f={f} />;
        case "weapon": return <Loose key={i} s={s} f={f} />;
        case "armor": return <LooseArmor key={i} s={s} f={f} />;
        case "pillar": return <Pillar key={i} s={s} f={f} />;
        case "dash": return <Dash key={i} s={s} f={f} actorAt={actorAt} />;
        case "gate": return <Gate key={i} s={s} f={f} />;
        case "volley": return <Volley key={i} s={s} f={f} />;
        default: return null;
      }
    })}
    {bursts.length > 0 && <SparkField bursts={bursts} f={f} />}
    {dust.length > 0 && <PuffField puffs={dust.flatMap((s) => dustPuffs(s, f))} order={18} />}
    {smoke.length > 0 && <PuffField puffs={smoke.flatMap((s) => smokePuffs(s, f))} order={19} />}
  </>;
};

// ------------------------------------------------------------------ over the picture
/** the CSS filter of an impact picture this frame ("" = none) */
export const animeFilter = (specs: AnimeSpec[] | undefined, f: number): string => {
  const s = specs?.filter(is("impact")).find((x) => f >= x.f && f < x.f + (x.dur ?? 2));
  if (!s) return "";
  const first = f - s.f < (s.dur ?? 2) / 2;
  return `grayscale(1) contrast(5) brightness(${first ? 1.15 : 0.95}) ${first ? "invert(1)" : ""}`;
};
/** torn wedges pointing at a point (fractions of the picture), as one SVG path */
const wedges = (W: number, H: number, cx: number, cy: number, inner: number, n: number, seed: number, wide: number) => {
  let d = "";
  const R = Math.hypot(W, H);
  for (let i = 0; i < n; i++) {
    const a = ((i + rnd(seed + i, 1)) / n) * 2 * Math.PI, w = wide * (0.25 + rnd(seed + i, 2)) / n, r0 = inner * Math.min(W, H) * (0.75 + 0.8 * rnd(seed + i, 3));
    const p = (r: number, b: number) => `${(cx + Math.cos(b) * r * 1.35).toFixed(1)} ${(cy + Math.sin(b) * r).toFixed(1)}`;
    d += `M${p(r0, a)}L${p(R, a - w)}L${p(R, a + w)}Z`;
  }
  return d;
};
export const AnimeScreen: React.FC<{ specs: AnimeSpec[] }> = ({ specs }) => {
  const f = useMcFrame(), { width: W, height: H } = useVideoConfig(), out: React.ReactNode[] = [];
  specs.forEach((s, i) => {
    if (s.kind === "flash") {
      const u = (f - s.f) / (s.dur ?? 5);
      if (u >= 0 && u < 1) out.push(<AbsoluteFill key={i} style={{ background: s.color ?? "#ffffff", opacity: (s.k ?? 0.7) * (1 - u) ** 2, mixBlendMode: "screen" }} />);
    } else if (s.kind === "lines") {
      const k = Math.min(1, (f - s.f + 1) / 3, (s.f1 - f) / 4) * (s.k ?? 0.6);
      if (f < s.f || k <= 0) return;
      const at = s.at ?? [0.5, 0.5];
      out.push(<svg key={i} width={W} height={H} style={{ position: "absolute", opacity: k, mixBlendMode: "screen" }}><path d={wedges(W, H, W * at[0], H * at[1], s.inner ?? 0.55, 90, Math.floor(f / 2) * 31 + 7, 2.2)} fill={s.color ?? "#ffffff"} /></svg>);
    } else if (s.kind === "impact") {
      const dur = s.dur ?? 2, t = f - s.f;
      if (t < 0 || t >= dur) return;
      const first = t < dur / 2, at = s.at ?? [0.5, 0.5];
      out.push(<svg key={i} width={W} height={H} style={{ position: "absolute" }}><path d={wedges(W, H, W * at[0], H * at[1], 0.42, 46, s.f + (first ? 1 : 50), 3.4)} fill={first ? "#ffffff" : s.ink ?? "#0a0608"} /></svg>);
    }
  });
  return <>{out}</>;
};
