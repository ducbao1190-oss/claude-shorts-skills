// An ink line round everything an actor is made of (direction.json `ink`): every mesh of the mob gets a black shell a little
// larger than itself, seen from the inside only, so a line stands round each shape like in a drawn picture. The line keeps
// its width on the picture (`px`, of a frame whose short side is 1080) but never gets thicker than `max` blocks, so a figure
// far away does not turn into a blot. The shells share the skeleton and hide with the piece they belong to.
import * as THREE from "three";

export type InkLine = { /** width in authored px (default 2.6) */ px?: number; color?: string; /** most, in blocks (default 0.02) */ max?: number };
type U = { px: { value: number }; max: { value: number }; col: { value: THREE.Color } };

/** the shell's geometry: every corner gets the sum of the faces that meet there, so a box grows evenly on all sides */
const cache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const shell = (src: THREE.BufferGeometry) => {
  const had = cache.get(src); if (had) return had;
  const g0 = src.index ? src.toNonIndexed() : src, P = g0.getAttribute("position"), N = g0.getAttribute("normal"), n = P.count, sum = new Map<string, THREE.Vector3[]>(), key = (i: number) => `${P.getX(i).toFixed(2)},${P.getY(i).toFixed(2)},${P.getZ(i).toFixed(2)}`;
  for (let i = 0; i < n; i++) { const v = new THREE.Vector3(N.getX(i), N.getY(i), N.getZ(i)), l = sum.get(key(i)) ?? []; if (!l.some((o) => o.dot(v) > 0.98)) l.push(v); sum.set(key(i), l); }
  const hull = new Float32Array(n * 3), order = Array.from({ length: n }, (_, i) => i), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let t = 0; t + 2 < n; t += 3) {
    a.fromBufferAttribute(P, t); b.fromBufferAttribute(P, t + 1).sub(a); c.fromBufferAttribute(P, t + 2).sub(a);
    if (b.cross(c).dot(nn.fromBufferAttribute(N, t)) < 0) { order[t + 1] = t + 2; order[t + 2] = t + 1; }      // its front must look out
  }
  order.forEach((i, k) => { const s = new THREE.Vector3(); for (const v of sum.get(key(i))!) s.add(v); if (s.length() > 1.9) s.setLength(1.9); hull.set([s.x, s.y, s.z], k * 3); });
  const g = new THREE.BufferGeometry();
  for (const [name, at] of Object.entries(g0.attributes) as [string, THREE.BufferAttribute][]) {
    if (name === "normal") continue;
    const A = (at.array as Float32Array).constructor as Float32ArrayConstructor, out = new A(n * at.itemSize);
    order.forEach((i, k) => { for (let j = 0; j < at.itemSize; j++) out[k * at.itemSize + j] = at.array[i * at.itemSize + j]; });
    g.setAttribute(name, new THREE.BufferAttribute(out, at.itemSize));
  }
  g.setAttribute("hull", new THREE.BufferAttribute(hull, 3)); g.setAttribute("normal", new THREE.BufferAttribute(hull.slice(), 3));
  cache.set(src, g); return g;
};
const lineMat = (u: U, map: THREE.Texture | null) => {
  const m = new THREE.MeshBasicMaterial({ side: THREE.BackSide, map, alphaTest: map ? 0.1 : 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.inkPx = u.px; s.uniforms.inkMax = u.max; s.uniforms.inkCol = u.col;
    s.vertexShader = "attribute vec3 hull; uniform float inkPx, inkMax;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      { float d = max(0.05, -(modelViewMatrix * vec4(position, 1.0)).z); transformed += hull * (min(inkMax, inkPx * d / projectionMatrix[1][1]) / max(1e-4, length(modelMatrix[1].xyz))); }`);
    s.fragmentShader = "uniform vec3 inkCol;\n" + s.fragmentShader.replace("#include <alphatest_fragment>", "#include <alphatest_fragment>\n  diffuseColor.rgb = inkCol;");
  };
  m.customProgramCacheKey = () => `ink-line-${!!map}`;
  m.userData.ink = true;
  return m;
};
/** give everything under `root` its line (new pieces get theirs the frame they appear); null = no line */
export const inkLine = (root: THREE.Object3D, ink: InkLine | null | undefined) => {
  let u = root.userData.inkU as U | undefined;
  if (!ink) { if (u) for (const m of root.userData.inkMeshes as THREE.Mesh[]) m.visible = false; return; }
  if (!u) { u = { px: { value: 0 }, max: { value: 0 }, col: { value: new THREE.Color() } }; root.userData.inkU = u; root.userData.inkMeshes = []; }
  u.px.value = (2 * (ink.px ?? 2.6)) / 1080; u.max.value = ink.max ?? 0.02; u.col.value.set(ink.color ?? "#0d0a12");
  const fresh: THREE.Mesh[] = [], all = root.userData.inkMeshes as THREE.Mesh[];
  root.traverse((o) => {
    const m = o as THREE.Mesh, mat = m.material as THREE.Material | undefined;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || m.userData.inkDone || m.userData.inkShell || m.userData.noOutline || m.userData.glowProxy || m.userData.isGlint || !mat || Array.isArray(mat) || mat.transparent || !m.geometry.getAttribute("normal")) return;
    fresh.push(m);
  });
  for (const m of fresh) {
    m.userData.inkDone = true;
    const src = m.material as THREE.MeshLambertMaterial, lm = lineMat(u, src.map && src.alphaTest > 0 ? src.map : null), g = shell(m.geometry);
    let s: THREE.Mesh;
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) { const k = new THREE.SkinnedMesh(g, lm); k.bind((m as THREE.SkinnedMesh).skeleton, new THREE.Matrix4()); s = k; } else s = new THREE.Mesh(g, lm);
    s.userData.inkShell = true; s.userData.noOutline = true; s.frustumCulled = false; s.castShadow = s.receiveShadow = false;
    m.add(s); all.push(s);
  }
  for (const s of all) s.visible = true;
};
