// Sculpted armor sets: plates, pauldrons, crests, horns and cloth built from boxes on the posed parts, painted in code
// (no game textures). Tiers "knight" (steel, gold trim, blue plume and cape), "crystal" (the same smith in pale diamond),
// "warlord" (black iron, horns, spikes, ember light) and "guard" (a plain soldier's kit). mobs/armor.ts shows them.
//
// Each plate is a rigid box on a limb segment: 0 above the joint, 1 on the elbow / knee, 2 below it. Units are model
// pixels, y down, the front is -z. The boxes of one segment are merged into one mesh with its own painted atlas.
import * as THREE from "three";
import type { Bend } from "./Mob";
import type { ArmorPiece } from "./armor";
import { BELL_PAL, BELL_SETS, BELL_SPEC, BELL_TIERS, type BellTier } from "./bells3d";

export type SculptedTier = "knight" | "crystal" | "warlord" | "guard" | "horde" | "frost" | "farm" | "void" | "overlord" | "hero" | "hero_dark" | "dawn" | "dawn_plain" | "vesper" | "bastion" | BellTier;
export const SCULPTED: SculptedTier[] = ["knight", "crystal", "warlord", "guard", "horde", "frost", "farm", "void", "overlord", "hero", "hero_dark", "dawn", "dawn_plain", "vesper", "bastion", ...BELL_TIERS];
export const isSculpted = (t: string): t is SculptedTier => (SCULPTED as string[]).includes(t);

import type { Hang, Hung } from "./swing";
import { PATTERN_RES, paintPattern, type Pattern } from "./wagara";
export type V3 = [number, number, number];
export type Swatch = "plate" | "dark" | "trim" | "cloth" | "leather" | "bone" | "fur" | "glow";
/** at: the centre; size; rot (rad); edge: a trim-coloured rim painted round every face, or only along the bottom (a hem) */
export type Box = { m: Swatch; at: V3; size: V3; rot?: V3; edge?: "rim" | "hem"; seg?: 0 | 1 | 2;
  /** the box narrows toward its +y end: that end's x and z size as a share of the other (0 = a point, 1 = straight) */
  taper?: [number, number];
  /** painted evenly from end to end: for a long shape made of several boxes in a row */ flat?: boolean;
  /** the colour its lower (+y) end runs into: dyed hair, a dipped hem */ to?: string;
  /** a woven pattern, drawn finely over the cloth (mobs/wagara.ts) */ pat?: Pattern;
  /** it swings from a hinge (mobs/swing.ts); boxes with the same one move together */ hang?: Hang };
/** arm = both arms (written for the left one, mirrored); arm_l / arm_r = more on that arm only, each in its own space */
export type PartBoxes = Partial<Record<"head" | "body" | "arm" | "leg" | "arm_l" | "arm_r", Box[]>>;
type Fit = { hy: number; bz: number };

const PAL: Record<SculptedTier, Record<Swatch, string>> = {
  ...BELL_PAL,
  knight: { plate: "#c3ccd8", dark: "#5c6675", trim: "#e2ab3c", cloth: "#2450b8", leather: "#4d3424", bone: "#e8e0cc", fur: "#7a6a58", glow: "#57c8ff" },
  crystal: { plate: "#7fe6e4", dark: "#2b8f9c", trim: "#f0c04a", cloth: "#f2f5fa", leather: "#2f4450", bone: "#ffffff", fur: "#dfeaf0", glow: "#b8fff6" },
  warlord: { plate: "#35323b", dark: "#1d1b22", trim: "#7d2420", cloth: "#7a1c1a", leather: "#2c211c", bone: "#cfc2a4", fur: "#4d4038", glow: "#ff6a1e" },
  guard: { plate: "#79808a", dark: "#454a52", trim: "#8a5a34", cloth: "#4a5560", leather: "#5a3f2b", bone: "#cfc2a4", fur: "#5d5044", glow: "#ffcf80" },
  frost: { plate: "#dbe6f2", dark: "#4a6488", trim: "#8fb4d8", cloth: "#f4f8fd", leather: "#3a4a62", bone: "#c4ecff", fur: "#f0f4f8", glow: "#9fe4ff" },
  farm: { plate: "#d8b35a", dark: "#8a6a34", trim: "#a4502c", cloth: "#6a4f34", leather: "#5a3c26", bone: "#e8d8a8", fur: "#c9a24c", glow: "#ffcf80" },
  void: { plate: "#2a2436", dark: "#120f1a", trim: "#4c3678", cloth: "#1e1630", leather: "#1a1622", bone: "#6f6688", fur: "#221c30", glow: "#c45cff" },
  overlord: { plate: "#231d30", dark: "#0e0b15", trim: "#7a4fc0", cloth: "#2a1548", leather: "#17131f", bone: "#a79cc4", fur: "#1c1628", glow: "#c45cff" },
  hero: { plate: "#c3ccd8", dark: "#5c6675", trim: "#e2ab3c", cloth: "#2450b8", leather: "#4d3424", bone: "#e8e0cc", fur: "#7a6a58", glow: "#eaf6ff" },
  hero_dark: { plate: "#c3ccd8", dark: "#5c6675", trim: "#e2ab3c", cloth: "#2450b8", leather: "#4d3424", bone: "#8fa2b8", fur: "#7a6a58", glow: "#57c8ff" },
  dawn: { plate: "#2f3641", dark: "#14171d", trim: "#e9eef4", cloth: "#f07a22", leather: "#1f242c", bone: "#f4f8ff", fur: "#454e5a", glow: "#3fe6ff" },
  dawn_plain: { plate: "#2f3641", dark: "#14171d", trim: "#e9eef4", cloth: "#f07a22", leather: "#1f242c", bone: "#f4f8ff", fur: "#454e5a", glow: "#3fe6ff" },
  vesper: { plate: "#dfe4ee", dark: "#2c2740", trim: "#a08fd0", cloth: "#4a2a78", leather: "#231f33", bone: "#ffffff", fur: "#4a4264", glow: "#ff56dc" },
  bastion: { plate: "#566546", dark: "#1f2426", trim: "#a7ab9c", cloth: "#c8862c", leather: "#2b2f2c", bone: "#d9d2bc", fur: "#37422f", glow: "#ffb02e" },
  horde: { plate: "#4a3038", dark: "#241a20", trim: "#dd9a2c", cloth: "#a3201f", leather: "#6b2420", bone: "#d8c8a4", fur: "#4d3530", glow: "#ff6a1e" },
};
/** how much a set shines, where it is not the usual steel */
const SPEC: Partial<Record<SculptedTier, string>> = { ...BELL_SPEC };
const SHINE: Record<Swatch, number> = { plate: 1, dark: 0.5, trim: 0.9, cloth: 0, leather: 0.1, bone: 0.25, fur: 0, glow: 0 };

/** the same box on both sides of the body (x and the y / z turns mirrored) */
const both = (b: Box): Box[] => [b, { ...b, at: [-b.at[0], b.at[1], b.at[2]], rot: b.rot ? [b.rot[0], -b.rot[1], -b.rot[2]] : undefined }];

// ------------------------------------------------------------------ the sets (arm boxes: +x = away from the body)
const knight = ({ hy, bz }: Fit): Record<ArmorPiece, PartBoxes> => ({
  helmet: { head: [
    { m: "plate", at: [0, -8.1 + hy, 0.1], size: [9.8, 2.4, 9.8] },
    { m: "plate", at: [0, -9.5 + hy, 0.3], size: [7.6, 0.9, 7.8] },
    { m: "plate", at: [0, -3.6 + hy / 2, 4.6], size: [9.8, 7.2 - hy, 1.2] },
    { m: "dark", at: [0, 0.1, 4.9], size: [8.8, 1.8, 1.4], rot: [0.35, 0, 0] },
    ...both({ m: "plate", at: [4.6, -3.6 + hy / 2, 1.0], size: [1.2, 7.2 - hy, 7.4] }),
    ...both({ m: "plate", at: [4.35, -2.0, -3.6], size: [1.7, 4.6, 2.6], edge: "rim" }),
    { m: "trim", at: [0, -6.85 + hy, -4.75], size: [10.2, 1.1, 0.9] },
    ...both({ m: "trim", at: [5.0, -6.85 + hy, 0.2], size: [0.7, 1.1, 9.4] }),
    { m: "trim", at: [0, -7.9 + hy, -5.1], size: [2.0, 2.0, 0.8], rot: [0, 0, Math.PI / 4] },
    { m: "glow", at: [0, -7.9 + hy, -5.55], size: [0.9, 0.9, 0.4], rot: [0, 0, Math.PI / 4] },
    // swept-back wings
    ...both({ m: "trim", at: [5.6, -7.2 + hy, 0.6], size: [0.8, 1.7, 4.2], rot: [0.5, 0.18, 0] }),
    ...both({ m: "bone", at: [5.9, -8.6 + hy, 2.0], size: [0.6, 1.5, 5.4], rot: [0.62, 0.22, 0] }),
    ...both({ m: "bone", at: [5.9, -7.1 + hy, 3.0], size: [0.6, 1.3, 4.2], rot: [0.42, 0.22, 0] }),
    // crest and plume
    { m: "trim", at: [0, -10.1 + hy, 0.4], size: [1.6, 1.0, 8.4] },
    { m: "cloth", at: [0, -11.6 + hy, -2.2], size: [1.7, 2.8, 2.8], rot: [0.25, 0, 0] },
    { m: "cloth", at: [0, -12.5 + hy, 0.4], size: [1.9, 3.8, 3.2], rot: [-0.05, 0, 0] },
    { m: "cloth", at: [0, -12.0 + hy, 3.4], size: [1.9, 3.8, 3.4], rot: [-0.45, 0, 0] },
    { m: "cloth", at: [0, -9.6 + hy, 5.9], size: [1.7, 4.4, 2.8], rot: [-0.2, 0, 0] },
    { m: "cloth", at: [0, -5.8 + hy, 6.9], size: [1.4, 4.4, 2.0], rot: [0.12, 0, 0] },
  ] },
  chest: {
    body: [
      { m: "plate", at: [0, 3.4, -2.95 - bz], size: [8.7, 6.4, 1.5], edge: "rim" },
      { m: "plate", at: [0, 3.0, -3.75 - bz], size: [6.2, 4.0, 0.9] },
      { m: "trim", at: [0, 3.1, -4.2 - bz], size: [2.5, 2.5, 0.6], rot: [0, 0, Math.PI / 4] },
      { m: "glow", at: [0, 3.1, -4.55 - bz], size: [1.3, 1.3, 0.5], rot: [0, 0, Math.PI / 4] },
      { m: "dark", at: [0, 7.5, -2.75 - bz], size: [8.2, 1.5, 1.1] },
      { m: "plate", at: [0, 8.8, -2.85 - bz], size: [8.0, 1.4, 1.2] },
      { m: "plate", at: [0, 4.6, 2.85 + bz], size: [8.7, 8.8, 1.3] },
      ...both({ m: "dark", at: [4.3, 5.4, 0], size: [0.8, 8.2, 4.6 + 2 * bz] }),
      { m: "dark", at: [0, 0.35, -2.9 - bz], size: [6.8, 1.2, 1.7], rot: [0.25, 0, 0] },
      { m: "leather", at: [0, 10.4, 0], size: [9.4, 1.7, 6.0 + 2 * bz] },
      { m: "trim", at: [0, 10.4, -3.2 - bz], size: [2.4, 2.2, 0.8] },
      ...both({ m: "plate", at: [2.95, 13.0, -2.95 - bz], size: [3.0, 4.4, 0.9], rot: [-0.1, 0, 0], edge: "rim" }),
      ...both({ m: "plate", at: [4.95, 12.9, 0], size: [0.9, 4.0, 4.4 + bz], rot: [0, 0, -0.12], edge: "rim" }),
      { m: "cloth", at: [0, 14.2, -3.25 - bz], size: [2.6, 6.6, 0.5], rot: [-0.05, 0, 0], edge: "hem" },
      // the cape, from two clasps
      ...both({ m: "trim", at: [3.6, 0.3, 3.4 + bz], size: [1.8, 1.8, 1.2] }),
      { m: "cloth", at: [0, 5.0, 4.45 + bz], size: [8.8, 9.6, 0.6], rot: [0.1, 0, 0] },
      { m: "cloth", at: [0, 13.6, 5.7 + bz], size: [9.6, 8.4, 0.6], rot: [0.2, 0, 0], edge: "hem" },
    ],
    arm: [
      { m: "dark", at: [1.0, 1.0, 0], size: [4.6, 5.4, 4.6] },
      { m: "plate", at: [2.1, -1.9, 0], size: [5.2, 2.6, 6.4], rot: [0, 0, 0.16], edge: "rim" },
      { m: "plate", at: [1.9, -3.3, 0], size: [3.4, 0.9, 4.8], rot: [0, 0, 0.16] },
      { m: "plate", at: [2.3, 0.35, 0], size: [4.6, 1.7, 5.9], rot: [0, 0, 0.1], edge: "hem" },
      { m: "plate", at: [2.2, 2.0, 0], size: [4.0, 1.5, 5.4], rot: [0, 0, 0.06], edge: "hem" },
      { m: "trim", at: [1.0, 0, 0.6], size: [5.0, 2.0, 4.6], seg: 1 },
      { m: "plate", at: [1.0, 2.7, 0], size: [5.0, 2.8, 5.0], seg: 2 },
      { m: "trim", at: [1.0, 1.2, 0], size: [5.4, 0.9, 5.4], seg: 2 },
      { m: "dark", at: [1.0, 5.1, 0], size: [4.6, 2.2, 4.6], seg: 2 },
    ],
  },
  legs: { leg: [
    { m: "dark", at: [0, 2.6, 0], size: [4.5, 5.6, 4.5] },
    { m: "plate", at: [0, 3.0, -2.3], size: [3.9, 4.6, 1.0] },
    { m: "trim", at: [0, 0, -2.4], size: [4.0, 2.8, 1.6], seg: 1 },
    { m: "plate", at: [0, 0, -3.2], size: [2.2, 1.6, 0.8], seg: 1 },
  ] },
  boots: { leg: [
    { m: "plate", at: [0, 2.7, 0], size: [4.7, 4.2, 4.8], seg: 2 },
    { m: "trim", at: [0, 0.9, 0], size: [5.0, 0.8, 5.1], seg: 2 },
    { m: "plate", at: [0, 2.9, -2.6], size: [2.2, 3.4, 0.8], seg: 2 },
    { m: "dark", at: [0, 5.05, -0.6], size: [4.9, 1.9, 6.2], seg: 2 },
    { m: "trim", at: [0, 4.6, -3.6], size: [3.4, 1.0, 0.7], seg: 2 },
  ] },
});

const warlord = ({ hy, bz }: Fit): Record<ArmorPiece, PartBoxes> => ({
  helmet: { head: [
    { m: "plate", at: [0, -8.3 + hy, 0.1], size: [9.9, 2.6, 9.9] },
    { m: "dark", at: [0, -9.9 + hy, 0.6], size: [7.0, 1.0, 7.4] },
    { m: "plate", at: [0, -3.6 + hy / 2, 4.7], size: [9.9, 7.4 - hy, 1.2] },
    ...both({ m: "plate", at: [4.7, -3.6 + hy / 2, 1.0], size: [1.2, 7.4 - hy, 7.4] }),
    // fangs of the cheek guards, a hard brow
    ...both({ m: "plate", at: [4.4, -2.1 + hy / 4, -3.7], size: [1.6, 5.6 - hy / 2, 2.6], rot: [0, 0, 0.1] }),
    ...both({ m: "bone", at: [4.1, 1.5, -4.3], size: [0.9, 2.2, 0.9], rot: [0, 0, 0.35] }),
    ...both({ m: "dark", at: [2.4, -7.2 + hy, -4.9], size: [5.4, 1.5, 1.2], rot: [0, 0, -0.17] }),
    ...both({ m: "glow", at: [2.5, -8.25 + hy, -5.15], size: [3.6, 0.45, 0.4], rot: [0, 0, -0.17] }),
    // a crown of spikes
    { m: "dark", at: [0, -10.7 + hy, -4.3], size: [1.4, 4.4, 1.0], rot: [-0.12, 0, 0] },
    ...both({ m: "dark", at: [2.7, -10.2 + hy, -4.2], size: [1.1, 3.0, 0.9], rot: [-0.12, 0, 0.16] }),
    // horns: out, then up and forward
    ...both({ m: "trim", at: [5.7, -8.0 + hy, 0], size: [1.4, 3.4, 3.4] }),
    ...both({ m: "bone", at: [7.2, -8.2 + hy, 0], size: [2.8, 2.5, 2.5], rot: [0, 0, -0.2] }),
    ...both({ m: "bone", at: [9.1, -9.4 + hy, -0.3], size: [2.7, 2.1, 2.1], rot: [0, 0, -0.85] }),
    ...both({ m: "bone", at: [10.0, -11.5 + hy, -0.9], size: [1.7, 3.0, 1.7], rot: [0.3, 0, 0.05] }),
    ...both({ m: "bone", at: [9.7, -13.9 + hy, -1.9], size: [1.1, 2.8, 1.1], rot: [0.5, 0, -0.2] }),
  ] },
  chest: {
    body: [
      ...both({ m: "plate", at: [2.3, 3.0, -3.1 - bz], size: [4.6, 5.4, 1.7], rot: [0, -0.16, 0.12], edge: "rim" }),
      { m: "dark", at: [0, 6.9, -2.9 - bz], size: [6.8, 2.0, 1.5] },
      { m: "dark", at: [0, 8.8, -2.85 - bz], size: [5.6, 1.6, 1.4] },
      // the ember heart and its cracks
      { m: "trim", at: [0, 3.3, -4.1 - bz], size: [2.7, 2.7, 0.7], rot: [0, 0, Math.PI / 4] },
      { m: "glow", at: [0, 3.3, -4.5 - bz], size: [1.5, 1.5, 0.5], rot: [0, 0, Math.PI / 4] },
      ...both({ m: "glow", at: [2.6, 1.9, -4.15 - bz], size: [2.6, 0.4, 0.4], rot: [0, -0.16, -0.5] }),
      ...both({ m: "glow", at: [2.3, 5.0, -4.05 - bz], size: [2.2, 0.4, 0.4], rot: [0, -0.16, 0.55] }),
      { m: "plate", at: [0, 5.0, 2.95 + bz], size: [8.8, 8.6, 1.4] },
      ...both({ m: "dark", at: [4.35, 5.4, 0], size: [0.8, 8.4, 4.6 + 2 * bz] }),
      // a fur mantle round the neck and down the back
      { m: "fur", at: [0, 0.7, 3.3 + bz], size: [9.8, 3.0, 2.6] },
      { m: "fur", at: [0, 3.6, 4.1 + bz], size: [8.4, 4.0, 1.4], rot: [0.08, 0, 0] },
      ...both({ m: "fur", at: [3.9, 0.2, 0.2], size: [2.2, 1.6, 6.0 + bz] }),
      { m: "leather", at: [0, 10.5, 0], size: [9.6, 1.9, 6.2 + 2 * bz] },
      { m: "bone", at: [0, 10.5, -3.4 - bz], size: [2.4, 2.4, 0.8], rot: [0, 0, Math.PI / 4] },
      ...both({ m: "plate", at: [3.1, 13.2, -3.2 - bz], size: [3.0, 5.0, 0.9], rot: [-0.12, 0, -0.08], edge: "rim" }),
      ...both({ m: "plate", at: [5.1, 13.0, 0], size: [0.9, 4.6, 4.8 + bz], rot: [0, 0, -0.16], edge: "rim" }),
      { m: "cloth", at: [0, 14.6, -3.35 - bz], size: [2.8, 7.4, 0.5], rot: [-0.05, 0, 0] },
      { m: "cloth", at: [0, 15.0, 3.9 + bz], size: [7.6, 8.0, 0.5], rot: [0.1, 0, 0] },
    ],
    arm: [
      { m: "dark", at: [1.0, 1.0, 0], size: [4.6, 5.4, 4.6] },
      { m: "plate", at: [2.4, -2.0, 0], size: [5.8, 2.8, 7.0], rot: [0, 0, -0.1], edge: "rim" },
      { m: "dark", at: [2.6, 0.3, 0], size: [5.0, 1.9, 6.2], rot: [0, 0, 0.12] },
      { m: "plate", at: [2.3, 2.1, 0], size: [4.2, 1.7, 5.6], rot: [0, 0, 0.08], edge: "hem" },
      { m: "glow", at: [5.35, -1.75, 0], size: [0.4, 0.5, 4.6], rot: [0, 0, -0.1] },
      { m: "bone", at: [4.6, -4.4, 0], size: [1.2, 3.8, 1.2], rot: [0, 0, 0.38] },
      { m: "bone", at: [4.0, -4.0, -2.3], size: [1.0, 2.8, 1.0], rot: [0.3, 0, 0.3] },
      { m: "bone", at: [4.0, -4.0, 2.3], size: [1.0, 2.8, 1.0], rot: [-0.3, 0, 0.3] },
      { m: "dark", at: [1.0, 0, 0.5], size: [5.0, 2.2, 4.8], seg: 1 },
      { m: "bone", at: [1.0, 0.2, 3.6], size: [1.0, 1.0, 2.4], seg: 1 },
      { m: "plate", at: [1.0, 2.7, 0], size: [5.1, 3.0, 5.1], seg: 2, edge: "rim" },
      { m: "dark", at: [1.0, 5.1, 0], size: [4.7, 2.2, 4.7], seg: 2 },
    ],
  },
  legs: { leg: [
    { m: "dark", at: [0, 2.6, 0], size: [4.5, 5.6, 4.5] },
    { m: "plate", at: [0, 0, -2.4], size: [4.2, 3.0, 1.7], seg: 1, edge: "rim" },
    { m: "bone", at: [0, -0.4, -3.8], size: [1.1, 1.1, 2.0], rot: [-0.4, 0, 0], seg: 1 },
  ] },
  boots: { leg: [
    { m: "plate", at: [0, 2.7, 0], size: [4.8, 4.2, 4.9], seg: 2, edge: "rim" },
    { m: "dark", at: [0, 5.05, -0.7], size: [5.0, 1.9, 6.4], seg: 2 },
    { m: "bone", at: [0, 5.2, -4.3], size: [1.2, 1.0, 1.4], seg: 2 },
  ] },
});

/** the piglin rank and file: the soldier's kit in black and red with a gold crest, a tusk each side and a war skirt */
const horde = (fit: Fit): Record<ArmorPiece, PartBoxes> => {
  const g = guard(fit), { hy, bz } = fit;
  g.helmet.head = [...(g.helmet.head ?? []), { m: "trim", at: [0, -11.4 + hy, 0.4], size: [1.3, 3.0, 8.6] }, { m: "trim", at: [0, -7.6 + hy, -5.4], size: [4.2, 2.6, 0.8] },
    ...both({ m: "bone", at: [6.0, -9.4 + hy, -1.4], size: [1.3, 4.6, 1.3], rot: [0.25, 0, -0.45] })];
  g.chest.body = [...(g.chest.body ?? []), { m: "cloth", at: [0, 13.6, -3.4 - bz], size: [3.6, 6.4, 0.6], edge: "hem" }, { m: "cloth", at: [0, 13.6, 3.2 + bz], size: [6.4, 6.6, 0.6], edge: "hem" }, { m: "trim", at: [0, 3.4, -4.1 - bz], size: [2.6, 2.6, 0.6], rot: [0, 0, Math.PI / 4] }];
  g.chest.arm = [...(g.chest.arm ?? []), { m: "bone", at: [4.4, -4.0, 0], size: [1.2, 3.8, 1.2], rot: [0, 0, 0.5] }];
  return g;
};
const guard = ({ hy, bz }: Fit): Record<ArmorPiece, PartBoxes> => ({
  helmet: { head: [
    { m: "plate", at: [0, -8.1 + hy, 0], size: [9.6, 2.2, 9.6] },
    { m: "plate", at: [0, -9.6 + hy, 0], size: [6.8, 1.0, 6.8] },
    { m: "dark", at: [0, -6.9 + hy, 0], size: [11.6, 0.9, 11.6] },
    { m: "trim", at: [0, -10.5 + hy, 0], size: [1.6, 1.2, 1.6] },
    ...both({ m: "leather", at: [4.5, -3.2 + hy / 2, 0.4], size: [0.9, 6.4 - hy, 3.0] }),
  ] },
  chest: {
    body: [
      { m: "plate", at: [0, 3.8, -2.95 - bz], size: [8.4, 7.0, 1.3] },
      { m: "dark", at: [0, 3.8, -3.65 - bz], size: [1.2, 7.0, 0.5] },
      { m: "plate", at: [0, 4.4, 2.85 + bz], size: [8.4, 8.4, 1.2] },
      ...both({ m: "leather", at: [4.3, 5.0, 0], size: [0.7, 7.6, 4.4 + 2 * bz] }),
      { m: "leather", at: [0, 10.3, 0], size: [9.2, 1.6, 5.8 + 2 * bz] },
      { m: "trim", at: [0, 10.3, -3.1 - bz], size: [2.0, 2.0, 0.7] },
      ...both({ m: "leather", at: [2.4, 12.9, -2.95 - bz], size: [3.8, 4.0, 0.7], rot: [-0.08, 0, 0], edge: "hem" }),
    ],
    arm: [
      { m: "plate", at: [1.9, -1.8, 0], size: [4.8, 2.4, 5.8], rot: [0, 0, 0.14] },
      { m: "dark", at: [2.0, 0.3, 0], size: [4.4, 1.6, 5.4], rot: [0, 0, 0.1] },
      { m: "leather", at: [1.0, 2.8, 0], size: [4.8, 3.4, 4.8], seg: 2, edge: "rim" },
    ],
  },
  legs: { leg: [{ m: "leather", at: [0, 0, -2.3], size: [4.0, 2.8, 1.3], seg: 1 }] },
  boots: { leg: [{ m: "leather", at: [0, 2.8, 0], size: [4.6, 4.4, 4.7], seg: 2 }, { m: "dark", at: [0, 5.1, -0.4], size: [4.8, 1.8, 5.8], seg: 2 }] },
});
/** the northern army: pale steel over blue mail, a fur mantle and hood, a crest of ice, a white cloak */
const frost = (fit: Fit): Record<ArmorPiece, PartBoxes> => {
  const k = knight(fit), { hy, bz } = fit;
  return { ...k,
    helmet: { head: [
      { m: "plate", at: [0, -8.1 + hy, 0.1], size: [9.8, 2.4, 9.8] }, { m: "plate", at: [0, -9.6 + hy, 0.3], size: [7.4, 1.0, 7.6] },
      { m: "plate", at: [0, -3.6 + hy / 2, 4.6], size: [9.8, 7.2 - hy, 1.2] },
      ...both({ m: "plate", at: [4.6, -3.6 + hy / 2, 1.2], size: [1.2, 7.2 - hy, 7.0] }), ...both({ m: "plate", at: [4.4, -2.3, -3.4], size: [1.5, 5.0, 2.4], rot: [0, 0, 0.06] }),
      // a brow of fur, the nose guard, a circlet of ice
      { m: "fur", at: [0, -6.9 + hy, -4.5], size: [10.8, 1.7, 1.9] }, ...both({ m: "fur", at: [5.3, -6.9 + hy, 0.6], size: [1.5, 1.7, 9.4] }), { m: "fur", at: [0, -6.9 + hy, 5.4], size: [10.6, 1.7, 1.5] },
      { m: "dark", at: [0, -5.1 + hy, -5.0], size: [1.2, 3.2, 0.9] }, { m: "glow", at: [0, -8.3 + hy, -5.2], size: [1.4, 1.4, 0.7], rot: [0, 0, Math.PI / 4] },
      { m: "bone", at: [0, -12.3 + hy, -1.8], size: [1.7, 5.6, 1.9], rot: [0.14, 0, 0] }, { m: "bone", at: [0, -12.0 + hy, 1.4], size: [1.5, 4.6, 1.8], rot: [-0.2, 0, 0] }, { m: "bone", at: [0, -11.2 + hy, 4.2], size: [1.3, 3.8, 1.6], rot: [-0.5, 0, 0] },
      ...both({ m: "bone", at: [5.7, -10.0 + hy, -0.4], size: [1.1, 5.0, 1.6], rot: [0.12, 0, 0.3] }), ...both({ m: "trim", at: [5.5, -7.9 + hy, 1.4], size: [0.9, 1.8, 3.4] }),
      { m: "fur", at: [0, 0.2, 4.9], size: [9.4, 2.2, 2.2] },
    ] },
    chest: { ...k.chest,
      body: [...(k.chest.body ?? []), { m: "fur", at: [0, 0.5, 3.6 + bz], size: [10.4, 3.2, 2.8] }, ...both({ m: "fur", at: [4.1, 0.0, 0.1], size: [2.6, 2.0, 6.6 + bz] }), ...both({ m: "fur", at: [2.7, 0.9, -3.5 - bz], size: [3.4, 1.9, 1.5], rot: [0, 0, 0.32] })],
      arm: [...(k.chest.arm ?? []), { m: "fur", at: [1.0, 1.0, 0], size: [5.6, 1.2, 5.6], seg: 2 }, { m: "bone", at: [3.4, -4.6, 0], size: [1.2, 3.4, 1.6], rot: [0, 0, 0.35] }] },
    boots: { leg: [...(k.boots.leg ?? []), { m: "fur", at: [0, 0.7, 0], size: [5.5, 1.5, 5.6], seg: 2 }] },
  };
};
/** a farmer called to arms: a straw hat, a leather apron, a scarf, work gloves */
const farm = ({ hy, bz }: Fit): Record<ArmorPiece, PartBoxes> => ({
  helmet: { head: [
    { m: "plate", at: [0, -7.4 + hy, 0], size: [15.6, 0.8, 15.6], edge: "rim" }, { m: "plate", at: [0, -7.9 + hy, 0], size: [12.2, 0.8, 12.2] },
    { m: "plate", at: [0, -9.5 + hy, 0], size: [8.8, 2.8, 8.8] }, { m: "plate", at: [0, -11.2 + hy, 0], size: [6.6, 1.0, 6.6] }, { m: "trim", at: [0, -8.6 + hy, 0], size: [9.2, 1.2, 9.2] },
  ] },
  chest: {
    body: [
      { m: "leather", at: [0, 5.6, -3.7 - bz], size: [6.8, 8.6, 0.6], edge: "hem" }, { m: "leather", at: [0, 14.0, -3.9 - bz], size: [8.0, 7.0, 0.6], rot: [-0.05, 0, 0], edge: "hem" },
      { m: "dark", at: [0, 10.2, 0], size: [9.8, 1.4, 6.9 + 2 * bz] }, ...both({ m: "dark", at: [2.7, 1.6, -3.7 - bz], size: [1.0, 3.6, 0.7] }),
      { m: "trim", at: [0, 0.3, 0], size: [9.4, 1.8, 7.4 + bz] }, { m: "trim", at: [1.8, 2.6, -3.9 - bz], size: [1.8, 4.0, 0.7], rot: [0, 0, 0.2] },
    ],
    arm: [{ m: "leather", at: [1.0, 4.3, 0], size: [4.6, 3.6, 4.6], seg: 2 }, { m: "dark", at: [1.0, 2.4, 0], size: [4.8, 0.9, 4.8], seg: 2 }],
  },
  legs: { leg: [] },
  boots: { leg: [{ m: "leather", at: [0, 3.4, 0], size: [4.6, 3.4, 4.7], seg: 2 }, { m: "dark", at: [0, 5.2, -0.4], size: [4.8, 1.6, 5.6], seg: 2 }] },
});
/** the hero's white shard, hung on the breastplate: lit, or gone out (then it is plain grey stone) */
const hero = (lit: boolean) => (fit: Fit): Record<ArmorPiece, PartBoxes> => {
  const k = knight(fit), z = -4.4 - fit.bz, m: Swatch = lit ? "glow" : "bone";
  return { ...k, chest: { ...k.chest, body: [...(k.chest.body ?? []).filter((b) => b.m !== "glow"), ...both({ m: "leather", at: [1.7, 1.0, z + 0.2], size: [0.6, 2.6, 0.5], rot: [0, 0, 0.8] }), { m: "trim", at: [0, 1.6, z], size: [2.0, 1.2, 1.2] },
    { m, at: [0, 3.0, z - 0.4], size: [2.1, 2.2, 1.5], rot: [0, 0, 0.12] }, { m, at: [0.25, 5.2, z - 0.4], size: [2.1, 2.8, 1.5], rot: [0, 0, 0.12], taper: [0.05, 0.1] }, { m, at: [-1.3, 3.4, z - 0.2], size: [0.9, 2.2, 0.9], rot: [0, 0, 0.5], taper: [0.05, 0.1] }] } };
};
/** two eyes burning under a hood or a crown */
const eyes = (hy: number, w = 2.0, h = 0.9): Box[] => both({ m: "glow", at: [2.0, -4.0 + hy, -4.35], size: [w, h, 0.5], rot: [0, 0, 0.16] });
/** a soldier of the Void: a hood, black scale, torn strips of cloth */
const void_ = (fit: Fit): Record<ArmorPiece, PartBoxes> => {
  const g = guard(fit), { hy, bz } = fit;
  return { ...g,
    helmet: { head: [
      { m: "cloth", at: [0, -8.6 + hy, 0.5], size: [10.4, 2.0, 10.4] }, { m: "cloth", at: [0, -9.9 + hy, 1.8], size: [6.8, 1.4, 7.4], rot: [-0.2, 0, 0] }, { m: "cloth", at: [0, -3.4, 5.0], size: [10.4, 9.0, 1.4] }, ...both({ m: "cloth", at: [5.0, -3.6, 0.6], size: [1.2, 8.6, 9.6] }),
      { m: "cloth", at: [0, -7.5 + hy, -5.2], size: [10.6, 2.2, 1.2], rot: [0.2, 0, 0] }, ...both({ m: "bone", at: [4.4, -10.8 + hy, -2.6], size: [1.1, 4.4, 1.1], rot: [0.3, 0, -0.32], taper: [1, 1] }), { m: "dark", at: [0, -1.4, -4.6], size: [6.8, 2.6, 0.9] }, ...eyes(hy) ] },
    chest: { ...g.chest,
      body: [...(g.chest.body ?? []), { m: "glow", at: [0, 3.6, -4.0 - bz], size: [1.4, 1.4, 0.5], rot: [0, 0, Math.PI / 4] }, { m: "cloth", at: [-2.4, 14.4, -3.4 - bz], size: [2.6, 7.6, 0.5] }, { m: "cloth", at: [1.4, 13.4, -3.5 - bz], size: [3.2, 5.6, 0.5] }, { m: "cloth", at: [0, 6.0, 4.0 + bz], size: [8.6, 12.0, 0.6], rot: [0.08, 0, 0] },
        { m: "cloth", at: [-2.6, 15.2, 5.0 + bz], size: [2.8, 8.0, 0.5], rot: [0.12, 0, 0] }, { m: "cloth", at: [1.6, 14.4, 5.0 + bz], size: [3.6, 6.0, 0.5], rot: [0.12, 0, 0] }],
      arm: [...(g.chest.arm ?? []), { m: "bone", at: [4.0, -3.8, 0], size: [1.1, 3.6, 1.1], rot: [0, 0, 0.55] }] },
  };
};
/** the lord of the Void: a tall crown of spikes, a black mask with burning eyes, blades on the shoulders, a torn cloak */
const overlord = (fit: Fit): Record<ArmorPiece, PartBoxes> => {
  const w = warlord(fit), { hy, bz } = fit;
  return { ...w,
    helmet: { head: [
      { m: "plate", at: [0, -8.3 + hy, 0.1], size: [9.9, 2.6, 9.9] }, { m: "plate", at: [0, -3.6 + hy / 2, 4.7], size: [9.9, 7.4 - hy, 1.2] }, ...both({ m: "plate", at: [4.7, -3.6 + hy / 2, 0.6], size: [1.2, 7.4 - hy, 8.2] }), ...both({ m: "plate", at: [4.0, -1.0, -4.4], size: [2.0, 4.0, 1.4], rot: [0, 0, 0.2] }),
      { m: "trim", at: [0, -7.0 + hy, -5.0], size: [10.4, 1.0, 0.9] }, { m: "dark", at: [0, -1.0, -4.9], size: [3.2, 4.4, 1.0], taper: [1, 1] }, ...eyes(hy, 2.4, 1.0), { m: "glow", at: [0, -8.6 + hy, -5.2], size: [1.6, 1.6, 0.6], rot: [0, 0, Math.PI / 4] },
      { m: "dark", at: [0, -13.4 + hy, -3.8], size: [1.7, 9.0, 1.3], rot: [-0.1, 0, 0] }, ...both({ m: "dark", at: [2.6, -12.4 + hy, -3.7], size: [1.4, 6.8, 1.2], rot: [-0.1, 0, 0.14] }), ...both({ m: "dark", at: [4.8, -11.6 + hy, -2.2], size: [1.3, 5.8, 1.2], rot: [0, 0, 0.3] }),
      ...both({ m: "bone", at: [6.6, -10.4 + hy, 1.4], size: [1.5, 6.4, 1.7], rot: [-0.3, 0, 0.5] }), ...both({ m: "bone", at: [8.6, -13.8 + hy, 2.6], size: [1.1, 4.8, 1.2], rot: [-0.3, 0, 0.2] }) ] },
    chest: { ...w.chest,
      body: [...(w.chest.body ?? []), { m: "cloth", at: [0, 6.0, 5.4 + bz], size: [11.4, 12.0, 0.7], rot: [0.12, 0, 0] }, { m: "cloth", at: [-3.6, 17.0, 6.8 + bz], size: [4.2, 11.0, 0.6], rot: [0.16, 0, 0.05] }, { m: "cloth", at: [0.8, 16.0, 6.8 + bz], size: [3.6, 9.0, 0.6], rot: [0.16, 0, 0] }, { m: "cloth", at: [4.4, 17.0, 6.6 + bz], size: [2.8, 11.4, 0.6], rot: [0.16, 0, -0.06] }],
      arm: [...(w.chest.arm ?? []), { m: "plate", at: [5.0, -5.6, 0], size: [1.4, 7.4, 3.2], rot: [0, 0, 0.62], edge: "rim" }, { m: "glow", at: [5.0, -4.4, 0], size: [0.5, 4.4, 3.6], rot: [0, 0, 0.62] }] },
  };
};
/** Kai: matte graphite plates cut at sharp angles, white edges, a cyan slit across a closed helmet; `dawn_plain` has a dark
 *  collar where the scarf would be */
const dawn = (scarf: boolean) => ({ hy, bz }: Fit): Record<ArmorPiece, PartBoxes> => ({
  helmet: { head: [
    { m: "dark", at: [0, -4.2 + hy, 0], size: [8.9, 8.6, 8.9] },
    { m: "plate", at: [0, -8.6 + hy, 0.4], size: [8.8, 1.8, 9.0] }, { m: "plate", at: [0, -9.6 + hy, 1.0], size: [6.0, 0.9, 7.0] }, { m: "plate", at: [0, -4.4 + hy, 4.7], size: [9.0, 7.4, 1.2] },
    // brow: two plates that meet in a point over the slit
    ...both({ m: "plate", at: [2.45, -6.9 + hy, -4.7], size: [5.4, 2.5, 1.5], rot: [0, -0.1, -0.16] }), ...both({ m: "trim", at: [2.5, -5.75 + hy, -5.25], size: [5.3, 0.45, 0.7], rot: [0, -0.1, -0.16] }),
    ...both({ m: "glow", at: [2.25, -4.55 + hy, -4.7], size: [4.5, 1.15, 0.7], rot: [0, 0, -0.16] }), ...both({ m: "glow", at: [4.62, -4.95 + hy, -3.6], size: [0.5, 1.0, 1.9] }),
    // the jaw: cheeks swept forward to a chin
    ...both({ m: "plate", at: [2.7, -1.7 + hy / 2, -4.7], size: [4.4, 3.7, 1.6], rot: [0, -0.22, 0.22] }), { m: "plate", at: [0, -0.9, -5.3], size: [2.6, 3.0, 1.3], taper: [0.55, 0.8] }, { m: "trim", at: [0, -2.6 + hy / 2, -5.75], size: [0.7, 2.4, 0.5] }, ...both({ m: "dark", at: [1.7, -0.9, -5.75], size: [0.45, 1.6, 0.4], rot: [0, 0, 0.25] }),
    ...both({ m: "plate", at: [4.7, -3.2 + hy / 2, -0.2], size: [1.2, 6.4, 7.6] }), ...both({ m: "fur", at: [5.3, -4.0 + hy, 1.0], size: [0.9, 3.6, 3.6] }), ...both({ m: "glow", at: [5.75, -4.0 + hy, 1.0], size: [0.3, 0.7, 2.2] }),
    // a low fin and two swept blades
    { m: "trim", at: [0, -10.5 + hy, 1.2], size: [1.0, 1.7, 8.0], rot: [-0.1, 0, 0] }, { m: "plate", at: [0, -9.9 + hy, 4.6], size: [1.6, 2.4, 3.6], rot: [-0.35, 0, 0] },
    ...both({ m: "trim", at: [5.7, -7.2 + hy, 2.6], size: [0.5, 1.2, 6.4], rot: [0.34, 0.14, 0] }), ...both({ m: "plate", at: [5.5, -5.9 + hy, 3.6], size: [0.7, 1.5, 4.8], rot: [0.24, 0.14, 0] }),
    { m: "dark", at: [0, 0.2, 4.6], size: [8.0, 1.8, 1.4] },
  ] },
  chest: {
    body: [
      { m: "dark", at: [0, 5.6, 0], size: [8.5, 11.6, 4.7 + 2 * bz] },
      // the breast: two plates and a keel, the light runs down the seam
      ...both({ m: "plate", at: [2.35, 2.9, -3.0 - bz], size: [4.5, 5.2, 1.7], rot: [0.08, 0.16, -0.05] }), ...both({ m: "trim", at: [2.5, 5.6, -3.25 - bz], size: [4.0, 0.55, 1.4], rot: [0.08, 0.16, -0.2] }), ...both({ m: "fur", at: [3.0, 1.5, -3.85 - bz], size: [2.0, 1.1, 0.5], rot: [0, 0.16, -0.05] }),
      { m: "glow", at: [0, 4.0, -3.9 - bz], size: [0.55, 3.2, 0.5] }, { m: "glow", at: [0, 2.7, -4.0 - bz], size: [1.4, 1.4, 0.5], rot: [0, 0, Math.PI / 4] }, ...both({ m: "trim", at: [1.0, 2.4, -3.95 - bz], size: [0.4, 2.2, 0.6], rot: [0, 0, 0.55] }),   // low enough for a bowed chin
      // the belly in bands, a belt with pouches, hip plates
      ...[6.9, 8.2, 9.5].map((y, i): Box => ({ m: i % 2 ? "leather" : "fur", at: [0, y, -2.7 - bz], size: [6.6 - 0.4 * i, 1.05, 0.9] })), { m: "leather", at: [0, 10.9, 0], size: [8.9, 1.5, 5.3 + 2 * bz] }, { m: "trim", at: [0, 10.9, -2.9 - bz], size: [1.9, 1.7, 0.7] }, ...both({ m: "fur", at: [3.0, 11.3, -3.0 - bz], size: [1.8, 2.2, 1.0] }),
      ...both({ m: "plate", at: [4.6, 13.2, 0.1], size: [0.9, 4.2, 4.4 + bz], rot: [0, 0, -0.14], taper: [0.8, 0.6] }), ...both({ m: "trim", at: [4.95, 14.9, 0.1], size: [0.5, 0.7, 3.4 + bz], rot: [0, 0, -0.14] }), { m: "cloth", at: [-2.6, 14.0, -2.9 - bz], size: [2.4, 5.6, 0.4], rot: [-0.04, 0, 0.04] },
      // back: a slim pack with two lit vents, a spine
      { m: "plate", at: [0, 3.4, 3.1 + bz], size: [7.6, 6.2, 1.6] }, { m: "fur", at: [0, 3.6, 4.2 + bz], size: [3.4, 5.6, 1.4] }, ...both({ m: "glow", at: [2.6, 3.2, 3.95 + bz], size: [0.6, 3.4, 0.4], rot: [0, 0, 0.2] }), { m: "trim", at: [0, 0.8, 4.0 + bz], size: [5.0, 0.6, 1.2] }, ...[7.4, 8.8].map((y): Box => ({ m: "fur", at: [0, y, 2.9 + bz], size: [2.2, 1.0, 1.1] })),
      // the scarf round his neck, or the collar of the suit
      ...(scarf ? [{ m: "cloth", at: [0, -0.1, 0.1], size: [8.8, 1.9, 6.6 + bz] }, { m: "cloth", at: [0.6, 0.9, -3.2 - bz], size: [6.4, 1.9, 1.7], rot: [0.2, 0, 0.1] }, { m: "cloth", at: [0, -0.5, 3.4 + bz], size: [7.4, 2.0, 1.8] }, { m: "cloth", at: [1.7, 0.3, 4.5 + bz], size: [2.2, 2.0, 1.4], rot: [0.2, 0, 0.3] }] as Box[]
        : [{ m: "dark", at: [0, 0.2, 0.1], size: [8.4, 1.3, 5.6 + bz] }, { m: "fur", at: [0, 0.7, -2.6 - bz], size: [5.2, 1.0, 1.0], rot: [0.2, 0, 0] }, { m: "fur", at: [0, -0.1, 3.0 + bz], size: [7.0, 1.4, 1.2] }] as Box[]),
    ],
    arm: [
      { m: "dark", at: [1.0, 1.0, 0], size: [4.5, 6.0, 4.5] },
      { m: "plate", at: [2.1, -1.9, 0], size: [4.6, 2.5, 5.8], rot: [0, 0, 0.3], taper: [0.92, 0.8] }, { m: "trim", at: [3.0, -3.0, 0], size: [3.4, 0.55, 5.2], rot: [0, 0, 0.3] }, { m: "plate", at: [3.5, 0.0, 0], size: [1.3, 3.4, 5.0], rot: [0, 0, 0.14], taper: [1, 0.7] }, { m: "glow", at: [4.25, -0.2, 0], size: [0.3, 0.6, 2.8], rot: [0, 0, 0.14] },
      { m: "fur", at: [1.0, 0, 1.4], size: [4.8, 2.2, 2.4], seg: 1 }, { m: "plate", at: [1.2, 2.9, 0], size: [4.9, 3.9, 5.0], seg: 2, taper: [0.9, 0.9] }, { m: "plate", at: [3.6, 2.5, 0.3], size: [1.0, 4.8, 3.2], rot: [0, 0, 0.06], seg: 2, taper: [0.7, 0.6] }, { m: "trim", at: [4.1, 1.4, 0.3], size: [0.5, 3.0, 0.7], seg: 2 }, { m: "glow", at: [1.2, 1.3, 0], size: [5.0, 0.4, 5.1], seg: 2 }, { m: "dark", at: [1.0, 5.2, 0], size: [4.5, 2.0, 4.5], seg: 2 },
    ],
  },
  legs: { leg: [
    { m: "dark", at: [0, 2.6, 0], size: [4.5, 5.6, 4.5] }, { m: "plate", at: [0.2, 2.6, -2.3], size: [3.7, 4.4, 1.0], taper: [0.8, 1] }, { m: "plate", at: [2.2, 2.4, 0], size: [0.8, 4.8, 3.6], taper: [1, 0.7] }, { m: "trim", at: [2.65, 1.6, 0], size: [0.35, 2.6, 0.8] },
    { m: "plate", at: [0, -0.2, -2.5], size: [3.6, 2.8, 1.5], seg: 1, taper: [0.7, 0.8] }, { m: "glow", at: [0, -0.3, -3.35], size: [1.7, 0.45, 0.3], seg: 1 },
  ] },
  boots: { leg: [
    { m: "plate", at: [0, 2.6, 0], size: [4.6, 4.4, 4.7], seg: 2 }, { m: "plate", at: [0, 2.2, -2.7], size: [2.6, 4.2, 1.0], seg: 2, taper: [0.7, 1] }, { m: "trim", at: [0, 2.0, -3.25], size: [0.6, 3.0, 0.4], seg: 2 }, { m: "fur", at: [0, 2.4, 2.6], size: [2.4, 3.4, 0.8], seg: 2 },
    { m: "dark", at: [0, 5.1, -0.6], size: [4.9, 1.9, 6.2], seg: 2 }, { m: "plate", at: [0, 4.5, -2.9], size: [4.0, 1.2, 1.9], rot: [0.25, 0, 0], seg: 2 }, { m: "trim", at: [0, 5.85, -0.6], size: [5.1, 0.4, 6.5], seg: 2 },
  ] },
});
/** Rin: slim pearl plates over a violet suit, a lit band across her eyes, one long pauldron on the outer side */
const vesper = ({ bz }: Fit): Record<ArmorPiece, PartBoxes> => ({
  helmet: { head: [
    // a visor and a crest; her hair stays free
    { m: "dark", at: [0, -4.1, -4.55], size: [8.6, 2.5, 0.9] }, { m: "glow", at: [0, -4.1, -5.0], size: [8.0, 1.1, 0.5] }, ...both({ m: "glow", at: [4.35, -4.1, -3.2], size: [0.5, 1.1, 3.2] }), ...both({ m: "plate", at: [2.3, -5.6, -5.0], size: [4.6, 0.9, 1.0], rot: [0, -0.06, -0.1] }), ...both({ m: "plate", at: [4.75, -4.4, -2.2], size: [1.1, 2.6, 4.6] }),
    ...both({ m: "plate", at: [5.1, -4.4, 0.8], size: [1.3, 3.8, 3.8] }), ...both({ m: "glow", at: [5.8, -4.4, 0.8], size: [0.3, 1.6, 1.6], rot: [Math.PI / 4, 0, 0] }), ...both({ m: "trim", at: [5.4, -7.6, 2.6], size: [0.6, 5.6, 1.5], rot: [-0.62, 0, 0.1], taper: [0.8, 0.5] }), ...both({ m: "plate", at: [5.2, -6.0, 3.2], size: [0.7, 3.8, 1.3], rot: [-0.85, 0, 0.08] }),
    { m: "plate", at: [0, -8.75, -1.0], size: [3.0, 0.9, 7.6], taper: [0.7, 0.9] }, { m: "glow", at: [0, -8.4, -5.0], size: [0.8, 1.6, 0.5], rot: [0, 0, Math.PI / 4] }, { m: "trim", at: [0, -7.2, -4.9], size: [1.6, 2.0, 0.6], taper: [0.3, 1] },
  ] },
  chest: {
    body: [
      { m: "dark", at: [0, 5.6, 0], size: [8.3, 11.4, 4.5 + 2 * bz] },
      ...both({ m: "plate", at: [2.1, 2.9, -2.75 - bz], size: [4.0, 4.2, 1.5], rot: [0.14, 0.14, 0.06], taper: [0.9, 0.9] }), ...both({ m: "trim", at: [2.2, 0.7, -2.9 - bz], size: [3.6, 0.5, 1.2], rot: [0, 0.14, 0.16] }), { m: "glow", at: [0, 2.3, -3.5 - bz], size: [1.0, 1.7, 0.6], rot: [0, 0, Math.PI / 4] }, { m: "trim", at: [0, 4.6, -3.1 - bz], size: [0.7, 3.4, 0.7], taper: [0.4, 1] },
      ...both({ m: "plate", at: [2.7, 6.9, -2.5 - bz], size: [1.9, 3.8, 0.8], rot: [0, 0.1, 0.32], taper: [0.5, 1] }), ...both({ m: "glow", at: [1.3, 7.4, -2.5 - bz], size: [0.35, 3.0, 0.3], rot: [0, 0, 0.32] }), { m: "leather", at: [0, 10.4, 0], size: [8.7, 1.3, 5.0 + 2 * bz] }, { m: "trim", at: [0, 10.4, -2.75 - bz], size: [2.2, 1.2, 0.6] },
      ...both({ m: "plate", at: [4.4, 12.6, 0], size: [0.8, 4.4, 4.0 + bz], rot: [0, 0, -0.16], taper: [1, 0.45] }), ...both({ m: "plate", at: [2.9, 12.3, -2.6 - bz], size: [2.0, 3.8, 0.7], rot: [-0.08, 0, -0.1], taper: [0.4, 1] }), { m: "cloth", at: [0, 13.6, 2.8 + bz], size: [7.6, 6.0, 0.5], rot: [0.12, 0, 0], edge: "hem" },
      { m: "plate", at: [0, 2.8, 2.8 + bz], size: [6.6, 4.6, 1.1], taper: [0.7, 1] }, { m: "glow", at: [0, 3.4, 3.4 + bz], size: [0.5, 4.8, 0.3] }, ...both({ m: "trim", at: [1.9, 1.6, 3.5 + bz], size: [0.5, 3.0, 0.5], rot: [0, 0, 0.5] }), { m: "trim", at: [0, -0.1, 0.1], size: [6.8, 1.1, 5.2 + bz] }, { m: "leather", at: [-0.4, 4.4, -3.3 - bz], size: [0.9, 9.8, 0.4], rot: [0, 0, 0.7] },
    ],
    arm: [
      { m: "dark", at: [0.6, 1.0, 0], size: [3.9, 6.0, 4.4] }, { m: "plate", at: [1.7, -2.0, 0], size: [3.8, 1.8, 5.2], rot: [0, 0, 0.36], taper: [0.9, 0.7] }, { m: "plate", at: [2.7, -0.4, 0], size: [1.0, 3.4, 4.4], rot: [0, 0, 0.12], taper: [1, 0.4] }, { m: "trim", at: [2.6, -2.7, 0], size: [2.6, 0.45, 4.4], rot: [0, 0, 0.36] }, { m: "glow", at: [3.25, -0.6, 0], size: [0.3, 1.8, 0.5], rot: [0, 0, 0.12] },
      { m: "plate", at: [0.7, 2.8, 0], size: [4.1, 3.4, 4.6], seg: 2, taper: [0.92, 0.92] }, { m: "trim", at: [0.7, 1.2, 0], size: [4.4, 0.45, 4.9], seg: 2 }, { m: "plate", at: [2.9, 1.6, 0.8], size: [0.6, 5.0, 2.2], rot: [0.1, 0, 0], seg: 2, taper: [0.8, 0.3] }, { m: "glow", at: [2.85, 3.2, -0.6], size: [0.3, 2.0, 0.4], seg: 2 }, { m: "dark", at: [0.6, 5.2, 0], size: [3.9, 1.9, 4.4], seg: 2 },
    ],
  },
  legs: { leg: [
    { m: "dark", at: [0, 2.6, 0], size: [4.3, 5.6, 4.3] }, { m: "plate", at: [0.6, 3.0, -2.2], size: [2.6, 4.0, 0.8], rot: [0, -0.1, 0.1], taper: [0.5, 1] }, { m: "glow", at: [2.15, 2.6, 0.4], size: [0.3, 3.6, 0.4] }, { m: "plate", at: [0, -0.2, -2.35], size: [2.8, 2.6, 1.2], seg: 1, taper: [0.6, 0.9] }, { m: "trim", at: [0, 1.0, -2.6], size: [2.0, 0.5, 0.8], seg: 1 },
  ] },
  boots: { leg: [
    { m: "plate", at: [0, 2.4, 0], size: [4.4, 4.8, 4.5], seg: 2, taper: [0.94, 0.94] }, { m: "plate", at: [0, 1.4, -2.5], size: [2.0, 4.6, 0.8], seg: 2, taper: [0.3, 1] }, { m: "trim", at: [0, 0.2, 0], size: [4.7, 0.45, 4.8], seg: 2 }, { m: "glow", at: [0, 3.4, 2.35], size: [0.5, 2.4, 0.3], seg: 2 }, { m: "dark", at: [0, 5.3, -0.5], size: [4.6, 1.5, 5.8], seg: 2 }, { m: "plate", at: [0, 4.7, -2.7], size: [3.4, 1.0, 1.8], rot: [0.3, 0, 0], seg: 2 },
  ] },
});
/** Boro: a walking gate: moss-green steel as thick as a door, a collar he looks out of, two amber lamps and a slit */
const bastion = ({ bz }: Fit): Record<ArmorPiece, PartBoxes> => ({
  helmet: { head: [
    { m: "dark", at: [0, -4.0, 0], size: [8.9, 8.6, 8.9] }, { m: "plate", at: [0, -8.6, 0.2], size: [9.6, 2.2, 9.8], edge: "rim" }, { m: "plate", at: [0, -10.0, 0.4], size: [6.8, 1.0, 7.4] }, { m: "trim", at: [0, -9.4, 0.2], size: [2.2, 2.6, 9.2] }, { m: "plate", at: [0, -4.4, 4.8], size: [9.4, 7.6, 1.3] }, ...both({ m: "plate", at: [4.8, -4.2, 0.6], size: [1.3, 7.6, 7.8] }),
    { m: "plate", at: [0, -6.6, -4.9], size: [9.6, 2.0, 1.5] }, { m: "dark", at: [0, -4.7, -4.7], size: [8.8, 1.9, 0.8] }, { m: "glow", at: [0, -4.7, -5.0], size: [7.4, 0.8, 0.5] }, { m: "plate", at: [0, -2.0, -5.0], size: [9.2, 3.7, 1.6], edge: "rim" }, ...[-2.4, -0.8, 0.8, 2.4].map((x): Box => ({ m: "dark", at: [x, -1.8, -5.9], size: [0.7, 2.2, 0.4] })),
    ...both({ m: "trim", at: [5.7, -4.4, 0.2], size: [1.0, 3.2, 3.2] }), ...both({ m: "glow", at: [5.0, -8.6, -4.4], size: [1.6, 1.5, 1.2] }), ...both({ m: "dark", at: [5.0, -8.6, -3.6], size: [2.2, 2.1, 1.4] }), { m: "trim", at: [3.4, -12.2, 3.0], size: [0.5, 4.0, 0.5] },
  ] },
  chest: {
    body: [
      { m: "dark", at: [0, 5.6, 0], size: [8.6, 11.8, 5.0 + 2 * bz] }, { m: "plate", at: [0, 3.3, -3.6 - bz], size: [10.4, 6.8, 2.8], edge: "rim" }, { m: "plate", at: [0, 1.2, -4.6 - bz], size: [9.4, 2.6, 1.7], rot: [0.4, 0, 0] },
      { m: "dark", at: [0, 3.9, -5.1 - bz], size: [3.8, 3.8, 0.8], rot: [0, 0, Math.PI / 4] }, { m: "glow", at: [0, 3.9, -5.5 - bz], size: [2.3, 2.3, 0.6], rot: [0, 0, Math.PI / 4] }, { m: "trim", at: [0, 3.9, -5.7 - bz], size: [0.7, 3.4, 0.5] }, { m: "trim", at: [0, 3.9, -5.7 - bz], size: [3.4, 0.7, 0.5] }, ...both({ m: "fur", at: [3.8, 4.6, -5.1 - bz], size: [1.6, 2.6, 0.6] }), ...both({ m: "bone", at: [3.8, 6.3, -4.9 - bz], size: [2.0, 0.5, 0.6] }),
      { m: "plate", at: [0, 8.0, -3.1 - bz], size: [8.8, 2.0, 1.9] }, { m: "leather", at: [0, 10.4, 0], size: [9.8, 2.0, 6.2 + 2 * bz] }, { m: "trim", at: [0, 10.4, -3.4 - bz], size: [3.4, 2.4, 0.9] }, ...both({ m: "fur", at: [3.8, 10.9, -3.4 - bz], size: [1.9, 2.6, 1.4] }), { m: "plate", at: [0, 14.0, -3.3 - bz], size: [3.6, 5.6, 1.1], edge: "rim", taper: [0.7, 1] }, ...both({ m: "plate", at: [5.2, 13.4, 0], size: [1.4, 5.0, 5.4 + bz], rot: [0, 0, -0.16], edge: "rim" }),
      // the collar and the pack: two tanks, an amber core
      { m: "plate", at: [0, -1.0, 4.4 + bz], size: [11.4, 4.4, 1.8], edge: "rim" }, ...both({ m: "plate", at: [5.6, -0.6, 0.6], size: [1.5, 3.4, 7.6 + bz], rot: [0, 0, 0.12] }), { m: "dark", at: [0, 4.4, 4.2 + bz], size: [9.0, 8.4, 3.0] }, ...both({ m: "plate", at: [2.7, 4.2, 6.0 + bz], size: [3.4, 8.2, 3.0], edge: "rim" }), { m: "glow", at: [0, 4.2, 6.2 + bz], size: [1.0, 5.4, 1.4] }, ...both({ m: "trim", at: [2.7, -0.4, 6.0 + bz], size: [2.0, 1.4, 1.8] }),
    ],
    arm: [
      { m: "dark", at: [1.0, 1.0, 0], size: [4.7, 6.2, 4.7] }, { m: "plate", at: [2.7, -2.4, 0], size: [6.8, 4.2, 7.8], rot: [0, 0, 0.18], edge: "rim" }, { m: "plate", at: [2.9, -4.9, 0], size: [5.0, 1.4, 6.0], rot: [0, 0, 0.18] }, { m: "plate", at: [3.5, 1.0, 0], size: [4.2, 3.0, 6.8], rot: [0, 0, 0.1], edge: "rim" }, { m: "glow", at: [6.1, -2.2, 0], size: [0.5, 1.0, 4.2], rot: [0, 0, 0.18] }, { m: "bone", at: [3.0, -2.6, -4.0], size: [3.6, 0.7, 0.4], rot: [0, 0, 0.18] },
      { m: "trim", at: [1.0, 0, 0.6], size: [5.2, 2.4, 5.0], seg: 1 }, { m: "plate", at: [1.2, 2.9, 0], size: [6.2, 4.4, 6.2], seg: 2, edge: "rim" }, { m: "glow", at: [4.4, 2.8, 0], size: [0.4, 0.8, 3.4], seg: 2 }, { m: "dark", at: [1.0, 5.5, 0], size: [5.2, 2.2, 5.2], seg: 2 },
    ],
  },
  legs: { leg: [{ m: "dark", at: [0, 2.6, 0], size: [4.6, 5.6, 4.7] }, { m: "plate", at: [0.2, 2.6, -2.5], size: [4.3, 5.0, 1.5], edge: "rim" }, { m: "plate", at: [2.4, 2.4, 0], size: [1.2, 5.0, 4.4] }, { m: "trim", at: [0, 0, -2.9], size: [4.2, 3.2, 1.8], seg: 1 }, { m: "glow", at: [0, 0, -3.9], size: [1.6, 0.8, 0.4], seg: 1 }] },
  boots: { leg: [{ m: "plate", at: [0, 2.6, 0], size: [5.0, 4.6, 5.4], seg: 2, edge: "rim" }, { m: "plate", at: [0, 2.4, -3.0], size: [3.2, 4.2, 1.2], seg: 2 }, { m: "dark", at: [0, 5.0, -0.6], size: [5.2, 2.1, 7.0], seg: 2 }, { m: "plate", at: [0, 4.4, -3.4], size: [4.6, 1.6, 2.2], seg: 2 }, { m: "trim", at: [0, 5.7, -0.6], size: [5.4, 0.6, 7.3], seg: 2 }] },
});
const SETS: Record<SculptedTier, (fit: Fit) => Record<ArmorPiece, PartBoxes>> = { ...BELL_SETS, dawn: dawn(true), dawn_plain: dawn(false), vesper, bastion, void: void_, overlord, hero: hero(true), hero_dark: hero(false), knight, crystal: knight, warlord, guard, horde, frost, farm };

// ------------------------------------------------------------------ painting
const RES0 = 2;                                                   // painted dots per model pixel
const h01 = (a: number, b: number, c: number) => { const x = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return x - Math.floor(x); };
type Rect = { x: number; y: number; w: number; h: number };
/** one face: lit from its top, a bright upper edge, a dark lower one, a little wear; an optional trim rim or hem */
const paintFace = (g: CanvasRenderingContext2D, r: Rect, b: Box, pal: Record<Swatch, string>, seed: number, lower?: number) => {
  const tip = b.to ? new THREE.Color(b.to).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace) : null;
  const base = new THREE.Color(pal[b.m]).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace), trim = new THREE.Color(pal.trim).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  const soft = b.m === "cloth" || b.m === "fur" || b.m === "leather";
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const v = (y + 0.5) / r.h, side = x === 0 || x === r.w - 1, end = y === 0 || y === r.h - 1;
    const rim = b.edge === "rim" && r.w > 4 && r.h > 4 && (side || end), hem = b.edge === "hem" && r.h > 2 && y >= r.h - (r.h > 6 ? 2 : 1);
    let k = b.flat ? 1.02 + (h01(x, y, seed) - 0.5) * 0.05 : 1.1 - 0.24 * v + (h01(x, y, seed) - 0.5) * (b.m === "fur" ? 0.42 : soft ? 0.1 : 0.07);
    if (b.m === "cloth") k += 0.09 * Math.sin(x * 1.5 + seed);                         // folds
    if (!soft && !b.flat && b.m !== "glow") { if (y === 0) k += 0.2; if (y === r.h - 1) k -= 0.2; if (x === r.w - 1) k -= 0.08; }
    if (b.edge === "rim" && !rim && r.w > 6 && r.h > 6 && (x === 1 || y === 1)) k -= 0.18;   // the plate sinks behind its rim
    let c = rim || hem ? trim : base;
    if (tip && !rim && !hem) { const t = lower === undefined ? Math.pow(v, 1.4) : lower; c = { r: base.r + (tip.r - base.r) * t, g: base.g + (tip.g - base.g) * t, b: base.b + (tip.b - base.b) * t }; }
    if (b.m === "glow") k = 1;
    const u = (t: number) => Math.round(255 * Math.max(0, Math.min(1, t * k)));
    g.fillStyle = `rgb(${u(c.r)},${u(c.g)},${u(c.b)})`;
    g.fillRect(r.x + x, r.y + y, 1, 1);
  }
};
const ONE = new THREE.Vector3(1, 1, 1);
// a face: its normal, its right and its down direction (model space, y down), and which sizes it spans
const FACES: { n: V3; r: V3; d: V3; w: 0 | 1 | 2; h: 0 | 1 | 2 }[] = [
  { n: [0, 0, -1], r: [-1, 0, 0], d: [0, 1, 0], w: 0, h: 1 }, { n: [0, 0, 1], r: [1, 0, 0], d: [0, 1, 0], w: 0, h: 1 },
  { n: [1, 0, 0], r: [0, 0, -1], d: [0, 1, 0], w: 2, h: 1 }, { n: [-1, 0, 0], r: [0, 0, 1], d: [0, 1, 0], w: 2, h: 1 },
  { n: [0, -1, 0], r: [1, 0, 0], d: [0, 0, -1], w: 0, h: 2 }, { n: [0, 1, 0], r: [1, 0, 0], d: [0, 0, 1], w: 0, h: 2 },
];

/** the boxes as one mesh with its own painted picture; the glowing ones as a second, unlit mesh */
export const sculpt = (boxes: Box[], pal: Record<Swatch, string>, specular: string, seed0: number, glow1 = 1.6): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  for (const [glow, fine] of [[false, false], [true, false], [false, true]] as const) {
    const list = boxes.filter((b) => !b.pat === !fine && (b.m === "glow") === glow);
    if (!list.length) continue;
    // shelf-pack every face
    const W = fine ? 1024 : 128, RES = fine ? PATTERN_RES : RES0, gap = fine ? 4 : 0, rects: Rect[] = [];
    let px = 0, py = 0, row = 0;
    for (const b of list) for (const f of FACES) {
      const w = Math.max(1, Math.round(b.size[f.w] * RES)), h = Math.max(1, Math.round(b.size[f.h] * RES));
      if (px + w > W) { px = 0; py += row; row = 0; }
      rects.push({ x: px, y: py, w, h }); px += w + gap; row = Math.max(row, h + gap);
    }
    const H = py + row, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const sp = document.createElement("canvas"); sp.width = W; sp.height = H;
    const g = cv.getContext("2d")!, gs = sp.getContext("2d")!;
    const pos: number[] = [], nrm: number[] = [], uv: number[] = [];
    list.forEach((b, i) => {
      const e = new THREE.Euler(...(b.rot ?? [0, 0, 0])), half = b.size.map((v) => v / 2);
      FACES.forEach((f, j) => {
        const r = rects[i * 6 + j];
        const lower = f.n[1] < 0 ? 0 : f.n[1] > 0 ? 1 : undefined;
        if (b.pat) paintPattern(g, r, pal[b.m], b.to, b.pat, seed0 + i * 7 + j, lower); else paintFace(g, r, b, pal, seed0 + i * 7 + j, lower);
        const s = Math.round(255 * SHINE[b.m]); gs.fillStyle = `rgb(${s},${s},${s})`; gs.fillRect(r.x, r.y, r.w, r.h);
        const n = new THREE.Vector3(...f.n), R = new THREE.Vector3(...f.r), D = new THREE.Vector3(...f.d);
        const at = (a: number, c: number) => new THREE.Vector3(n.x + R.x * a + D.x * c, n.y + R.y * a + D.y * c, n.z + R.z * a + D.z * c)
          .multiply(new THREE.Vector3(half[0], half[1], half[2])).multiply(b.taper && n.y + R.y * a + D.y * c > 0 ? new THREE.Vector3(b.taper[0], 1, b.taper[1]) : ONE).applyEuler(e).add(new THREE.Vector3(...b.at));
        const q = [at(-1, -1), at(-1, 1), at(1, 1), at(1, -1)], N = n.clone().applyEuler(e);
        if (b.taper && f.n[1] === 0) { const s = q[2].clone().sub(q[0]).cross(q[3].clone().sub(q[1])); if (s.lengthSq() > 1e-9) N.copy(s.normalize().multiplyScalar(Math.sign(s.dot(N)) || 1)); }
        const U = [[r.x, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h], [r.x + r.w, r.y]];
        // wind the quad so its front is outside
        const ok = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).dot(N) > 0;
        for (const k of ok ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(q[k].x, q[k].y, q[k].z); nrm.push(N.x, N.y, N.z); uv.push(U[k][0] / W, 1 - U[k][1] / H); }
      });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const tex = (c: HTMLCanvasElement, srgb: boolean) => { const t = new THREE.CanvasTexture(c); if (fine) { t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 16; } else { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const m = new THREE.Mesh(geo, glow ? new THREE.MeshBasicMaterial({ map: tex(cv, true), color: new THREE.Color(glow1, glow1, glow1) })
      : new THREE.MeshPhongMaterial({ map: tex(cv, true), specularMap: tex(sp, false), specular: new THREE.Color(specular), shininess: 26 }));
    m.castShadow = !glow; m.receiveShadow = !glow;
    out.push(m);
  }
  return out;
};

/** build one piece of a sculpted set on the posed parts; returns its meshes (already added, armor.ts toggles them) */
export const buildSculpted = (parts: Map<string, THREE.Group>, tier: SculptedTier, piece: ArmorPiece): { pn: string; mesh: THREE.Mesh }[] => {
  const illager = parts.has("arms") && parts.has("right_arm");
  const set = SETS[tier](illager ? { hy: -2, bz: 1.3 } : { hy: 0, bz: 0 })[piece], out: { pn: string; mesh: THREE.Mesh }[] = [];
  const put = (pn: string, boxes: Box[], seed: number) => {
    const grp = parts.get(pn);
    if (!grp) return;
    const b = grp.userData.bend as Bend | undefined;
    for (const seg of [0, 1, 2] as const) {
      const list = boxes.filter((x) => (x.seg ?? 0) === seg);
      if (!list.length) continue;
      const host = seg === 0 || !b ? grp : seg === 1 ? b.mid : b.low;
      const spec = SPEC[tier] ?? (tier === "warlord" || tier === "void" || tier === "overlord" ? "#6a5a58" : "#8d8a84"), hinges = new Map<Hang, THREE.Group>();
      for (const hang of new Set(list.map((x) => x.hang))) for (const mesh of sculpt(list.filter((x) => x.hang === hang), PAL[tier], spec, seed + seg * 31)) {
        out.push({ pn, mesh });
        if (!hang) { host.add(mesh); continue; }
        // a hinge: the mesh keeps its place, the group turns about the hinge (a chain's next hinge is inside the one before)
        let g = hinges.get(hang);
        if (!g) {
          hinges.set(hang, (g = new THREE.Group()));
          const up = hang.after && hinges.get(hang.after), o = up ? hang.after!.at : [0, 0, 0];
          g.position.set(hang.at[0] - o[0], hang.at[1] - o[1], hang.at[2] - o[2]); (up || host).add(g);
        }
        mesh.position.set(-hang.at[0], -hang.at[1], -hang.at[2]); g.add(mesh);
        ((grp.userData.hung as Hung[] | undefined) ?? (grp.userData.hung = [] as Hung[])).push({ hang, group: g, mesh });
      }
    }
  };
  const flip = (l: Box[]) => l.map((b) => both(b)[1]);
  if (set.head) put("head", set.head, 1);
  if (set.body) put("body", set.body, 101);
  if (set.arm) { put("left_arm", set.arm, 201); put("right_arm", flip(set.arm), 301); }
  if (set.arm_l) put("left_arm", set.arm_l, 251);
  if (set.arm_r) put("right_arm", set.arm_r, 351);
  if (set.leg) { put("left_leg", set.leg, 401); put("right_leg", flip(set.leg), 501); }
  return out;
};
