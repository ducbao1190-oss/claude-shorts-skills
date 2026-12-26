// "vivid": an animated-film finish for a whole shot (direction.ts `style: "vivid"`). One switch sets, per sky preset:
// clear coloured light and fog instead of the night haze, a camera-side key and a back rim so faces read and figures
// part from the background, a sharp shadow map that follows the action, a painted sky (gradient, sun, soft clouds),
// sun shafts, and a motion blur of the camera's and every mob's own move. Colours and shaders are our own. Pure functions of the frame.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { GRADE_DAY2, type GradeParams } from "../videos/alfatih/grade";
import { FramesBack } from "./mcTime";
import type { AtmoSpec, CompiledWorld } from "./types";
import type { SkyLook } from "./VoxelWorld";

type V3 = [number, number, number];
type Cam = { pos: V3; look: V3; fov: number; up?: V3; roll?: number };
export type VividLook = {
  light: Partial<SkyLook>; atmo: AtmoSpec; grade: GradeParams;
  /** key: a soft light from the camera's side; rim: a light from behind the subject, both [colour, intensity] */
  key: [string, number]; rim: [string, number];
  /** sky: horizon, middle, top, lit cloud, shaded cloud, sun colour; cover 0..1 = how much cloud; rays = sun shafts */
  hor: string; mid: string; top: string; cloud: string; shade: string; sun: string; cover: number; rays: number;
  bloom: number;
};
const DAY: VividLook = {
  light: { sky: "#4f9cf0", fog: "#bfe0f5", fogNear: 34, fogFar: 170, hemiSky: "#dcebff", hemiGround: "#8f9a68", hemi: 1.55, sun: "#fff0cf", sunI: 2.9 },
  atmo: { color: "#cfe6f2", density: 0.0025, falloff: 0.18, glow: 0, cave: false },
  grade: { ...GRADE_DAY2, ky: [0, 0.075, 0.235, 0.57, 0.86, 0.96, 1], sat: [1.1, 1.2, 1.12], vig: [0.08, 0.55] },
  key: ["#fff6e6", 0.55], rim: ["#fff2cc", 0.9],
  hor: "#cfe9f7", mid: "#7dbcf5", top: "#2f7fdc", cloud: "#ffffff", shade: "#a9c3dd", sun: "#fff3cf", cover: 0.5, rays: 0.28, bloom: 0.75,
};
const SUNSET: VividLook = {
  light: { sky: "#7a78c0", fog: "#f5b48c", fogNear: 24, fogFar: 135, hemiSky: "#ffd9c0", hemiGround: "#7c5a58", hemi: 1.2, sun: "#ffc07a", sunI: 3.4 },
  atmo: { color: "#f6b98c", density: 0.0045, falloff: 0.2, glow: 0, cave: false },
  grade: { ...GRADE_DAY2, ky: [0.004, 0.07, 0.225, 0.55, 0.845, 0.955, 1], sat: [1.1, 1.18, 1.08], tintS: [0.028, 0.004], tintH: [-0.012, 0.004], vig: [0.12, 0.5] },
  key: ["#ffe6cc", 0.95], rim: ["#ffc98c", 2.3],
  hor: "#ffcf8f", mid: "#f39a86", top: "#6f6cb8", cloud: "#ffe2b8", shade: "#b5729a", sun: "#fff0c0", cover: 0.62, rays: 0.42, bloom: 0.55,
};
const NIGHT: VividLook = {
  light: { sky: "#14265c", fog: "#2f4f86", fogNear: 22, fogFar: 120, hemiSky: "#a9bdff", hemiGround: "#33405a", hemi: 1.2, sun: "#c3d6ff", sunI: 1.7 },
  atmo: { color: "#2d5488", density: 0.013, falloff: 0.24, glow: 0.7, cave: false },
  grade: { ...GRADE_DAY2, ky: [0.012, 0.12, 0.3, 0.575, 0.83, 0.945, 1], sat: [1.05, 1.15, 1.1], tintS: [0.018, -0.006], tintH: [-0.008, 0.006], vig: [0.18, 0.45] },
  key: ["#dfe6ff", 0.5], rim: ["#8fb8ff", 1.5],
  hor: "#35649c", mid: "#1f4080", top: "#0c1a48", cloud: "#5b7fc0", shade: "#1b3268", sun: "#cfe0ff", cover: 0.4, rays: 0, bloom: 0.6,
};
// the Nether: lava light from below and behind, deep red air that still lets a far fortress read, smoke instead of clouds
const NETHER: VividLook = {
  light: { sky: "#5a1420", fog: "#a3331f", fogNear: 24, fogFar: 135, hemiSky: "#ff9a78", hemiGround: "#ff5a22", hemi: 1.5, sun: "#ffb890", sunI: 2.7 },
  atmo: { color: "#b03a1e", density: 0.007, falloff: 0.16, glow: 0.4, cave: false },
  grade: { ...GRADE_DAY2, ky: [0.008, 0.09, 0.255, 0.56, 0.84, 0.95, 1], sat: [1.08, 1.16, 1.08], tintS: [0.02, -0.008], tintH: [-0.006, 0.004], vig: [0.16, 0.48] },
  key: ["#ffe2d0", 1.0], rim: ["#ff7a3a", 2.6],
  hor: "#e0562a", mid: "#8a2424", top: "#36101f", cloud: "#b04a34", shade: "#4a1822", sun: "#ffb070", cover: 0.66, rays: 0, bloom: 0.65,
};
// first light: the sun is just up, the shade is still cool and clear, nothing burns orange
const DAWN: VividLook = {
  light: { sky: "#8fb0dc", fog: "#f0d8cc", fogNear: 26, fogFar: 150, hemiSky: "#ffeee6", hemiGround: "#8c8272", hemi: 1.6, sun: "#ffdcae", sunI: 2.9 },
  atmo: { color: "#f0d6c8", density: 0.004, falloff: 0.2, glow: 0, cave: false },
  grade: { ...GRADE_DAY2, ky: [0.002, 0.075, 0.235, 0.565, 0.855, 0.958, 1], sat: [1.06, 1.12, 1.06], vig: [0.1, 0.52] },
  key: ["#fff1e2", 0.85], rim: ["#ffdcb0", 1.7],
  hor: "#ffe2b4", mid: "#f3bdb6", top: "#7fa6da", cloud: "#fff2e0", shade: "#c79fb4", sun: "#fff2cc", cover: 0.55, rays: 0.36, bloom: 0.6,
};
// night with the last of the sunset low in the sky: a rose and amber band behind dark firs, blue above; warm against cold
const AFTERGLOW: VividLook = {
  ...NIGHT,
  light: { ...NIGHT.light, sky: "#1a2760", fog: "#5a4d88", hemiSky: "#b4bcff", hemiGround: "#4a4468" },
  atmo: { ...NIGHT.atmo, color: "#5c4f8c", density: 0.0085 },
  rim: ["#ff9a78", 1.7], hor: "#f08a5e", mid: "#54438c", top: "#0e194c", cloud: "#d98a94", shade: "#46407e",
};
const TABLE: Partial<Record<CompiledWorld["sky"]["preset"], VividLook>> = { day: DAY, sunset: SUNSET, night: NIGHT, nether: NETHER };
/** the look for a sky preset; null (cave, end) = the shot keeps the normal finish */
export const vividFor = (style: string | undefined, preset: CompiledWorld["sky"]["preset"], haze = 1, hour?: "dawn" | "afterglow"): VividLook | null => {
  const v = style === "vivid" ? (hour === "dawn" ? DAWN : hour === "afterglow" ? AFTERGLOW : TABLE[preset]) ?? null : null;
  if (!v || haze === 1) return v;
  // a big set: the same air, thinner, so a far wall or mountain still reads
  const h = Math.max(0.05, haze);
  return { ...v, light: { ...v.light, fogNear: (v.light.fogNear ?? 30) / h, fogFar: (v.light.fogFar ?? 130) / h }, atmo: { ...v.atmo, density: (v.atmo.density ?? 0.004) * h } };
};

/** the sun as the sky shows it: the light's bearing, but lower, so the disc and its shafts reach the picture while the
 *  light itself stays high enough to clear the trees */
export const vividSun = (dir: V3): V3 => {
  const v = new THREE.Vector3(...dir).normalize(), el = Math.asin(v.y) * 0.62, h = Math.hypot(v.x, v.z) || 1;
  return [(v.x / h) * Math.cos(el), Math.sin(el), (v.z / h) * Math.cos(el)];
};

/** shadow map placement: a square round the action, wide enough for every camera key of the shot */
export const vividShadow = (keys: { pos: V3; look: V3 }[], look: V3) => {
  const d = Math.max(...keys.map((k) => Math.hypot(k.pos[0] - k.look[0], k.pos[1] - k.look[1], k.pos[2] - k.look[2])));
  return { at: look, r: Math.max(20, Math.min(56, 14 + d * 1.5)) };
};

/** a darker hour of the same look: k 0 = untouched, 1 = hardly any light but the lamps, the fires and the effects; below 0 = brighter shade (-0.3: a dawn that stays readable) */
export const vividDim = (v: VividLook, k: number): VividLook => {
  if (k === 0) return v;
  if (k < 0) return { ...v, light: { ...v.light, hemi: (v.light.hemi ?? 1) * (1 - k), sunI: (v.light.sunI ?? 1) * (1 - 0.4 * k) } };
  const d = (c: string | undefined, by: number) => `#${new THREE.Color(c ?? "#000000").multiplyScalar(1 - by * k).getHexString()}`, l = v.light;
  return { ...v, light: { ...l, sky: d(l.sky, 0.75), fog: d(l.fog, 0.75), hemi: (l.hemi ?? 1) * (1 - 0.75 * k), sunI: (l.sunI ?? 1) * (1 - 0.7 * k) },
    atmo: { ...v.atmo, color: d(v.atmo.color, 0.75) }, key: [v.key[0], v.key[1] * (1 - 0.35 * k)], rim: [v.rim[0], v.rim[1] * (1 - 0.55 * k)],
    hor: d(v.hor, 0.75), mid: d(v.mid, 0.7), top: d(v.top, 0.6), cloud: d(v.cloud, 0.75), shade: d(v.shade, 0.75) };
};

/** key and rim, placed against this frame's camera (no shadows: the sun casts those) */
export const VividLights: React.FC<{ v: VividLook; cam: Cam; sun: V3; face?: number; tint?: string }> = ({ v, cam, sun, face = 1, tint }) => {
  const [key, rim, target] = useMemo(() => [new THREE.DirectionalLight(), new THREE.DirectionalLight(), new THREE.Object3D()], []);
  useLayoutEffect(() => {
    const look = new THREE.Vector3(...cam.look), back = new THREE.Vector3(...cam.pos).sub(look).setY(0).normalize();
    const side = new THREE.Vector3(-back.z, 0, back.x);
    target.position.copy(look); key.target = target; rim.target = target;
    // low lights graze the ground and fill the upright faces, so the floor keeps the sun's shadows
    key.position.copy(look).addScaledVector(back, 10).addScaledVector(side, 6).add(new THREE.Vector3(0, 3, 0));
    rim.position.copy(look).addScaledVector(back, -10).addScaledVector(side, -7).add(new THREE.Vector3(0, 5, 0));
    key.color.set(tint ?? v.key[0]);
    // a face the sun already lights (camera with its back to the sun) needs little key
    const s = new THREE.Vector3(sun[0], 0, sun[2]).normalize();
    key.intensity = face * v.key[1] * THREE.MathUtils.lerp(0.2, 1, THREE.MathUtils.smoothstep(-back.dot(s), -0.6, 0.4)); rim.color.set(v.rim[0]); rim.intensity = v.rim[1];
  });
  return <><primitive object={target} /><primitive object={key} /><primitive object={rim} /></>;
};

const NOISE = /* glsl */ `
float vh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(vh(i), vh(i+vec2(1,0)), f.x), mix(vh(i+vec2(0,1)), vh(i+vec2(1,1)), f.x), f.y); }
float vf(vec2 p){ float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 5; i++) { s += a * vn(p); p = m * p; a *= 0.5; } return s; }`;
/** the painted sky: follows the camera, never writes depth; stars and moon draw over it */
export const VividSky: React.FC<{ v: VividLook; sun: V3; frame: number }> = ({ v, sun, frame }) => {
  const mesh = useMemo(() => {
    const c = () => ({ value: new THREE.Color() });
    const mat = new THREE.ShaderMaterial({
      uniforms: { hor: c(), mid: c(), top: c(), cloud: c(), shade: c(), sunC: c(), sunD: { value: new THREE.Vector3() }, cover: { value: 0.5 }, t: { value: 0 }, disc: { value: 1 } },
      vertexShader: "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }",
      fragmentShader: /* glsl */ `
uniform vec3 hor, mid, top, cloud, shade, sunC, sunD; uniform float cover, t, disc; varying vec3 vDir;
${NOISE}
void main(){
  vec3 d = normalize(vDir); float y = max(d.y, 0.0), mu = max(dot(d, sunD), 0.0);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.24, y)); c = mix(c, top, smoothstep(0.2, 0.85, y));
  c += sunC * (0.32 * pow(mu, 9.0) + 0.35 * pow(mu, 90.0)) * disc;
  c = mix(c, vec3(1.0, 0.98, 0.9), smoothstep(0.9988, 0.9993, mu) * disc);
  vec2 p = d.xz / (y + 0.16) * 1.15 + vec2(t * 0.004, t * 0.0015);
  float n = vf(p), n2 = vf(p + sunD.xz * 0.35);
  float a = smoothstep(1.0 - cover - 0.06, 1.0 - cover + 0.2, n) * smoothstep(0.015, 0.16, y);
  float lit = clamp(0.55 + (n - n2) * 2.4 + 0.35 * pow(mu, 4.0), 0.0, 1.0);
  c = mix(c, mix(shade, cloud, lit), a * 0.88);
  gl_FragColor = vec4(min(c, vec3(1.0)), 1.0);
  #include <colorspace_fragment>
}`,
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat);
    m.renderOrder = -9; m.frustumCulled = false;
    return m;
  }, []);
  useLayoutEffect(() => {
    const u = (mesh.material as THREE.ShaderMaterial).uniforms;
    u.hor.value.set(v.hor); u.mid.value.set(v.mid); u.top.value.set(v.top); u.cloud.value.set(v.cloud); u.shade.value.set(v.shade); u.sunC.value.set(v.sun);
    u.sunD.value.set(...sun); u.cover.value = v.cover; u.t.value = frame / 30; u.disc.value = v.rays > 0 ? 1 : 0;
  });
  return <primitive object={mesh} />;
};

// sun shafts: march from each pixel toward the sun's place on screen and count open sky (depth 1) on the way
const raysFrag = /* glsl */ `
uniform vec2 sunUv; uniform vec3 col; uniform float amount;
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  // highlight shoulder: sunlit skin and cloth roll off toward white, hue kept, instead of clipping (the sky is painted, left alone)
  vec3 c0 = inputColor.rgb; float m = max(c0.r, max(c0.g, c0.b));
  if (depth < 0.99999 && m > 0.72) c0 *= (0.72 + 0.28 * (1.0 - exp(-(m - 0.72) / 0.28))) / m;
  if (amount <= 0.001) { outputColor = vec4(c0, inputColor.a); return; }
  vec2 stepv = (sunUv - uv) / 40.0; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float s = 0.0, w = 1.0, ws = 0.0;
  for (int i = 0; i < 40; i++) {
    vec2 q = uv + stepv * (float(i) + j);
    if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) break;
    s += step(0.99999, readDepth(q)) * w; ws += w; w *= 0.965;
  }
  vec2 d = (uv - sunUv) * vec2(resolution.x / resolution.y, 1.0);
  float near = exp(-dot(d, d) * 1.3);
  float k = amount * near * (ws > 0.0 ? s / ws : 0.0) * (depth >= 0.99999 ? 0.35 : 1.0);
  outputColor = vec4(c0 + col * k * (1.0 - 0.6 * c0), inputColor.a);
}`;
export class RaysEffect extends Effect {
  constructor() {
    super("RaysEffect", raysFrag, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([["sunUv", new THREE.Uniform(new THREE.Vector2())], ["col", new THREE.Uniform(new THREE.Color())], ["amount", new THREE.Uniform(0)]]) });
  }
  sync(cam: THREE.Camera, sun: V3, color: string, amount: number) {
    const u = this.uniforms, s = new THREE.Vector3(...sun), f = cam.getWorldDirection(new THREE.Vector3()), facing = f.dot(s);
    const p = s.multiplyScalar(200).add(cam.position).project(cam);
    (u.get("sunUv")!.value as THREE.Vector2).set((p.x + 1) / 2, (p.y + 1) / 2);
    (u.get("col")!.value as THREE.Color).set(color);
    u.get("amount")!.value = amount * THREE.MathUtils.smoothstep(facing, 0.35, 0.75);
  }
}

// ---- motion blur: the camera's and every mob's own (arms, blades, bodies)
// The mobs are mounted twice (MobFrames): this frame's, and a hidden copy posed one output frame ago. Each mesh of the
// one is paired with its twin, and its screen movement (skinned joints and the camera's move included) is drawn into a
// small velocity picture. That picture's strongest movement around each pixel lets a fast blade smear past its own edge.
/** a mesh's joints in the world: a bending part has three bones, any other mesh is its own */
const jointsOf = (m: THREE.Mesh, out: THREE.Matrix4[]) => {
  const sk = m as THREE.SkinnedMesh;
  for (let i = 0; i < 3; i++) {
    const b = sk.isSkinnedMesh ? sk.skeleton.bones[i] : undefined;
    if (b) out[i].copy(b.matrixWorld).multiply(sk.skeleton.boneInverses[i]).multiply(sk.bindMatrix);
    else out[i].copy(m.matrixWorld);
  }
};
const shownIn = (o: THREE.Object3D, root: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; };
const mobRoots = (g: THREE.Object3D) => { const out: THREE.Object3D[] = []; g.traverse((o) => { if (o.userData.mobRoot) out.push(o); }); return out; };
const meshesOf = (g: THREE.Object3D) => { const out: THREE.Mesh[] = []; g.traverse((o) => { if ((o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh) out.push(o as THREE.Mesh); }); return out; };
const JUMP = 1.5;                                                  // moved further than this in a frame (blocks) = placed, not moved
export class MobVelocity {
  readonly vel = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private tile = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  readonly near = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  private scene = new THREE.Scene();
  private pool: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private pass = (frag: string) => new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: frag, depthTest: false, depthWrite: false });
  private down = this.pass("uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){ vec2 m = vec2(0.0); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec4 s = texture2D(t, vUv + (vec2(float(x), float(y)) - 1.5) * px); if (s.a > 0.5 && dot(s.xy, s.xy) > dot(m, m)) m = s.xy; } gl_FragColor = vec4(m, 0.0, 1.0); }");
  private wide = this.pass("uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){ vec2 m = vec2(0.0); for (int y = -6; y <= 6; y++) for (int x = -6; x <= 6; x++) { vec2 o = vec2(float(x), float(y)) * px, s = texture2D(t, vUv + o).xy; if (dot(s, s) > dot(m, m) && length(o) < 0.35 * length(s) + 2.5 * px.x) m = s; } gl_FragColor = vec4(m, 0.0, 1.0); }");
  private proxy(i: number) {
    if (!this.pool[i]) {
      const mats = () => ({ value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] });
      const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
        uniforms: { cur: mats(), was: mats(), vp: { value: new THREE.Matrix4() }, vpWas: { value: new THREE.Matrix4() }, view: { value: new THREE.Matrix4() }, bent: { value: 0 } },
        vertexShader: `attribute vec4 skinIndex; uniform mat4 cur[3]; uniform mat4 was[3]; uniform mat4 vp, vpWas, view; uniform float bent; varying vec4 a, b; varying float vz;
void main(){ int j = bent > 0.5 ? int(skinIndex.x + 0.5) : 0; mat4 C = j == 0 ? cur[0] : j == 1 ? cur[1] : cur[2], W = j == 0 ? was[0] : j == 1 ? was[1] : was[2];
  vec4 p = C * vec4(position, 1.0); a = vp * p; b = vpWas * W * vec4(position, 1.0); vz = -(view * p).z; gl_Position = a; }`,
        fragmentShader: "varying vec4 a, b; varying float vz; void main(){ vec2 v = b.w > 0.01 ? (a.xy / a.w - b.xy / b.w) * 0.5 : vec2(0.0); gl_FragColor = vec4(v, vz, 1.0); }",
        side: THREE.DoubleSide,
      }));
      m.frustumCulled = false; m.matrixAutoUpdate = false;
      this.pool[i] = m; this.scene.add(m);
    }
    return this.pool[i];
  }
  /** draw this frame's velocities; now / was = the two mounted mob groups, prevVP = last frame's camera */
  render(gl: THREE.WebGLRenderer, cam: THREE.Camera, now: THREE.Object3D, was: THREE.Object3D, prevVP: THREE.Matrix4, w: number, h: number) {
    const W = Math.max(8, w >> 1), H = Math.max(8, h >> 1);
    this.vel.setSize(W, H); this.tile.setSize(W >> 2, H >> 2); this.near.setSize(W >> 2, H >> 2);
    now.updateWorldMatrix(true, true); was.updateWorldMatrix(true, true);
    const A = mobRoots(now), B = mobRoots(was), vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    let n = 0;
    const p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
    A.forEach((ra, i) => {
      const rb = B[i];
      if (!rb || !shownIn(ra, now)) return;
      const ma = meshesOf(ra), mb = meshesOf(rb), still = mb.length !== ma.length
        || p0.setFromMatrixPosition(ra.matrixWorld).distanceTo(p1.setFromMatrixPosition(rb.matrixWorld)) > JUMP;
      ma.forEach((m, j) => {
        if (!shownIn(m, ra)) return;
        const q = this.proxy(n++), u = q.material.uniforms;
        q.geometry = m.geometry; q.visible = true;
        u.bent.value = (m as THREE.SkinnedMesh).isSkinnedMesh ? 1 : 0;
        jointsOf(m, u.cur.value); jointsOf(still ? m : mb[j], u.was.value);
        u.vp.value.copy(vp); u.vpWas.value.copy(prevVP); u.view.value.copy(cam.matrixWorldInverse);
      });
    });
    for (let i = n; i < this.pool.length; i++) this.pool[i].visible = false;
    const rt = gl.getRenderTarget(), auto = gl.autoClear, col = gl.getClearColor(new THREE.Color()), al = gl.getClearAlpha(), sh = gl.shadowMap.autoUpdate;
    gl.autoClear = true; gl.shadowMap.autoUpdate = false; gl.setClearColor(0x000000, 0);
    gl.setRenderTarget(this.vel); gl.render(this.scene, cam);
    for (const [mat, src, dst] of [[this.down, this.vel, this.tile], [this.wide, this.tile, this.near]] as const) {
      mat.uniforms.t.value = src.texture; mat.uniforms.px.value.set(1 / src.width, 1 / src.height);
      this.quad.material = mat; gl.setRenderTarget(dst); gl.render(this.quad, this.flat);
    }
    gl.setRenderTarget(rt); gl.autoClear = auto; gl.shadowMap.autoUpdate = sh; gl.setClearColor(col, al);
  }
}

const blurFrag = /* glsl */ `
// one pixel that is not a number must not smear along the blur
vec3 clean(vec3 c) { return vec3(c.r >= 0.0 && c.r <= 60000.0 ? c.r : 0.0, c.g >= 0.0 && c.g <= 60000.0 ? c.g : 0.0, c.b >= 0.0 && c.b <= 60000.0 ? c.b : 0.0); }
uniform mat4 toPrev; uniform float shutter; uniform float mobs; uniform sampler2D vel; uniform sampler2D near;
vec2 cap(vec2 v) { float l = length(v); return l > 0.06 ? v * (0.06 / l) : v; }
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (shutter <= 0.0) { outputColor = inputColor; return; }
  vec4 p = toPrev * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  float z = -getViewZ(depth);
  vec4 m = mobs > 0.5 ? texture2D(vel, uv) : vec4(0.0);
  bool mine = m.a > 0.5 && abs(m.z - z) < 0.12 + 0.03 * z;
  vec2 v = cap((mine ? m.xy : uv - (p.xy / p.w * 0.5 + 0.5)) * shutter);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  // this surface's own movement; what is nearer and does not move with it stays out
  vec3 c = clean(inputColor.rgb);
  if (length(v) > 0.0006) {
    vec3 s = vec3(0.0); float w = 0.0;
    for (int i = 0; i < 13; i++) {
      vec2 q = clamp(uv + v * ((float(i) + j) / 12.0 - 0.5), vec2(0.001), vec2(0.999));
      float zq = -getViewZ(readDepth(q)), k = !mine && zq < z * 0.8 && texture2D(vel, q).a > 0.5 * mobs ? 0.0 : 1.0;
      s += clean(texture2D(inputBuffer, q).rgb) * k; w += k;
    }
    if (w > 0.0) c = s / w;
  }
  // a faster mob passing in front smears over this pixel
  if (mobs > 0.5) {
    vec2 n = cap(texture2D(near, uv).xy * shutter);
    if (length(n) > length(v) * 1.2 + 0.001) {
      vec3 s = vec3(0.0); float w = 0.0;
      for (int i = 0; i < 17; i++) {
        float t = (float(i) + j) / 16.0 - 0.5;
        vec2 q = clamp(uv + n * t, vec2(0.001), vec2(0.999));
        vec4 mq = texture2D(vel, q);
        if (mq.a < 0.5 || mq.z > z + 0.05) continue;
        float zq = -getViewZ(readDepth(q));
        if (abs(mq.z - zq) > 0.12 + 0.03 * zq) continue;
        if (length(cap(mq.xy * shutter)) * 0.55 < length(n * t)) continue;      // it does not reach this far
        if (mine && length(mq.xy - m.xy) * shutter < 0.002) continue;
        s += clean(texture2D(inputBuffer, q).rgb); w += 1.0;
      }
      c = mix(c, w > 0.0 ? s / w : c, w / 17.0);
    }
  }
  outputColor = vec4(c, inputColor.a);
}`;
type Pair = { now: THREE.Object3D | null; was: THREE.Object3D | null };
export class CamBlurEffect extends Effect {
  private mv: MobVelocity | null = null;
  private job: { cam: THREE.PerspectiveCamera; pair: Pair; vp: THREE.Matrix4 } | null = null;
  constructor() {
    super("CamBlurEffect", blurFrag, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([["toPrev", new THREE.Uniform(new THREE.Matrix4())], ["shutter", new THREE.Uniform(0)], ["mobs", new THREE.Uniform(0)], ["vel", new THREE.Uniform(null)], ["near", new THREE.Uniform(null)]]) });
  }
  /** prev = last frame's camera (null = a cut: no blur); shutter = the share of the frame it is open */
  sync(cam: THREE.PerspectiveCamera, prev: Cam | null, shutter: number, pair?: Pair) {
    const u = this.uniforms;
    u.get("shutter")!.value = prev ? shutter : 0; this.job = null; u.get("mobs")!.value = 0;
    if (!prev) return;
    const c = new THREE.PerspectiveCamera(prev.fov, cam.aspect, cam.near, cam.far);
    c.up.set(...(prev.up ?? ([0, 1, 0] as V3))); c.position.set(...prev.pos); c.lookAt(...prev.look);
    if (prev.roll) c.rotateZ((prev.roll * Math.PI) / 180);
    c.updateMatrixWorld(); c.updateProjectionMatrix();
    const vp = c.projectionMatrix.clone().multiply(c.matrixWorldInverse);
    (u.get("toPrev")!.value as THREE.Matrix4).copy(vp).multiply(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
    if (pair?.now && pair.was) this.job = { cam, pair, vp };
  }
  override update(renderer: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget) {
    if (!this.job?.pair.now || !this.job.pair.was) return;
    this.mv ??= new MobVelocity();
    this.mv.render(renderer, this.job.cam, this.job.pair.now, this.job.pair.was, this.job.vp, input.width, input.height);
    const u = this.uniforms;
    u.get("mobs")!.value = 1; u.get("vel")!.value = this.mv.vel.texture; u.get("near")!.value = this.mv.near.texture;
  }
}
/** the mobs of this frame, and a hidden copy of them one frame ago (`pair` gets both groups) */
export const MobFrames: React.FC<{ pair: Pair; children: React.ReactNode }> = ({ pair, children }) => (
  <>
    <group ref={(g) => { pair.now = g; }}>{children}</group>
    <FramesBack n={1}><group name="one frame ago" ref={(g) => { pair.was = g; }} visible={false}>{children}</group></FramesBack>
  </>
);
