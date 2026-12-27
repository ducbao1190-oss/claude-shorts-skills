// The face rig: brows, eyes with moving pupils, lids and a mouth laid over a mob's painted face, driven by
// direction.json `emotion` keys. Built from the skin itself (the eye row, eye whites, pupils, lid and hair colours are
// read off the face pixels), so at "neutral" the overlay matches the painted face exactly and nothing shows.
// Works on any model whose head has the humanoid 8x8x8 head cube at texOffs (0, 0) (player, zombie, skeleton, wither
// skeleton...): the face is skin pixels u 8..16, v 8..16, the cube's front (-z) side in model pixels.
//
// direction.json, per shot:  "emotion": { "hero": [{ "f": 0, "emotion": "determined" },
//                                                  { "f": 40, "emotion": "shocked", "len": 3, "pupils": [0.6, 0] }] }
//   emotion  neutral | angry | determined | shocked | pain | smirk | sad | cry (tears run down) | smile
//   len      frames to blend in from the key before (default 5); k = strength 0..1 (default 1)
//   pupils   [x, y] -1..1: where the pupils sit in the eye (x + = the mob's left, y + = down); default the painted spot
import * as THREE from "three";
import type { MobModel } from "./models";

export const EMOTIONS = ["neutral", "angry", "determined", "shocked", "pain", "smirk", "sad", "cry", "smile"] as const;
export type Emotion = (typeof EMOTIONS)[number];
export type EmotionKey = { f: number; emotion: Emotion; len?: number; k?: number; pupils?: [number, number] };

/** the face this frame; every field is in face pixels or 0..1 and blends linearly between emotions */
export type FaceState = {
  /** brows shown 0..1; raise (+ up, px) per side [mob's right, mob's left]; tilt (+ = inner end down, rad) per side */
  brow: number; browUp: [number, number]; browTilt: [number, number];
  /** upper and lower lid cover 0..1 */
  lidTop: number; lidBot: number;
  /** pupil offset in the eye (-1..1) and size (1 = the painted pixel) */
  pupilX: number; pupilY: number; pupilS: number;
  /** mouth shown 0..1, width / height (px), centre offset [x, y] (px), corner curve (+ = corners up, rad), tilt, teeth 0..1 */
  mouth: number; mouthW: number; mouthH: number; mouthX: number; mouthY: number; curve: number; tilt: number; teeth: number;
  /** tears shown 0..1 */
  tears: number;
};

const N: FaceState = { brow: 0, browUp: [0, 0], browTilt: [0, 0], lidTop: 0, lidBot: 0, pupilX: 0, pupilY: 0, pupilS: 1,
  mouth: 0, mouthW: 2, mouthH: 0.5, mouthX: 0, mouthY: 0, curve: 0, tilt: 0, teeth: 0, tears: 0 };
/** the emotions: what changes from neutral (neutral = the painted face, nothing drawn over it) */
const TABLE: Record<Emotion, Partial<FaceState>> = {
  neutral: {},
  angry: { brow: 1, browUp: [-0.35, -0.35], browTilt: [0.42, 0.42], lidTop: 0.4, mouth: 1, mouthW: 3, mouthH: 0.55, curve: -0.22, teeth: 0.6 },
  determined: { brow: 1, browUp: [-0.15, -0.15], browTilt: [0.2, 0.2], lidTop: 0.25, mouth: 1, mouthW: 2.6, mouthH: 0.45, curve: -0.05 },
  shocked: { brow: 1, browUp: [0.75, 0.75], browTilt: [-0.12, -0.12], pupilS: 0.6, mouth: 1, mouthW: 1.6, mouthH: 1.5, mouthY: 0.2 },
  pain: { brow: 1, browUp: [0.15, 0.15], browTilt: [-0.45, -0.45], lidTop: 0.55, lidBot: 0.3, mouth: 1, mouthW: 3.2, mouthH: 0.9, curve: -0.3, teeth: 1 },
  smirk: { brow: 1, browUp: [0.45, -0.1], browTilt: [-0.1, 0.18], lidTop: 0.15, mouth: 1, mouthW: 2.2, mouthH: 0.45, mouthX: 0.7, curve: 0.1, tilt: -0.28 },
  sad: { brow: 1, browUp: [0.2, 0.2], browTilt: [-0.38, -0.38], lidTop: 0.32, pupilY: 0.5, mouth: 1, mouthW: 2.2, mouthH: 0.42, curve: -0.3 },
  cry: { brow: 1, browUp: [0.25, 0.25], browTilt: [-0.5, -0.5], lidTop: 0.42, lidBot: 0.18, mouth: 1, mouthW: 2.5, mouthH: 0.85, curve: -0.34, tears: 1 },
  smile: { brow: 1, browUp: [0.35, 0.35], browTilt: [-0.08, -0.08], lidBot: 0.2, mouth: 1, mouthW: 2.9, mouthH: 0.5, curve: 0.3 },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: FaceState, b: FaceState, t: number): FaceState => {
  const o = { ...a } as FaceState;
  for (const k of Object.keys(a) as (keyof FaceState)[]) {
    const va = a[k], vb = b[k];
    (o as Record<string, unknown>)[k] = Array.isArray(va) ? [lerp(va[0], (vb as [number, number])[0], t), lerp(va[1], (vb as [number, number])[1], t)] : lerp(va as number, vb as number, t);
  }
  return o;
};
const stateOf = (k: EmotionKey | undefined): FaceState => {
  if (!k) return N;
  const s = mix(N, { ...N, ...(TABLE[k.emotion] ?? {}) }, Math.max(0, Math.min(1, k.k ?? 1)));
  return k.pupils ? { ...s, pupilX: k.pupils[0], pupilY: k.pupils[1] } : s;
};
const smooth = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/** the face at frame f from a mob's emotion keys (null = no keys: the rig stays off) */
export const faceAt = (keys: EmotionKey[] | undefined, f: number): FaceState | null => {
  if (!keys?.length) return null;
  const ks = [...keys].sort((a, b) => a.f - b.f);
  let i = -1;
  for (let j = 0; j < ks.length; j++) if (ks[j].f <= f) i = j;
  if (i < 0) return stateOf(ks[0]);
  const cur = ks[i], t = smooth((f - cur.f) / Math.max(1, cur.len ?? 5));
  return mix(stateOf(ks[i - 1] ?? cur), stateOf(cur), t);
};

// ------------------------------------------------------------------ reading the face off the skin
type RGB = [number, number, number];
type Eye = { x: number; white: RGB; pupil: RGB; pupilAt: number };
export type FaceLayout = { row: number; /** the painted mouth's row (texel v; 14 when none is found) and its texel span (u, face-relative) */ mouthRow: number; mouthSpan: [number, number] | null; eyes: [Eye, Eye]; /** a brow painted in the row over the eyes (per eye): the rig's brow covers it */ painted: [boolean, boolean]; lid: RGB; brow: RGB; mouth: RGB; /** the colour of the painted mouth */ lips: RGB;
  /** model-pixel origin of the face (texel u 8, v 8) and the face plane z */
  ox: number; oy: number; z: number };

const lum = (c: RGB) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const isWhite = (c: RGB, a: number) => a > 128 && Math.min(...c) > 185 && Math.max(...c) - Math.min(...c) < 50;

/** the face layout from a skin texture and the model's head (null: not a humanoid 8x8x8 head, or no readable face) */
export const readFace = (model: MobModel, skin: THREE.Texture): FaceLayout | null => {
  const head = model.parts.find((p) => p.name === model.head);
  const cube = head?.cubes.find((c) => c.uv[0] === 0 && c.uv[1] === 0 && c.s[0] === 8 && c.s[1] === 8 && c.s[2] === 8 && !c.g);
  const img = skin.image as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!cube || !img || !img.width) return null;
  const s = img.width / model.tex[0];
  if (s < 1 || s !== Math.round(s)) return null;
  const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext("2d")!; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  const px = (u: number, v: number): [RGB, number] => { const i = ((v * s) * cv.width + u * s) * 4; return [[d[i], d[i + 1], d[i + 2]], d[i + 3]]; };
  // the eye row: the face row with the most near-white pixels (zombies have none: row 12, the two darkest pairs)
  let row = 12, best = 0;
  for (let v = 9; v < 15; v++) { let n = 0; for (let u = 8; u < 16; u++) { const [c, a] = px(u, v); if (isWhite(c, a)) n++; } if (n > best) { best = n; row = v; } }
  const eye = (u0: number): Eye => {
    const [a] = px(u0, row), [b] = px(u0 + 1, row);
    const aw = isWhite(a, 255), bw = isWhite(b, 255);
    // the pupil is the darker pixel of the pair (or the non-white one)
    const pupilFirst = aw !== bw ? !aw : lum(a) < lum(b);
    return { x: u0 - 8, white: pupilFirst ? b : a, pupil: pupilFirst ? a : b, pupilAt: pupilFirst ? 0 : 1 };
  };
  // eyes: the pair of pixels on each half that differs most from the skin under it (default u 9-10 and 13-14)
  const lidAt = (u: number) => px(u, Math.min(15, row + 1))[0];
  const score = (u: number) => { const l = lidAt(u); return [0, 1].reduce((t, k) => { const [c] = px(u + k, row); return t + Math.abs(c[0] - l[0]) + Math.abs(c[1] - l[1]) + Math.abs(c[2] - l[2]); }, 0); };
  const pick = (lo: number, hi: number, dflt: number) => { let u = dflt, sc = -1; for (let k = lo; k <= hi; k++) { const v = score(k); if (v > sc + 30) { sc = v; u = k; } } return u; };
  const eR = eye(pick(8, 10, 9)), eL = eye(pick(12, 14, 13));
  const lid = lidAt(eR.x + 8);
  // brows: the face's top row (hair) when clearly darker than the skin, else a darkened skin
  const top = [8, 9, 10, 11, 12, 13, 14, 15].map((u) => px(u, 8)[0]);
  const hair: RGB = [0, 1, 2].map((k) => top.reduce((t, c) => t + c[k], 0) / top.length) as RGB;
  const brow: RGB = lum(hair) < lum(lid) * 0.75 ? hair : (lid.map((v) => v * 0.45) as RGB);
  const mouth: RGB = [lid[0] * 0.38 + 30, lid[1] * 0.22, lid[2] * 0.22];
  // the painted mouth: the row below the eyes whose middle texels (u 11, 12) differ most from the skin, so the rig's
  // mouth lands on it and covers it
  let mouthRow = 14, mBest = 60;
  for (let v = row + 2; v <= 15; v++) { const t = [11, 12].reduce((a, u) => { const [c] = px(u, v); return a + Math.abs(c[0] - lid[0]) + Math.abs(c[1] - lid[1]) + Math.abs(c[2] - lid[2]); }, 0); if (t > mBest) { mBest = t; mouthRow = v; } }
  const diff = (u: number) => { const [c] = px(u, mouthRow); return Math.abs(c[0] - lid[0]) + Math.abs(c[1] - lid[1]) + Math.abs(c[2] - lid[2]); };
  const span = [9, 10, 11, 12, 13, 14].filter((u) => diff(u) > 60);
  const mouthSpan: [number, number] | null = span.length ? [span[0] - 8, span[span.length - 1] - 8 + 1] : null;
  const drawn = (e: Eye) => row > 9 && [0, 1].every((k) => lum(px(e.x + 8 + k, row - 1)[0]) < lum(lid) * 0.75);
  return { row, painted: [drawn(eR), drawn(eL)], mouthRow, mouthSpan, eyes: [eR, eL], lid, brow, mouth, lips: mouthSpan ? px(11, mouthRow)[0] : mouth, ox: cube.o[0], oy: cube.o[1], z: cube.o[2] };
};

// ------------------------------------------------------------------ the overlay meshes (in the head part's space)
const color = (c: RGB) => new THREE.Color(c[0] / 255, c[1] / 255, c[2] / 255).convertSRGBToLinear();
const mat = (c: RGB | string, up = 2) => {
  const m = new THREE.MeshLambertMaterial({ color: typeof c === "string" ? new THREE.Color(c) : color(c), polygonOffset: true, polygonOffsetFactor: -up, polygonOffsetUnits: -up });
  return m;
};
const tearMat = () => new THREE.MeshBasicMaterial({ color: "#8fd4ff", polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const quad = new THREE.PlaneGeometry(1, 1);
const box = new THREE.BoxGeometry(1, 1, 1);

export type FaceRig = { g: THREE.Group; layout: FaceLayout; parts: Record<string, THREE.Mesh> };

/** build the overlay into the head part (once per mob; the face plane faces -z in model pixels, y down) */
export const buildFaceRig = (head: THREE.Object3D, layout: FaceLayout): FaceRig => {
  const g = new THREE.Group();
  g.name = "face_rig";
  const parts: Record<string, THREE.Mesh> = {};
  const add = (name: string, geo: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.name = name; mesh.castShadow = false; mesh.receiveShadow = true;
    // the plane's front faces -z (the face's outside): PlaneGeometry faces +z, so turn it round
    // (order ZYX: the z turn is applied in the head's own frame, so it is not mirrored by the half turn about y)
    if (geo === quad) { mesh.rotation.order = "ZYX"; mesh.rotation.y = Math.PI; }
    mesh.userData.noOutline = true;
    g.add(mesh); parts[name] = mesh;
    return mesh;
  };
  layout.eyes.forEach((e, i) => {
    add(`lid${i}`, quad, mat(layout.lid, 1));
    add(`white${i}`, quad, mat(e.white));
    add(`pupil${i}`, quad, mat(e.pupil, 5));
    add(`lash${i}`, quad, mat(layout.lid.map((v) => v * 0.42) as RGB));
    add(`browCover${i}`, quad, mat(layout.lid));
    add(`brow${i}`, box, mat(layout.brow));
    for (const k of [0, 1, 2]) add(`tear${i}${k}`, quad, tearMat());
  });
  // a skin-coloured patch over the painted mouth while the rig's mouth shows
  add("mouthCover", quad, mat(layout.lid));
  add("mouthL", quad, mat(layout.mouth));
  add("mouthR", quad, mat(layout.mouth));
  add("teeth", quad, mat("#ece8de"));
  head.add(g);
  return { g, layout, parts };
};

/** the width of the skin patch over a painted brow (0 = nothing is painted there) */
const layoutCover = (L: FaceLayout, i: number) => (L.painted[i] ? 2.1 : 0);

/** pose the overlay for a face state; `blink` 0..1 (the blink act) closes the lids on top of the emotion; `frame` runs the tears */
export const syncFaceRig = (rig: FaceRig, st: FaceState | null, blink: number, frame = 0) => {
  const { layout: L, parts: P } = rig;
  const on = !!st || blink > 0;
  rig.g.visible = on;
  if (!on) return;
  const s = st ?? N;
  const fx = (u: number) => L.ox + u;              // face texel column -> model x (texel u 8 = the cube's x0)
  const fy = (v: number) => L.oy + v;              // face texel row -> model y (y down)
  const z0 = L.z;                                  // the face plane (front side)
  const place = (m: THREE.Mesh, x: number, y: number, w: number, h: number, dz: number, rot = 0) => {
    m.visible = w > 0.01 && h > 0.01;
    m.position.set(x, y, z0 - dz); m.scale.set(Math.max(w, 1e-3), Math.max(h, 1e-3), 1); m.rotation.z = rot;
  };
  const ey = fy(L.row - 8) + 0.5;                  // the eye row's centre
  const lidT = Math.min(1, Math.max(s.lidTop, blink)), lidB = Math.min(1 - lidT, s.lidBot * (1 - blink));
  L.eyes.forEach((e, i) => {
    const x0 = fx(e.x);                            // the eye's left texel edge (2 texels wide)
    // skin over the whole painted eye, and on it the open part only: with lids as sheets before the eye, thin lines of
    // white and pupil stood out at their edges when the face was seen at a slant
    const up = ey - 0.5 + lidT, down = ey + 0.5 - lidB;
    place(P[`lid${i}`], x0 + 1, ey, 2.12, 1.12, 0.012);
    place(P[`white${i}`], x0 + 1, (up + down) / 2, 2, down - up, 0.02);
    // the pupil: its painted texel, slid along the eye by pupilX (clamped inside the white), nudged by pupilY
    const pw = s.pupilS, rest = x0 + e.pupilAt + 0.5;
    const span = (2 - pw) / 2, cx = x0 + 1;
    const px = Math.max(cx - span, Math.min(cx + span, rest + s.pupilX * 2 * span));
    const py = ey + s.pupilY * 0.25, ph = Math.min(1, pw) / 2, p0 = Math.max(up, py - ph), p1 = Math.min(down, py + ph);
    place(P[`pupil${i}`], px, (p0 + p1) / 2, pw, p1 - p0, 0.02);
    // shut: the lashes draw a line where the lids meet (a closed eye is not bare skin)
    place(P[`lash${i}`], x0 + 1, ey + 0.5 - lidB - 0.13, 1.8, 0.26 * Math.max(0, Math.min(1, (lidT + lidB - 0.8) / 0.2)), 0.03);
    // tears: a wet line under the eye and two drops that run down the cheek, one after the other
    const cheek = L.oy + 8 - (ey + 0.5), tx = x0 + (i === 0 ? 0.6 : 1.4);
    place(P[`tear${i}0`], x0 + 1, ey + 0.56, 1.7 * s.tears, 0.2, 0.045);
    for (const k of [1, 2]) {
      const u = ((frame / 34 + 0.5 * k + 0.23 * i) % 1 + 1) % 1, fall = u * u, h = 0.5 + 0.9 * u * (1 - u);
      place(P[`tear${i}${k}`], tx + (k - 1.5) * 0.3, ey + 0.6 + (cheek - 0.6) * fall, 0.36 * s.tears * Math.min(1, (1 - u) * 6), h * s.tears, 0.05);
    }
    // brows: a thin raised block over the eye; tilt about the eye centre (+ = the inner end down)
    const b = P[`brow${i}`], inner = i === 0 ? 1 : -1;   // eye 0 = the mob's right (model -x); its inner end is +x
    const k = s.brow;
    place(P[`browCover${i}`], x0 + 1, ey - 1, k > 0.02 ? layoutCover(L, i) : 0, 1.0, 0.012);
    b.visible = k > 0.02;
    b.position.set(x0 + 1, ey - 1.35 - s.browUp[i], z0 - 0.15 * k);
    b.scale.set(2.3, 0.62 * k, 0.3 * k);
    b.rotation.set(0, 0, inner * s.browTilt[i]);
  });
  // the mouth: two halves meeting in the middle, each turned by the corner curve (+ = corners up), plus a tilt
  // (model space is y down: a half's far end goes to side * (cos a, sin a), so a negative angle lifts the + side)
  // it grows out of the painted mouth (its size, place and colour), so nothing pops or stands double while it comes and goes
  const ms = L.mouthSpan, m = s.mouth, from = (a: number, b: number) => a + (b - a) * m;
  const hw = m < 0.02 ? 0 : ms ? from(Math.min(3, ms[1] - ms[0]), s.mouthW) / 2 : (s.mouthW * m) / 2, mh = ms ? from(1, s.mouthH) : s.mouthH * m;
  const mx = ms ? from(fx((ms[0] + ms[1]) / 2), fx(4) + s.mouthX) : fx(4) + s.mouthX, curve = s.curve * m, tilt = s.tilt * m;
  for (const n of ["mouthL", "mouthR"]) (P[n].material as THREE.MeshLambertMaterial).color.copy(color(L.lips)).lerp(color(L.mouth), Math.min(1, m * 1.4));
  // a beard on the chin's last row reads as the painted mouth: an open mouth there would hang below the face, so it moves up
  const low = Math.max(0, ...[-1, 1].map((d) => d * hw * Math.sin(-d * curve + tilt))) + mh / 2;
  const my = Math.min(fy(L.mouthRow - 8) + 0.5 + s.mouthY * (ms ? m : 1), fy(8) - 0.2 - low);
  for (const [name, side] of [["mouthR", -1], ["mouthL", 1]] as const) {
    const a = -side * curve + tilt;
    place(P[name], mx + side * (hw / 2) * Math.cos(a), my + side * (hw / 2) * Math.sin(a), hw && hw + 0.12 * m, mh, 0.03, a);
  }
  if (ms) place(P.mouthCover, fx(ms[0]) + (ms[1] - ms[0]) / 2, fy(L.mouthRow - 8) + 0.5, m < 0.02 ? 0 : ms[1] - ms[0] + 0.1, 1.1, 0.015);
  else P.mouthCover.visible = false;
  place(P.teeth, mx, my - mh * 0.3, s.mouthW * m * 0.7, mh * 0.35 * s.teeth * m, 0.05, tilt);
};
