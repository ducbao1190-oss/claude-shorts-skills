// Gear: a weapon or tool in the main hand, an item in the off hand, and worn armor, on any mob with arms
// (player, zombie, skeleton, piglin, illager ...). Set a default per mob in voxel.json (`gear`) and change it over time
// in direction.json (`gear` keys: the fields of the latest key at or before the frame win, field by field).
//   {"f": 0, "heldItem": "diamond_sword", "offhandItem": "shield", "armor": "netherite", "enchantGlint": ["held"]}
// Items are the game's sprites extruded 1 px (props/Item.tsx), held the game's way (props/HandItems.ts): the hand frame
// rides the arm's lower bone, so a bent elbow carries the blade. The textures come from the shared fx folder
// (scripts/mc_fx_textures.py). Armor reuses mobs/armor.ts. An act that puts its own item in a hand (hold, block,
// drink, totem) wins over the gear on that side; the same shield in both just blocks.
import * as THREE from "three";
import { DISPLAY, displayed, handFrame, setDisplay, spriteItem, shieldItem, type Display } from "../props/HandItems";
import { syncObjectGlint, ARMOR_PIECES, type ArmorCue, type ArmorPiece, type ArmorTier } from "./armor";
import type { Bend } from "./Mob";
import { buildWeapon, weaponOf } from "./weapon3d";
import type { MobModel } from "./models";

export type GearArmor = ArmorTier | "none" | { tier: ArmorTier | "none"; pieces?: ArmorPiece[]; dye?: string };
export type GearSpec = {
  /** main-hand item id: a sculpted weapon (mobs/weapon3d.ts: "runeblade", "earthsplitter", "stormbow" ...) or a game item ("diamond_sword", "bow", "trident", "minecraft:golden_axe"); null = empty */
  heldItem?: string | null;
  /** off-hand item id ("shield", "totem_of_undying"); null = empty */
  offhandItem?: string | null;
  /** armor tier (leather | chainmail | iron | gold | diamond | netherite | none), or {tier, pieces, dye} */
  armor?: GearArmor;
  /** the enchant glint: true = every gear item and armor piece, or a list of "held" | "offhand" | "armor" */
  enchantGlint?: boolean | ("held" | "offhand" | "armor")[];
  /** glint colour (default the game's purple "#9a5cff") */
  glintColor?: string;
  /** the item glows in its own colours (0..2; bloom picks it up): one number for both hands, or per hand */
  emissive?: number | { held?: number; offhand?: number };
  /** the bow drawn 0..3 (0 = at rest; 1..3 = the game's pulling stages) */
  bowPull?: number;
};
export type GearKey = GearSpec & { f: number };

/** the gear on one mob this frame (McShort -> MobCue.gear -> Mob) */
export type GearState = {
  held: string | null; offhand: string | null;
  glint: { held: number; offhand: number }; glintColor: string; phase: number;
  emissive: { held: number; offhand: number }; bowPull: number;
  /** heldItem "none": the hand is empty on purpose (an illager puts its axe away and lets the arms hang) */
  empty?: boolean;
  /** the main-hand item's pop-in scale (a swordDraw act; 1 = in the hand) */
  pop?: number;
  tex: Record<string, THREE.Texture>;
};

/** "minecraft:diamond_sword" / "item/diamond_sword" / "diamond_sword" -> the fx texture key ("shield" -> its 64x64 skin) */
export const gearTexKey = (id: string): string => {
  const s = id.replace(/^minecraft:/, "").replace(/^item\//, "");
  if (weaponOf(s)) return `sculpt/${s}`;                           // a sculpted weapon (mobs/weapon3d.ts): no texture
  return s === "shield" ? "entity/shield/shield_base_nopattern" : `item/${s}`;
};
type Kind = "shield" | "bow" | "crossbow" | "handheld" | "generated" | "gun";
const sculptId = (key: string) => (key.startsWith("sculpt/") ? key.slice(7) : null);
const kindOf = (key: string): Kind => { const w = sculptId(key), d = w ? weaponOf(w) : undefined; return d ? (d.kind === "melee" ? "handheld" : d.kind) : itemKind(key); };
const itemKind = (key: string): Kind =>
  key.includes("shield") ? "shield" : /\/bow(_pulling_\d)?$/.test(key) ? "bow" : key.includes("crossbow") ? "crossbow"
    : /(sword|_axe|pickaxe|shovel|_hoe|trident|mace|stick|blaze_rod|breeze_rod)$/.test(key) ? "handheld" : "generated";

/** third-person displays the HandItems table lacks (vanilla item models, right hand; the left mirrors) */
const BOW: Display = { r: [-80, 260, -40], t: [-1, -2, 2.5], s: 0.9 };
const SHIELD_R: Display = { r: [0, 90, 0], t: [10, 6, -4], s: 1 };
const SHIELD_BLOCK_R: Display = { r: [45, 135, 0], t: [3.51, 11, -2], s: 1 };
/** a gun: its barrel runs on along the forearm, its top is up when the arm points ahead (weapon3d.ts, kind "gun") */
const GUN: Display = { r: [0, 0, 0], t: [0, -2, 0], s: 0.9 };
const displayOf = (kind: Kind, left: boolean): Display =>
  kind === "gun" ? GUN : kind === "shield" ? (left ? DISPLAY.shieldL : SHIELD_R) : kind === "bow" ? BOW : kind === "crossbow" ? DISPLAY.crossbow
    : kind === "handheld" ? DISPLAY.handheld : DISPLAY.generated;

const ALL_ON = { held: 1, offhand: 1, armor: 1 };
/** the gear this frame from the voxel default and the direction keys, or null when the mob has none */
export const gearAt = (base: GearSpec | undefined, keys: GearKey[] | undefined, f: number, shortFrame: number,
  tex: Record<string, THREE.Texture>): { state: GearState | null; armor: Omit<ArmorCue, "tex"> | null } | null => {
  if (!base && !keys?.length) return null;
  const g: GearSpec = { ...(base ?? {}) };
  for (const k of [...(keys ?? [])].sort((a, b) => a.f - b.f)) if (k.f <= f) Object.assign(g, k);
  const eg = g.enchantGlint, on = eg === true ? ALL_ON : Array.isArray(eg) ? { held: +eg.includes("held"), offhand: +eg.includes("offhand"), armor: +eg.includes("armor") } : null;
  const em = typeof g.emissive === "number" ? { held: g.emissive, offhand: g.emissive } : { held: g.emissive?.held ?? 0, offhand: g.emissive?.offhand ?? 0 };
  const color = g.glintColor ?? "#9a5cff", phase = shortFrame / 40;
  const empty = g.heldItem === "none";
  const held = g.heldItem && !empty ? gearTexKey(g.heldItem) : null, offhand = g.offhandItem ? gearTexKey(g.offhandItem) : null;
  const state: GearState | null = held || offhand || empty ? {
    held, offhand, empty, glint: { held: on?.held ?? 0, offhand: on?.offhand ?? 0 }, glintColor: color, phase, emissive: em,
    bowPull: Math.max(0, Math.min(3, Math.round(g.bowPull ?? 0))), tex,
  } : null;
  let armor: Omit<ArmorCue, "tex"> | null = null;
  const a = g.armor;
  if (a && a !== "none" && (typeof a === "string" || a.tier !== "none")) {
    const tier = (typeof a === "string" ? a : a.tier) as ArmorTier, pieces = typeof a === "string" ? ARMOR_PIECES : a.pieces ?? ARMOR_PIECES;
    armor = { tier, pieces, dye: typeof a === "string" ? undefined : a.dye };
    if (on?.armor) { armor.glint = Object.fromEntries(pieces.map((p) => [p, on.armor])); armor.phase = phase; armor.glintColor = color; }
  }
  return state || armor ? { state, armor } : null;
};

type Item = { pop: THREE.Group; disp: THREE.Group; obj: THREE.Group; mats: THREE.MeshLambertMaterial[]; kind: Kind; left: boolean; frames?: THREE.Object3D[] };
type Store = { frames: Partial<Record<"r" | "l", THREE.Group | null>>; items: Map<string, Item> };

const BOW_FRAMES = ["item/bow", "item/bow_pulling_0", "item/bow_pulling_1", "item/bow_pulling_2"];
const buildItem = (key: string, side: "r" | "l", frame: THREE.Group, tex: Record<string, THREE.Texture>): Item | null => {
  const kind = kindOf(key), t = tex[key], w = sculptId(key), made = w ? buildWeapon(w) : null;
  if (!t && !made) return null;
  const left = side === "l";
  let obj: THREE.Group, frames: THREE.Object3D[] | undefined;
  if (made) ({ obj, frames } = made);
  else if (kind === "shield") obj = shieldItem(t);
  else if (kind === "bow") {
    obj = new THREE.Group();
    frames = BOW_FRAMES.map((k) => { const s = spriteItem(tex[k] ?? t); s.visible = false; obj.add(s); return s; });
  } else obj = spriteItem(t);
  const mats: THREE.MeshLambertMaterial[] = [];
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
    if (m && (o as THREE.Mesh).isMesh && !m.emissive) { m.userData.item = true; return; }        // a glowing part: unlit
    if (m && (o as THREE.Mesh).isMesh) { m.userData.item = true; m.emissiveMap = m.map; m.emissive.setScalar(0); mats.push(m); }
  });
  const disp = displayed(obj, displayOf(kind, left), left), pop = new THREE.Group();
  if (w && weaponOf(w)?.single) { obj.quaternion.setFromAxisAngle(new THREE.Vector3(1, 1, 0).normalize(), Math.PI); pop.userData.single = true; }
  pop.add(disp); pop.visible = false; frame.add(pop);
  return { pop, disp, obj, mats, kind, left, frames };
};

/** the hand frame on an arm's lower bone (built once per side) */
const handOf = (store: Store, model: MobModel, parts: Map<string, THREE.Group>, side: "r" | "l") => {
  if (store.frames[side] !== undefined) return store.frames[side]!;
  const arm = parts.get(side === "r" ? "right_arm" : "left_arm");
  if (!arm) return (store.frames[side] = null);
  const b = arm.userData.bend as Bend | undefined;
  let pre: THREE.Matrix4 | undefined;
  // a slim player's arm is 0.5 px further in; a skeleton's thin arm holds 1 px in (SkeletonModel.translateToHand)
  if (model.defaultTexture.includes("/slim/")) pre = new THREE.Matrix4().makeTranslation(side === "r" ? 0.5 : -0.5, 0, 0);
  else if (/skeleton|stray|bogged/.test(model.defaultTexture)) pre = new THREE.Matrix4().makeTranslation(side === "r" ? 1 : -1, 0, 0);
  const f = handFrame(side === "l", b?.at ?? 0, pre);
  (b?.low ?? arm).add(f);
  return (store.frames[side] = f);
};

/** show this frame's gear (null = none). `actHands` = the item keys an act holds in each hand this frame (they win),
 *  `block` 0..1 = a block act raising the shield, `rightBusy` = a held prop already in the right hand */
export const syncGear = (parts: Map<string, THREE.Group>, model: MobModel, gear: GearState | null | undefined,
  actHands: { r: string | null; l: string | null }, block: number, rightBusy: boolean) => {
  const host = parts as unknown as { _gear?: Store };
  if (!gear && !host._gear) return;
  const store = (host._gear ??= { frames: {}, items: new Map() });
  const want: Record<"r" | "l", string | null> = { r: gear?.held ?? null, l: gear?.offhand ?? null };
  for (const side of ["r", "l"] as const) {
    const key = want[side];
    if (!key || !gear) continue;
    const id = `${side}|${key}`;
    if (store.items.has(id)) continue;
    const frame = handOf(store, model, parts, side);
    const it = frame ? buildItem(key, side, frame, gear.tex) : null;
    if (it) store.items.set(id, it);
  }
  for (const [id, it] of store.items) {
    const [side, key] = id.split("|") as ["r" | "l", string];
    const act = actHands[side];
    // an act's own item in this hand wins; the same item (a shield the gear already holds) is drawn by the gear
    const on = want[side] === key && (!act || act === key) && !(side === "r" && rightBusy);
    it.pop.visible = on;
    if (!on || !gear) continue;
    const hand = side === "r" ? "held" : "offhand";
    it.pop.scale.setScalar(hand === "held" ? gear.pop ?? 1 : 1);
    if (it.kind === "shield") setDisplay(it.disp, displayOf("shield", it.left), it.left ? DISPLAY.shieldBlockL : SHIELD_BLOCK_R, Math.min(1, block), it.left);
    if (it.frames) it.frames.forEach((o: THREE.Object3D, i: number) => { o.visible = i === gear.bowPull; });
    for (const m of it.mats) m.emissive.setScalar(gear.emissive[hand]);
    if (gear.glint[hand] > 0.01 || it.obj.userData.glintSeen) { it.obj.userData.glintSeen = true; syncObjectGlint(it.obj, gear.glint[hand], gear.phase, gear.glintColor); }
  }
};

/** the act-held item keys per hand this frame (mobs/raid.ts RaidState.hands) */
export const actHandKeys = (hands: { r: { key: string; k: number } | null; l: { key: string; k: number } | null }) => ({
  r: hands.r && hands.r.k > 0.01 ? hands.r.key : null, l: hands.l && hands.l.k > 0.01 ? hands.l.key : null,
});
