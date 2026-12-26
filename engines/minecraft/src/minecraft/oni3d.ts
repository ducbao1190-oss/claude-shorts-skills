// The oni of Hollow.tsx: the parts of a demon in the great armour of an old samurai lord. A wide helmet with a pair of sweeping
// horns, a neck guard of flaring rows, a snarling lacquered face, big hanging shoulder boards, a laced skirt over wide trousers,
// long white hair, a torn cloak. Two arms of flesh and armour, and behind them two more of black glass with fire in it. Four long
// black swords with a red-hot edge. Units: blocks, +z = ahead, its right side at -x; Hollow.tsx sets every joint.
import * as THREE from "three";
import type { HBox, OniMat } from "./Hollow";

type V3 = [number, number, number];
type Def = { name: string; parent: string | null; at?: V3; boxes: HBox[] };
const INK = "#121015", IRON = "#1e1b22", RED = "#76090f", WINE = "#3a070c", GOLD = "#8a5a1e", BONE = "#d9d2c4", TOOTH = "#fff3d6", HAIR = "#e4dfd4", HAIR2 = "#b3aca2", FACE = "#8c1015", PIT = "#050203", BEARD = "#c9c6c0", CHAIN = "#5c5a60";
const B = (m: OniMat) => (c: V3, s: V3, col: string, o: Partial<HBox> = {}): HBox => ({ m, c, s, col, ...o });
const M = B("metal"), C = B("cloth");
const two = (f: (k: 1 | -1) => HBox[]): HBox[] => [...f(1), ...f(-1)];
/** turned to face the way a, then tipped by t (less than 0: its foot swings out), as the angles a box takes */
const face = (a: number, t: number, roll = 0): V3 => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(t, a, roll, "YXZ"))); return [e.x, e.y, e.z]; };
/** runs to a point: a tooth, a lock of hair */
const point = (c: V3, s: V3, col: string, r: V3, up = false, make = M): HBox => make(c, s, col, { r, [up ? "T" : "t"]: [0.05, 0.25] });
const octagon = (y: number, r: number, h: number, col: string, z = 0): HBox[] => [0, Math.PI / 4].map((a) => M([0, y, z], [r * 1.66, h, r * 1.66], col, { r: [0, a, 0] }));
/** a board of laced rows: each a dark lame with a gold lip, red cord showing under it. Hangs from y = 0 down, front at +z */
const board = (n: number, w: number, h: number, flare = 0): HBox[] => Array.from({ length: n }, (_, i): HBox[] => { const y = -(i + 0.5) * h, ww = w * (1 + flare * i), last = i === n - 1; return [M([0, y + h * 0.16, 0.012 * i], [ww, h * 0.6, 0.055], last ? RED : i % 2 ? IRON : INK), M([0, y - h * 0.16, 0.012 * i + 0.006], [ww * 1.01, h * 0.1, 0.06], GOLD), C([0, y - h * 0.34, 0.012 * i - 0.004], [ww * 0.97, h * 0.32, 0.04], RED)]; }).flat();

/** a long sword along +z, the fist at 0: a black blade that bends up toward its back, its edge red hot */
const sword = (len: number): HBox[] => {
  const out: HBox[] = [C([0, 0, -0.1], [0.075, 0.1, 0.62], WINE), ...[-0.34, -0.22, -0.1, 0.02, 0.14].map((z) => M([0, 0, z], [0.085, 0.108, 0.035], INK, { r: [0.5, 0, 0] })), M([0, 0, -0.43], [0.1, 0.13, 0.06], GOLD), M([0, 0, 0.23], [0.26, 0.26, 0.035], GOLD), M([0, 0, 0.23], [0.26, 0.26, 0.035], GOLD, { r: [0, 0, Math.PI / 4] }), M([0, 0, 0.27], [0.08, 0.17, 0.06], GOLD)];
  const n = 12, h = len / n, bend = 0.3;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, a = -bend * u, y = len * bend * u * u * 0.5, z = 0.28 + len * u, w = 0.15 * (1 - 0.18 * u), last = i === n - 1;
    if (last) { const H = 1.25 * h, zz = z - h * 0.58 + H / 2, yy = y + (H / 2 - h * 0.5) * a * -1, w0 = w * 1.0; out.push(M([0, yy + w0 * 0.14, zz], [0.045, w0 * 0.72, H], INK, { r: [a, 0, 0], tz: [0.35, 0.05] }), { m: "blade", c: [0, yy - w0 * 0.32 + w0 * 0.34, zz], s: [0.024, w0 * 0.24, Math.hypot(H, w0 * 0.68)], r: [a - Math.atan((0.68 * w0) / H), 0, 0], tz: [0.3, 0.5] }); continue; }
    out.push(M([0, y + w * 0.14, z], [0.045, w * 0.72, h * 1.04], INK, { r: [a, 0, 0] }), M([0, y + w * 0.5, z], [0.055, w * 0.1, h * 1.04], IRON, { r: [a, 0, 0] }), { m: "blade", c: [0, y - w * 0.32, z], s: [0.024, w * 0.24, h * 1.04], r: [a, 0, 0] });
  }
  return out;
};

export const oni = (): Def[] => {
  const defs: Def[] = [], add = (name: string, parent: string | null, at: V3, boxes: HBox[]) => { defs.push({ name, parent, at, boxes }); };
  // ---------------------------------------------------------------- body
  add("pelvis", null, [0, 0, 0], [C([0, -0.02, 0], [0.74, 0.34, 0.5], INK), C([0, 0.17, 0], [0.82, 0.16, 0.58], RED), M([0, 0.17, 0.3], [0.24, 0.22, 0.06], GOLD), M([0, 0.17, 0.335], [0.13, 0.12, 0.04], INK, { r: [0, 0, Math.PI / 4] }), ...two((k) => [C([k * 0.1, -0.16, 0.34], [0.1, 0.46, 0.04], RED, { r: [-0.12, 0, k * 0.16], t: [1.25, 1] })])]);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * Math.PI, front = Math.cos(a); add(`skirt${i}`, "pelvis", [Math.sin(a) * 0.38, 0.08, front * 0.27], board(5, 0.29, 0.15, 0.06)); }
  add("waist", "pelvis", [0, 0.18, 0], [C([0, 0.14, 0], [0.76, 0.4, 0.5], INK), ...[0, 1].flatMap((i) => [M([0, 0.08 + i * 0.16, 0.0], [0.84 + 0.04 * i, 0.1, 0.6], i ? INK : IRON), M([0, 0.02 + i * 0.16, 0.0], [0.855 + 0.04 * i, 0.022, 0.615], GOLD), C([0, 0.15 + i * 0.16, 0], [0.82 + 0.04 * i, 0.06, 0.585], RED)])]);
  add("chest", "waist", [0, 0.36, 0], [
    M([0, 0.36, 0], [1.16, 0.7, 0.66], INK, { t: [0.72, 0.9], T: [0.92, 0.78] }), ...two((k) => [...[0, 1, 2, 3].flatMap((i) => [M([k * (0.225 + 0.012 * i), 0.17 + 0.13 * i, 0.31 + 0.012 * i], [0.4 + 0.035 * i, 0.1, 0.13], i % 2 ? IRON : INK, { r: [-0.06, k * 0.2, 0] }), C([k * (0.225 + 0.012 * i), 0.235 + 0.13 * i, 0.3 + 0.012 * i], [0.39 + 0.035 * i, 0.034, 0.12], RED, { r: [-0.06, k * 0.2, 0] })]), M([k * 0.24, 0.62, 0.262], [0.42, 0.045, 0.14], GOLD, { r: [-0.06, k * 0.2, 0] }), M([k * 0.235, 0.1, 0.31], [0.4, 0.045, 0.13], GOLD, { r: [-0.06, k * 0.2, 0] }), C([k * 0.36, 0.7, 0.02], [0.2, 0.13, 0.6], RED), M([k * 0.36, 0.76, 0.02], [0.22, 0.05, 0.62], INK)]),
    // the wound the seal left: a crack down the breastplate with fire in it
    ...([[0.0, 0.62, 0.05, 0.5], [0.05, 0.5, -0.05, 0.4], [-0.05, 0.4, 0.04, 0.27], [0.04, 0.27, -0.01, 0.12], [-0.05, 0.4, -0.17, 0.33], [0.05, 0.5, 0.16, 0.44], [0.04, 0.27, 0.13, 0.19]] as const).map(([x0, y0, x1, y1]): HBox => ({ m: "glow", c: [(x0 + x1) / 2, (y0 + y1) / 2, 0.4 - 0.2 * Math.abs(x0 + x1) / 2], s: [0.024, Math.hypot(x1 - x0, y1 - y0) + 0.02, 0.03], r: [0, 0, -Math.atan2(x1 - x0, y1 - y0)] })),
    C([0, 0.36, -0.34], [0.86, 0.7, 0.06], WINE), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => M([i * 0.12, 0.76 - 0.024 * (9 - i * i), 0.4 + 0.006 * (9 - i * i)], [0.11, 0.11, 0.11], i ? "#2a1210" : GOLD, { r: [0.4, i, 0.3] })),
  ]);
  // ---------------------------------------------------------------- head
  const shell: HBox[] = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) { const a = (80 + (200 * j) / 8) * (Math.PI / 180), R = 0.37 + 0.085 * i, y = 0.17 - 0.095 * i, q = (c: number, w: number): V3 => [Math.sin(a) * (R + c), y + w, Math.cos(a) * (R + c) - 0.02], s = 0.3 + 0.062 * i, r: V3 = face(a, -0.62); shell.push(M(q(0, 0), [s, 0.1, 0.035], i === 3 ? RED : i % 2 ? IRON : INK, { r }), M(q(0.03, -0.045), [s * 1.01, 0.018, 0.045], GOLD, { r })); }
  const horn = (k: 1 | -1): HBox[] => { const out: HBox[] = [M([k * 0.22, 0.4, 0.24], [0.2, 0.09, 0.18], GOLD, { r: [0, 0, -k * 1.1] })]; let x = k * 0.21, y = 0.38, a = 1.22; const n = 15; for (let i = 0; i < n; i++) { const u = i / (n - 1), L = 0.105, q = 0.19 * (1 - Math.pow(u, 1.5) * 0.86), z = 0.24 + 0.16 * Math.sin(u * 2.6), tip = i === n - 1, nx = 1 - (Math.pow((i + 1) / (n - 1), 1.5) * 0.86); out.push(M([x + k * Math.sin(a) * L / 2, y + Math.cos(a) * L / 2, z], [q, L * (tip ? 2.6 : 1.3), q * 0.85], u > 0.72 ? ["#4a3a30", "#7d6a52", "#b09a76", "#d8c7a0"][Math.min(3, Math.floor((u - 0.72) / 0.07))] : i % 2 ? "#1b1315" : "#0e0b0d", { r: [0, 0, -k * a], T: tip ? [0.04, 0.04] : [Math.max(0.6, nx / (1 - Math.pow(u, 1.5) * 0.86)), 0.95] })); x += k * Math.sin(a) * L; y += Math.cos(a) * L; a -= i < 3 ? 0 : 0.03 + 0.11 * u; } return out; };
  add("neck", "chest", [0, 0.68, 0.04], [C([0, 0.08, 0], [0.34, 0.3, 0.34], INK)]);
  add("head", "neck", [0, 0.24, 0.05], [
    M([0, 0.02, -0.02], [0.44, 0.46, 0.4], "#120c0f"),
    // the helmet
    ...octagon(0.27, 0.335, 0.11, INK), ...octagon(0.36, 0.315, 0.09, IRON), ...octagon(0.435, 0.27, 0.08, INK), ...octagon(0.495, 0.2, 0.06, IRON), ...octagon(0.535, 0.1, 0.05, GOLD), M([0, 0.575, 0], [0.07, 0.07, 0.07], GOLD, { r: [0, 0.78, 0] }),
    ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => { const a = (i / 8) * 2 * Math.PI + Math.PI / 8; return [M([Math.sin(a) * 0.3, 0.35, Math.cos(a) * 0.3], [0.026, 0.22, 0.03], GOLD, { r: face(a, -0.24) }), M([Math.sin(a) * 0.2, 0.487, Math.cos(a) * 0.2], [0.026, 0.15, 0.03], GOLD, { r: face(a, -0.95) })]; }),
    M([0, 0.262, 0.35], [0.54, 0.04, 0.17], INK, { r: [0.12, 0, 0] }), ...two((k) => [M([k * 0.27, 0.25, 0.27], [0.2, 0.04, 0.2], INK, { r: [0.12, k * 0.6, -k * 0.1] }), M([k * 0.145, 0.255, 0.435], [0.3, 0.024, 0.024], GOLD, { r: [0.12, k * 0.12, -k * 0.05] })]),
    M([0, 0.35, 0.33], [0.12, 0.2, 0.05], GOLD, { t: [0.6, 1], T: [0.2, 1] }), M([0, 0.33, 0.365], [0.06, 0.09, 0.03], RED, { r: [0, 0, 0.78] }), ...shell,
    ...two((k) => [M([k * 0.41, 0.13, 0.2], [0.2, 0.22, 0.04], RED, { r: face(k * 0.95, -0.2, k * 0.25), T: [1.15, 1] }), M([k * 0.435, 0.13, 0.222], [0.1, 0.1, 0.03], GOLD, { r: face(k * 0.95, -0.2, 0.78) }), ...horn(k)]),
    // the face, red lacquer: brows like blades, eyes deep under them, a broad nose, the lip drawn up from the fangs
    M([0, -0.12, 0.17], [0.3, 0.24, 0.05], PIT), ...[-3, -2, -1, 0, 1, 2, 3].map((i): HBox => ({ m: "inner", c: [i * 0.03, -0.15 + 0.012 * (i % 2), 0.2], s: [0.034, 0.13 - 0.018 * Math.abs(i), 0.02], r: [0, 0, -i * 0.07], T: [0.05, 0.4], t: [0.7, 1] })),
    M([0, 0.06, 0.24], [0.075, 0.15, 0.09], FACE, { t: [1.45, 1.25] }), M([0, 0.0, 0.272], [0.11, 0.055, 0.09], FACE, { T: [0.7, 0.7] }),
    ...two((k) => [
      M([k * 0.115, 0.075, 0.19], [0.2, 0.12, 0.06], PIT, { r: [0, 0, k * 0.3] }), { m: "lamp", c: [k * 0.128, 0.08, 0.232], s: [0.13, 0.044, 0.016], r: [0, 0, k * 0.42], T: [0.6, 1] }, M([k * 0.125, 0.079, 0.243], [0.016, 0.044, 0.008], PIT), M([k * 0.13, 0.155, 0.245], [0.25, 0.08, 0.1], FACE, { r: [0.3, 0, k * 0.48] }), M([k * 0.135, 0.175, 0.29], [0.24, 0.035, 0.05], "#0d0a0c", { r: [0.3, 0, k * 0.52] }), M([0, 0.16, 0.265], [0.05, 0.1, 0.05], WINE),
      M([k * 0.19, 0.0, 0.17], [0.11, 0.17, 0.18], FACE, { r: [0.1, k * 0.5, k * 0.36], t: [0.5, 0.6], T: [0.85, 0.65] }), M([k * 0.165, -0.08, 0.215], [0.04, 0.22, 0.07], WINE, { r: [0, 0, k * 0.34] }), M([k * 0.062, -0.008, 0.262], [0.062, 0.066, 0.08], FACE, { r: [0, 0, -k * 0.3] }), M([k * 0.057, -0.026, 0.302], [0.032, 0.024, 0.012], PIT), ...[0, 1].map((i) => M([k * 0.055, 0.05 + i * 0.04, 0.275 - 0.012 * i], [0.08, 0.014, 0.02], WINE, { r: [0, 0, -k * 0.5] })),
      M([k * 0.045, -0.065, 0.24], [0.11, 0.036, 0.08], WINE, { r: [0, 0, k * 0.32] }), M([k * 0.13, -0.08, 0.22], [0.12, 0.036, 0.09], WINE, { r: [0, k * 0.3, -k * 0.55] }),
      ...([[0.02, 0.055], [0.055, 0.07], [0.13, 0.065]] as const).map(([x, L]) => point([k * x, -0.075 - L / 2, 0.222 - x * 0.25], [0.036, L, 0.032], TOOTH, [0, 0, 0])), point([k * 0.092, -0.145, 0.235], [0.048, 0.18, 0.048], TOOTH, [-0.1, 0, k * 0.06]),
      // a white moustache that sweeps out and down
      point([k * 0.12, -0.07, 0.275], [0.05, 0.2, 0.045], HAIR, [0, 0, k * 1.15], false, C), point([k * 0.25, -0.17, 0.25], [0.055, 0.3, 0.05], HAIR, [0.05, 0, k * 0.4], false, C), M([k * 0.235, -0.03, 0.03], [0.05, 0.4, 0.3], INK),
    ])]);
  add("jaw", "head", [0, -0.11, 0.02], [M([0, -0.11, 0.2], [0.25, 0.05, 0.09], WINE), M([0, -0.17, 0.16], [0.26, 0.11, 0.17], RED, { t: [0.5, 0.7] }), M([0, -0.085, 0.1], [0.22, 0.03, 0.15], PIT), ...two((k) => [M([k * 0.15, -0.07, 0.09], [0.05, 0.13, 0.24], RED, { r: [0.25, 0, 0] }), ...([[0.02, 0.05], [0.056, 0.055]] as const).map(([x, L]) => point([k * x, -0.085 + L / 2, 0.217 - x * 0.25], [0.036, L, 0.032], TOOTH, [0, 0, 0], true)), point([k * 0.108, -0.02, 0.222], [0.05, 0.19, 0.05], TOOTH, [0.1, 0, -k * 0.16], true)]),
    ...[-2, -1, 0, 1, 2].map((i) => point([i * 0.05, -0.2 - (0.5 - 0.07 * Math.abs(i)) / 2, 0.17 + 0.02 * (i % 2)], [0.085, 0.5 - 0.07 * Math.abs(i), 0.06], i % 2 ? HAIR2 : HAIR, [-0.16, 0, i * 0.1], false, C))]);
  // the old man's face over it, a pale mask: closed smiling eyes, a smile, his beard. It breaks; one shard stays
  for (const [n, k] of [["face_r", -1], ["face_l", 1]] as const) add(n, "head", [k * 0.15, 0, 0], [
    M([-k * 0.03, 0.06, 0.32], [0.24, 0.3, 0.05], BONE, { ax: -k }), M([-k * 0.03, -0.17, 0.32], [0.24, 0.18, 0.05], BONE, { ax: -k, t: [0.6, 0.9] }), M([k * 0.075, -0.02, 0.25], [0.04, 0.4, 0.16], BONE), M([-k * 0.055, 0.15, 0.35], [0.13, 0.03, 0.03], BEARD, { r: [0, 0, k * 0.25] }), M([-k * 0.132, 0.02, 0.355], [0.035, 0.12, 0.05], "#c7bfaf"),
    ...[-0.038, 0, 0.038].map((x, i) => M([-k * 0.05 + x, 0.07 + (i === 1 ? 0.02 : 0), 0.348], [0.046, 0.022, 0.02], PIT, { r: [0, 0, i === 1 ? 0 : i ? -0.45 : 0.45] })), M([-k * 0.1, -0.15, 0.348], [0.085, 0.018, 0.02], PIT, { r: [0, 0, k * 0.12] }), M([-k * 0.042, -0.132, 0.348], [0.055, 0.018, 0.02], PIT, { r: [0, 0, k * 0.6] }), M([-k * 0.095, -0.095, 0.35], [0.11, 0.032, 0.03], BEARD, { r: [0, 0, k * 0.2] }), C([-k * 0.09, -0.35, 0.43], [0.12, 0.27, 0.06], BEARD, { r: [-0.62, 0, 0], ax: -k, t: [0.6, 0.7] }), C([-k * 0.114, -0.55, 0.535], [0.072, 0.24, 0.045], BEARD, { r: [-0.2, 0, 0], ax: -k, t: [0.1, 0.4] })]);
  add("shard", "head", [0, 0, 0], [M([-0.135, 0.09, 0.318], [0.22, 0.2, 0.045], BONE, { r: [0, -0.14, 0.05], t: [0.9, 1] }), M([-0.17, -0.065, 0.305], [0.145, 0.15, 0.045], BONE, { r: [0, -0.14, -0.12], t: [0.3, 1] }), M([-0.235, 0.08, 0.25], [0.04, 0.22, 0.12], BONE, { t: [1, 0.4] }), M([-0.13, 0.12, 0.35], [0.13, 0.03, 0.025], BEARD, { r: [0, -0.14, -0.25] }), ...[-0.038, 0, 0.038].map((x, i) => M([-0.135 + x, 0.042 + (i === 1 ? 0.02 : 0), 0.345 + x * 0.14], [0.046, 0.02, 0.02], PIT, { r: [0, -0.14, i === 1 ? 0 : i ? -0.45 : 0.45] })), { m: "glow", c: [-0.06, 0.14, 0.35], s: [0.009, 0.08, 0.012], r: [0, -0.14, -0.7] }, { m: "glow", c: [-0.19, -0.05, 0.325], s: [0.009, 0.09, 0.012], r: [0, -0.14, 0.6] }]);
  // a white mane from the rim of the helmet: it lies over the neck guard and the shoulder boards, long down the back
  for (let i = 0; i < 21; i++) { const u = (i - 10) / 10, a = Math.PI + u * 1.9, side = Math.abs(u), L = (0.4 - 0.17 * side * side) * (0.85 + 0.3 * ((i * 7) % 5) / 4), R = 0.4 + 0.03 * (i % 2); for (let j = 0; j < 4; j++) add(`hair${i}_${j}`, j ? `hair${i}_${j - 1}` : "head", j ? [0, -L * 0.95, 0] : [Math.sin(a) * R, 0.24, Math.cos(a) * R - 0.02], [C([0, -L / 2, 0], [0.15, L, 0.05], (i * 3 + j) % 4 === 1 ? HAIR2 : HAIR, { t: j === 3 ? [0.06, 0.4] : [0.86, 1], T: [1 - 0.14 * j, 1] })]); }
  // the torn cloak: six strips of four pieces
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const w = 0.27 - (j === 3 ? 0.03 : 0), L = 0.46 + 0.06 * ((i * 7) % 3); add(`cloak${i}_${j}`, j ? `cloak${i}_${j - 1}` : "chest", j ? [0, -L * 0.96, 0] : [(i - 2.5) * 0.2, 0.7, -0.4], [C([0, -L / 2, 0], [w, L, 0.035], i % 2 ? WINE : "#3a080d", { ...(j === 3 ? { t: [i % 2 ? 0.2 : 0.55, 1] as [number, number], ax: i % 2 ? 1 : -0.6 } : {}) }), ...(j === 3 ? [] : [])]); }
  // ---------------------------------------------------------------- arms (each piece laid from joint to joint)
  for (const [n, k] of [["r", -1], ["l", 1]] as const) {
    add(`${n}_arm`, null, [0, 0, 0], [C([0, -0.28, 0], [0.33, 0.62, 0.36], WINE, { t: [0.86, 0.86] }), M([0, -0.6, 0], [0.31, 0.12, 0.33], GOLD)]);
    add(`${n}_fore`, null, [0, 0, 0], [M([0, -0.3, 0], [0.29, 0.58, 0.31], INK, { t: [0.72, 0.72] }), ...[-0.07, 0.07].map((x) => M([x, -0.3, 0.14], [0.05, 0.52, 0.05], IRON, { r: [0.06, 0, 0] })), ...[-0.08, -0.3, -0.5].map((y) => M([0, y, 0], [0.305 + y * 0.1, 0.035, 0.325 + y * 0.1], GOLD)), M([0, 0.02, 0.02], [0.32, 0.18, 0.35], RED)]);
    add(`${n}_sode`, "chest", [k * 0.55, 0.72, 0], [...board(6, 0.78, 0.15, 0.05), M([0, 0.03, 0], [0.82, 0.08, 0.12], INK), M([0, 0.075, 0], [0.8, 0.025, 0.1], GOLD), M([0, -0.32, 0.075], [0.2, 0.2, 0.03], GOLD, { r: [0, 0, 0.78] }), M([0, -0.32, 0.09], [0.11, 0.11, 0.03], INK, { r: [0, 0, 0.78] })]);
    add(`${n}2_arm`, null, [0, 0, 0], [{ m: "glass", c: [0, -0.3, 0], s: [0.27, 0.64, 0.29], t: [0.8, 0.8] }, M([0, -0.6, 0], [0.26, 0.1, 0.28], INK)]);
    add(`${n}2_fore`, null, [0, 0, 0], [{ m: "glass", c: [0, -0.3, 0], s: [0.25, 0.6, 0.27], t: [0.7, 0.7] }, M([0, -0.52, 0], [0.24, 0.16, 0.26], CHAIN), M([0, -0.52, 0], [0.26, 0.05, 0.28], INK), point([0, 0.05, -0.12], [0.08, 0.34, 0.08], INK, [-0.5, 0, 0], true)]);
  }
  for (const n of ["r", "l", "r2", "l2"]) {
    const own = n.length === 1;
    add(`${n}_hand`, null, [0, 0, 0], [M([0, 0, 0], [0.19, 0.2, 0.25], own ? INK : "#1a0c0e"), ...[-0.09, -0.03, 0.03, 0.09].map((z) => M([0, -0.075, z], [0.22, 0.12, 0.052], own ? IRON : "#2a1215")), M([0, 0.1, 0], [0.17, 0.05, 0.22], own ? GOLD : "#3a1418"), ...sword(own ? 2.35 : 1.95)]);
    if (!own) for (let i = 0; i < 5; i++) add(`${n}_ch${i}`, i ? `${n}_ch${i - 1}` : null, i ? [0, -0.15, 0] : [0, 0, 0], [M([0, -0.08, 0], i % 2 ? [0.045, 0.17, 0.1] : [0.1, 0.17, 0.045], CHAIN), M([0, -0.08, 0], i % 2 ? [0.055, 0.08, 0.045] : [0.045, 0.08, 0.055], "#0c0b0d")]);
  }
  // ---------------------------------------------------------------- legs: wide trousers gathered under the knee, plated shins
  for (const n of ["r", "l"]) {
    add(`${n}_thigh`, null, [0, 0, 0], [C([0, -0.37, 0], [0.44, 0.86, 0.48], INK, { T: [0.92, 0.95], t: [1.16, 1.16] }), ...[-0.12, 0, 0.12].map((x) => C([x, -0.39, 0.235], [0.05, 0.8, 0.05], WINE, { r: [-0.05, 0, 0] }))]);
    add(`${n}_shin`, null, [0, 0, 0], [C([0, 0.0, 0], [0.47, 0.2, 0.52], WINE, { t: [0.8, 0.8] }), M([0, -0.4, 0], [0.3, 0.68, 0.32], INK, { t: [0.82, 0.82] }), M([0, -0.34, 0.12], [0.27, 0.64, 0.14], IRON, { t: [0.75, 0.8] }), M([0, -0.34, 0.2], [0.05, 0.66, 0.05], GOLD), M([0, 0.02, 0.24], [0.26, 0.2, 0.1], RED, { T: [0.7, 0.8], t: [0.8, 0.8] }), ...[-0.14, -0.42].map((y) => M([0, y, 0], [0.32 + y * 0.08, 0.035, 0.34 + y * 0.08], GOLD))]);
    add(`${n}_toes`, null, [0, 0, 0], [M([0, 0.075, 0.04], [0.29, 0.15, 0.46], INK, { T: [0.86, 0.8] }), M([0, 0.02, 0.05], [0.31, 0.04, 0.5], WINE), M([0, 0.12, 0.2], [0.22, 0.09, 0.16], IRON, { r: [0.3, 0, 0] })]);
  }
  return defs;
};
