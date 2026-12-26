// Weapons of the sword story (weapon3d.ts lists them with its own): long curved blades, a wooden sword, two hatchets, a storm
// spear, an oar shod with iron, an iron club, a great glaive. Units are item pixels, the fist at y = -7, the edge on +x.
// `oath_0` .. `oath_7` are one black sword whose seven notches light up one after another.
import type { Box, Swatch } from "./armor3d";
import type { WeaponDef } from "./weapon3d";

type V3 = [number, number, number];
const B = (m: Swatch, at: V3, size: V3, o: Partial<Box> = {}): Box => ({ m, at, size, ...o });
const pal = (plate: string, dark: string, trim: string, cloth: string, leather: string, bone: string, fur: string, glow: string): Record<Swatch, string> => ({ plate, dark, trim, cloth, leather, bone, fur, glow });
const BLACKSTEEL = pal("#24252d", "#0c0c11", "#8a6a34", "#5a1614", "#1c1a20", "#7f8798", "#3a3038", "#ff3a22");
const WHITESTEEL = pal("#dfe6ee", "#8c98a8", "#c9ced6", "#c8322c", "#e9e6de", "#ffffff", "#5b6472", "#dff2ff");
const WOOD = pal("#b98d52", "#7a5530", "#d8b47a", "#c8322c", "#8a6238", "#d9b67e", "#5a3f28", "#ffd98a");
const IRONWOOD = pal("#8d949e", "#43474f", "#c8322c", "#2f8f96", "#5a3f28", "#dbe2ea", "#6b4a2e", "#bfe9ff");
const CLUB = pal("#4a4d55", "#26282e", "#e0a63a", "#8a2f1c", "#4a3020", "#8c929c", "#5a3a22", "#ffb03a");
const GLAIVE = pal("#c9d2dd", "#4a5260", "#e0a63a", "#a3221f", "#2a1c1c", "#f2f6fb", "#7a1614", "#ffd98a");

/** a wound grip: a dark hilt with pale diamonds where the cord crosses */
const hilt = (y0: number, y1: number, cord: Swatch, under: Swatch): Box[] => [B(under, [0, (y0 + y1) / 2, 0], [1.35, y1 - y0, 1.7]), ...Array.from({ length: Math.round((y1 - y0) / 1.5) }, (_, i): Box => B(cord, [0, y0 + 0.8 + i * 1.5, 0], [1.6, 0.85, 1.95], { rot: [0, 0, i % 2 ? 0.45 : -0.45] })), B("trim", [0, y0 - 0.4, 0], [1.7, 1.0, 2.0]), B("trim", [0, y1 + 0.2, 0], [1.7, 0.6, 2.0])];
const guardDisc = (y: number, m: Swatch): Box[] => [B(m, [0, y, 0], [4.6, 0.7, 3.0]), B(m, [0, y, 0], [3.4, 0.7, 4.2]), B("trim", [0, y + 0.45, 0], [2.4, 0.4, 2.4])];
/** a long blade that bends back toward its spine (-x): n pieces, each turned a little further than the last */
const curved = (y0: number, len: number, w: number, bend: number, m: { body: Swatch; edge: Swatch; spine: Swatch }, n = 12): { boxes: Box[]; at: (u: number) => { x: number; y: number; a: number } } => {
  const at = (u: number) => { const a = bend * u; return { x: -len * bend * u * u * 0.5, y: y0 + len * u, a }; }, boxes: Box[] = [], h = len / n;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, p = at(u), ww = w * (1 - 0.16 * u), last = i === n - 1;
    // the point: one piece, cut back toward the spine
    if (last) { boxes.push(B(m.body, [p.x - 0.1, p.y + h * 0.2, 0], [ww * 1.02, h * 1.5, 0.7], { rot: [0, 0, p.a + 0.14], taper: [0.06, 0.4], flat: true })); continue; }
    boxes.push(B(m.body, [p.x, p.y, 0], [ww * 0.72, h + 0.25, 0.8], { rot: [0, 0, p.a], flat: true }), B(m.edge, [p.x + ww * 0.42, p.y, 0], [ww * 0.34, h + 0.25, 0.42], { rot: [0, 0, p.a], flat: true }), B(m.spine, [p.x - ww * 0.4, p.y, 0], [ww * 0.24, h + 0.25, 0.95], { rot: [0, 0, p.a], flat: true }));
  }
  return { boxes, at };
};
const oath = (lit: number): Box[] => {
  const b = curved(-1.6, 27, 2.3, 0.2, { body: "plate", edge: "bone", spine: "dark" });
  return [...hilt(-12.4, -2.6, "cloth", "dark"), ...guardDisc(-2.0, "dark"), ...b.boxes,
    // the seven notches along the spine: a dark cut, or one that burns
    ...Array.from({ length: 7 }, (_, i): Box[] => { const p = b.at(0.09 + i * 0.118); return i < lit ? [B("glow", [p.x - 0.55, p.y, 0], [1.5, 0.85, 1.05], { rot: [0, 0, p.a + 0.5] }), B("glow", [p.x + 0.35, p.y + 0.25, 0], [0.9, 0.3, 0.9], { rot: [0, 0, p.a + 0.2] })] : [B("fur", [p.x - 0.75, p.y, 0], [1.1, 0.75, 1.02], { rot: [0, 0, p.a + 0.5] })]; }).flat()];
};
const whiteBlade = (broken: boolean): Box[] => {
  const b = curved(-1.6, broken ? 10.5 : 26, 2.1, broken ? 0.07 : 0.17, { body: "plate", edge: "bone", spine: "dark" }, broken ? 5 : 12);
  return [...hilt(-12, -2.6, "leather", "fur"), ...guardDisc(-2.0, "trim"), B("cloth", [0.4, -13.6, 0.9], [0.5, 2.6, 0.5], { rot: [0.3, 0, 0.2] }), ...b.boxes];
};
const bokken = (): Box[] => [...curved(-12, 34, 1.9, 0.16, { body: "plate", edge: "bone", spine: "dark" }, 11).boxes.map((b): Box => ({ ...b, size: [b.size[0], b.size[1], b.size[2] * 1.4] })), B("cloth", [0, -5.0, 0], [2.3, 1.1, 1.9]), B("cloth", [0, -6.4, 0], [2.3, 0.5, 1.9])];
const hatchet = (): Box[] => [B("fur", [0, -3, 0], [1.5, 17, 1.5]), B("trim", [0, -9.6, 0], [1.8, 3.4, 1.8]), B("dark", [0.1, 4.0, 0], [2.6, 3.6, 2.2]), B("plate", [2.4, 4.0, 0], [3.2, 4.4, 1.5], { taper: [1, 0.9] }), B("plate", [4.2, 4.4, 0], [1.9, 6.4, 1.0]), B("bone", [5.4, 4.5, 0], [0.9, 7.6, 0.5]), B("dark", [-1.9, 4.2, 0], [1.8, 2.2, 1.7])];
const spear = (): Box[] => [B("leather", [0, 0, 0], [1.2, 50, 1.2]), ...[-22, -10, -4, 8, 18].map((y): Box => B("dark", [0, y, 0], [1.5, 0.9, 1.5])), B("plate", [0, -26, 0], [1.6, 3, 1.6], { taper: [1, 1] }), B("trim", [0, 23.2, 0], [2.4, 1.8, 2.4]), ...[0, 1, 2, 3, 4, 5].map((i): Box => { const a = (i / 6) * 2 * Math.PI; return B("trim", [Math.sin(a) * 1.2, 21.2, Math.cos(a) * 1.2], [0.8, 3.6, 0.8], { rot: [-Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35] }); }), B("plate", [0, 30, 0], [2.7, 11, 0.9], { taper: [0.8, 0.8] }), B("bone", [0, 30, 0], [3.4, 11, 0.45], { taper: [0.75, 0.8] }), B("bone", [0, 37.4, 0], [2.55, 4.4, 0.4], { taper: [0.03, 0.4] }), B("glow", [0, 29, 0], [0.45, 9, 1.05]), B("cloth", [1.6, 20.0, 0], [0.5, 6.0, 1.6], { rot: [0, 0, 0.35] })];
const oar = (): Box[] => [B("leather", [0, -2, 0], [1.6, 38, 1.6]), B("fur", [0, -20.6, 0], [4.4, 1.5, 1.7]), B("fur", [0, 22.5, 0], [5.0, 15.5, 1.2], { taper: [1.12, 0.9] }), B("plate", [0, 29.4, 0], [6.2, 2.6, 1.7]), ...[-1, 1].map((k): Box => B("plate", [k * 2.75, 22.4, 0], [0.9, 14.6, 1.6], { rot: [0, 0, -k * 0.02] })), B("plate", [0, 15.4, 0], [3.2, 1.7, 2.0]), ...[18, 21.6, 25.2].flatMap((y) => [-1.4, 1.4].map((x): Box => B("dark", [x, y, 0], [0.8, 0.8, 1.6]))), ...[-9, -5].map((y): Box => B("trim", [0, y, 0], [1.9, 1.4, 1.9]))];
const club = (): Box[] => [B("leather", [0, -7.5, 0], [1.9, 11, 1.9]), B("trim", [0, -13.6, 0], [2.6, 1.6, 2.6]), B("trim", [0, -1.7, 0], [2.7, 1.2, 2.7]), B("plate", [0, 7.4, 0], [3.7, 17.4, 3.7], { taper: [1.35, 1.35] }), B("plate", [0, 7.4, 0], [3.7, 17.4, 3.7], { rot: [0, Math.PI / 4, 0], taper: [1.35, 1.35] }), B("trim", [0, 16.6, 0], [5.4, 1.4, 5.4], { rot: [0, Math.PI / 8, 0] }), B("trim", [0, 3, 0], [4.7, 0.9, 4.7], { rot: [0, Math.PI / 8, 0] }),
  ...[0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2, 3].map((j): Box => { const a = (j / 4) * 2 * Math.PI + (i % 2 ? Math.PI / 4 : 0), r = 2.3 + i * 0.12; return B("bone", [Math.sin(a) * r, 1.0 + i * 3.4, Math.cos(a) * r], [1.2, 1.2, 1.2], { rot: [0.6, a, 0.6] }); }))];
const glaive = (): Box[] => {
  const b = curved(14, 25, 5.2, 0.34, { body: "plate", edge: "bone", spine: "dark" }, 8);
  return [B("leather", [0, -5, 0], [1.5, 40, 1.5]), ...[-22, -14, -2, 7].map((y): Box => B("trim", [0, y, 0], [1.9, 1.2, 1.9])), B("trim", [0, -26, 0], [2.4, 2.2, 2.4], { rot: [0, 0, Math.PI / 4] }), B("trim", [0, 13.4, 0], [4.2, 1.8, 3.0]), B("cloth", [-1.4, 10.0, 0], [1.6, 5.6, 1.6], { rot: [0, 0, -0.3] }), B("cloth", [-2.4, 7.0, 0.3], [1.0, 4.4, 1.0], { rot: [0, 0, -0.2] }), ...b.boxes, B("trim", [-2.6, 22, 0], [2.0, 1.4, 1.3], { rot: [0, 0, 0.7] }), B("trim", [0.3, 17.4, 0], [1.5, 3.0, 1.05])];
};
const ashSpear = (): Box[] => [B("leather", [0, -1, 0], [1.1, 44, 1.1]), B("dark", [0, 20.6, 0], [1.7, 2.0, 1.7]), B("plate", [0, 25, 0], [2.2, 7, 0.8], { taper: [0.05, 0.5] }), B("trim", [0, -8, 0], [1.4, 3.6, 1.4])];

const def = (reach: number, glow: string, spec: string, p: Record<Swatch, string>, boxes: () => Box[], single = false): WeaponDef => ({ kind: "melee", reach, glow, spec, pal: p, boxes, single });
export type BellWeapon = `oath_${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}` | "white_blade" | "white_blade_broken" | "bokken" | "hatchet" | "bell_spear" | "iron_oar" | "iron_club" | "great_glaive" | "ash_spear";
const O = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((n) => [`oath_${n}`, def(25, "#ff3a22", "#343a4a", BLACKSTEEL, () => oath(n), true)])) as Record<`oath_${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`, WeaponDef>;
export const BELL_WEAPONS: Record<BellWeapon, WeaponDef> = {
  ...O, white_blade: def(24, "#dff2ff", "#7a8494", WHITESTEEL, () => whiteBlade(false), true), white_blade_broken: def(9, "#dff2ff", "#7a8494", WHITESTEEL, () => whiteBlade(true), true), bokken: def(21, "#ffd98a", "#5a4a30", WOOD, bokken, true),
  hatchet: def(8, "#dbe2ea", "#8d949e", IRONWOOD, hatchet, true), bell_spear: def(38, "#bfe9ff", "#9fb0c0", IRONWOOD, spear), iron_oar: def(30, "#dbe2ea", "#6a6458", IRONWOOD, oar), iron_club: def(17, "#ffb03a", "#7a7e88", CLUB, club), great_glaive: def(38, "#ffd98a", "#6a7484", GLAIVE, glaive, true), ash_spear: def(28, "#dbe2ea", "#6a7078", IRONWOOD, ashSpear),
};
