// "vivid": an animated-film finish for a whole shot (direction.ts `style: "vivid"`). One switch sets, per sky preset:
// clear coloured light and fog instead of the night haze, a camera-side key and a back rim so faces read and figures
// part from the background, a sharp shadow map that follows the action, a painted sky (gradient, sun, soft clouds),
// sun shafts, and a motion blur from the camera's own move. Colours and shaders are our own. Pure functions of the frame.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { GRADE_DAY2, type GradeParams } from "../videos/alfatih/grade";
import type { AtmoSpec, CompiledWorld } from "./types";
import type { SkyLook } from "./VoxelWorld";

type V3 = [number, number, number];
type Cam = { pos: V3; look: V3; fov: number };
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
const TABLE: Partial<Record<CompiledWorld["sky"]["preset"], VividLook>> = { day: DAY, sunset: SUNSET, night: NIGHT };
/** the look for a sky preset; null (nether, cave, end) = the shot keeps the normal finish */
export const vividFor = (style: string | undefined, preset: CompiledWorld["sky"]["preset"]): VividLook | null => (style === "vivid" ? TABLE[preset] ?? null : null);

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

/** key and rim, placed against this frame's camera (no shadows: the sun casts those) */
export const VividLights: React.FC<{ v: VividLook; cam: Cam; sun: V3 }> = ({ v, cam, sun }) => {
  const [key, rim, target] = useMemo(() => [new THREE.DirectionalLight(), new THREE.DirectionalLight(), new THREE.Object3D()], []);
  useLayoutEffect(() => {
    const look = new THREE.Vector3(...cam.look), back = new THREE.Vector3(...cam.pos).sub(look).setY(0).normalize();
    const side = new THREE.Vector3(-back.z, 0, back.x);
    target.position.copy(look); key.target = target; rim.target = target;
    // low lights graze the ground and fill the upright faces, so the floor keeps the sun's shadows
    key.position.copy(look).addScaledVector(back, 10).addScaledVector(side, 6).add(new THREE.Vector3(0, 3, 0));
    rim.position.copy(look).addScaledVector(back, -10).addScaledVector(side, -7).add(new THREE.Vector3(0, 5, 0));
    key.color.set(v.key[0]); 
    // a face the sun already lights (camera with its back to the sun) needs little key
    const s = new THREE.Vector3(sun[0], 0, sun[2]).normalize();
    key.intensity = v.key[1] * THREE.MathUtils.lerp(0.2, 1, THREE.MathUtils.smoothstep(-back.dot(s), -0.6, 0.4)); rim.color.set(v.rim[0]); rim.intensity = v.rim[1];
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

// camera motion blur: where each pixel was one frame ago (from depth and last frame's camera), blurred along the way for
// a half-open shutter. What stands at the focus distance is held sharp: a tracking camera moves with its subject.
const blurFrag = /* glsl */ `
uniform mat4 toPrev; uniform float focus; uniform float shutter;
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (shutter <= 0.0) { outputColor = inputColor; return; }
  vec4 p = toPrev * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec2 v = (uv - (p.xy / p.w * 0.5 + 0.5)) * shutter;
  float z = -getViewZ(depth);
  v *= smoothstep(0.12, 0.5, abs(z - focus) / max(focus, 0.5));
  float l = length(v); if (l < 0.0006) { outputColor = inputColor; return; }
  v *= min(1.0, 0.05 / l);
  vec3 s = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 13; i++) {
    vec2 q = clamp(uv + v * (float(i) / 12.0 - 0.5), vec2(0.001), vec2(0.999));
    float zq = -getViewZ(readDepth(q));
    float k = (zq < z * 0.8 && abs(zq - focus) < 0.3 * focus) ? 0.0 : 1.0;   // the sharp subject never smears out
    s += texture2D(inputBuffer, q).rgb * k; w += k;
  }
  outputColor = vec4(w > 0.0 ? s / w : inputColor.rgb, inputColor.a);
}`;
export class CamBlurEffect extends Effect {
  constructor() {
    super("CamBlurEffect", blurFrag, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([["toPrev", new THREE.Uniform(new THREE.Matrix4())], ["focus", new THREE.Uniform(8)], ["shutter", new THREE.Uniform(0)]]) });
  }
  sync(cam: THREE.PerspectiveCamera, prev: Cam | null, focus: number, shutter: number) {
    const u = this.uniforms;
    u.get("shutter")!.value = prev ? shutter : 0; u.get("focus")!.value = focus;
    if (!prev) return;
    const c = new THREE.PerspectiveCamera(prev.fov, cam.aspect, cam.near, cam.far);
    c.up.copy(cam.up); c.position.set(...prev.pos); c.lookAt(...prev.look); c.updateMatrixWorld(); c.updateProjectionMatrix();
    (u.get("toPrev")!.value as THREE.Matrix4).copy(c.projectionMatrix).multiply(c.matrixWorldInverse).multiply(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
  }
}
