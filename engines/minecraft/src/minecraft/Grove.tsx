// Things for a story about swords and bells (direction.json): `groves` = tall bamboo that sways and falls where it is cut,
// `chains` = iron chains between two points that hang, pull tight and break, `greatBells` = a great bronze bell with seven seals.
// All of them are boxes in flat colours, drawn as instances. Pure functions of the (story) frame. Blocks, degrees; a
// direction of 0 looks to +z, 90 to -x, like a mob's facing.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { keysAt } from "./direction";
import { useMcFrame } from "./mcTime";

type V3 = [number, number, number];
const rnd = (a: number, b = 0) => { const x = Math.sin((a + 1) * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const c01 = (v: number) => Math.max(0, Math.min(1, v)), smooth = (v: number) => { const k = c01(v); return k * k * (3 - 2 * k); };
const RAD = Math.PI / 180;

export type GroveSpec = {
  /** where each stalk stands and how tall it is: [x, z, height, ground y (0)] */ stalks: number[][];
  /** how far the tops swing in the wind, degrees (0.8) */ wind?: number;
  /** stalk `i` is cut at height `cut` (0.7) on frame `f` and falls toward `dir` in `len` frames (26) until it leans `to` degrees (88) */
  falls?: { i: number; f: number; dir: number; len?: number; cut?: number; to?: number; /** where its cut end comes to rest above the ground (0.1) */ rest?: number }[];
  /** a tremble when something hits a stalk: [stalk, frame, degrees] */ hits?: [number, number, number][];
  colors?: string[]; leaf?: string[]; seed?: number;
};
/** how far a cut stalk has fallen, 0..1, with a small bounce where it lands */
export const fallen = (t: number) => (t <= 0 ? 0 : t < 1 ? Math.pow(t, 2.3) : 1 - 0.045 * Math.abs(Math.sin((t - 1) * 9)) * Math.exp(-(t - 1) * 5));

const Grove: React.FC<{ g: GroveSpec; f: number }> = ({ g, f }) => {
  const made = useMemo(() => {
    const seg: { i: number; y: number; h: number; w: number; c: THREE.Color }[] = [], leaf: { i: number; m: THREE.Matrix4; y: number; c: THREE.Color }[] = [];
    const tone = (g.colors ?? ["#5f7f3a", "#6f9142", "#4f7236", "#87994e"]).map((c) => new THREE.Color(c)), green = (g.leaf ?? ["#4a7a30", "#5f9438", "#78a546", "#3c6a2c"]).map((c) => new THREE.Color(c));
    g.stalks.forEach(([, , h], i) => {
      const s = (g.seed ?? 0) + i, c = tone[Math.floor(rnd(s, 1) * tone.length)], w = 0.2 + 0.07 * rnd(s, 2);
      for (let y = 0, k = 0; y < h; k++) {
        const len = Math.min(h - y, 0.62 + 0.3 * rnd(s, 20 + k)), th = w * (1 - 0.55 * (y / h) ** 1.6), sh = 0.86 + 0.22 * rnd(s, 60 + k);
        seg.push({ i, y, h: len - 0.05, w: th, c: c.clone().multiplyScalar(sh) }, { i, y: y + len - 0.06, h: 0.07, w: th * 1.24, c: c.clone().multiplyScalar(0.72) });
        if (y > h * 0.42) for (let q = 0; q < 8; q++) {
          const a = rnd(s, 100 + k * 9 + q) * 2 * Math.PI, L = 0.6 + 0.85 * rnd(s, 140 + k * 9 + q), m = new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, y + len * rnd(s, 180 + k * 9 + q), th / 2)).multiply(new THREE.Matrix4().makeRotationX(0.25 + 0.75 * rnd(s, 220 + k * 9 + q))).multiply(new THREE.Matrix4().makeTranslation(0, 0, L / 2)).multiply(new THREE.Matrix4().makeScale(0.16 + 0.14 * rnd(s, 260 + k * 9 + q), 0.03, L));
          leaf.push({ i, m, y, c: green[Math.floor(rnd(s, 300 + k * 9 + q) * green.length)] });
        }
        y += len;
      }
    });
    const box = new THREE.BoxGeometry(1, 1, 1), make = (n: number) => { const m = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: "#ffffff" }), Math.max(1, n)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    const a = make(seg.length), b = make(leaf.length);
    seg.forEach((s, i) => a.setColorAt(i, s.c)); leaf.forEach((l, i) => b.setColorAt(i, l.c));
    return { seg, leaf, a, b, box };
  }, [g]);
  useEffect(() => () => { made.box.dispose(); (made.a.material as THREE.Material).dispose(); (made.b.material as THREE.Material).dispose(); }, [made]);
  const wind = g.wind ?? 0.8, up = new THREE.Vector3(0, 1, 0);
  // where the standing part and the cut part of every stalk are
  const place = g.stalks.map(([x, z, h, y0 = 0], i) => {
    const s = (g.seed ?? 0) + i, hit = (g.hits ?? []).reduce((v, [k, f0, amp]) => v + (k === i && f >= f0 ? amp * Math.exp(-(f - f0) / 9) * Math.sin((f - f0) * 0.9) : 0), 0);
    const sway = (wind * (0.6 * Math.sin(f * 0.045 + x * 0.3 + z * 0.2) + 0.4 * Math.sin(f * 0.083 + s)) + hit) * RAD, tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(s), 0, Math.sin(s)), sway + (rnd(s, 9) - 0.5) * 0.05);
    const stand = new THREE.Matrix4().compose(new THREE.Vector3(x, y0, z), new THREE.Quaternion().setFromAxisAngle(up, rnd(s, 4) * 6), new THREE.Vector3(1, 1, 1)), whole = new THREE.Matrix4().compose(new THREE.Vector3(x, y0, z), tilt, new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeRotationY(rnd(s, 4) * 6));
    const c = g.falls?.find((q) => q.i === i);
    if (!c || f < c.f) return { cut: 0, low: whole, top: whole, h };
    const cut = c.cut ?? 0.7, k = fallen((f - c.f) / (c.len ?? 26)), a = c.dir * RAD, d = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), ang = (c.to ?? 88) * RAD * k;
    // it slips off its stump, then lies with the cut end near the ground
    const p = new THREE.Vector3(x, y0 + cut + ((c.rest ?? 0.1) - cut) * smooth(k * 1.6 - 0.35), z).addScaledVector(d, 0.35 * smooth(k * 2));
    const top = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3().crossVectors(up, d).normalize(), ang), new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -cut, 0)).multiply(new THREE.Matrix4().makeRotationY(rnd(s, 4) * 6));
    return { cut, low: stand, top, h };
  });
  const M = new THREE.Matrix4();
  made.seg.forEach((s, n) => {
    const p = place[s.i], mid = s.y + s.h / 2, on = p.cut && s.y < p.cut;
    // the piece the cut went through is drawn on the falling part from the cut up; the stump keeps the rest of it
    const y0 = !on && p.cut ? s.y : s.y, h = on ? Math.min(s.h, p.cut - s.y) : s.h;
    M.makeTranslation(0, on ? y0 + h / 2 : mid, 0).multiply(new THREE.Matrix4().makeScale(s.w, h, s.w));
    made.a.setMatrixAt(n, new THREE.Matrix4().multiplyMatrices(on ? p.low : p.top, M));
  });
  made.leaf.forEach((l, n) => made.b.setMatrixAt(n, new THREE.Matrix4().multiplyMatrices(place[l.i].top, l.m)));
  made.a.instanceMatrix.needsUpdate = made.b.instanceMatrix.needsUpdate = true;
  return <><primitive object={made.a} /><primitive object={made.b} /></>;
};

export type ChainSpec = {
  /** its two ends: [frame, x, y, z] keys */ a: number[][]; b: number[][];
  /** how far it hangs through in the middle, blocks: [frame, value] keys */ sag?: [number, number][];
  /** the size of a link (1 = 0.42 long) */ size?: number;
  /** it snaps on `f`, `at` 0..1 along it; the halves fall and swing from their ends; `floor` = the height of the ground they come to lie on; `loose` = an end that lets go too */
  snap?: { f: number; at?: number; floor?: number; loose?: "a" | "b" | "both" };
  /** it shakes: [frame, blocks] keys */ shake?: [number, number][];
  color?: string; /** light in the iron: [frame, 0..1] keys and its colour */ glow?: [number, number][]; glowColor?: string;
  /** seen only between these frames */ f0?: number; f1?: number;
};
/** a link: a frame of four bars standing along y */
const linkGeo = () => mergeGeometries([[-0.115, 0, 0.07, 0.42], [0.115, 0, 0.07, 0.42], [0, 0.185, 0.23, 0.07], [0, -0.185, 0.23, 0.07]].map(([x, y, w, h]) => new THREE.BoxGeometry(w, h, 0.075).translate(x, y, 0)))!;
const PITCH = 0.3;

const Chain: React.FC<{ c: ChainSpec; f: number }> = ({ c, f }) => {
  const size = c.size ?? 1, key3 = (k: number[][], x: number) => new THREE.Vector3(...([1, 2, 3].map((i) => keysAt(k.map((q) => [q[0], q[i]] as [number, number]), x)) as V3));
  const made = useMemo(() => {
    const long = Math.max(...[...c.a, ...c.b].map((q) => key3(c.a, q[0]).distanceTo(key3(c.b, q[0])))), sag = Math.max(0, ...(c.sag ?? []).map((s) => s[1])), n = Math.max(2, Math.round(Math.hypot(long, sag * 1.7) / (PITCH * size)));
    const m = new THREE.InstancedMesh(linkGeo(), new THREE.MeshStandardMaterial({ color: c.color ?? "#5a5f6a", roughness: 0.55, metalness: 0.35, emissive: c.glowColor ?? "#ffb040", emissiveIntensity: 0 }), n);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    return { n, m };
  }, [c]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { made.m.geometry.dispose(); (made.m.material as THREE.Material).dispose(); }, [made]);
  if (f < (c.f0 ?? -1e9) || f > (c.f1 ?? 1e9)) return null;
  const { n, m } = made, A = key3(c.a, f), B = key3(c.b, f), sag = c.sag ? keysAt(c.sag, f) : 0, amp = c.shake ? keysAt(c.shake, f) : 0;
  const side = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3(0, 1, 0)); if (side.length() < 1e-3) side.set(1, 0, 0); side.normalize();
  const at = (u: number) => { const p = A.clone().lerp(B, u); p.y -= sag * 4 * u * (1 - u); if (amp) p.addScaledVector(side, amp * Math.sin(u * 19 - f * 1.7) * Math.sin(Math.PI * u)).y += amp * 0.6 * Math.sin(u * 15 + f * 2.1) * Math.sin(Math.PI * u); return p; };
  let pts = Array.from({ length: n + 1 }, (_, i) => at(i / n));
  const s = c.snap;
  if (s && f >= s.f) {
    const cut = Math.round(n * (s.at ?? 0.5)), t = f - s.f, floor = s.floor ?? -1e9;
    const half = (from: number, to: number, free: boolean) => {
      const step = Math.sign(to - from), P = pts[from].clone(), out = [P.clone()];
      if (free) { P.y = Math.max(floor + 0.04, P.y - 0.012 * t * t); out[0] = P.clone(); }
      for (let i = from, q = 0; i !== to; i += step, q++) {
        const d = pts[i + step].clone().sub(pts[i]), L = d.length(); d.normalize();
        // it goes slack from the broken end on, falls, and swings until it is still
        const left = Math.abs(to - i), k = smooth((t - 0.1 * left) / 13), swing = 0.7 * Math.exp(-t / 26) * Math.sin(t * 0.2 - q * 0.09) * k;
        const down = new THREE.Vector3(d.x * swing, -1, d.z * swing).normalize(); d.lerp(down, k).normalize();
        const next = P.clone().addScaledVector(d, L);
        if (next.y < floor + 0.04) { next.y = floor + 0.04; const w = new THREE.Vector3(pts[i + step].x - pts[i].x, 0, pts[i + step].z - pts[i].z); if (w.length() < 1e-3) w.set(1, 0, 0); w.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.9 * Math.sin(q * 0.55)); const dy = Math.max(0, P.y - next.y); next.copy(P).addScaledVector(w, Math.sqrt(Math.max(0, L * L - dy * dy)) * 0.75); next.y = floor + 0.04; }
        P.copy(next); out.push(P.clone());
      }
      return out;
    };
    const l = half(0, cut, s.loose === "a" || s.loose === "both"), r = half(n, cut, s.loose === "b" || s.loose === "both").reverse();
    pts = [...l, ...r.slice(0)];                                   // one gap more: the link over the break is left out below
    pts = pts.slice(0, n + 2);
    for (let i = 0, j = 0; i < pts.length - 1; i++) { if (i === cut) { continue; } put(m, j++, pts[i], pts[i + 1], size, i); }
  } else for (let i = 0; i < n; i++) put(m, i, pts[i], pts[i + 1], size, i);
  m.instanceMatrix.needsUpdate = true;
  (m.material as THREE.MeshStandardMaterial).emissiveIntensity = c.glow ? 1.6 * keysAt(c.glow, f) : 0;
  return <primitive object={m} />;
};
const put = (m: THREE.InstancedMesh, i: number, a: THREE.Vector3, b: THREE.Vector3, size: number, odd: number) => {
  const d = b.clone().sub(a), L = d.length() || 1e-4, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), odd % 2 ? Math.PI / 2 : 0));
  m.setMatrixAt(i, new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, new THREE.Vector3(size, Math.max(size * 0.7, (L / PITCH) * 0.98), size)));
};

export type BellSpec = {
  /** [frame, x, y, z, rx, ry, rz]: the middle of its rim */ keys: number[][];
  /** how tall, blocks (6) */ size?: number;
  /** how many of the seven seals round it burn: [frame, 0..7] keys (a part of one = it fades) */ seals?: [number, number][]; sealColor?: string;
  /** struck on these frames: it trembles */ rings?: number[];
  /** the whole bell glows: [frame, 0..1] */ glow?: [number, number][];
  color?: string;
};
const PROFILE: [number, number, string][] = [[0, 0.44, "trim"], [0.05, 0.43, "trim"], [0.1, 0.4, ""], [0.2, 0.375, ""], [0.32, 0.36, "band"], [0.37, 0.35, ""], [0.52, 0.34, ""], [0.66, 0.325, "band"], [0.71, 0.31, ""], [0.8, 0.27, ""], [0.86, 0.2, ""], [0.9, 0.11, ""], [0.93, 0.1, ""]];
const paintGeo = (g: THREE.BufferGeometry, c: THREE.Color) => { const n = g.getAttribute("position").count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
const Bell: React.FC<{ b: BellSpec; f: number }> = ({ b, f }) => {
  const made = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [], base = new THREE.Color(b.color ?? "#8a6a34"), N = 14;
    for (let i = 0; i + 1 < PROFILE.length; i++) {
      const [y0, r0, what] = PROFILE[i], [y1, r1] = PROFILE[i + 1], h = y1 - y0, r = (r0 + r1) / 2 + (what === "trim" ? 0.03 : what === "band" ? 0.018 : 0), lean = Math.atan2(r0 - r1, h);
      for (let j = 0; j < N; j++) {
        const a = (j / N) * 2 * Math.PI, w = 2 * (r + 0.012) * Math.tan(Math.PI / N) + 0.03, k = 0.82 + 0.3 * rnd(i * 31 + j), c = what === "trim" ? base.clone().multiplyScalar(1.25 * k) : what === "band" ? base.clone().multiplyScalar(1.5 * k) : base.clone().lerp(new THREE.Color("#4f7a66"), 0.35 * rnd(i, j)).multiplyScalar(k);
        parts.push(paintGeo(new THREE.BoxGeometry(w, Math.hypot(h, r0 - r1) + 0.012, 0.035).rotateX(-lean).translate(0, (y0 + y1) / 2, r).rotateY(a), c));
      }
    }
    // studs in rows under the shoulder, and the loop it hangs from
    for (let j = 0; j < 28; j++) for (let k = 0; k < 2; k++) parts.push(paintGeo(new THREE.BoxGeometry(0.022, 0.022, 0.03).translate(0, 0.735 + 0.035 * k, 0.312 - 0.02 * k).rotateY((j / 28) * 2 * Math.PI), base.clone().multiplyScalar(1.4)));
    for (const x of [-0.07, 0.07]) parts.push(paintGeo(new THREE.BoxGeometry(0.045, 0.12, 0.06).translate(x, 0.98, 0), base));
    parts.push(paintGeo(new THREE.BoxGeometry(0.2, 0.05, 0.07).translate(0, 1.05, 0), base.clone().multiplyScalar(1.3)));
    const body = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45, emissive: b.sealColor ?? "#ffb040", emissiveIntensity: 0, side: THREE.DoubleSide }));
    body.castShadow = body.receiveShadow = true;
    const g = new THREE.Group(); g.add(body);
    const seals = Array.from({ length: 7 }, (_, i) => {
      const s = mergeGeometries([[0, 0.05, 0.05, 0.012], [0, 0.02, 0.075, 0.05], [0, -0.012, 0.1, 0.014], [0, -0.032, 0.022, 0.02]].map(([x, y, w, h]) => new THREE.BoxGeometry(w, h, 0.02).translate(x, y, 0)))!.translate(0, 0.45, 0.36).rotateY((i / 7) * 2 * Math.PI);
      const m = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: "#000000", toneMapped: false })); g.add(m); return m;
    });
    return { g, body, seals };
  }, [b]);
  useEffect(() => () => made.g.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }), [made]);
  const v = [1, 2, 3, 4, 5, 6].map((i) => keysAt(b.keys.map((k) => [k[0], k[i] ?? 0] as [number, number]), f)), n = b.seals ? keysAt(b.seals, f) : 7, S = b.size ?? 6;
  const hum = (b.rings ?? []).reduce((s, r) => s + (f >= r ? Math.exp(-(f - r) / 22) * Math.sin((f - r) * 2.4) : 0), 0);
  made.seals.forEach((m, i) => (m.material as THREE.MeshBasicMaterial).color.set(b.sealColor ?? "#ffb040").multiplyScalar(0.05 + 2.4 * c01(n - i)));
  (made.body.material as THREE.MeshStandardMaterial).emissiveIntensity = b.glow ? 0.9 * keysAt(b.glow, f) : 0;
  return <group position={[v[0] + 0.03 * hum, v[1], v[2]]} rotation={[v[3] * RAD, v[4] * RAD, (v[5] + 0.8 * hum) * RAD, "YXZ"]} scale={S}><primitive object={made.g} /></group>;
};

export const Bells: React.FC<{ groves?: GroveSpec[]; chains?: ChainSpec[]; bells?: BellSpec[] }> = ({ groves, chains, bells }) => {
  const f = useMcFrame();
  return <>{groves?.map((g, i) => <Grove key={`g${i}`} g={g} f={f} />)}{chains?.map((c, i) => <Chain key={`c${i}`} c={c} f={f} />)}{bells?.map((b, i) => <Bell key={`b${i}`} b={b} f={f} />)}</>;
};
