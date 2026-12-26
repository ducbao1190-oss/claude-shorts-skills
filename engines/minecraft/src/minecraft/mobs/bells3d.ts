// Sculpted clothes for a sword story: robes, straw, hats, beads, masks, and small bronze bells on red cord. Same boxes and
// painting as armor3d.ts (which lists these tiers with its own). A set's pieces are the parts of a costume that come and go:
//   helmet = hat, mask, hair;  chest = all the clothes;  legs = the bells it carries;  boots = what hangs on its back
// `ronin_0` .. `ronin_7` are one costume with that many bells at the hip: {"tier": "ronin_3", "pieces": ["chest", "legs"]}.
import type { ArmorPiece } from "./armor";
import type { Box, PartBoxes, Swatch } from "./armor3d";

export type BellTier = `ronin_${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}` | "white_mask" | "white_robe" | "old_master" | "woodcutter" | "storm_lancer" | "boatman" | "potter" | "iron_monk" | "red_general" | "ashigaru" | "potter_girl";
type V3 = [number, number, number];
type Set = Record<ArmorPiece, PartBoxes>;

const both = (b: Box): Box[] => [b, { ...b, at: [-b.at[0], b.at[1], b.at[2]], rot: b.rot ? [b.rot[0], -b.rot[1], -b.rot[2]] : undefined }];
const B = (m: Swatch, at: V3, size: V3, o: Partial<Box> = {}): Box => ({ m, at, size, ...o });

const BRONZE = "#e0a63a";
const pal = (plate: string, dark: string, cloth: string, leather: string, bone: string, fur: string, glow = "#ffd98a", trim = BRONZE): Record<Swatch, string> => ({ plate, dark, trim, cloth, leather, bone, fur, glow });
const RONIN = pal("#26407a", "#141d38", "#30509a", "#c9a25a", "#a8854a", "#c8322c", "#ffd98a");
export const BELL_PAL: Record<BellTier, Record<Swatch, string>> = {
  ronin_0: RONIN, ronin_1: RONIN, ronin_2: RONIN, ronin_3: RONIN, ronin_4: RONIN, ronin_5: RONIN, ronin_6: RONIN, ronin_7: RONIN,
  white_mask: pal("#e9e6de", "#23252e", "#f4f2ec", "#8c8f9c", "#fbf8ef", "#c8322c"), white_robe: pal("#e9e6de", "#23252e", "#f4f2ec", "#8c8f9c", "#fbf8ef", "#c8322c"),
  old_master: pal("#6f7480", "#3a3e48", "#8a909c", "#5a3f2b", "#e6e4de", "#7a4a30", "#4a100b"),
  woodcutter: pal("#8a5a34", "#3a2618", "#b5462c", "#5a3f28", "#dccfae", "#5e4028"),
  storm_lancer: pal("#4a6a82", "#1d2b38", "#2f8f96", "#38424c", "#d6e4ea", "#c8322c"),
  boatman: pal("#b89a5a", "#4c3d26", "#5f7a68", "#8a7040", "#d8c48c", "#a88a4c"),
  potter: pal("#b06a44", "#5a3a2a", "#d8c8a8", "#7a4a30", "#ece8e0", "#8f8a86"),
  iron_monk: pal("#c8742c", "#3a2418", "#e08a34", "#7a3f1c", "#5a3a22", "#8a2f1c"),
  red_general: pal("#a3221f", "#1c181c", "#d8d0c0", "#3a2420", "#f0e6cc", "#7a1614"),
  ashigaru: pal("#3c4048", "#1c1e24", "#8c2622", "#4a3a30", "#b8b4a8", "#2c2e34"),
  potter_girl: pal("#f0b83c", "#5a3a2a", "#f6d47a", "#b8452e", "#fff2d8", "#c8322c"),
};

/** cloth and straw do not shine; lacquered plates do, a little */
export const BELL_SPEC = Object.fromEntries(Object.keys(BELL_PAL).map((t) => [t, t === "red_general" || t === "ashigaru" || t === "storm_lancer" ? "#2c2a28" : "#0c0b0a"])) as Record<BellTier, string>;
/** one small bell on its cord: hangs down from `at` */
const bell = ([x, y, z]: V3, s = 1, tilt = 0): Box[] => [
  B("fur", [x, y + 0.5 * s, z], [0.5 * s, 1.4 * s, 0.5 * s]), B("trim", [x, y + 1.35 * s, z], [1.0 * s, 0.6 * s, 1.0 * s]), B("trim", [x, y + 2.35 * s, z], [2.3 * s, 1.9 * s, 2.3 * s], { rot: [0, 0, tilt], taper: [1.12, 1.12] }),
  B("trim", [x, y + 3.45 * s, z], [2.9 * s, 0.55 * s, 2.9 * s]), B("glow", [x, y + 2.3 * s, z], [2.55 * s, 0.35 * s, 2.55 * s]), B("dark", [x, y + 3.95 * s, z], [0.8 * s, 0.7 * s, 0.8 * s]),
];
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
/** rows of straw or fur, each over the next, round the shoulders and down */
const layers = (m: Swatch, y0: number, n: number, w: number, d: number): Box[] => Array.from({ length: n }, (_, i): Box[] => [B(m, [0, y0 + i * 2.3, 0.2], [w + i * 0.9, 2.7, d + i * 0.8], { taper: [1.05, 1.07] }), ...both(B(i % 2 ? "leather" : m, [(w + i * 0.9) * 0.28, y0 + 1.5 + i * 2.3, -(d + i * 0.8) / 2], [2.0, 1.4, 0.5], { rot: [0, 0, 0.1] }))]).flat();
const beads = (m: Swatch, r: number, y: number, s: number, n = 13): Box[] => Array.from({ length: n }, (_, i): Box => { const a = (i / n) * 2 * Math.PI, c = Math.cos(a); return B(i === 0 ? "trim" : m, [Math.sin(a) * r, y + (c > 0 ? c * r * 0.72 : 0.2), -c * (r * 0.42 + 1.9)], [s, s, s], { rot: [0.4, a, 0.2] }); });
const cords = (): Box[] => [B("fur", [1, 3.1, 0], [4.55, 1.0, 4.55], { seg: 2 }), B("fur", [3.5, 3.3, -0.9], [0.7, 1.5, 1.5], { seg: 2, rot: [0.5, 0, 0.2] }), B("fur", [3.7, 5.0, -0.5], [0.4, 2.6, 0.6], { seg: 2, rot: [0.1, 0, -0.2] }), B("fur", [3.7, 4.7, -1.5], [0.4, 2.0, 0.6], { seg: 2, rot: [-0.25, 0, -0.25] })];

const ronin = (n: number): Set => ({
  helmet: { head: [...straw(-6.0, 17, "leather", "bone", true), ...both(B("fur", [4.35, -3.2, -0.6], [0.45, 6.4, 0.6])), B("fur", [0, 0.25, -2.2], [5.4, 0.5, 0.6])] },
  chest: {
    body: [
      B("plate", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("dark", "cloth"), B("dark", [0, 9.8, 0], [9.1, 2.5, 5.3]), B("cloth", [0, 9.8, 0], [9.3, 0.6, 5.5]), B("dark", [-2.6, 11.6, -2.9], [1.5, 3.4, 0.7], { rot: [0, 0, 0.18] }),
      ...skirt("plate", 6.4, 0.16, "hem").map((b): Box => ({ ...b, edge: undefined })), ...both(B("dark", [2.4, 17.2, -3.05], [4.3, 0.6, 0.9], { rot: [-0.16, 0, 0] })), B("dark", [0, 17.2, 3.35], [9.0, 0.6, 0.9], { rot: [0.16, 0, 0] }),
      // a travel cloth over one shoulder, knotted in front
      B("leather", [1.0, 4.6, 2.75], [9.6, 1.5, 0.7], { rot: [0, 0, -0.72] }), B("leather", [0.8, 4.4, -2.95], [9.4, 1.4, 0.5], { rot: [0, 0, 0.72] }),
    ],
    arm: sleeve("plate", "dark"), arm_l: cords(),
    leg: [B("dark", [0, 2.6, 0], [4.7, 6.6, 4.7]), B("dark", [0, 0.2, 0], [4.9, 2.2, 5.0], { seg: 1 }), ...wraps("bone"), ...sandal("leather")],
  },
  legs: { body: BELL_AT.slice(0, n).flatMap((p, i) => bell(p, 0.78, (i % 3 - 1) * 0.12)) },
  // the wooden sword his brother carved, across the back
  boots: { body: [B("bone", [-0.6, 4.4, 4.0], [1.5, 19.5, 0.9], { rot: [0, 0, 0.72] }), B("fur", [5.0, -0.6, 4.05], [1.9, 3.6, 1.3], { rot: [0, 0, 0.72] }), B("bone", [3.4, 0.9, 4.0], [2.9, 0.7, 1.6], { rot: [0, 0, 0.72] })] },
});
const hairBlack = (): Box[] => [B("dark", [0, -8.4, 0.4], [8.9, 1.4, 8.9]), B("dark", [0, -4.2, 4.4], [9.0, 8.2, 1.4]), ...both(B("dark", [4.35, -4.6, 1.3], [0.9, 6.6, 6.4])), ...both(B("dark", [3.6, -7.2, -4.2], [1.9, 2.8, 0.8], { rot: [0, 0, 0.2] })), B("dark", [0.6, -7.6, -4.3], [3.2, 1.7, 0.8], { rot: [0, 0, -0.15] }), B("fur", [0, -5.6, 5.6], [1.7, 1.7, 1.7]), B("dark", [0, -1.6, 6.4], [2.6, 8.8, 1.7], { rot: [0.16, 0, 0], taper: [0.5, 0.6] }), B("dark", [0.4, 4.4, 6.4], [1.7, 5.0, 1.2], { rot: [-0.08, 0, 0.05], taper: [0.2, 0.4] })];
/** the mask: smooth pale wood, two narrow cuts for the eyes with nothing painted round them, one red stroke down the left side */
const mask = (): Box[] => [B("bone", [0, -4.5, -4.75], [8.2, 7.0, 1.3], { taper: [0.86, 0.9] }), B("bone", [0, -0.2, -4.7], [7.2, 2.6, 1.3], { taper: [0.6, 0.8] }), ...both(B("bone", [3.9, -2.6, -4.2], [0.9, 5.4, 1.6])), B("bone", [0, -4.3, -5.5], [5.4, 5.6, 0.7], { taper: [0.7, 0.8] }), B("bone", [0, -3.5, -5.95], [1.1, 2.6, 0.6], { taper: [1.3, 1] }),
  ...both(B("dark", [2.0, -4.7, -5.72], [2.3, 0.55, 0.5], { rot: [0, 0, 0.1] })), B("fur", [2.7, -2.2, -5.62], [0.6, 3.6, 0.5], { rot: [0, 0, -0.1] }), ...both(B("fur", [4.55, -4.6, -1.6], [0.35, 0.6, 5.6]))];
const white = (masked: boolean): Set => ({
  helmet: { head: masked ? [...hairBlack(), ...mask()] : hairBlack() },
  chest: {
    body: [B("plate", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("dark", "cloth"), B("dark", [0, 9.9, 0], [9.1, 2.6, 5.3]), B("fur", [0, 9.9, 0], [9.3, 0.7, 5.5]), ...skirt("cloth", 9.6, 0.13), ...both(B("leather", [2.4, 20.7, -3.25], [4.3, 0.5, 0.9], { rot: [-0.13, 0, 0] })), B("leather", [0, 20.7, 3.6], [9.0, 0.5, 0.9], { rot: [0.13, 0, 0] }),
      // a stiff shoulder vest
      ...both(B("dark", [4.0, -0.3, 0], [4.4, 1.1, 5.8], { rot: [0, 0, 0.24] })), ...both(B("dark", [2.9, 4.2, -2.85], [1.3, 8.6, 0.5], { rot: [0, 0, 0.12] })),
      // the scabbard at the hip
      B("dark", [4.9, 11.0, 2.2], [1.1, 1.8, 15.5], { rot: [-0.35, 0.12, 0] }), B("fur", [5.0, 10.0, -1.4], [1.4, 2.1, 1.2], { rot: [-0.35, 0.12, 0] })],
    arm: sleeve("cloth", "leather"), arm_r: cords().map((b): Box => both(b)[1]),
    leg: [B("leather", [0, 2.6, 0], [4.7, 6.6, 4.7]), B("leather", [0, 0.2, 0], [4.9, 2.2, 5.0], { seg: 1 }), ...wraps("cloth"), ...sandal("dark")],
  },
  legs: { body: bell([-4.9, 10.4, -1.6], 1.0) }, boots: {},
});
const master = (): Set => ({
  helmet: { head: [B("bone", [0, -8.3, 0.6], [8.9, 1.2, 8.7]), B("bone", [0, -4.6, 4.5], [9.0, 7.2, 1.2]), ...both(B("bone", [4.35, -4.8, 1.4], [0.8, 5.8, 6.0])), B("bone", [0, -9.8, 1.8], [2.8, 2.6, 2.8]), B("fur", [0, -8.9, 1.8], [3.2, 0.8, 3.2]),
    // brows and a long beard
    ...both(B("bone", [2.2, -5.7, -4.4], [2.8, 0.9, 0.8], { rot: [0, 0, 0.18] })), ...both(B("bone", [1.7, -1.9, -4.5], [3.0, 0.9, 0.9], { rot: [0, 0, 0.3] })), B("bone", [0, 0.2, -4.4], [5.4, 3.0, 1.5], { taper: [0.8, 0.9] }), B("bone", [0, 4.0, -4.5], [4.2, 5.4, 1.3], { rot: [-0.06, 0, 0], taper: [0.3, 0.5] }), ...both(B("bone", [3.9, -1.2, -3.0], [0.8, 3.6, 2.4]))] },
  chest: {
    body: [B("plate", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("dark", "cloth"), B("dark", [0, 10, 0], [9.1, 2.2, 5.3]), ...skirt("plate", 9.8, 0.11), ...both(B("dark", [2.4, 20.9, -3.2], [4.3, 0.6, 0.9], { rot: [-0.11, 0, 0] })), B("dark", [0, 20.9, 3.5], [9.0, 0.6, 0.9], { rot: [0.11, 0, 0] }), ...both(B("cloth", [3.3, 5.0, -2.75], [2.0, 10.6, 0.6], { rot: [0, 0, 0.04] })), ...both(B("cloth", [3.9, 0, 0.1], [2.6, 1.2, 5.6], { rot: [0, 0, 0.2] })), ...beads("fur", 3.6, 1.6, 1.25)],
    // a bell burnt into both palms (the hand's underside; its top is toward the front of the arm)
    arm: [...sleeve("cloth", "dark"), ...([[0, -1.6, 0.5, 0.5], [0, -1.05, 1.5, 0.6], [0, -0.05, 2.2, 1.4], [0, 0.85, 3.1, 0.45], [0, 1.45, 0.7, 0.45]] as const).map(([x, z, w, d]): Box => B("glow", [1 + x, 6.02, z], [w, 0.14, d], { seg: 2 }))],
    leg: [B("dark", [0, 2.6, 0], [4.6, 6.6, 4.6]), ...wraps("bone"), ...sandal("leather")],
  },
  legs: {}, boots: {},
});
const woodcutter = (): Set => ({
  helmet: { head: [B("cloth", [0, -6.6, 0], [8.9, 1.9, 8.9]), B("cloth", [1.2, -6.4, 4.9], [2.4, 1.6, 1.4], { rot: [0, 0, 0.4] }), B("cloth", [2.0, -3.6, 5.2], [1.4, 4.6, 0.6], { rot: [0.2, 0, -0.2] }), B("cloth", [0.4, -3.8, 5.2], [1.3, 3.8, 0.6], { rot: [0.2, 0, 0.2] }), B("dark", [0, -8.6, 0.2], [8.6, 1.2, 8.4]), ...[-2.4, 0, 2.6].map((x, i): Box => B("dark", [x, -9.6, 0.4 * i - 0.6], [2.6, 2.4, 3.2], { rot: [0.2 * i - 0.2, 0, 0.2 * (i - 1)] })),
    B("dark", [0, -0.8, -4.3], [7.6, 3.4, 1.4]), B("dark", [0, 1.5, -3.8], [5.6, 2.2, 1.6], { taper: [0.6, 0.7] }), ...both(B("dark", [3.9, -2.4, -2.6], [1.0, 3.4, 3.6]))] },
  chest: {
    body: [B("cloth", [0, 5.6, 0], [8.7, 11.4, 4.8]), ...layers("fur", 0.6, 3, 10.0, 6.4), B("leather", [0, 10.0, 0], [9.6, 2.2, 5.8]), B("bone", [0, 10.0, -3.0], [2.4, 1.8, 0.6]), ...skirt("fur", 4.6, 0.2), B("fur", [0, -1.0, 1.4], [10.6, 2.4, 5.4]), ...[-3, -1, 1.2, 3.2].map((x, i): Box => B("bone", [x, 1.8 + (i % 2) * 0.5, -3.6], [0.7, 1.9, 0.6], { taper: [0.3, 0.4] }))],
    arm: [B("fur", [1.4, -1.2, 0], [5.8, 3.2, 6.0], { rot: [0, 0, 0.16] }), B("fur", [1.6, 0.8, 0], [5.4, 1.8, 5.6]), B("leather", [1, 3.0, 0], [4.7, 4.2, 4.7], { seg: 2 }), ...[1.8, 3.2, 4.5].map((y): Box => B("bone", [1, y, 0], [4.9, 0.4, 4.9], { seg: 2 }))],
    leg: [B("leather", [0, 2.6, 0], [4.7, 6.6, 4.7]), B("fur", [0, 2.8, 0], [5.1, 4.4, 5.1], { seg: 2 }), B("bone", [0, 3.0, 0], [5.3, 0.4, 5.3], { seg: 2 }), B("dark", [0, 5.5, -0.5], [4.9, 1.4, 5.8], { seg: 2 })],
  },
  legs: { body: bell([0, 3.4, -4.3], 1.0) }, boots: {},
});
const lancer = (): Set => ({
  helmet: { head: [B("dark", [0, -8.4, 0.3], [8.8, 1.3, 8.8]), B("dark", [0, -4.4, 4.4], [8.9, 7.8, 1.3]), ...both(B("dark", [4.3, -4.0, -0.6], [0.8, 7.6, 7.4])), B("plate", [0, -6.6, -4.4], [9.4, 1.8, 1.0], { edge: "rim" }), B("glow", [0, -6.7, -4.95], [1.3, 1.3, 0.4], { rot: [0, 0, Math.PI / 4] }), B("fur", [0, -8.2, 4.9], [2.4, 2.0, 2.0]), B("dark", [0, -8.6, 7.4], [2.6, 2.6, 4.6], { rot: [-0.5, 0, 0] }), B("dark", [0, -3.6, 9.2], [2.4, 9.4, 2.0], { rot: [0.14, 0, 0], taper: [0.3, 0.5] }), ...both(B("fur", [1.2, -4.6, 6.4], [0.5, 6.0, 0.6], { rot: [0.3, 0, 0.12] }))] },
  chest: {
    body: [B("dark", [0, 5.6, 0], [8.5, 11.6, 4.7]), ...collar("dark", "bone"), B("plate", [0, 5.6, -2.9], [7.4, 5.4, 1.2], { edge: "rim", taper: [0.86, 1] }), B("cloth", [0, 5.4, -3.6], [1.5, 1.5, 0.4], { rot: [0, 0, Math.PI / 4] }), B("plate", [0, 4.6, 2.9], [7.6, 8.0, 1.0], { edge: "rim" }), B("fur", [0, 9.9, 0], [9.0, 1.7, 5.4]), B("fur", [-1.4, 12.4, -3.1], [1.2, 4.6, 0.5], { rot: [0, 0, 0.12] }),
      ...both(B("plate", [2.4, 13.2, -2.9], [3.9, 4.4, 0.8], { rot: [-0.18, 0, -0.05], edge: "rim" })), ...both(B("plate", [4.7, 13.0, 0.2], [0.8, 4.2, 4.6], { rot: [0, 0, -0.18], edge: "rim" })), ...skirt("cloth", 7.2, 0.1)],
    arm: [B("plate", [2.0, -1.2, 0], [5.2, 1.2, 5.6], { rot: [0, 0, 0.3], edge: "rim" }), B("plate", [2.9, 1.0, 0], [2.0, 3.6, 5.2], { rot: [0, 0, 0.1], edge: "rim" }), B("cloth", [1, 3.6, 0], [4.7, 4.0, 4.7]), B("plate", [1.1, 3.0, 0], [4.8, 4.2, 4.8], { seg: 2, edge: "rim" })],
    leg: [B("cloth", [0, 2.6, 0], [4.7, 6.6, 4.7]), B("plate", [0, 2.4, -2.3], [3.8, 4.4, 0.9], { seg: 2, edge: "rim" }), B("dark", [0, 2.8, 0], [4.6, 4.6, 4.6], { seg: 2 }), B("dark", [0, 5.5, -0.5], [4.8, 1.3, 5.8], { seg: 2 })],
  },
  legs: { body: bell([-4.9, 10.6, -1.2], 1.0) }, boots: {},
});
const boatman = (): Set => ({
  helmet: { head: [...straw(-5.4, 20, "bone", "leather"), ...both(B("dark", [4.35, -2.8, -0.6], [0.4, 6.0, 0.6])), B("fur", [0, 0.4, -4.3], [4.0, 2.2, 1.0], { taper: [0.4, 0.6] })] },
  chest: {
    body: [B("cloth", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("dark", "plate"), ...layers("plate", -0.2, 6, 10.4, 6.6), B("leather", [0, 12.9, 0], [14.6, 0.8, 10.6])],
    arm: [B("plate", [1.9, -0.6, 0], [5.4, 3.6, 6.2], { rot: [0, 0, 0.14], taper: [1.1, 1.1] }), B("bone", [2.2, 1.8, 0], [5.8, 2.4, 6.6], { rot: [0, 0, 0.12] }), B("cloth", [1, 1.6, 0], [4.8, 3.0, 4.8], { seg: 2 }), B("dark", [1, 4.0, 0], [4.5, 1.6, 4.5], { seg: 2 })],
    leg: [B("cloth", [0, 2.6, 0], [4.8, 6.6, 4.8]), ...wraps("bone"), ...sandal("leather")],
  },
  legs: { body: bell([2.6, 6.4, -6.0], 1.0) }, boots: {},
});
const potter = (): Set => ({
  helmet: { head: [B("cloth", [0, -7.4, 0], [8.9, 2.6, 8.9]), B("cloth", [-3.4, -5.4, 4.8], [2.4, 1.4, 1.2], { rot: [0, 0, 0.4] }), ...both(B("bone", [4.3, -4.0, 1.0], [0.7, 3.0, 5.0])), ...both(B("bone", [2.2, -5.4, -4.4], [2.6, 0.8, 0.7], { rot: [0, 0, 0.26] })), ...both(B("bone", [1.6, -1.8, -4.4], [2.6, 0.7, 0.7], { rot: [0, 0, 0.45] })), B("bone", [0, 1.0, -4.2], [2.4, 3.8, 0.9], { taper: [0.3, 0.6] })] },
  chest: {
    body: [B("fur", [0, 5.6, 0], [8.7, 11.6, 4.8]), ...collar("dark", "cloth"), B("plate", [0, 9.6, -2.8], [7.0, 12.4, 0.6], { rot: [-0.04, 0, 0], edge: "hem" }), B("leather", [0, 9.4, 0], [9.0, 1.3, 5.6]), B("cloth", [-1.8, 12.2, -3.3], [2.8, 2.6, 0.5], { rot: [0, 0, 0.1] }), B("bone", [1.6, 7.6, -3.25], [1.6, 0.9, 0.3], { rot: [0, 0, 0.3] }), B("bone", [2.2, 13.6, -3.4], [1.1, 1.5, 0.3]), ...skirt("fur", 5.0, 0.1)],
    arm: [B("fur", [1, 1.4, 0], [4.8, 7.0, 4.8]), B("cloth", [1, 0.3, 0], [5.2, 1.4, 5.2], { seg: 1 })], leg: [B("dark", [0, 2.6, 0], [4.6, 6.6, 4.6]), ...wraps("cloth"), ...sandal("leather")],
  },
  legs: { body: bell([0, 2.4, -3.5], 1.0) }, boots: {},
});
const monk = (): Set => ({
  helmet: { head: [B("dark", [0, -4.9, -4.35], [7.6, 1.0, 0.7]), ...[-2, 0, 2].flatMap((x) => [-7.4, -6.2].map((y): Box => B("dark", [x * 0.7, y - 0.1, -4.1], [0.5, 0.5, 0.3])))] },
  chest: {
    body: [B("plate", [0, 5.8, 0], [9.6, 11.8, 6.0]), B("cloth", [1.0, 4.4, -3.2], [12.4, 4.2, 0.9], { rot: [0, 0, 0.74] }), B("cloth", [1.0, 4.4, 3.2], [12.4, 4.2, 0.9], { rot: [0, 0, -0.74] }), B("cloth", [3.9, -0.4, 0], [4.4, 1.6, 7.0], { rot: [0, 0, 0.2] }), B("leather", [0, 10.4, 0], [10.2, 2.4, 6.6]), B("leather", [0, 13.6, -3.7], [3.0, 5.2, 0.7]), ...skirt("plate", 8.6, 0.16).map((b): Box => ({ ...b, at: [b.at[0] * 1.08, b.at[1], b.at[2] * 1.25] })), ...beads("bone", 5.0, 1.4, 2.3, 14)],
    arm: [B("leather", [1, 2.8, 0], [4.9, 4.4, 4.9], { seg: 2 }), ...[1.2, 2.8, 4.4].map((y): Box => B("dark", [1, y, 0], [5.2, 0.7, 5.2], { seg: 2 }))], arm_l: [B("cloth", [1.4, -0.6, 0], [5.6, 4.2, 5.8], { rot: [0, 0, 0.1] }), B("cloth", [1.6, 2.6, 0], [5.2, 2.6, 5.6])],
    leg: [B("plate", [0, 2.6, 0], [5.0, 6.8, 5.2]), ...wraps("dark"), ...sandal("leather")],
  },
  legs: { body: bell([0, 5.9, -5.4], 1.25) }, boots: {},
});
const general = (fine: boolean): Set => ({
  helmet: { head: fine ? [
    B("dark", [0, -8.0, 0.2], [9.6, 2.6, 9.6]), B("dark", [0, -9.7, 0.4], [7.0, 1.0, 7.0]), B("trim", [0, -10.4, 0.4], [2.0, 0.9, 2.0]), B("plate", [0, -6.6, -5.4], [9.8, 0.9, 2.4], { rot: [0.25, 0, 0], edge: "rim" }),
    // a crescent of gold over the brow
    ...both(B("trim", [2.4, -10.6, -5.2], [1.3, 5.0, 0.6], { rot: [0, 0, 0.75], taper: [1, 1] })), ...both(B("trim", [5.2, -14.0, -5.2], [1.1, 5.4, 0.5], { rot: [0, 0, 0.32], taper: [1, 1] })), ...both(B("trim", [6.0, -17.4, -5.2], [0.7, 3.2, 0.4], { rot: [0, 0, 0.05], taper: [1.6, 1] })), B("trim", [0, -8.6, -5.4], [2.0, 2.0, 0.7], { rot: [0, 0, Math.PI / 4] }),
    // the neck guard in rows, turned out in front
    ...[0, 1, 2].flatMap((i) => [B("plate", [0, -4.6 + i * 1.9, 5.2 + i * 0.7], [10.4 + i * 1.6, 1.7, 1.0], { rot: [0.35, 0, 0], edge: "hem" }), ...both(B("plate", [5.2 + i * 0.7, -4.6 + i * 1.9, 1.6], [1.0, 1.7, 7.4 + i], { rot: [0, 0, -0.35], edge: "hem" }))]), ...both(B("plate", [5.6, -5.6, -3.4], [2.8, 2.4, 0.8], { rot: [0, -0.5, 0], edge: "rim" })),
    B("dark", [0, -4.0, 4.7], [2.8, 9, 0.8])]
    : [B("plate", [0, -6.6, 0], [15.0, 0.9, 15.0], { edge: "rim" }), B("plate", [0, -7.6, 0], [11.6, 1.2, 11.6]), B("plate", [0, -8.8, 0], [7.8, 1.4, 7.8]), B("plate", [0, -9.9, 0], [3.8, 1.0, 3.8]), B("cloth", [0, -7.8, -5.9], [2.0, 1.6, 0.4]), ...both(B("cloth", [4.35, -2.8, -0.6], [0.4, 6.0, 0.6])), B("dark", [0, -1.2, -4.3], [8.4, 3.2, 0.8])] },
  chest: {
    body: [B("dark", [0, 5.6, 0], [8.5, 11.6, 4.7]), ...[1.6, 4.0, 6.4, 8.6].map((y, i): Box => B(i % 2 ? "dark" : "plate", [0, y, 0], [9.3 - 0.15 * i, 2.1, 6.0 - 0.1 * i], { edge: "hem" })), B("cloth", [0, 10.4, 0], [9.2, 1.6, 5.8]), ...(fine ? [B("trim", [0, 3.6, -3.4], [3.0, 3.0, 0.5], { rot: [0, 0, Math.PI / 4] }), B("plate", [0, 3.6, -3.7], [1.5, 1.5, 0.5], { rot: [0, 0, Math.PI / 4] })] : []),
      ...both(B("plate", [2.3, 12.9, -3.0], [3.9, 4.2, 0.9], { rot: [-0.2, 0, -0.05], edge: "hem" })), ...both(B("dark", [2.5, 16.2, -3.7], [4.2, 3.4, 0.9], { rot: [-0.24, 0, -0.06], edge: "hem" })), ...both(B("plate", [4.9, 13.2, 0.3], [0.9, 4.6, 4.8], { rot: [0, 0, -0.24], edge: "hem" })), B("plate", [0, 13.4, 3.2], [8.6, 5.2, 0.9], { rot: [0.2, 0, 0], edge: "hem" }),
      ...(fine ? [B("dark", [0, -8.0, 4.5], [0.8, 32, 0.8]), B("dark", [3.4, -23.6, 4.5], [7.6, 0.7, 0.7]), B("plate", [3.7, -14.8, 4.5], [6.6, 17.0, 0.35]), B("trim", [3.7, -18.0, 4.5], [3.0, 3.0, 0.6], { rot: [0, 0, Math.PI / 4] }), B("cloth", [3.7, -7.2, 4.5], [6.6, 1.2, 0.45]), B("fur", [0, 0.4, 3.0], [9.0, 2.2, 3.0])] : [])],
    arm: [...(fine ? [0, 1, 2] : [0, 1]).map((i): Box => B(i % 2 ? "dark" : "plate", [2.6 + 0.65 * i, -1.6 + 2.3 * i, 0], [fine ? 4.4 - 0.9 * i : 3.6, 2.2, 6.0], { rot: [0, 0, 0.22 + 0.1 * i], edge: "hem" })), B("dark", [1, 3.8, 0], [4.6, 3.8, 4.6]), B("plate", [1.2, 3.0, 0], [4.8, 4.4, 4.9], { seg: 2, edge: "rim" })],
    leg: [B("dark", [0, 2.6, 0], [4.8, 6.6, 4.8]), B("plate", [0, 2.6, -1.9], [4.5, 5.0, 1.6], { seg: 2, edge: "rim" }), B("dark", [0, 2.8, 0], [4.6, 5.0, 4.6], { seg: 2 }), B("dark", [0, 5.5, -0.5], [4.9, 1.3, 5.9], { seg: 2 })],
  },
  legs: fine ? { body: bell([-5.1, 10.6, -2.2], 1.05) } : {}, boots: {},
});
const girl = (): Set => ({
  helmet: { head: [B("dark", [0, -8.4, 0.2], [9.0, 1.4, 9.0]), B("dark", [0, -3.4, 4.5], [9.4, 8.6, 1.4]), ...both(B("dark", [4.5, -3.4, 0.2], [1.1, 8.6, 8.2])), B("dark", [0, -7.0, -4.4], [8.6, 2.2, 0.9]), B("fur", [3.6, -8.6, -2.4], [2.6, 1.5, 1.0], { rot: [0, 0.2, 0.4] }), B("fur", [5.0, -7.2, -2.4], [1.4, 2.2, 0.9], { rot: [0, 0.2, -0.3] })] },
  chest: {
    body: [B("plate", [0, 5.6, 0], [8.8, 11.6, 4.9]), ...collar("bone", "leather"), B("leather", [0, 9.2, 0], [9.2, 3.0, 5.5]), B("leather", [0, 8.4, 3.6], [6.4, 4.4, 1.6]), B("bone", [0, 9.2, 0], [9.4, 0.5, 5.7]), ...skirt("plate", 7.6, 0.14), ...both(B("leather", [2.4, 18.6, -3.1], [4.3, 0.7, 0.9], { rot: [-0.14, 0, 0] })), B("leather", [0, 18.6, 3.45], [9.0, 0.7, 0.9], { rot: [0.14, 0, 0] }), ...[[-2.6, 14.6], [2.8, 13.2], [1.6, 16.8]].map(([x, y]): Box => B("bone", [x, y, -3.25 - (y - 13) * 0.06], [1.2, 1.2, 0.4], { rot: [-0.14, 0, Math.PI / 4] }))],
    arm: sleeve("plate", "leather"), leg: [B("dark", [0, 2.6, 0], [4.4, 6.6, 4.4]), ...wraps("bone"), ...sandal("leather")],
  },
  legs: {}, boots: {},
});
const R = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((n) => [`ronin_${n}`, () => ronin(n)])) as Record<`ronin_${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`, () => Set>;
export const BELL_SETS: Record<BellTier, () => Set> = { ...R, white_mask: () => white(true), white_robe: () => white(false), old_master: master, woodcutter, storm_lancer: lancer, boatman, potter, iron_monk: monk, red_general: () => general(true), ashigaru: () => general(false), potter_girl: girl };
export const BELL_TIERS = Object.keys(BELL_SETS) as BellTier[];
