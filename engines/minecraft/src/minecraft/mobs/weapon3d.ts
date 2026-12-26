// Sculpted weapons: blades, axes, hammers, polearms, bows, staffs and shields built from boxes and painted in code (no
// game textures), our own designs. Any mob with arms holds them through `gear` like a game item:
//   {"f": 0, "heldItem": "runeblade", "offhandItem": "tower_shield"}
// Units are item pixels. A weapon stands along +y with the fist at y = -7; x is the edge direction, z the thickness.
// Each weapon has a glow colour (its runes; also the colour of its slash trail) and a reach (the tip's y).
import * as THREE from "three";
import { sculpt, type Box, type Swatch } from "./armor3d";
import { BELL_WEAPONS, type BellWeapon } from "./bellweapons";

export type WeaponId = "runeblade" | "crystal_blade" | "guard_sword" | "magma_cleaver" | "earthsplitter" | "war_hammer" | "war_spear" | "halberd"
  | "piglin_glaive" | "piglin_axe" | "ember_staff" | "stormbow" | "tower_shield" | "brute_shield"
  | "ice_spear" | "frostbrand" | "frost_shield" | "pitchfork" | "field_hoe" | "felling_axe" | "smith_hammer"
  | "void_scythe" | "void_blade" | "broken_blade" | "crystal_cracked" | "crystal_hilt" | "hunter_bow" | "bread"
  | "old_shield" | "old_shield_3" | "old_shield_4" | "half_shield_l" | "half_shield_r" | "log" | "firewood" | "firebrand"
  | "dawn" | "dawn_off" | "longlight" | "sixlight" | "light_shield" | "paper_lantern" | "paper_lantern_off" | BellWeapon;
export type WeaponDef = { kind: "melee" | "bow" | "shield" | "gun"; reach: number; glow: string; spec: string; pal: Record<Swatch, string>; boxes: (pull: number) => Box[];
  /** one sharp side (+x): the hand holds it with that side down and away, not up as the game's hold would have it */ single?: boolean };

const STEEL: Record<Swatch, string> = { plate: "#d5deea", dark: "#5b6679", trim: "#e2ab3c", cloth: "#2450b8", leather: "#4d3424", bone: "#eef4ff", fur: "#6b5a4a", glow: "#5fd2ff" };
const IRON: Record<Swatch, string> = { plate: "#a9b0bb", dark: "#4e545e", trim: "#8a5a34", cloth: "#b03a2a", leather: "#5a3f2b", bone: "#d9dee6", fur: "#5d5044", glow: "#ffd28a" };
const BLACK: Record<Swatch, string> = { plate: "#3a3540", dark: "#1f1b25", trim: "#a4392a", cloth: "#7a1c1a", leather: "#33241c", bone: "#cfc2a4", fur: "#4d4038", glow: "#ff7a1c" };
const GOLD: Record<Swatch, string> = { plate: "#f2c23f", dark: "#8a5a1c", trim: "#5b3b22", cloth: "#8e2b22", leather: "#46301f", bone: "#fff0a8", fur: "#6b4a2e", glow: "#ffb03a" };

const ICE: Record<Swatch, string> = { plate: "#cfe6f8", dark: "#3f5a80", trim: "#8fb4d8", cloth: "#f4f8fd", leather: "#33435c", bone: "#eefaff", fur: "#f0f4f8", glow: "#9fe4ff" };
const VOID: Record<Swatch, string> = { plate: "#2a2436", dark: "#120f1a", trim: "#5a3f8c", cloth: "#2b1c46", leather: "#1d1826", bone: "#8f86a8", fur: "#2a2436", glow: "#b14cff" };
const TOOL: Record<Swatch, string> = { plate: "#8f959e", dark: "#4a4e56", trim: "#6b4526", cloth: "#a4502c", leather: "#8a6238", bone: "#c9ced6", fur: "#c9a24c", glow: "#ffd28a" };
/** the box and its mirror across the blade's middle */
const both = (b: Box): Box[] => [b, { ...b, at: [-b.at[0], b.at[1], b.at[2]], rot: b.rot ? [b.rot[0], -b.rot[1], -b.rot[2]] : undefined }];
/** a run of n glowing rune marks up the middle of a blade, on both faces */
const runes = (y0: number, y1: number, n: number, z: number, s = 1): Box[] => Array.from({ length: n }, (_, i): Box[] => {
  const y = y0 + ((y1 - y0) * i) / Math.max(1, n - 1), k = i % 3;
  return [
    { m: "glow", at: [0, y, 0], size: [0.55 * s, 1.5 * s, z] },
    { m: "glow", at: [k === 1 ? 0.55 * s : k === 2 ? -0.55 * s : 0, y + (k ? 0.45 : 0) * s, 0], size: [k ? 0.9 * s : 1.5 * s, 0.45 * s, z] },
  ];
}).flat();
const grip = (y0: number, y1: number, r = 1.5, band = true): Box[] => [
  { m: "leather", at: [0, (y0 + y1) / 2, 0], size: [r, y1 - y0, r] },
  ...(band ? [0.25, 0.5, 0.75].map((u): Box => ({ m: "trim", at: [0, y0 + (y1 - y0) * u, 0], size: [r + 0.25, 0.45, r + 0.25] })) : []),
];

const sword = (len: number, w: number): Box[] => [
  ...grip(-10.5, -5, 1.4),
  { m: "trim", at: [0, -11.3, 0], size: [2.4, 2.0, 2.4] }, { m: "glow", at: [0, -11.3, 0], size: [1.1, 1.1, 2.8], rot: [0, 0, Math.PI / 4] },
  // a winged guard round a gem
  { m: "trim", at: [0, -4.3, 0], size: [4.6, 1.9, 2.6] },
  ...both({ m: "trim", at: [3.9, -3.7, 0], size: [4.4, 1.5, 1.8], rot: [0, 0, 0.36] }),
  ...both({ m: "bone", at: [6.3, -2.1, 0], size: [2.6, 1.0, 1.2], rot: [0, 0, 0.85] }),
  { m: "glow", at: [0, -4.1, 0], size: [1.6, 1.6, 3.1], rot: [0, 0, Math.PI / 4] },
  // blade: a dark spine, two bevelled edges, a long point
  { m: "plate", at: [0, -2.4, 0], size: [w + 1.6, 2.2, 1.4], taper: [0.75, 0.9] },
  { m: "bone", at: [0, (len - 5 - 3) / 2, 0], size: [w, len - 5 + 3, 0.7], taper: [0.92, 0.9] },
  { m: "plate", at: [0, (len - 5 - 3) / 2, 0], size: [w - 1.3, len - 5 + 3, 1.15], taper: [0.92, 0.9] },
  { m: "bone", at: [0, len - 2.5, 0], size: [w * 0.92, 5, 0.63], taper: [0.02, 0.4] },
  { m: "plate", at: [0, len - 3.3, 0], size: [(w - 1.3) * 0.92, 3.4, 1.03], taper: [0.04, 0.5] },
  { m: "dark", at: [0, (len - 8) / 2 - 1, 0], size: [1.0, len - 9, 1.3] },
];
const pole = (y0: number, y1: number, m: Swatch = "leather"): Box[] => [
  { m, at: [0, (y0 + y1) / 2, 0], size: [1.2, y1 - y0, 1.2] }, { m: "trim", at: [0, y0, 0], size: [1.7, 1.6, 1.7] },
  { m: "trim", at: [0, -4.5, 0], size: [1.6, 0.6, 1.6] }, { m: "trim", at: [0, -9.5, 0], size: [1.6, 0.6, 1.6] },
];

/** a recurve bow: the arrow flies toward -x, the string is on +x; pull 0..3 bends the limbs and draws the string back */
const bow = (pull: number): Box[] => {
  const d = [0, 0.35, 0.7, 1][pull], lim: Box[] = [], tipX = -0.2 + 2.0 * d, tipY = 11.6 - 1.4 * d;
  for (const s of [1, -1]) {
    lim.push(
      { m: "plate", at: [-3.0 + 0.2 * d, 3.6 * s, 0], size: [1.9, 5.4, 1.5], rot: [0, 0, -0.18 * s - 0.05 * d * s] },
      { m: "trim", at: [-3.3 + 0.2 * d, 2.0 * s, 0], size: [2.3, 0.7, 1.9] },
      { m: "plate", at: [-1.9 + 0.9 * d, 7.9 * s, 0], size: [1.5, 5.0, 1.2], rot: [0, 0, (-0.32 - 0.16 * d) * s] },
      { m: "bone", at: [tipX - 0.7, tipY * s - 0.4 * s, 0], size: [1.1, 2.9, 1.0], rot: [0, 0, (0.45 - 0.2 * d) * s] },
      { m: "glow", at: [-3.75 + 0.2 * d, 4.4 * s, 0], size: [0.5, 2.6, 1.7], rot: [0, 0, -0.18 * s] },
      // feather blades off the back of each limb
      { m: "trim", at: [-4.9, 5.0 * s, 0], size: [2.6, 0.9, 0.7], rot: [0, 0, -0.7 * s] },
      { m: "trim", at: [-3.9, 7.4 * s, 0], size: [2.2, 0.8, 0.7], rot: [0, 0, -0.8 * s] },
    );
    const sx = 0.3 + 6.6 * d, y1 = tipY + 0.6, L = Math.hypot(sx - tipX, y1), a = Math.atan2(sx - tipX, y1);
    lim.push({ m: "glow", at: [(sx + tipX) / 2, (y1 / 2) * s, 0], size: [0.28, L, 0.28], rot: [0, 0, a * s] });
  }
  return [...lim, { m: "leather", at: [-3.2, 0, 0], size: [1.8, 3.6, 1.7] },
    ...(pull ? [{ m: "bone", at: [0.3 + 6.6 * d - 6.5, 0, 0], size: [13, 0.5, 0.5] } as Box, { m: "glow", at: [0.3 + 6.6 * d - 13.6, 0, 0], size: [1.7, 1.2, 1.2], rot: [0, 0, Math.PI / 4] } as Box] : [])];
};
/** a tall shield in the shield model's own space (x, y down, front = -z); h = half height, w = half width */
const shield = (w: number, h: number, spikes: boolean): Box[] => [
  { m: "dark", at: [0, 0, -1.2], size: [2 * w, 2 * h, 1.0] },
  { m: "plate", at: [0, -0.4, -1.8], size: [2 * w - 2, 2 * h - 2.6, 0.9] },
  ...both({ m: "trim", at: [w - 0.4, 0, -1.7], size: [1.3, 2 * h + 0.6, 1.7] }),
  { m: "trim", at: [0, -h + 0.2, -1.7], size: [2 * w + 0.6, 1.3, 1.7] },
  { m: "trim", at: [0, h + 1.3, -1.5], size: [2 * w, 3.4, 1.4], taper: [0.05, 0.8] },
  { m: "cloth", at: [0, 0, -2.3], size: [2.6, 2 * h - 3, 0.5] }, { m: "cloth", at: [0, -h * 0.25, -2.3], size: [2 * w - 2.4, 2.6, 0.5] },
  { m: "trim", at: [0, -h * 0.25, -2.8], size: [5.0, 5.0, 1.0], rot: [0, 0, Math.PI / 4] },
  { m: "glow", at: [0, -h * 0.25, -3.4], size: [2.4, 2.4, 0.8], rot: [0, 0, Math.PI / 4] },
  { m: "leather", at: [0, 0, 1.4], size: [2, 6, 4] },
  ...(spikes ? [...both({ m: "bone", at: [w - 0.4, -h - 1.2, -1.7], size: [1.4, 3.4, 1.4] }), ...both({ m: "bone", at: [w - 2, h * 0.4, -3.0], size: [1.2, 1.2, 2.0] }), ...both({ m: "bone", at: [w - 2, -h * 0.7, -3.0], size: [1.2, 1.2, 2.0] })] : []),
];

const GRAPH: Record<Swatch, string> = { plate: "#343b46", dark: "#171b22", trim: "#e9eef4", cloth: "#f07a22", leather: "#20252d", bone: "#f4f8ff", fur: "#4a525e", glow: "#3fe6ff" };
const PEARL: Record<Swatch, string> = { plate: "#dfe4ee", dark: "#322c48", trim: "#9d8fc4", cloth: "#4a2a78", leather: "#2a2536", bone: "#ffffff", fur: "#5a5270", glow: "#ff56dc" };
const MOSS: Record<Swatch, string> = { plate: "#566546", dark: "#23282a", trim: "#a7ab9c", cloth: "#c8862c", leather: "#2f3330", bone: "#d9d2bc", fur: "#3d4838", glow: "#ffb02e" };
const PAPER: Record<Swatch, string> = { plate: "#f2e2bd", dark: "#4a2f1c", trim: "#b8432e", cloth: "#d8b98a", leather: "#5a3a22", bone: "#fff2d0", fur: "#7a5a3a", glow: "#ffc36a" };
/** Kai's sword: a hilt of two arms that spring apart when it is lit, and between them a flat blade of light like a broken
 *  pane: a white-hot plane, a torn edge of splinters on both sides, three loose pieces that float past its point */
const dawn = (lit: boolean): Box[] => {
  const o = lit ? 1 : 0, hilt: Box[] = [
    { m: "leather", at: [0, -7.6, 0], size: [1.5, 5.6, 1.9] }, ...[-9.4, -7.6, -5.8].map((y): Box => ({ m: "dark", at: [0, y, 0], size: [1.75, 0.7, 2.15] })), { m: "trim", at: [0, -10.9, 0], size: [2.0, 1.4, 2.4], taper: [0.7, 0.7] }, { m: "glow", at: [0, -10.9, 0], size: [2.1, 0.4, 1.0] },
    { m: "plate", at: [0, -4.1, 0], size: [2.6, 1.8, 2.6] }, { m: "glow", at: [0, -4.1, 0], size: [1.0, 1.0, 2.9], rot: [0, 0, Math.PI / 4] },
    ...both({ m: "plate", at: [1.5 + 1.3 * o, -1.9, 0], size: [1.2, 4.6, 2.2], rot: [0, 0, -0.34 * o], taper: [0.6, 0.7], edge: "rim" }), ...both({ m: "trim", at: [2.5 + 1.7 * o, -2.6 - 0.2 * o, 0], size: [0.6, 3.4, 1.4], rot: [0, 0, -0.55 * o], taper: [0.2, 0.6] }), ...both({ m: "dark", at: [0.9 + 0.8 * o, -2.9, 0], size: [0.9, 2.2, 1.7], rot: [0, 0, -0.2 * o] }),
  ];
  if (!lit) return [...hilt, { m: "fur", at: [0, -1.2, 0], size: [1.4, 3.2, 0.6], taper: [0.2, 0.6] }];
  const tooth = (x: number, y: number, h: number, w: number, a: number): Box => ({ m: "glow", at: [x, y, 0], size: [w, h, 0.36], rot: [0, 0, a], taper: [0.05, 0.5] });
  return [...hilt,
    { m: "bone", at: [0, 7.4, 0], size: [1.5, 19.4, 0.62], taper: [0.8, 0.8] }, { m: "glow", at: [0, 7.6, 0], size: [2.5, 20, 0.44], taper: [0.86, 0.9] }, { m: "glow", at: [0.2, 20.0, 0], size: [2.1, 5.2, 0.42], rot: [0, 0, 0.03], taper: [0.02, 0.6] }, { m: "bone", at: [0.1, 18.6, 0], size: [1.1, 4.0, 0.6], taper: [0.05, 0.6] },
    tooth(1.5, 1.2, 4.4, 1.3, -0.16), tooth(1.55, 5.4, 5.6, 1.4, -0.12), tooth(1.45, 10.6, 5.0, 1.3, -0.14), tooth(1.3, 15.0, 5.4, 1.2, -0.1), tooth(-1.5, 3.4, 5.2, 1.4, 0.13), tooth(-1.55, 8.2, 4.6, 1.3, 0.16), tooth(-1.4, 12.8, 5.8, 1.3, 0.11), tooth(-1.2, 17.0, 4.2, 1.1, 0.14),
    { m: "glow", at: [2.7, 13.4, 0], size: [0.6, 1.9, 0.34], rot: [0, 0, -0.35], taper: [0.1, 0.6] }, { m: "glow", at: [-2.6, 18.2, 0], size: [0.55, 1.7, 0.34], rot: [0, 0, 0.4], taper: [0.1, 0.6] }, { m: "glow", at: [1.0, 24.2, 0], size: [0.6, 1.8, 0.34], rot: [0, 0, 0.2], taper: [0.05, 0.6] },
  ];
};
/** guns: the barrel runs toward -z from the fist at the origin, y up, x to the left */
const longlight = (): Box[] => [
  { m: "leather", at: [0, -1.4, 0.4], size: [1.4, 4.2, 1.8], rot: [0.3, 0, 0] }, { m: "dark", at: [0, 1.6, -0.6], size: [1.7, 2.4, 9.0] }, { m: "plate", at: [0, 2.7, -1.6], size: [2.1, 1.7, 11.4], edge: "rim" }, { m: "plate", at: [0, 1.2, 6.6], size: [1.6, 3.6, 5.8], rot: [-0.1, 0, 0] }, { m: "trim", at: [0, 0.7, 9.6], size: [1.8, 4.4, 0.8] }, { m: "dark", at: [0, 3.0, 5.6], size: [1.2, 0.9, 4.6] },
  // two rails with the light between them
  { m: "plate", at: [0, 3.3, -15.6], size: [1.5, 0.9, 18.0] }, { m: "plate", at: [0, 1.2, -14.0], size: [1.5, 0.9, 15.0] }, { m: "glow", at: [0, 2.25, -14.4], size: [0.55, 0.6, 17.6] }, ...[-9, -13, -17, -21].map((z): Box => ({ m: "trim", at: [0, 2.25, z], size: [1.9, 3.3, 0.7] })), { m: "dark", at: [0, 3.0, -24.6], size: [2.0, 2.2, 1.6] }, ...both({ m: "trim", at: [0.9, 3.0, -25.4], size: [0.4, 1.5, 3.2], rot: [0, -0.14, 0] }), { m: "glow", at: [0, 2.6, -25.0], size: [0.9, 0.9, 1.4] },
  // a long scope, a folded pair of legs
  { m: "dark", at: [0, 5.4, -1.8], size: [1.5, 1.5, 7.4] }, { m: "trim", at: [0, 5.4, -5.8], size: [2.0, 2.0, 1.2] }, { m: "glow", at: [0, 5.4, -6.4], size: [1.2, 1.2, 0.4] }, { m: "dark", at: [0, 4.3, -1.8], size: [0.8, 1.0, 3.6] }, ...both({ m: "dark", at: [0.8, 0.1, -13.4], size: [0.45, 0.6, 6.6], rot: [0.08, 0, 0] }), { m: "leather", at: [0, 0.1, -7.6], size: [1.8, 1.4, 4.2] }, { m: "cloth", at: [0.95, 2.6, 0.6], size: [0.4, 1.0, 3.6] },
];
const sixlight = (): Box[] => [
  { m: "leather", at: [0, -1.2, 1.2], size: [1.6, 4.0, 2.0], rot: [0.25, 0, 0] }, { m: "plate", at: [0, 2.6, 0.6], size: [5.4, 5.6, 9.6], edge: "rim" }, { m: "dark", at: [0, 2.6, 6.2], size: [4.4, 4.4, 2.4] }, { m: "trim", at: [0, 5.9, 0.6], size: [1.2, 1.2, 7.0] }, { m: "dark", at: [0, 7.0, -1.6], size: [1.4, 1.4, 3.0] }, ...both({ m: "glow", at: [2.75, 2.8, 1.2], size: [0.3, 1.0, 5.0] }), ...both({ m: "trim", at: [2.6, 4.6, -3.0], size: [1.0, 1.0, 1.0] }),
  { m: "dark", at: [0, 2.6, -5.2], size: [4.8, 4.8, 2.2] }, { m: "plate", at: [0, 2.6, -12.2], size: [5.2, 5.2, 1.4] }, { m: "trim", at: [0, 2.6, -18.6], size: [5.0, 5.0, 1.0] }, { m: "dark", at: [0, 2.6, -12.0], size: [1.5, 1.5, 14.0] },
  ...[0, 1, 2, 3, 4, 5].flatMap((i): Box[] => { const a = (i / 6) * 2 * Math.PI + 0.26, x = Math.cos(a) * 1.75, y = 2.6 + Math.sin(a) * 1.75; return [{ m: "fur", at: [x, y, -12.8], size: [1.15, 1.15, 14.6] }, { m: "glow", at: [x, y, -20.2], size: [0.7, 0.7, 0.5] }]; }),
  { m: "plate", at: [0, -2.2, -0.8], size: [3.6, 4.2, 4.6], edge: "rim" }, { m: "glow", at: [0, -2.2, -3.2], size: [1.6, 0.5, 0.3] }, { m: "cloth", at: [0, 0.2, -9.0], size: [2.2, 0.8, 3.0] }, { m: "leather", at: [0, -0.8, -9.0], size: [1.4, 2.4, 1.6] },
];
const lantern3 = (lit: boolean): Box[] => [
  { m: "leather", at: [0, -7, 0], size: [0.9, 6.0, 0.9] }, { m: "leather", at: [0, 0, 0], size: [0.7, 9.0, 0.7], rot: [0, 0, 0.12] }, { m: "dark", at: [-1.8, 4.4, 0], size: [4.0, 0.5, 0.5], rot: [0, 0, 0.1] }, { m: "dark", at: [-3.7, 3.4, 0], size: [0.3, 2.0, 0.3] },
  { m: "trim", at: [-3.7, 2.2, 0], size: [3.6, 0.6, 3.6] }, { m: lit ? "glow" : "plate", at: [-3.7, -0.4, 0], size: [4.0, 4.6, 4.0] }, ...[-0.4, 1.0, -1.8].map((y): Box => ({ m: "cloth", at: [-3.7, y, 0], size: [4.12, 0.22, 4.12] })), { m: "trim", at: [-3.7, -3.0, 0], size: [3.4, 0.6, 3.4] }, { m: "cloth", at: [-3.7, -4.4, 0], size: [0.5, 2.4, 0.5] },
];
/** Boro's shield: a frame of steel, the rest of it is light */
const lightShield = (): Box[] => [
  ...both({ m: "plate", at: [7.6, 0, -1.6], size: [1.5, 22, 1.8] }), { m: "plate", at: [0, -11.4, -1.6], size: [16.6, 1.6, 1.8] }, { m: "plate", at: [0, 11.4, -1.6], size: [13.4, 1.6, 1.8] }, { m: "plate", at: [0, 0, -1.2], size: [4.4, 7.4, 1.6], edge: "rim" }, { m: "glow", at: [0, 0, -2.2], size: [1.8, 1.8, 0.5], rot: [0, 0, Math.PI / 4] },
  ...both({ m: "trim", at: [4.7, 0, -1.4], size: [4.6, 1.0, 1.0] }), ...both({ m: "trim", at: [7.6, -11.4, -1.6], size: [2.6, 2.6, 2.4] }), ...both({ m: "trim", at: [6.9, 11.4, -1.6], size: [2.2, 2.2, 2.2] }), ...both({ m: "glow", at: [6.7, 0, -1.6], size: [0.4, 20, 0.5] }), { m: "glow", at: [0, -10.4, -1.6], size: [13, 0.4, 0.5] }, { m: "glow", at: [0, 10.4, -1.6], size: [12, 0.4, 0.5] },
  ...[-7.4, -3.7, 3.7, 7.4].map((y): Box => ({ m: "glow", at: [0, y, -1.5], size: [13, 0.16, 0.2] })), ...[-4.4, 4.4].map((x): Box => ({ m: "glow", at: [x, 0, -1.5], size: [0.16, 20.6, 0.2] })), { m: "leather", at: [0, 0, 1.4], size: [2, 6, 4] },
];

const OAK: Record<Swatch, string> = { plate: "#8a6038", dark: "#4a3220", trim: "#7d848e", cloth: "#7c3226", leather: "#3a281a", bone: "#ecd6a6", fur: "#6f4c2c", glow: "#ff9a3c" };
/** an old guard's shield: five boards in an iron rim, a boss, and `n` claw marks (three deep furrows each, raw wood in them); side = only that half of it, torn down the middle */
const CLAWS: [number, number, number][] = [[-2.6, -4.6, 0.5], [2.9, 3.4, 0.38], [2.7, -4.4, -0.55], [-2.7, 3.9, -0.4]];
const oldShield = (n: number, side = 0): Box[] => {
  const keep = (x: number) => !side || Math.sign(x) === side || Math.abs(x) < 0.1, out: Box[] = [];
  [-5, -2.5, 0, 2.5, 5].forEach((x, i) => {
    if (!keep(x)) return;
    const h = 17 - Math.abs(x) * 0.6, torn = side && x === 0;
    if (torn) [-6.4, -2.2, 2.4, 6.2].forEach((y, j) => out.push({ m: j % 2 ? "bone" : "plate", at: [side * (0.55 + 0.5 * (j % 2)), y, -1.5], size: [1.0 + 0.8 * (j % 2), 3.4, 1.1], rot: [0, 0, side * (j % 2 ? 0.5 : -0.35)], taper: [0.1, 0.8] }));
    else out.push({ m: i % 2 ? "fur" : "plate", at: [x, 0, -1.5], size: [2.42, h, 1.2] }, { m: "dark", at: [x + 1.24, 0, -1.6], size: [0.18, h - 0.6, 1.2] });
  });
  for (const y of [-7.6, 7.6]) for (const x of [-3.2, 3.2]) if (keep(x)) out.push({ m: "trim", at: [x, y, -1.7], size: [6.6, 1.5, 1.7], rot: [0, 0, Math.sign(x * y) * -0.1] });
  for (const x of [-6.3, 6.3]) if (keep(x)) out.push({ m: "trim", at: [x, 0, -1.6], size: [1.2, 14.4, 1.8] });
  for (const x of [-3.2, 3.2]) if (keep(x)) out.push({ m: "cloth", at: [x, 0, -2.2], size: [5.6, 2.2, 0.4] });
  if (!side) out.push({ m: "trim", at: [0, 0, -2.7], size: [4.4, 4.4, 1.5], rot: [0, 0, Math.PI / 4] }, { m: "dark", at: [0, 0, -3.5], size: [2.0, 2.0, 0.9], rot: [0, 0, Math.PI / 4] });
  if (side >= 0) out.push({ m: "leather", at: [side * 2, 0, 1.4], size: [2, 6, 4] });
  CLAWS.slice(0, n).forEach(([x, y, r]) => {
    if (keep(x)) for (const d of [-1.25, 0, 1.25]) out.push({ m: "bone", at: [x + d * Math.cos(r), y + d * Math.sin(r), -2.22], size: [0.95, 5.2 - Math.abs(d), 0.5], rot: [0, 0, r], taper: [0.35, 1] }, { m: "leather", at: [x + d * Math.cos(r), y + d * Math.sin(r), -2.42], size: [0.5, 4.6 - Math.abs(d), 0.4], rot: [0, 0, r], taper: [0.3, 1] });
  });
  return out;
};
const billet = (x: number, y: number, z: number, l: number, r: number): Box[] => [{ m: "plate", at: [x, y, z], size: [l, r, r] }, { m: "bone", at: [x, y, z], size: [l + 0.3, r * 0.72, r * 0.72] }, { m: "dark", at: [x, y + r * 0.3, z], size: [l - 0.6, r * 0.5, r + 0.2] }];
const CRYSTAL: Record<Swatch, string> = { ...STEEL, plate: "#7fe9e8", dark: "#2aa3b4", bone: "#d8fffb", cloth: "#f2f5fa", glow: "#a6fff4" };
const crystal = (): Box[] => [...sword(22, 4.8), ...both({ m: "plate", at: [2.9, 1.2, 0], size: [2.0, 5.0, 0.9], rot: [0, 0, -0.42], taper: [0.1, 0.5] })];
/** a crack across the crystal: short dark strokes (x, y, length, slant) with light in them */
const cracks = ([[-1.0, 1.6, 3.0, 0.7], [0.9, 3.4, 3.2, -0.5], [-0.5, 5.8, 3.6, 0.35], [1.0, 8.4, 3.0, -0.8], [-0.8, 10.4, 3.2, 0.9], [0.6, 12.8, 3.4, -0.3], [-0.4, 15.6, 3.0, 0.6], [1.5, 6.2, 1.8, 1.2], [-1.6, 8.2, 1.8, -1.1], [1.3, 14.4, 1.7, 1.0]] as const)
  .flatMap(([x, y, l, r]): Box[] => [{ m: "leather", at: [x, y, 0], size: [0.62, l, 1.5], rot: [0, 0, r] }, { m: "glow", at: [x, y, 0], size: [0.24, l * 0.9, 1.62], rot: [0, 0, r] }]);
const DEFS: Record<WeaponId, WeaponDef> = {
  ...BELL_WEAPONS,
  runeblade: { kind: "melee", reach: 20, glow: "#5fd2ff", spec: "#c8d8ff", pal: STEEL, boxes: () => [...sword(20, 4.4), ...runes(-0.5, 12.5, 6, 1.5)] },
  crystal_blade: { kind: "melee", reach: 22, glow: "#a6fff4", spec: "#ffffff", pal: CRYSTAL, boxes: () => [...crystal(), ...runes(0, 14, 6, 1.5)] },
  // the same blade cracked from end to end, and what is left of it: the guard and a stump
  crystal_cracked: { kind: "melee", reach: 22, glow: "#a6fff4", spec: "#ffffff", pal: { ...CRYSTAL, leather: "#123a4a" }, boxes: () => [...crystal(), ...cracks] },
  crystal_hilt: { kind: "melee", reach: 2, glow: "#a6fff4", spec: "#ffffff", pal: CRYSTAL, boxes: () => [...sword(22, 4.8).slice(0, -5), { m: "plate", at: [-1.2, -0.9, 0], size: [1.8, 3.4, 1.0], taper: [0.05, 0.6] }, { m: "bone", at: [1.1, -1.4, 0], size: [2.0, 2.4, 0.9], rot: [0, 0, 0.1], taper: [0.05, 0.6] }] },
  guard_sword: { kind: "melee", reach: 12, glow: "#ffe2b0", spec: "#8a8f98", pal: IRON, boxes: () => [...grip(-10, -5, 1.4, false), { m: "dark", at: [0, -10.6, 0], size: [2, 1.6, 2] },
    { m: "trim", at: [0, -4.4, 0], size: [7, 1.4, 2] }, { m: "bone", at: [0, 2.0, 0], size: [2.8, 12, 0.7] }, { m: "plate", at: [0, 2.0, 0], size: [1.5, 12, 1.1] }, { m: "bone", at: [0, 10, 0], size: [2.8, 4, 0.7], taper: [0.05, 0.6] }] },
  magma_cleaver: { kind: "melee", reach: 23, glow: "#ff7a1c", spec: "#7a5a50", pal: BLACK, boxes: () => [
    ...grip(-12, -4.5, 1.7), { m: "bone", at: [0, -13.4, 0], size: [2.2, 3.0, 2.2], rot: [Math.PI, 0, 0], taper: [0.1, 0.1] },
    { m: "trim", at: [0, -3.9, 0], size: [6.6, 2.0, 3.0] }, ...both({ m: "bone", at: [4.2, -3.2, 0], size: [2.8, 1.5, 1.5], rot: [0, 0, 0.5] }),
    // one broad notched slab: back straight, the edge stepped, a hooked point
    { m: "plate", at: [0.6, 3.0, 0], size: [5.2, 12.5, 1.9] }, { m: "plate", at: [1.1, 12.8, 0], size: [6.6, 8.0, 1.8] },
    { m: "dark", at: [-2.0, 7.0, 0], size: [1.6, 20, 2.3] },
    { m: "bone", at: [3.7, 2.4, 0], size: [1.5, 9.5, 0.9], rot: [0, 0, 0.05] }, { m: "bone", at: [4.9, 12.6, 0], size: [1.7, 8.0, 0.9] },
    { m: "plate", at: [1.0, 19.6, 0], size: [6.8, 6.0, 1.7], taper: [0.12, 0.6] }, { m: "bone", at: [5.0, 17.6, 0], size: [1.4, 3.2, 1.2], rot: [0, 0, -0.5] },
    // the lava in its cracks
    { m: "glow", at: [-0.2, 1.2, 0], size: [0.7, 6.0, 2.1], rot: [0, 0, 0.3] }, { m: "glow", at: [0.4, 6.4, 0], size: [0.7, 5.6, 2.1], rot: [0, 0, -0.42] },
    { m: "glow", at: [1.7, 9.2, 0], size: [3.6, 0.6, 2.1], rot: [0, 0, 0.35] }, { m: "glow", at: [0.6, 12.6, 0], size: [0.8, 6.4, 2.0], rot: [0, 0, 0.25] },
    { m: "glow", at: [2.2, 15.4, 0], size: [3.0, 0.6, 2.0], rot: [0, 0, -0.5] }, { m: "glow", at: [1.7, 3.6, 0], size: [2.6, 0.55, 2.1], rot: [0, 0, 0.6] }] },
  earthsplitter: { kind: "melee", reach: 17, glow: "#ff9a3c", spec: "#8a8078", pal: { ...BLACK, plate: "#565462", bone: "#d6d2cc", trim: "#d79a38", glow: "#ff9a3c" }, boxes: () => [
    ...pole(-15, 13, "leather"), { m: "dark", at: [0, 10, 0], size: [3.4, 7.0, 3.0] }, { m: "trim", at: [0, 10, 0], size: [2.4, 2.4, 3.8], rot: [0, 0, Math.PI / 4] },
    { m: "glow", at: [0, 10, 0], size: [1.3, 1.3, 4.3], rot: [0, 0, Math.PI / 4] },
    // two crescent bits
    ...both({ m: "plate", at: [3.4, 10, 0], size: [4.4, 6.0, 1.7] }), ...both({ m: "plate", at: [6.2, 10, 0], size: [2.6, 9.6, 1.4] }),
    ...both({ m: "bone", at: [7.9, 10, 0], size: [1.3, 9.0, 0.7] }), ...both({ m: "bone", at: [7.0, 15.2, 0], size: [1.4, 4.2, 0.7], rot: [0, 0, 0.62] }), ...both({ m: "bone", at: [7.0, 4.8, 0], size: [1.4, 4.2, 0.7], rot: [0, 0, -0.62] }),
    ...both({ m: "trim", at: [4.6, 10, 0], size: [0.7, 6.6, 2.0] }), ...both({ m: "glow", at: [6.0, 10, 0], size: [0.5, 5.0, 1.65] }),
    { m: "bone", at: [0, 15.8, 0], size: [2.0, 5.0, 2.0], taper: [0.05, 0.05] }] },
  war_hammer: { kind: "melee", reach: 15, glow: "#ffd28a", spec: "#8a8f98", pal: IRON, boxes: () => [
    ...pole(-13, 9), { m: "plate", at: [0, 10.5, 0], size: [9.5, 5.6, 5.4], edge: "rim" }, ...both({ m: "dark", at: [5.3, 10.5, 0], size: [1.6, 6.6, 6.4] }),
    { m: "trim", at: [0, 10.5, 0], size: [2.4, 6.4, 6.2] }, { m: "bone", at: [0, 14.8, 0], size: [1.8, 3.2, 1.8], taper: [0.05, 0.05] }] },
  war_spear: { kind: "melee", reach: 20, glow: "#cfe6ff", spec: "#9aa0aa", pal: IRON, boxes: () => [
    ...pole(-20, 12), { m: "trim", at: [0, 12, 0], size: [2.4, 2.2, 2.4] }, { m: "cloth", at: [0, 10.2, 0], size: [2.8, 1.8, 2.8] }, { m: "cloth", at: [1.9, 8.4, 0], size: [2.0, 3.4, 0.5], rot: [0, 0, 0.3] },
    { m: "bone", at: [0, 14.2, 0], size: [2.2, 2.6, 0.9], rot: [Math.PI, 0, 0], taper: [0.5, 1] }, { m: "bone", at: [0, 18.4, 0], size: [2.3, 6.0, 0.9], taper: [0.04, 0.4] }, { m: "plate", at: [0, 17.0, 0], size: [0.8, 6, 1.3] }] },
  halberd: { kind: "melee", reach: 20, glow: "#cfe6ff", spec: "#9aa0aa", pal: IRON, boxes: () => [
    ...pole(-19, 13), { m: "dark", at: [0, 11, 0], size: [2.4, 5, 2.4] }, { m: "plate", at: [3.0, 11, 0], size: [4.6, 5, 1.2] }, { m: "bone", at: [5.7, 11, 0], size: [1.3, 8.4, 0.7] },
    { m: "bone", at: [-3.0, 11.4, 0], size: [4.0, 1.5, 1.0], rot: [0, 0, 0.25] }, { m: "bone", at: [0, 17.4, 0], size: [1.8, 7, 1.0], taper: [0.04, 0.3] }] },
  piglin_glaive: { kind: "melee", reach: 19, glow: "#ffb03a", spec: "#ffe08a", pal: GOLD, boxes: () => [
    ...pole(-18, 7), { m: "dark", at: [0, 7, 0], size: [2.6, 2.6, 2.6] }, { m: "cloth", at: [-1.8, 4.6, 0], size: [2.2, 3.6, 0.5], rot: [0, 0, -0.3] },
    { m: "plate", at: [0.8, 11, 0], size: [3.4, 7, 1.2], rot: [0, 0, -0.1] }, { m: "bone", at: [2.6, 11, 0], size: [1.1, 7, 0.7], rot: [0, 0, -0.1] },
    { m: "plate", at: [0.9, 16.4, 0], size: [3.8, 5.6, 1.1], rot: [0, 0, 0.22], taper: [0.08, 0.5] }, { m: "bone", at: [-1.9, 10.4, 0], size: [2.6, 1.2, 0.9], rot: [0, 0, -0.5] }] },
  piglin_axe: { kind: "melee", reach: 13, glow: "#ffb03a", spec: "#ffe08a", pal: GOLD, boxes: () => [
    ...pole(-12, 10), { m: "dark", at: [0, 8.4, 0], size: [2.6, 5, 2.4] }, { m: "plate", at: [3.2, 8.6, 0], size: [4.6, 5.4, 1.5] }, { m: "plate", at: [5.6, 8.0, 0], size: [2.2, 8.4, 1.3] },
    { m: "bone", at: [7.1, 7.8, 0], size: [1.2, 9.4, 0.7] }, { m: "bone", at: [-2.7, 8.6, 0], size: [3.4, 1.8, 1.4], rot: [0, 0, 0.2] }] },
  ember_staff: { kind: "melee", reach: 17, glow: "#c86bff", spec: "#8a80a0", pal: { ...BLACK, plate: "#6a5a8c", trim: "#d9a43c", glow: "#c86bff" }, boxes: () => [
    ...pole(-19, 9, "dark"), { m: "trim", at: [0, 9.4, 0], size: [3, 2, 3] }, ...both({ m: "trim", at: [2.6, 12.0, 0], size: [1.2, 5.4, 1.4], rot: [0, 0, -0.35] }), ...both({ m: "bone", at: [2.7, 16.0, 0], size: [1.0, 3.6, 1.1], rot: [0, 0, 0.55] }),
    { m: "glow", at: [0, 13.4, 0], size: [2.7, 2.7, 2.7], rot: [0.6, 0.6, Math.PI / 4] }] },
  // the northern army's
  ice_spear: { kind: "melee", reach: 22, glow: "#9fe4ff", spec: "#dff2ff", pal: ICE, boxes: () => [
    ...pole(-20, 11), { m: "trim", at: [0, 11.4, 0], size: [2.6, 2.6, 2.6] }, { m: "fur", at: [0, 9.2, 0], size: [2.8, 1.8, 2.8] }, { m: "glow", at: [0, 11.4, 0], size: [1.3, 1.3, 3.2], rot: [0, 0, Math.PI / 4] },
    { m: "bone", at: [0, 17.0, 0], size: [3.0, 9.4, 1.2], taper: [0.04, 0.4] }, { m: "plate", at: [0, 15.6, 0], size: [1.5, 6.4, 1.7], taper: [0.2, 0.6] },
    ...both({ m: "bone", at: [2.2, 14.4, 0], size: [1.4, 4.6, 0.9], rot: [0, 0, -0.42], taper: [0.05, 0.5] })] },
  frostbrand: { kind: "melee", reach: 24, glow: "#9fe4ff", spec: "#ffffff", pal: ICE, boxes: () => [...sword(24, 5.4), ...runes(0, 16, 7, 1.5), ...both({ m: "bone", at: [3.4, 3.0, 0], size: [1.6, 5.0, 0.9], rot: [0, 0, -0.5], taper: [0.05, 0.5] }), ...both({ m: "bone", at: [3.1, 9.0, 0], size: [1.4, 4.2, 0.8], rot: [0, 0, -0.5], taper: [0.05, 0.5] })] },
  // the villagers' tools
  pitchfork: { kind: "melee", reach: 19, glow: "#cfe6ff", spec: "#8a8f98", pal: TOOL, boxes: () => [
    ...pole(-19, 10), { m: "dark", at: [0, 10.8, 0], size: [8.6, 1.4, 1.4] }, { m: "bone", at: [0, 14.8, 0], size: [1.0, 7.4, 1.0], taper: [0.3, 0.3] }, ...both({ m: "bone", at: [3.8, 14.4, 0], size: [1.0, 7.2, 1.0], taper: [0.3, 0.3] })] },
  field_hoe: { kind: "melee", reach: 15, glow: "#cfe6ff", spec: "#8a8f98", pal: TOOL, boxes: () => [
    ...pole(-19, 13), { m: "dark", at: [0, 12.6, 0], size: [2.2, 2.4, 2.2] }, { m: "plate", at: [3.4, 12.8, 0], size: [5.4, 1.5, 1.5] }, { m: "bone", at: [6.0, 10.4, 0], size: [1.2, 6.0, 4.6], rot: [0, 0, 0.22] }] },
  felling_axe: { kind: "melee", reach: 13, glow: "#cfe6ff", spec: "#8a8f98", pal: TOOL, boxes: () => [
    ...pole(-14, 10), { m: "dark", at: [0, 8.6, 0], size: [2.6, 3.8, 2.4] }, { m: "plate", at: [3.0, 8.6, 0], size: [4.0, 4.6, 1.5] }, { m: "bone", at: [5.4, 8.4, 0], size: [1.5, 7.4, 0.8] }] },
  smith_hammer: { kind: "melee", reach: 12, glow: "#ffd28a", spec: "#8a8f98", pal: TOOL, boxes: () => [
    ...pole(-12, 9), { m: "plate", at: [0, 9.6, 0], size: [9.0, 4.6, 4.4], edge: "rim" }, { m: "dark", at: [5.0, 9.6, 0], size: [1.4, 5.2, 5.0] }, { m: "bone", at: [-5.4, 9.6, 0], size: [2.4, 3.0, 2.0], rot: [0, 0, 0.1] }] },
  // the lord of the Void and his shadows
  void_scythe: { kind: "melee", reach: 21, glow: "#b14cff", spec: "#7a6a9a", pal: VOID, boxes: () => [
    ...pole(-24, 17, "dark"), { m: "bone", at: [0, -25.4, 0], size: [1.4, 3.6, 1.4], rot: [Math.PI, 0, 0], taper: [0.05, 0.05] },
    { m: "plate", at: [0, 17.6, 0], size: [3.6, 4.4, 3.2] }, { m: "glow", at: [0, 17.6, 0], size: [1.5, 1.5, 3.9], rot: [0, 0, Math.PI / 4] }, { m: "bone", at: [-2.4, 19.0, 0], size: [3.6, 1.5, 1.3], rot: [0, 0, -0.5] },
    // the blade: five plates in a long hook, a lit edge under each
    ...([[3.6, 19.6, 5.6, 4.0, 0.1], [8.4, 19.2, 5.6, 3.6, -0.22], [12.8, 17.4, 5.4, 3.0, -0.52], [16.4, 14.4, 5.0, 2.3, -0.86], [18.8, 10.8, 4.4, 1.4, -1.14]] as const).flatMap(([x, y, w, h, r]): Box[] => [
      { m: "plate", at: [x, y, 0], size: [w, h, 1.3], rot: [0, 0, r] }, { m: "bone", at: [x + Math.sin(r) * h * 0.5, y - Math.cos(r) * h * 0.5, 0], size: [w, 0.9, 0.7], rot: [0, 0, r] },
      { m: "glow", at: [x + Math.sin(r) * h * 0.08, y - Math.cos(r) * h * 0.08, 0], size: [w * 0.8, 0.5, 1.5], rot: [0, 0, r] }]),
    ...([[2.2, 22.6, 0.25], [7.6, 21.8, -0.1]] as const).map(([x, y, r]): Box => ({ m: "bone", at: [x, y, 0], size: [1.3, 3.4, 0.9], rot: [0, 0, r], taper: [0.05, 0.5] }))] },
  void_blade: { kind: "melee", reach: 15, glow: "#b14cff", spec: "#7a6a9a", pal: VOID, boxes: () => [
    ...grip(-11, -5, 1.4, false), { m: "bone", at: [0, -11.8, 0], size: [2.0, 2.0, 2.0], rot: [0, 0, Math.PI / 4] }, { m: "trim", at: [0, -4.4, 0], size: [6.4, 1.4, 2.2] }, ...both({ m: "bone", at: [3.8, -5.2, 0], size: [1.2, 2.8, 1.2], rot: [Math.PI, 0, 0], taper: [0.1, 0.1] }),
    { m: "plate", at: [0, 1.0, 0], size: [3.4, 9.6, 1.1] }, { m: "plate", at: [0.7, 8.6, 0], size: [3.6, 7.0, 1.0], rot: [0, 0, -0.12] }, { m: "plate", at: [1.6, 13.6, 0], size: [3.0, 5.0, 0.9], rot: [0, 0, -0.2], taper: [0.05, 0.6] },
    ...([[2.0, 1.4], [2.6, 5.4], [3.1, 9.4]] as const).map(([x, y]): Box => ({ m: "bone", at: [x, y, 0], size: [1.6, 2.6, 0.7], rot: [0, 0, -0.7], taper: [0.05, 0.6] })),
    { m: "glow", at: [-0.2, 3.4, 0], size: [0.6, 12.0, 1.3], rot: [0, 0, -0.05] }] },
  // what is left of the runeblade: a hand of steel, a torn end, the last rune still faintly lit
  broken_blade: { kind: "melee", reach: 8, glow: "#5fd2ff", spec: "#c8d8ff", pal: STEEL, boxes: () => [
    ...sword(20, 4.4).slice(0, -5), { m: "plate", at: [0, -2.4, 0], size: [6.0, 2.2, 1.4], taper: [0.75, 0.9] },
    { m: "bone", at: [0, 1.0, 0], size: [4.4, 7.0, 0.7] }, { m: "plate", at: [0, 1.0, 0], size: [3.1, 7.0, 1.15] }, { m: "dark", at: [0, 0.4, 0], size: [1.0, 6.0, 1.3] },
    { m: "bone", at: [-1.4, 5.9, 0], size: [1.7, 3.6, 0.8], taper: [0.05, 0.6] }, { m: "plate", at: [0.3, 5.3, 0], size: [1.7, 2.4, 1.0], taper: [0.1, 0.6] }, { m: "bone", at: [1.6, 6.6, 0], size: [1.3, 5.0, 0.7], rot: [0, 0, 0.08], taper: [0.05, 0.6] },
    ...runes(-0.4, 1.6, 2, 1.5, 0.8)] },
  frost_shield: { kind: "shield", reach: 0, glow: "#9fe4ff", spec: "#dff2ff", pal: ICE, boxes: () => shield(6.0, 9.5, false) },
  stormbow: { kind: "bow", reach: 0, glow: "#8ff0c8", spec: "#d8e6d0", pal: { ...STEEL, plate: "#6f4a30", trim: "#e2ab3c", bone: "#e8f4e6", leather: "#2f5f4c", glow: "#8ff0c8" }, boxes: bow },
  // the piglins' bow: black wood, bone tips, a dull red string
  hunter_bow: { kind: "bow", reach: 0, glow: "#c8643c", spec: "#8a6a50", pal: { ...BLACK, plate: "#5a3a28", trim: "#8a5a34", glow: "#c8643c" }, boxes: bow },
  // not a weapon: a round loaf with three cuts in its crust, the hand under its middle
  bread: { kind: "melee", reach: 0, glow: "#ffe0a0", spec: "#a07040", pal: { ...TOOL, plate: "#dba25a", dark: "#a86c30", bone: "#f6deab" }, boxes: () => [
    { m: "plate", at: [0, -5.6, 0], size: [4.2, 6.4, 3.8] }, { m: "plate", at: [0, -1.7, 0], size: [4.0, 1.6, 3.6], taper: [0.6, 0.6] }, { m: "plate", at: [0, -9.5, 0], size: [4.0, 1.6, 3.6], rot: [Math.PI, 0, 0], taper: [0.6, 0.6] },
    { m: "dark", at: [0, -5.6, -0.6], size: [4.5, 5.8, 2.9] }, ...[-7.6, -5.6, -3.6].flatMap((y): Box[] => [{ m: "bone", at: [0, y, 1.8], size: [3.4, 0.7, 0.7], rot: [0, 0, 0.35] }, { m: "bone", at: [1.95, y, 0], size: [0.7, 0.7, 2.6], rot: [0.35, 0, 0] }])] },
  old_shield: { kind: "shield", reach: 0, glow: "#ff9a3c", spec: "#6a5a48", pal: OAK, boxes: () => oldShield(2) },
  old_shield_3: { kind: "shield", reach: 0, glow: "#ff9a3c", spec: "#6a5a48", pal: OAK, boxes: () => oldShield(3) },
  old_shield_4: { kind: "shield", reach: 0, glow: "#ff9a3c", spec: "#6a5a48", pal: OAK, boxes: () => oldShield(4) },
  half_shield_l: { kind: "shield", reach: 0, glow: "#ff9a3c", spec: "#6a5a48", pal: OAK, boxes: () => oldShield(4, -1) },
  half_shield_r: { kind: "shield", reach: 0, glow: "#ff9a3c", spec: "#6a5a48", pal: OAK, boxes: () => oldShield(4, 1) },
  // an armful of split logs across the hands, and one log that burns at its end
  firewood: { kind: "melee", reach: 0, glow: "#ff9a3c", spec: "#6a5a48", pal: OAK, boxes: () => [...billet(0, -4.4, 0, 15, 2.7), ...billet(0.6, -7.2, 1.2, 14, 2.6), ...billet(-0.5, -7.2, -1.6, 15, 2.6), ...billet(0.3, -1.8, -0.8, 13, 2.4), { m: "leather", at: [-3.6, -5.2, 0], size: [0.7, 7.4, 6.2] }, { m: "leather", at: [3.8, -5.2, 0], size: [0.7, 7.4, 6.2] }] },
  log: { kind: "melee", reach: 0, glow: "#ff9a3c", spec: "#6a5a48", pal: OAK, boxes: () => billet(0, -5.6, 0, 18, 4.4) },
  firebrand: { kind: "melee", reach: 12, glow: "#ff9a3c", spec: "#6a5a48", pal: OAK, boxes: () => [
    { m: "plate", at: [0, -2, 0], size: [2.2, 18, 2.2] }, { m: "dark", at: [0.5, -3, 0.3], size: [1.6, 13, 2.0] }, { m: "leather", at: [0, 7.6, 0], size: [2.6, 6, 2.6] },
    { m: "glow", at: [0, 10.4, 0], size: [3.4, 5.4, 3.4], rot: [0, 0.5, 0], taper: [0.55, 0.55] }, { m: "glow", at: [0.5, 14.0, 0.3], size: [2.2, 5.0, 2.2], rot: [0.1, 0.2, -0.16], taper: [0.05, 0.05] }, { m: "glow", at: [-1.2, 12.6, -0.4], size: [1.4, 3.6, 1.4], rot: [0, 0.8, 0.3], taper: [0.05, 0.05] },
    { m: "bone", at: [0, 9.9, 0], size: [1.8, 3.4, 3.7] }] },
  dawn: { kind: "melee", reach: 23, glow: "#3fe6ff", spec: "#5a6472", pal: GRAPH, boxes: () => dawn(true) },
  dawn_off: { kind: "melee", reach: 2, glow: "#3fe6ff", spec: "#5a6472", pal: GRAPH, boxes: () => dawn(false).filter((b) => b.m !== "glow") },
  longlight: { kind: "gun", reach: 25, glow: "#ff56dc", spec: "#a8a4bc", pal: PEARL, boxes: longlight },
  sixlight: { kind: "gun", reach: 20, glow: "#ffb02e", spec: "#6a7060", pal: MOSS, boxes: sixlight },
  light_shield: { kind: "shield", reach: 0, glow: "#ffb02e", spec: "#6a7060", pal: MOSS, boxes: lightShield },
  paper_lantern: { kind: "melee", reach: 4, glow: "#ffc36a", spec: "#2a241c", pal: PAPER, boxes: () => lantern3(true) },
  paper_lantern_off: { kind: "melee", reach: 4, glow: "#ffc36a", spec: "#2a241c", pal: PAPER, boxes: () => lantern3(false) },
  tower_shield: { kind: "shield", reach: 0, glow: "#5fd2ff", spec: "#9fb0c8", pal: { ...STEEL, plate: "#9aa6b8" }, boxes: () => shield(6.5, 11, false) },
  brute_shield: { kind: "shield", reach: 0, glow: "#ff7a1c", spec: "#8a6a50", pal: { ...BLACK, trim: "#d79a38" }, boxes: () => shield(6.5, 9.5, true) },
};
export const WEAPONS = Object.keys(DEFS) as WeaponId[];
export const weaponOf = (id: string): WeaponDef | undefined => (DEFS as Record<string, WeaponDef>)[id];

/** the weapon as an item object, in the frame the game's sprites use (a blade runs up the item's diagonal); a bow has its
 *  four pull stages as children */
export const buildWeapon = (id: string): { obj: THREE.Group; frames?: THREE.Object3D[] } | null => {
  const d = weaponOf(id);
  if (!d) return null;
  const obj = new THREE.Group(), seed = id.length * 17;
  const add = (g: THREE.Object3D, pull: number) => { for (const m of sculpt(d.boxes(pull), d.pal, d.spec, seed, 2.2)) g.add(m); };
  if (d.kind === "shield") {
    const inner = new THREE.Group(); inner.scale.set(1, -1, -1); inner.position.set(-8, -8, -8);
    add(inner, 0); obj.add(inner);
    if (id === "light_shield") {                                      // the pane of light in its frame
      const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 21), new THREE.MeshBasicMaterial({ color: new THREE.Color(d.glow).multiplyScalar(1.2), transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      m.position.set(0, 0, -1.5); m.renderOrder = 20; inner.add(m);
    }
    return { obj };
  }
  if (d.kind === "gun") { add(obj, 0); return { obj }; }
  const turn = new THREE.Group(); turn.rotation.z = -Math.PI / 4; obj.add(turn);
  if (d.kind !== "bow") { add(turn, 0); return { obj }; }
  const frames = [0, 1, 2, 3].map((p) => { const g = new THREE.Group(); add(g, p); g.visible = false; turn.add(g); return g; });
  return { obj, frames };
};
/** the slash trail's two points on the blade in item space (tip, inner) */
export const weaponTrail = (id: string): { tip: [number, number, number]; inner: [number, number, number] } | null => {
  const d = weaponOf(id);
  if (!d || d.kind !== "melee") return null;
  const k = Math.SQRT1_2, inn = Math.max(-2, d.reach - 15);
  return { tip: [d.reach * k, d.reach * k, 0], inner: [inn * k, inn * k, 0] };
};
