// Sculpted clothes for a sword story: robes, straw, hats, beads, masks, and small bronze bells on red cord. Same boxes and
// painting as armor3d.ts (which lists these tiers with its own). A set's pieces are the parts of a costume that come and go:
//   helmet = hat, mask, hair;  chest = all the clothes;  legs = the bells it carries;  boots = what hangs on its back
// `ronin_bare_3` = the same without his hat: the helmet piece is then the hair that stood under it. Hair is square
// blocks like a skin's outer layer; the coats carry patterns (wagara.ts). `ronin_0` .. `ronin_7` are one costume with that many bells at the hip: {"tier": "ronin_3", "pieces": ["chest", "legs"]}.
import type { ArmorPiece } from "./armor";
import * as THREE from "three";
import type { Box, PartBoxes, Swatch } from "./armor3d";
import type { Pattern } from "./wagara";
import type { Hang } from "./swing";

type Seven = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type BellTier = `ronin_${Seven}` | `ronin_bare_${Seven}` | "ronin_whole" | "white_mask" | "white_robe" | "young_brother" | "old_master" | "woodcutter" | "storm_lancer" | "boatman" | "potter" | "iron_monk" | "red_general" | "ashigaru" | "potter_girl";
type V3 = [number, number, number];
type Set = Record<ArmorPiece, PartBoxes>;

const both = (b: Box): Box[] => [b, { ...b, at: [-b.at[0], b.at[1], b.at[2]], rot: b.rot ? [b.rot[0], -b.rot[1], -b.rot[2]] : undefined }];
const B = (m: Swatch, at: V3, size: V3, o: Partial<Box> = {}): Box => ({ m, at, size, ...o });

const BRONZE = "#e0a63a";
const pal = (plate: string, dark: string, cloth: string, leather: string, bone: string, fur: string, glow = "#ffd98a", trim = BRONZE): Record<Swatch, string> => ({ plate, dark, trim, cloth, leather, bone, fur, glow });
const RONIN = pal("#2b3f8c", "#171b33", "#3a55b0", "#c9a25a", "#a8854a", "#c8322c", "#ffd98a");
export const BELL_PAL: Record<BellTier, Record<Swatch, string>> = {
  ...(Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].flatMap((n) => [[`ronin_${n}`, RONIN], [`ronin_bare_${n}`, RONIN]])) as Record<`ronin_${Seven}` | `ronin_bare_${Seven}`, Record<Swatch, string>>),
  ronin_whole: RONIN, white_mask: pal("#eef1f6", "#1b1d2a", "#f4f6fa", "#8c97b4", "#fbf8ef", "#c8322c"), white_robe: pal("#eef1f6", "#1b1d2a", "#f4f6fa", "#8c97b4", "#fbf8ef", "#c8322c"),
  young_brother: pal("#5f8a5c", "#3a3326", "#6f9a68", "#7a5636", "#efe3c4", "#c8322c"),
  old_master: pal("#6f7480", "#3a3e48", "#8a909c", "#5a3f2b", "#e6e4de", "#7a4a30", "#4a100b"),
  woodcutter: pal("#3f6b3a", "#2c1f18", "#b5462c", "#5a3f28", "#dccfae", "#5e4028"),
  storm_lancer: pal("#4a4678", "#1c1a30", "#4a3a94", "#38424c", "#e6e0f6", "#f0b83a", "#ffe9a0"),
  boatman: pal("#1f6f86", "#3a3428", "#2b8fa3", "#8a7040", "#d8c48c", "#a88a4c"),
  potter: pal("#b06a44", "#5a3a2a", "#d8c8a8", "#7a4a30", "#ece8e0", "#8f8a86"),
  iron_monk: pal("#8a4a22", "#2c2020", "#e08a34", "#7a3f1c", "#5a3a22", "#8a2f1c"),
  red_general: pal("#a3221f", "#1a1420", "#d8d0c0", "#3a2420", "#f0e6cc", "#7a1614"),
  ashigaru: pal("#3c4048", "#1c1e24", "#8c2622", "#4a3a30", "#b8b4a8", "#2c2e34"),
  potter_girl: pal("#f2bd46", "#4a2a26", "#f6d47a", "#b8452e", "#fff2d8", "#c8322c"),
};

/** cloth and straw do not shine; lacquered plates do, a little */
export const BELL_SPEC = Object.fromEntries(Object.keys(BELL_PAL).map((t) => [t, t === "red_general" || t === "ashigaru" || t === "storm_lancer" ? "#2c2a28" : "#0c0b0a"])) as Record<BellTier, string>;
/** one small bell on its cord: hangs down from `at` */
const bell = ([x, y, z]: V3, s = 1, tilt = 0, hang: Hang = { at: [x, y, z], len: 3.6 * s, x: z < -2 ? [-0.7, 0.05] : [-0.5, 0.5], z: x > 4 ? [-0.05, 0.7] : x < -4 ? [-0.7, 0.05] : [-0.4, 0.4], w: 15, g: 0.85 }): Box[] => [
  B("fur", [x, y + 0.5 * s, z], [0.5 * s, 1.4 * s, 0.5 * s]), B("trim", [x, y + 1.35 * s, z], [1.0 * s, 0.6 * s, 1.0 * s]), B("trim", [x, y + 2.35 * s, z], [2.3 * s, 1.9 * s, 2.3 * s], { rot: [0, 0, tilt], taper: [1.12, 1.12] }),
  B("trim", [x, y + 3.45 * s, z], [2.9 * s, 0.55 * s, 2.9 * s]), B("glow", [x, y + 2.3 * s, z], [2.55 * s, 0.35 * s, 2.55 * s]), B("dark", [x, y + 3.95 * s, z], [0.8 * s, 0.7 * s, 0.8 * s]),
].map((b): Box => ({ ...b, hang }));
const BELL_AT: V3[] = [[5.0, 10.6, -1.7], [5.2, 11.6, 0.8], [4.1, 12.0, -2.9], [4.9, 13.8, -0.6], [1.6, 11.7, -3.4], [4.7, 12.4, 2.7], [2.9, 14.4, -3.6]];

/** a crossed collar, seen from the front: the left side lies over the right */
const collar = (inner: Swatch, outer: Swatch): Box[] => [
  B(inner, [1.45, 2.3, -2.35], [1.5, 6.0, 0.7], { rot: [0, 0, 0.5] }), B(outer, [-1.3, 2.6, -2.6], [1.7, 7.0, 0.7], { rot: [0, 0, -0.5] }), B(outer, [0, 0, 1.6], [6.0, 1.7, 1.8]),
  ...both(B(outer, [2.8, 0.1, -0.6], [1.5, 1.5, 4.6])),
];
/** the skirt of a robe: four panels that hang from the belt, open in front */
const skirt = (m: Swatch, len: number, flare = 0.12, edge?: "hem"): Box[] => [
  ...both(B(m, [2.35, 11.2 + len / 2, -2.5], [4.2, len, 0.8], { rot: [-flare, 0, -0.06], edge })), B(m, [0, 11.2 + len / 2, 2.8], [8.8, len, 0.8], { rot: [flare, 0, 0], edge }), ...both(B(m, [4.6, 11.2 + len / 2, 0.1], [0.8, len, 4.9], { rot: [0, 0, -flare], edge })),
];
/** a wide sleeve that hangs open under the elbow */
const sleeve = (m: Swatch, hem: Swatch): Box[] => [
  B(m, [1.15, 1.3, 0], [4.9, 6.8, 4.9]), B(m, [1.3, -0.1, 0.3], [5.2, 2.6, 5.2], { seg: 1 }), B(m, [1.3, 1.5, 0.7], [5.4, 2.8, 6.0], { seg: 2, taper: [1.06, 1.12] }), B(hem, [1.3, 2.9, 0.8], [5.9, 0.6, 6.9], { seg: 2 }),
];
const wraps = (m: Swatch): Box[] => [B(m, [0, 2.6, 0], [4.5, 4.6, 4.5], { seg: 2 }), ...[1.2, 2.7, 4.2].map((y): Box => B("dark", [0, y, 0], [4.7, 0.35, 4.7], { seg: 2 }))];
const sandal = (m: Swatch): Box[] => [B(m, [0, 5.85, -0.5], [4.8, 0.7, 5.8], { seg: 2 }), B("fur", [0, 5.0, -2.5], [3.0, 0.6, 1.2], { seg: 2, rot: [0.4, 0, 0] })];
/** a round hat of straw, ring on ring; `torn` = a bite out of its front right corner */
const straw = (y: number, r: number, m: Swatch, line: Swatch, torn = false): Box[] => {
  const out: Box[] = [];
  for (let i = 0; i < 5; i++) {
    const w = r * (1 - 0.185 * i), yy = y - i * 1.05;
    if (torn && i < 2) {
      const cut = i ? 2.2 : 4.4;
      out.push(B(m, [cut / 2, yy, 0], [w - cut, 1.15, w]), B(m, [-(w - cut) / 2, yy, cut / 2], [cut, 1.15, w - cut]));
      if (!i) out.push(B(m, [-w / 2 + 1.0, yy + 0.4, -w / 2 + 3.2], [0.8, 0.5, 2.6], { rot: [0, 0.5, 0.1] }), B(m, [-w / 2 + 3.4, yy + 0.3, -w / 2 + 1.0], [2.8, 0.5, 0.7], { rot: [0, 0.35, -0.1] }));
    } else out.push(B(m, [0, yy, 0], [w, 1.15, w]), ...(i % 2 ? [] : [B(m, [0, yy, 0], [w * 1.02, 1.0, w * 0.72])]));
    if (i > 1) out.push(B(line, [0, yy + 0.55, 0], [w + 0.25, 0.28, w + 0.25]));
  }
  return [...out, B(line, [0, y - 5.2, 0], [1.6, 0.8, 1.6])];
};
const HAIR: Pattern = { k: "hair", c: "#cfd8ff" }, HAIR_WHITE: Pattern = { k: "hair", c: "#ffffff" };
const hairPat = (m: Swatch) => (m === "bone" || m === "fur" ? HAIR_WHITE : HAIR);
/** one lock of hair, a square block: root at `at`, `len` long; rot 0 = hangs down, a turn about x of minus / plus = its end to the front / back, about z = to its left.
 *  Small turns are left out, so that the hair on a head stays in line with its blocks; `_to` (once a dye for the tips) is not used */
const lock = (at: V3, len: number, w: number, rot: V3 = [0, 0, 0], _to?: string, m: Swatch = "dark", d = w * 0.62): Box => { const R: V3 = [Math.abs(rot[0]) < 0.3 ? 0 : rot[0] > 1.4 ? Math.PI / 2 : rot[0], 0, Math.abs(rot[2]) < 0.6 ? 0 : rot[2]], v = new THREE.Vector3(0, len / 2, 0).applyEuler(new THREE.Euler(...R)); return B(m, [at[0] + v.x, at[1] + v.y, at[2] + v.z], [w, len, d], { rot: R, pat: hairPat(m) }); };
type Cut = { to?: string; m?: Swatch; back?: number; fringe?: [number, number, number][]; side?: number };
/** the hair that lies on the head: cap, back, sides, the fringe [x, length, lean] and a row of points down the neck */
const hairLow = ({ to, m = "dark", back = 6.4, fringe = [[-3.5, 3.6, 0.22], [-2.2, 2.7, 0.1], [-0.7, 3.0, -0.16], [0.8, 2.6, 0.2], [2.2, 2.6, -0.1], [3.5, 3.9, -0.24]], side = 5.4 }: Cut): Box[] => [
  ...[B(m, [0, -8.35, 0.2], [8.9, 1.2, 8.9]), B(m, [0, -8.6 + back / 2, 4.4], [8.9, back, 1.2]), ...both(B(m, [4.3, -6.3, 1.0], [0.9, 4.4, 6.6])), B(m, [0, -7.6, -4.25], [8.8, 1.3, 0.8])].map((b): Box => ({ ...b, pat: hairPat(m) })),
  ...fringe.map(([x, len, lean], i): Box => lock([x, -7.9, -4.35 - 0.12 * (i % 2)], len, 2.1, [-0.1, 0, lean], to, m, 0.9)), ...both(lock([4.35, -7.4, -3.2], side, 1.7, [-0.04, 0, -0.06], to, m, 1.7)), ...both(lock([4.45, -6.0, 0.2], side * 0.9, 2.6, [0.12, 0, -0.1], to, m, 1.2)),
  ...[-3.4, -1.7, 0, 1.7, 3.4].map((x, i): Box => lock([x, -9.6 + back, 4.5], 2.6 + 0.8 * (i % 2), 2.3, [0.24, 0, -0.07 * x], to, m, 1.2)),
];
/** the hair that stands up: a few low square blocks on the crown, higher to the back */
const tuft = (m: Swatch = "dark"): Box[] => ([[0, -9.35, 0.2, 8.0, 1.2, 8.0], [-1.0, -10.2, 1.2, 5.0, 1.0, 5.0], [2.6, -10.0, -1.6, 2.0, 0.8, 3.0], [-3.0, -9.9, -2.6, 2.0, 0.6, 2.0]] as const).map(([x, y, z, w, t, d]): Box => B(m, [x, y, z], [w, t, d], { pat: hairPat(m) }));
/** an open coat over the robe: back, sides, two fronts with a dark collar band, wide sleeves; the lower half swings out */
const coat = (m: Swatch, pat: Pattern, to: string | undefined, band: Swatch, len = 15.5, flare = 0.13): Box[] => {
  const up = 10.6, low = len - up; return [
    B(m, [0, up / 2 - 0.4, 2.95], [9.9, up + 0.4, 0.7], { pat }), ...both(B(m, [4.75, up / 2 - 0.2, 0.2], [0.7, up, 5.4], { pat })), ...both(B(m, [3.35, up / 2 - 0.1, -2.85], [2.9, up + 0.2, 0.7], { pat })), ...both(B(m, [3.1, -0.45, 0], [4.1, 0.7, 6.3], { pat })),
    // the lower half hangs from the belt: a back, two sides, two fronts, each on its own hinge
    B(m, [0, up + low / 2 - 0.2, 3.2 + low * flare * 0.5], [10.2, low + 0.5, 0.7], { rot: [flare, 0, 0], pat, to, hang: { at: [0, up - 0.3, 3.0], len: low, x: [0, 1.25], z: [-0.16, 0.16], leg: "back", w: 11 } }),
    ...both(B(m, [4.95 + low * flare * 0.5, up + low / 2 - 0.2, 0.3], [0.7, low + 0.5, 5.9], { rot: [0, 0, -flare], pat, to })).map((b, i): Box => ({ ...b, hang: { at: [i ? -4.8 : 4.8, up - 0.3, 0.3], len: low, x: [-0.2, 0.3], z: i ? [-1.0, 0] : [0, 1.0], w: 12 } })),
    ...both(B(m, [3.6 + low * 0.05, up + low / 2 - 0.2, -3.0 - low * flare * 0.4], [2.9, low + 0.5, 0.7], { rot: [-flare * 0.8, 0, -0.08], pat, to })).map((b, i): Box => ({ ...b, hang: { at: [i ? -3.5 : 3.5, up - 0.3, -2.9], len: low, x: [-1.2, 0], z: [-0.2, 0.2], leg: i ? "r" : "l", w: 12 } })),
    ...both(B(band, [1.75, up / 2 - 0.2, -3.05], [0.8, up + 0.6, 0.6], { rot: [0, 0, 0.0] })), B(band, [0, -0.5, 2.7], [4.6, 1.1, 1.3]), ...both(B(band, [2.1, -0.75, 0], [0.9, 0.7, 5.6])),
  ];
};
const coatSleeve = (m: Swatch, pat: Pattern, to?: string): Box[] => [B(m, [1.15, 1.2, 0], [5.1, 6.8, 5.2], { pat }), B(m, [1.3, 0, 0.3], [5.4, 2.8, 5.5], { seg: 1, pat }), B(m, [1.35, 1.7, 0.95], [5.7, 3.8, 6.8], { seg: 2, pat, to })];
/** rows of straw or fur, each over the next, round the shoulders and down */
const layers = (m: Swatch, y0: number, n: number, w: number, d: number): Box[] => Array.from({ length: n }, (_, i): Box[] => [B(m, [0, y0 + i * 2.3, 0.2], [w + i * 0.9, 2.7, d + i * 0.8], { taper: [1.05, 1.07] }), ...both(B(i % 2 ? "leather" : m, [(w + i * 0.9) * 0.28, y0 + 1.5 + i * 2.3, -(d + i * 0.8) / 2], [2.0, 1.4, 0.5], { rot: [0, 0, 0.1] }))]).flat();
const beads = (m: Swatch, r: number, y: number, s: number, n = 13): Box[] => Array.from({ length: n }, (_, i): Box => { const a = (i / n) * 2 * Math.PI, c = Math.cos(a); return B(i === 0 ? "trim" : m, [Math.sin(a) * r, y + (c > 0 ? c * r * 0.72 : 0.2), -c * (r * 0.42 + 1.9)], [s, s, s], { rot: [0.4, a, 0.2] }); });
const cords = (): Box[] => [B("fur", [1, 3.1, 0], [4.55, 1.0, 4.55], { seg: 2 }), B("fur", [3.5, 3.3, -0.9], [0.7, 1.5, 1.5], { seg: 2, rot: [0.5, 0, 0.2] }), B("fur", [3.7, 5.0, -0.5], [0.4, 2.6, 0.6], { seg: 2, rot: [0.1, 0, -0.2] }), B("fur", [3.7, 4.7, -1.5], [0.4, 2.0, 0.6], { seg: 2, rot: [-0.25, 0, -0.25] })];

const EMBER = "#e2472a", RIPPLE: Pattern = { k: "ripple", c: "#a9c6ff", s: 4.2 };
/** `torn`: the hat has lost a corner */
const ronin = (n: number, bare = false, torn = true): Set => ({
  helmet: { head: bare ? tuft() : [...straw(-6.0, 17, "leather", "bone", torn), ...both(B("fur", [4.35, -3.2, -0.6], [0.45, 6.4, 0.6])), B("fur", [0, 0.25, -2.2], [5.4, 0.5, 0.6])] },
  chest: {
    body: [
      B("dark", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("bone", "dark"), B("bone", [0, 9.8, 0], [8.9, 1.9, 5.1]), B("fur", [0, 9.8, 0], [9.0, 0.6, 5.2]), ...skirt("dark", 4.4, 0.1), ...coat("plate", RIPPLE, EMBER, "dark", 15.0),
      // a travel cloth over one shoulder, knotted in front
      B("leather", [1.0, 4.6, 3.45], [9.8, 1.4, 0.5], { rot: [0, 0, -0.72] }), B("leather", [0.8, 4.4, -3.35], [9.8, 1.3, 0.4], { rot: [0, 0, 0.72] }),
    ],
    head: hairLow({ to: EMBER }), arm: coatSleeve("plate", RIPPLE, EMBER), arm_l: cords(),
    leg: [B("dark", [0, 2.6, 0], [4.7, 6.6, 4.7]), B("dark", [0, 0.2, 0], [4.9, 2.2, 5.0], { seg: 1 }), ...wraps("bone"), ...sandal("leather")],
  },
  legs: { body: BELL_AT.slice(0, n).flatMap((p, i) => bell(p, 0.78, (i % 3 - 1) * 0.12)) },
  // the wooden sword his brother carved, across the back
  boots: { body: [B("bone", [-0.6, 4.4, 4.7], [1.5, 19.5, 0.9], { rot: [0, 0, 0.72] }), B("fur", [5.0, -0.6, 4.75], [1.9, 3.6, 1.3], { rot: [0, 0, 0.72] }), B("bone", [3.4, 0.9, 4.7], [2.9, 0.7, 1.6], { rot: [0, 0, 0.72] })] },
});
const FROST = "#a9dcff", SNOW: Pattern = { k: "snow", c: "#8fb6e6", s: 4.6 };
/** a tied tail of hair in two links */
const TAIL: Hang = { at: [0, -7.4, 5.9], len: 5.8, x: [-0.05, 1.5], z: [-0.8, 0.8], w: 13 }, TAIL2: Hang = { at: [0, -1.8, 6.1], len: 6.4, x: [-0.05, 1.7], z: [-1.0, 1.0], w: 9.5, after: TAIL };
const hairBlack = (): Box[] => [...hairLow({ to: FROST, back: 7.2, side: 8.4, fringe: [[-3.5, 4.6, 0.12], [-2.3, 2.8, 0.24], [-1.0, 2.4, 0.4], [1.2, 2.6, -0.42], [2.5, 2.8, -0.24], [3.6, 4.9, -0.12]] }), ...[-2.6, 0, 2.6].map((x): Box => lock([x, -8.3, -1.6], 5.2, 3.0, [1.75, 0, -0.1 * x], undefined, "dark", 1.8)),
  // tied high, a long tail down the back
  B("fur", [0, -7.4, 5.4], [2.6, 1.8, 1.8]), ...([[0, 6.6, 0.2, 0], [-1.0, 6.2, 0, 0], [1.0, 6.4, 0, 0], [-0.4, 6.4, 0.5, 0], [0.5, 5.6, 0.62, 0]] as const).map(([x, len, rx, rz]): Box => ({ ...lock([x, -7.6, 6.2], len, 2.4, [rx, 0, rz], FROST, "dark", 1.7), hang: TAIL })), ...([[0, 6.6], [-1.0, 4.6], [1.0, 5.4]] as const).map(([x, len]): Box => ({ ...lock([x * 0.9, -2.0, 6.2], len, 2.2, [0, 0, 0], FROST, "dark", 1.5), hang: TAIL2 })), ...both(B("fur", [0.9, -4.0, 6.4], [0.5, 5.4, 0.5], { rot: [0.3, 0, -0.18], hang: TAIL }))];
/** the mask: smooth pale wood, two narrow cuts for the eyes with nothing painted round them, one red stroke down the left side */
const mask = (): Box[] => [B("bone", [0, -4.5, -4.75], [8.2, 7.0, 1.3], { taper: [0.86, 0.9] }), B("bone", [0, -0.2, -4.7], [7.2, 2.6, 1.3], { taper: [0.6, 0.8] }), ...both(B("bone", [3.9, -2.6, -4.2], [0.9, 5.4, 1.6])), B("bone", [0, -4.3, -5.5], [5.4, 5.6, 0.7], { taper: [0.7, 0.8] }), B("bone", [0, -3.5, -5.95], [1.1, 2.6, 0.6], { taper: [1.3, 1] }),
  ...both(B("dark", [2.0, -4.7, -5.72], [2.3, 0.55, 0.5], { rot: [0, 0, 0.1] })), B("fur", [2.7, -2.2, -5.62], [0.6, 3.6, 0.5], { rot: [0, 0, -0.1] }), ...both(B("fur", [4.55, -4.6, -1.6], [0.35, 0.6, 5.6]))];
/** `home`: the same man as a boy: a green coat with cream dots, no blade, no bell */
const LEAVES: Pattern = { k: "bamboo", c: "#8fb884", s: 4.6 };
const white = (masked: boolean, home = false): Set => ({
  helmet: { head: masked ? [...hairBlack(), ...mask()] : hairBlack() },
  chest: {
    body: [B("dark", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("cloth", "dark"), B("fur", [0, 9.9, 0], [8.9, 1.7, 5.1]), ...skirt("dark", 5.4, 0.1), ...(home ? coat("cloth", LEAVES, "#3f6644", "leather", 15.0, 0.1) : coat("cloth", SNOW, "#7fb2ea", "leather", 18.6, 0.12)), B("fur", [0, 2.6, -3.5], [3.0, 0.5, 0.4]), B("fur", [0.2, 4.2, -3.5], [0.5, 2.8, 0.4]), B("fur", [-0.4, 3.9, -3.5], [0.5, 2.2, 0.4], { rot: [0, 0, 0.2] }),
      // the scabbard at the hip
      ...(home ? [] : [B("dark", [4.9, 11.0, 2.2], [1.1, 1.8, 15.5], { rot: [-0.35, 0.12, 0] }), B("fur", [5.0, 10.0, -1.4], [1.4, 2.1, 1.2], { rot: [-0.35, 0.12, 0] })])],
    arm: home ? coatSleeve("cloth", LEAVES, "#3f6644") : coatSleeve("cloth", SNOW, "#7fb2ea"), arm_r: cords().map((b): Box => both(b)[1]),
    leg: [B("dark", [0, 2.6, 0], [4.7, 6.6, 4.7]), B("dark", [0, 0.2, 0], [4.9, 2.2, 5.0], { seg: 1 }), ...wraps("cloth"), ...sandal("dark")],
  },
  legs: home ? {} : { body: bell([-4.9, 10.4, -1.6], 1.0) }, boots: {},
});
const CLOUD: Pattern = { k: "cloud", c: "#aab0bd", s: 4.4 };
const master = (): Set => ({
  helmet: { head: [...hairLow({ m: "bone", to: "#a9adb8", back: 9.5, side: 7.6, fringe: [[-3.6, 3.2, 0.1], [3.6, 3.2, -0.1]] }), ...[-2.4, 0, 2.4].map((x): Box => lock([x, -8.2, -3.6], 5.0, 3.2, [1.72, 0, -0.08 * x], undefined, "bone", 1.4)), ...[-2.2, 0, 2.2].map((x): Box => lock([x, -2.0, 4.7], 9.0, 3.0, [0.13, 0, -0.03 * x], "#a9adb8", "bone", 1.5)), B("bone", [0, -9.8, 1.8], [2.8, 2.6, 2.8], { pat: HAIR_WHITE }), B("fur", [0, -8.9, 1.8], [3.2, 0.8, 3.2]),
    // brows and a long beard
    ...both(lock([0.3, -1.9, -4.5], 4.6, 1.3, [-0.1, 0, -1.0], "#c3c6cf", "bone", 0.8)), ...[-2.0, -0.7, 0.7, 2.0].map((x, i): Box => lock([x, -0.7, -4.3], i % 3 ? 9.0 : 6.4, 2.3, [-0.07, 0, 0.09 * x], "#a9adb8", "bone", 1.3))] },
  chest: {
    body: [B("plate", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("dark", "cloth"), B("dark", [0, 10, 0], [8.9, 2.0, 5.1]), ...skirt("dark", 9.4, 0.09), ...coat("plate", CLOUD, "#33323f", "bone", 19.0, 0.12), ...beads("fur", 3.6, 1.6, 1.25)],
    // a bell burnt into both palms (the hand's underside; its top is toward the front of the arm)
    arm: [...coatSleeve("plate", CLOUD, "#33323f"), ...([[0, -1.6, 0.5, 0.5], [0, -1.05, 1.5, 0.6], [0, -0.05, 2.2, 1.4], [0, 0.85, 3.1, 0.45], [0, 1.45, 0.7, 0.45]] as const).map(([x, z, w, d]): Box => B("glow", [1 + x, 6.02, z], [w, 0.14, d], { seg: 2 }))],
    leg: [B("dark", [0, 2.6, 0], [4.6, 6.6, 4.6]), ...wraps("bone"), ...sandal("leather")],
  },
  legs: {}, boots: {},
});
const LEAF: Pattern = { k: "bamboo", c: "#b9d66a", c2: "#7fae4a", s: 4.4 };
const woodcutter = (): Set => ({
  helmet: { head: [B("cloth", [0, -6.6, 0], [8.9, 1.9, 8.9]), B("cloth", [1.2, -6.4, 4.9], [2.4, 1.6, 1.4], { rot: [0, 0, 0.4] }), B("cloth", [2.0, -3.6, 5.2], [1.4, 4.6, 0.6], { rot: [0.2, 0, -0.2] }), B("cloth", [0.4, -3.8, 5.2], [1.3, 3.8, 0.6], { rot: [0.2, 0, 0.2] }), ...hairLow({ to: "#8fc04a", back: 8.2, side: 4.8, fringe: [[-3.4, 2.0, 0.5], [-1.4, 2.4, 0.2], [0.8, 2.0, -0.3], [3.0, 2.4, -0.5]] }), ...tuft(), ...[-3.2, -1.1, 1.1, 3.2].map((x, i): Box => lock([x, -2.6, 4.6], 6.0 + 1.6 * (i % 2), 3.0, [0.42, 0, -0.1 * x], "#8fc04a", "dark", 1.8)),
    B("dark", [0, -0.8, -4.3], [7.6, 3.4, 1.4]), B("dark", [0, 1.5, -3.8], [5.6, 2.2, 1.6], { taper: [0.6, 0.7] }), ...both(B("dark", [3.9, -2.4, -2.6], [1.0, 3.4, 3.6]))] },
  chest: {
    body: [B("dark", [0, 5.6, 0], [8.7, 11.4, 4.8]), ...collar("dark", "cloth"), ...coat("plate", LEAF, "#23402a", "fur", 14.6, 0.16), B("leather", [0, 10.0, -0.2], [8.9, 2.0, 5.2]), B("bone", [0, 10.0, -3.0], [2.4, 1.8, 0.6]), ...skirt("fur", 4.0, 0.12), B("fur", [0, -1.0, 1.6], [11.0, 2.2, 5.6]), ...[-3, -1, 1.2, 3.2].map((x, i): Box => B("bone", [x, 1.8 + (i % 2) * 0.5, -3.6], [0.7, 1.9, 0.6], { taper: [0.3, 0.4] }))],
    arm: [B("fur", [1.4, -1.2, 0], [5.8, 3.2, 6.0], { rot: [0, 0, 0.16] }), B("plate", [1.4, 1.2, 0], [5.3, 2.6, 5.5], { pat: LEAF }), B("leather", [1, 3.0, 0], [4.7, 4.2, 4.7], { seg: 2 }), ...[1.8, 3.2, 4.5].map((y): Box => B("bone", [1, y, 0], [4.9, 0.4, 4.9], { seg: 2 }))],
    leg: [B("leather", [0, 2.6, 0], [4.7, 6.6, 4.7]), B("fur", [0, 2.8, 0], [5.1, 4.4, 5.1], { seg: 2 }), B("bone", [0, 3.0, 0], [5.3, 0.4, 5.3], { seg: 2 }), B("dark", [0, 5.5, -0.5], [4.9, 1.4, 5.8], { seg: 2 })],
  },
  legs: { body: bell([0, 3.4, -4.3], 1.0) }, boots: {},
});
const BOLT: Pattern = { k: "thunder", c: "#b9a4ff", s: 3.4 };
const lancer = (): Set => ({
  helmet: { head: [...hairLow({ to: "#ffd95a", back: 7.0, side: 7.6, fringe: [[-3.5, 4.0, 0.16], [-2.1, 2.7, 0.3], [-0.5, 2.6, -0.2], [1.2, 2.8, -0.34], [2.6, 2.8, 0.1], [3.6, 4.2, -0.14]] }), B("plate", [0, -6.6, -4.4], [9.4, 1.8, 1.0], { edge: "rim" }), B("glow", [0, -6.7, -4.95], [1.3, 1.3, 0.4], { rot: [0, 0, Math.PI / 4] }), B("fur", [0, -8.2, 4.9], [2.4, 2.0, 2.0]), ...([[0, 13.0, 0.5, 0], [-1.2, 10.5, 0.75, 0.2], [1.2, 11.2, 0.66, -0.22], [-0.8, 7.4, 1.15, 0.3], [0.9, 7.8, 1.05, -0.3]] as const).map(([x, len, rx, rz]): Box => lock([x, -8.8, 5.6], len, 2.8, [rx, 0, rz], "#ffd95a", "dark", 2.0)), ...both(B("fur", [1.2, -4.6, 6.4], [0.5, 6.0, 0.6], { rot: [0.3, 0, 0.12] }))] },
  chest: {
    body: [B("dark", [0, 5.6, 0], [8.5, 11.6, 4.7]), ...collar("dark", "bone"), B("plate", [0, 5.6, -2.9], [7.4, 5.4, 1.2], { edge: "rim", taper: [0.86, 1] }), B("cloth", [0, 5.4, -3.6], [1.5, 1.5, 0.4], { rot: [0, 0, Math.PI / 4] }), B("plate", [0, 4.6, 2.9], [7.6, 8.0, 1.0], { edge: "rim" }), B("fur", [0, 9.9, 0], [9.0, 1.7, 5.4]), B("fur", [-1.4, 12.4, -3.1], [1.2, 4.6, 0.5], { rot: [0, 0, 0.12] }),
      ...both(B("plate", [2.4, 13.2, -2.9], [3.9, 4.4, 0.8], { rot: [-0.18, 0, -0.05], edge: "rim" })), ...both(B("plate", [4.7, 13.0, 0.2], [0.8, 4.2, 4.6], { rot: [0, 0, -0.18], edge: "rim" })), ...skirt("cloth", 7.2, 0.1).map((b): Box => ({ ...b, pat: BOLT, to: "#8f6fe0" })), ...both(B("cloth", [3.4, 5.2, -2.7], [2.6, 11.0, 0.7], { pat: BOLT })), B("cloth", [0, 5.4, 3.5], [9.6, 12.4, 0.6], { pat: BOLT, to: "#8f6fe0" })],
    arm: [B("plate", [2.0, -1.2, 0], [5.2, 1.2, 5.6], { rot: [0, 0, 0.3], edge: "rim" }), B("plate", [2.9, 1.0, 0], [2.0, 3.6, 5.2], { rot: [0, 0, 0.1], edge: "rim" }), B("cloth", [1, 3.6, 0], [4.9, 4.4, 4.9], { pat: BOLT }), B("plate", [1.1, 3.0, 0], [4.8, 4.2, 4.8], { seg: 2, edge: "rim" })],
    leg: [B("cloth", [0, 2.6, 0], [4.7, 6.6, 4.7]), B("plate", [0, 2.4, -2.3], [3.8, 4.4, 0.9], { seg: 2, edge: "rim" }), B("dark", [0, 2.8, 0], [4.6, 4.6, 4.6], { seg: 2 }), B("dark", [0, 5.5, -0.5], [4.8, 1.3, 5.8], { seg: 2 })],
  },
  legs: { body: bell([-4.9, 10.6, -1.2], 1.0) }, boots: {},
});
const SEA: Pattern = { k: "waves", c: "#d6f0ee", s: 3.6 };
const boatman = (): Set => ({
  helmet: { head: [...straw(-5.4, 20, "bone", "leather"), ...both(B("dark", [4.35, -2.8, -0.6], [0.4, 6.0, 0.6])), ...[-1.2, 0, 1.2].map((x): Box => lock([x, -0.6, -4.3], 3.6 - Math.abs(x) * 0.7, 1.8, [-0.08, 0, 0.12 * x], "#d8d2c2", "fur", 1.0))] },
  chest: {
    body: [B("dark", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("bone", "dark"), B("leather", [0, 9.8, 0], [8.9, 1.8, 5.1]), ...coat("plate", SEA, "#123a5c", "bone", 17.4, 0.13)],
    head: hairLow({ m: "fur", to: "#d8d2c2", side: 4.4, fringe: [] }).filter((b) => b.at[1] > -7.4),
    arm: coatSleeve("plate", SEA, "#123a5c"),
    leg: [B("cloth", [0, 2.6, 0], [4.8, 6.6, 4.8]), ...wraps("bone"), ...sandal("leather")],
  },
  legs: { body: bell([2.6, 6.4, -4.3], 1.0) }, boots: {},
});
const MEND: Pattern = { k: "gold", c: "#f0c25a", s: 3.8 };
const potter = (): Set => ({
  helmet: { head: [B("cloth", [0, -7.4, 0], [8.9, 2.6, 8.9]), B("cloth", [-3.4, -5.4, 4.8], [2.4, 1.4, 1.2], { rot: [0, 0, 0.4] }), ...both(B("bone", [4.3, -4.0, 1.0], [0.7, 3.0, 5.0])), ...both(B("bone", [2.2, -5.4, -4.4], [2.6, 0.8, 0.7], { rot: [0, 0, 0.26] })), ...both(B("bone", [1.6, -1.8, -4.4], [2.6, 0.7, 0.7], { rot: [0, 0, 0.45] })), B("bone", [0, 1.0, -4.2], [2.4, 3.8, 0.9], { taper: [0.3, 0.6] })] },
  chest: {
    body: [B("dark", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("dark", "cloth"), ...coat("fur", MEND, "#4a4348", "dark", 13.4, 0.1), B("plate", [0, 9.6, -3.3], [7.0, 12.4, 0.6], { rot: [-0.04, 0, 0], edge: "hem" }), B("leather", [0, 9.4, 0], [9.0, 1.3, 5.6]), B("cloth", [-1.8, 12.2, -3.8], [2.8, 2.6, 0.5], { rot: [0, 0, 0.1] }), B("bone", [1.6, 7.6, -3.75], [1.6, 0.9, 0.3], { rot: [0, 0, 0.3] }), B("bone", [2.2, 13.6, -3.9], [1.1, 1.5, 0.3])],
    arm: [B("fur", [1, 1.4, 0], [4.9, 7.0, 4.9], { pat: MEND }), B("cloth", [1, 0.3, 0], [5.2, 1.4, 5.2], { seg: 1 })], leg: [B("dark", [0, 2.6, 0], [4.6, 6.6, 4.6]), ...wraps("cloth"), ...sandal("leather")],
  },
  legs: { body: bell([0, 2.4, -4.2], 1.0) }, boots: {},
});
const PLATES: Pattern = { k: "shell", c: "#e6a24a", s: 4.6 };
const monk = (): Set => ({
  helmet: { head: [B("dark", [0, -4.9, -4.35], [7.6, 1.0, 0.7]), ...[-2, 0, 2].flatMap((x) => [-7.4, -6.2].map((y): Box => B("dark", [x * 0.7, y - 0.1, -4.1], [0.5, 0.5, 0.3])))] },
  chest: {
    body: [B("plate", [0, 5.8, 0], [9.6, 11.8, 6.0], { pat: PLATES }), B("cloth", [1.0, 4.4, -3.2], [12.4, 4.2, 0.9], { rot: [0, 0, 0.74] }), B("cloth", [1.0, 4.4, 3.2], [12.4, 4.2, 0.9], { rot: [0, 0, -0.74] }), B("cloth", [3.9, -0.4, 0], [4.4, 1.6, 7.0], { rot: [0, 0, 0.2] }), B("leather", [0, 10.4, 0], [10.2, 2.4, 6.6]), B("leather", [0, 13.6, -3.7], [3.0, 5.2, 0.7]), ...skirt("plate", 8.6, 0.16).map((b): Box => ({ ...b, pat: PLATES, to: "#3a2018", at: [b.at[0] * 1.08, b.at[1], b.at[2] * 1.25] })), ...beads("bone", 5.0, 1.4, 2.3, 14)],
    arm: [B("leather", [1, 2.8, 0], [4.9, 4.4, 4.9], { seg: 2 }), ...[1.2, 2.8, 4.4].map((y): Box => B("dark", [1, y, 0], [5.2, 0.7, 5.2], { seg: 2 }))], arm_l: [B("cloth", [1.4, -0.6, 0], [5.6, 4.2, 5.8], { rot: [0, 0, 0.1] }), B("cloth", [1.6, 2.6, 0], [5.2, 2.6, 5.6])],
    leg: [B("plate", [0, 2.6, 0], [5.0, 6.8, 5.2]), ...wraps("dark"), ...sandal("leather")],
  },
  legs: { body: bell([0, 5.9, -5.4], 1.25) }, boots: {},
});
const FLETCH: Pattern = { k: "arrows", c: "#e8d9b8", c2: "#1a1420", s: 3.6 };
const general = (fine: boolean): Set => ({
  helmet: { head: fine ? [
    B("dark", [0, -8.0, 0.2], [9.6, 2.6, 9.6]), B("dark", [0, -9.7, 0.4], [7.0, 1.0, 7.0]), B("trim", [0, -10.4, 0.4], [2.0, 0.9, 2.0]), B("plate", [0, -6.6, -5.4], [9.8, 0.9, 2.4], { rot: [0.25, 0, 0], edge: "rim" }),
    // a crescent of gold over the brow
    ...both(B("trim", [2.4, -10.6, -5.2], [1.3, 5.0, 0.6], { rot: [0, 0, 0.75], taper: [1, 1] })), ...both(B("trim", [5.2, -14.0, -5.2], [1.1, 5.4, 0.5], { rot: [0, 0, 0.32], taper: [1, 1] })), ...both(B("trim", [6.0, -17.4, -5.2], [0.7, 3.2, 0.4], { rot: [0, 0, 0.05], taper: [1.6, 1] })), B("trim", [0, -8.6, -5.4], [2.0, 2.0, 0.7], { rot: [0, 0, Math.PI / 4] }),
    // the neck guard in rows, turned out in front
    ...[0, 1, 2].flatMap((i) => [B("plate", [0, -4.6 + i * 1.9, 5.2 + i * 0.7], [10.4 + i * 1.6, 1.7, 1.0], { rot: [0.35, 0, 0], edge: "hem" }), ...both(B("plate", [5.2 + i * 0.7, -4.6 + i * 1.9, 1.6], [1.0, 1.7, 7.4 + i], { rot: [0, 0, -0.35], edge: "hem" }))]), ...both(B("plate", [5.6, -5.6, -3.4], [2.8, 2.4, 0.8], { rot: [0, -0.5, 0], edge: "rim" })),
    ...hairLow({ to: "#e0322a", back: 9.0, side: 9.5, fringe: [[-3.5, 4.0, 0.1], [-2.3, 3.0, 0.3], [2.3, 3.0, -0.3], [3.5, 4.0, -0.1]] }).slice(3), ...[-3.0, -1.0, 1.0, 3.0].map((x, i): Box => lock([x, -2.0, 6.6], 11.0 + 1.5 * (i % 2), 2.8, [0.16, 0, -0.04 * x], "#e0322a", "dark", 1.6))]
    : [B("plate", [0, -6.6, 0], [15.0, 0.9, 15.0], { edge: "rim" }), B("plate", [0, -7.6, 0], [11.6, 1.2, 11.6]), B("plate", [0, -8.8, 0], [7.8, 1.4, 7.8]), B("plate", [0, -9.9, 0], [3.8, 1.0, 3.8]), B("cloth", [0, -7.8, -5.9], [2.0, 1.6, 0.4]), ...both(B("cloth", [4.35, -2.8, -0.6], [0.4, 6.0, 0.6])), B("dark", [0, -1.2, -4.3], [8.4, 3.2, 0.8])] },
  chest: {
    body: [B("dark", [0, 5.6, 0], [8.5, 11.6, 4.7]), ...[1.6, 4.0, 6.4, 8.6].map((y, i): Box => B(i % 2 ? "dark" : "plate", [0, y, 0], [9.3 - 0.15 * i, 2.1, 6.0 - 0.1 * i], { edge: "hem" })), B("cloth", [0, 10.4, 0], [9.2, 1.6, 5.8]), ...(fine ? [B("trim", [0, 3.6, -3.4], [3.0, 3.0, 0.5], { rot: [0, 0, Math.PI / 4] }), B("plate", [0, 3.6, -3.7], [1.5, 1.5, 0.5], { rot: [0, 0, Math.PI / 4] })] : []),
      ...both(B("plate", [2.3, 12.9, -3.0], [3.9, 4.2, 0.9], { rot: [-0.2, 0, -0.05], edge: "hem" })), ...both(B("dark", [2.5, 16.2, -3.7], [4.2, 3.4, 0.9], { rot: [-0.24, 0, -0.06], edge: "hem" })), ...both(B("plate", [4.9, 13.2, 0.3], [0.9, 4.6, 4.8], { rot: [0, 0, -0.24], edge: "hem" })), B("plate", [0, 13.4, 3.2], [8.6, 5.2, 0.9], { rot: [0.2, 0, 0], edge: "hem" }),
      ...(fine ? [B("dark", [0, -8.0, 4.5], [0.8, 32, 0.8]), B("dark", [3.4, -23.6, 4.5], [7.6, 0.7, 0.7]), B("plate", [3.7, -14.8, 4.5], [6.6, 17.0, 0.35]), B("trim", [3.7, -18.0, 4.5], [3.0, 3.0, 0.6], { rot: [0, 0, Math.PI / 4] }), B("cloth", [3.7, -7.2, 4.5], [6.6, 1.2, 0.45]), B("fur", [0, 0.4, 3.0], [9.0, 2.2, 3.0]), B("plate", [0, 7.4, 3.9], [10.4, 13.0, 0.6], { rot: [0.05, 0, 0], pat: FLETCH }), B("plate", [0, 16.6, 4.7], [10.8, 6.4, 0.6], { rot: [0.13, 0, 0], pat: FLETCH, to: "#3a0a10" }), ...both(B("plate", [4.0, 5.6, -3.2], [1.7, 10.4, 0.5], { pat: FLETCH }))] : [])],
    arm: [...(fine ? [0, 1, 2] : [0, 1]).map((i): Box => B(i % 2 ? "dark" : "plate", [2.6 + 0.65 * i, -1.6 + 2.3 * i, 0], [fine ? 4.4 - 0.9 * i : 3.6, 2.2, 6.0], { rot: [0, 0, 0.22 + 0.1 * i], edge: "hem" })), B("dark", [1, 3.8, 0], [4.6, 3.8, 4.6]), B("plate", [1.2, 3.0, 0], [4.8, 4.4, 4.9], { seg: 2, edge: "rim" })],
    leg: [B("dark", [0, 2.6, 0], [4.8, 6.6, 4.8]), B("plate", [0, 2.6, -1.9], [4.5, 5.0, 1.6], { seg: 2, edge: "rim" }), B("dark", [0, 2.8, 0], [4.6, 5.0, 4.6], { seg: 2 }), B("dark", [0, 5.5, -0.5], [4.9, 1.3, 5.9], { seg: 2 })],
  },
  legs: fine ? { body: bell([-5.1, 10.6, -2.2], 1.05) } : {}, boots: {},
});
const PLUM: Pattern = { k: "plum", c: "#e2503a", c2: "#fff4e0", s: 4.4 };
const girl = (): Set => ({
  helmet: { head: [...hairLow({ to: "#c8583a", back: 8.6, side: 7.8, fringe: [[-3.5, 3.0, 0.08], [-2.1, 2.7, 0.04], [-0.7, 2.6, 0], [0.8, 2.7, -0.02], [2.2, 2.6, -0.05], [3.5, 3.2, -0.08]] }), lock([0.6, -8.4, 1.0], 3.4, 1.5, [2.5, 0, -0.5], "#c8583a"), B("fur", [3.6, -8.6, -2.4], [2.6, 1.5, 1.0], { rot: [0, 0.2, 0.4] }), B("fur", [5.0, -7.2, -2.4], [1.4, 2.2, 0.9], { rot: [0, 0.2, -0.3] })] },
  chest: {
    body: [B("plate", [0, 5.6, 0], [8.8, 11.6, 4.9], { pat: PLUM }), ...collar("bone", "leather"), B("leather", [0, 9.2, 0], [9.2, 3.0, 5.5]), B("leather", [0, 8.4, 3.6], [6.4, 4.4, 1.6]), B("bone", [0, 9.2, 0], [9.4, 0.5, 5.7]), ...skirt("plate", 7.6, 0.14).map((b): Box => ({ ...b, pat: PLUM, to: "#e88a3a" })), ...both(B("leather", [2.4, 18.6, -3.1], [4.3, 0.7, 0.9], { rot: [-0.14, 0, 0] })), B("leather", [0, 18.6, 3.45], [9.0, 0.7, 0.9], { rot: [0.14, 0, 0] }), ...[[-2.6, 14.6], [2.8, 13.2], [1.6, 16.8]].map(([x, y]): Box => B("bone", [x, y, -3.25 - (y - 13) * 0.06], [1.2, 1.2, 0.4], { rot: [-0.14, 0, Math.PI / 4] }))],
    arm: coatSleeve("plate", PLUM, "#e88a3a"), leg: [B("dark", [0, 2.6, 0], [4.4, 6.6, 4.4]), ...wraps("bone"), ...sandal("leather")],
  },
  legs: {}, boots: {},
});
const R = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].flatMap((n) => [[`ronin_${n}`, () => ronin(n)], [`ronin_bare_${n}`, () => ronin(n, true)]])) as Record<`ronin_${Seven}` | `ronin_bare_${Seven}`, () => Set>;
export const BELL_SETS: Record<BellTier, () => Set> = { ...R, ronin_whole: () => ronin(0, false, false), white_mask: () => white(true), white_robe: () => white(false), young_brother: () => white(false, true), old_master: master, woodcutter, storm_lancer: lancer, boatman, potter, iron_monk: monk, red_general: () => general(true), ashigaru: () => general(false), potter_girl: girl };
export const BELL_TIERS = Object.keys(BELL_SETS) as BellTier[];
