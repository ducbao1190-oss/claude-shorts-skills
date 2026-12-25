// Armies: two hosts of hundreds of soldiers that stand in ranks, charge, meet and fight man to man (direction.ts `army`).
// Every soldier is posed by the same rig, walk cycle and combat acts as a lead mob (mobs/Mob.tsx poseMob), but all the
// soldiers of one kind are drawn together (instanced meshes), so the cost does not grow with a mesh per limb per man.
// The battle is worked out once from the seed: who meets whom, the blows, parries, who falls, who goes on to the next.
// Several shots can share one battle: same spec, `clock` = the battle frame at the shot's frame 0. Pure per frame.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useMcFrame } from "./mcTime";
import type { LoadedWorld } from "./VoxelWorld";
import { c01, rnd, type V3 } from "./fxCommon";
import type { PathKey } from "./direction";
import { useThree } from "@react-three/fiber";
import { smoothPathAt } from "./smoothMove";
import { buildMob, mobActs, poseMob, stackSkins, type Bend, type MobPose } from "./mobs/Mob";
import { modelFor, VILLAGER_ARMED, type MobModel } from "./mobs/models";
import { ARMOR_PIECES } from "./mobs/armor";
import { buildSculpted, sculpt, type Box, type SculptedTier } from "./mobs/armor3d";
import { gearTexKey, syncGear, type GearState } from "./mobs/gear";
import { combatMove } from "./mobs/combat";
import { poseRaid, raidState } from "./mobs/raid";
import type { Act } from "./mobs/acts";
import { PuffField, SparkField, type Puff3, type SparkBurst } from "./AnimeFx";
import { clipTo, gatePlane } from "./GateFx";

export type ArmyUnit = {
  /** a mob of the set (its skin and model), or "golem": a rune-stone giant built in code */
  mob: string;
  /** a villager with free arms, to carry a tool or a weapon */
  armed?: boolean;
  armor?: SculptedTier; weapon?: string; offhand?: string;
  /** how common in the ranks (default 1), size (default 1) */
  share?: number; scale?: number;
};
export type ArmySide = {
  units: ArmyUnit[]; n: number;
  /** middle of the front rank [x, z], the way they face (Minecraft yaw), the front's width in blocks */
  at: [number, number]; facing: number; width: number;
  /** blocks between soldiers (default 1.5) */
  spacing?: number;
  /** how every man of it carries himself instead of the fighting stance: acts of a lead mob (a `pose` with a long gun ...) */
  acts?: Act[];
  /** battle frames they cheer with weapons up before the charge */
  cheer?: [number, number];
  /** the ranks walk (or run) `dist` blocks the way they face, from frame f0 to f1, in step with each other */
  march?: { f0: number; f1: number; dist: number };
  /** they come out of a gate (AnimeFx "gate") at [x, z] facing `facing`, in files over `w` blocks, the first man at battle
   *  frame f0 and the last at f1, then spread to their places in the ranks above; speed in blocks / frame (default 0.12;
   *  0.18 = a run). Nobody is seen before he crosses the gate's plane. */
  gate?: { at: [number, number]; facing: number; w: number; f0: number; f1: number; speed?: number };
};
export type ArmySpec = {
  a: ArmySide; b: ArmySide;
  /** the battle frame at this shot's frame 0 (default 0) */
  clock?: number;
  /** battle frame of the charge (absent = they stand in ranks) */
  charge?: number;
  /** where the lines meet: centre, how deep the melee spreads (default 9) */
  clash?: { at: [number, number]; depth?: number };
  /** share of the fights side a wins (default 0.6) */
  win?: number;
  /** circles no pair fights in (the leads' ground): [x, z, r] */
  clear?: [number, number, number][];
  /** blows that throw everyone round them (a lead's ground slam): battle frame, point, radius, only that side */
  blasts?: { f: number; at: [number, number]; r: number; side?: "a" | "b"; power?: number }[];
  /** the ground they keep to: [x0, z0, x1, z1] (a street between houses); nobody fights, runs or is thrown past it */
  bounds?: [number, number, number, number];
  y?: number; seed?: number;
  /** how far in front of the lens (blocks) nobody may stand in the way (default 9) */
  lens?: number;
};
type Soldier = { side: 0 | 1; unit: number; keys: PathKey[]; acts: Act[]; hurt: number[]; seed: number; scale: number; home: [number, number]; foe: { f: number; at: V3 }[]; fell?: number; mates: { f: number; m: Soldier }[] };
type Clash = { f: number; at: V3; big: boolean };

const yawTo = (a: [number, number], b: [number, number]) => (Math.atan2(-(b[0] - a[0]), b[1] - a[1]) * 180) / Math.PI;

/** a point held inside the spec's bounds, m blocks from their edge */
const inside = (s: ArmySpec, p: [number, number], m = 0): [number, number] =>
  s.bounds ? [Math.max(s.bounds[0] + m, Math.min(s.bounds[2] - m, p[0])), Math.max(s.bounds[1] + m, Math.min(s.bounds[3] - m, p[1]))] : p;
/** how far a man at p can be thrown away from `from` before he meets the bounds */
const room = (s: ArmySpec, p: [number, number], from: [number, number], dist: number) => {
  if (!s.bounds) return dist;
  const d = [p[0] - from[0], p[1] - from[1]], L = Math.hypot(d[0], d[1]) || 1;
  for (let k = dist; k > 0.4; k -= 0.25) { const q: [number, number] = [p[0] + (d[0] / L) * k, p[1] + (d[1] / L) * k], c = inside(s, q); if (c[0] === q[0] && c[1] === q[1]) return k; }
  return 0.4;
};

/** the whole battle, worked out once */
export const armyBattle = (s: ArmySpec): { men: Soldier[]; clashes: Clash[] } => {
  const men: Soldier[] = [], clashes: Clash[] = [], y = s.y ?? 0, seed = s.seed ?? 5;
  let q = seed * 101.3;
  const R = () => { q += 1.618; return rnd(q, 5); };
  ([s.a, s.b] as const).forEach((h, side) => {
    const sp = h.spacing ?? 1.5, per = Math.max(1, Math.round(h.width / sp)), yaw = (h.facing * Math.PI) / 180, fw = [-Math.sin(yaw), Math.cos(yaw)], lf = [Math.cos(yaw), Math.sin(yaw)];
    const tot = h.units.reduce((t, u) => t + (u.share ?? 1), 0);
    for (let i = 0; i < h.n; i++) {
      const row = Math.floor(i / per), col = i % per, inRow = Math.min(per, h.n - row * per);
      const x = (col - (inRow - 1) / 2 + (row % 2 ? 0.5 : 0)) * sp + (R() - 0.5) * 0.45, d = -row * sp * 1.15 + (R() - 0.5) * 0.45;
      let k = R() * tot, unit = 0;
      while (unit < h.units.length - 1 && (k -= h.units[unit].share ?? 1) > 0) unit++;
      const at: [number, number] = [h.at[0] + lf[0] * x + fw[0] * d, h.at[1] + lf[1] * x + fw[1] * d], sc = (h.units[unit].scale ?? 1) * (0.95 + 0.1 * R());
      const acts: Act[] = h.acts ? [...h.acts] : [{ f: -2000, kind: "stance", len: 6000, ein: 1 } as Act];
      if (h.cheer) { const o = R() * 8; acts.push({ f: h.cheer[0] + o, kind: "cheer", len: h.cheer[1] - h.cheer[0] - o, every: 13 + Math.floor(R() * 4) } as Act); }
      men.push({ side: side as 0 | 1, unit, keys: [{ f: -100, at: [at[0], y, at[1]], facing: h.facing + (R() - 0.5) * 10 }], acts, hurt: [], seed: Math.floor(R() * 900), scale: sc, home: at, foe: [], mates: [] });
      if (h.gate) {
        const g = h.gate, ga = (g.facing * Math.PI) / 180, gf = [-Math.sin(ga), Math.cos(ga)], gl = [Math.cos(ga), Math.sin(ga)], m = men[men.length - 1], v = (g.speed ?? 0.12) * (0.92 + 0.16 * R());
        // the file he walks in: his own side of the ranks, so nobody crosses another's way
        const rows = Math.ceil(h.n / per), big = h.units[unit].mob === "golem" ? 0.5 : 1, side_ = lf[0] * gl[0] + lf[1] * gl[1] < 0 ? -1 : 1;
        const u = side_ * (inRow > 1 ? (2 * col) / (inRow - 1) - 1 : 0) * 0.5 * g.w * big, t = g.f0 + ((row + 0.75 * R()) / rows) * (g.f1 - g.f0);
        const on = (d: number): V3 => [g.at[0] + gl[0] * u + gf[0] * d, y, g.at[1] + gl[1] * u + gf[1] * d], out = on(2.4), dx = at[0] - out[0], dz = at[1] - out[2], far = Math.hypot(dx, dz);
        const from = on(-30 * v), face = m.keys[0].facing ?? h.facing, arr = t + 2.4 / v + far / v;
        m.keys = [{ f: -1000, at: from, facing: g.facing }, { f: t - 30, at: from, facing: g.facing }, { f: t + 2.4 / v, at: out, facing: far > 0.8 ? (yawTo([out[0], out[2]], at) + g.facing) / 2 : g.facing }];
        if (Math.abs(yawTo([out[0], out[2]], at) - g.facing) > 180) m.keys[2].facing = g.facing;
        if (far > 0.8) m.keys.push({ f: arr, at: [at[0], y, at[1]], facing: yawTo([out[0], out[2]], at) });
        m.keys.push({ f: arr + 10, at: [at[0], y, at[1]], facing: face });
      }
      if (h.march) {
        const { f0, f1, dist } = h.march, o = R() * 5, to = inside(s, [at[0] + fw[0] * dist, at[1] + fw[1] * dist]), m = men[men.length - 1];
        m.keys.push({ f: f0 + o, at: [at[0], y, at[1]], facing: h.facing }, { f: f1 + o, at: [to[0], y, to[1]], facing: h.facing }); m.home = to;
      }
    }
  });
  if (s.charge === undefined) return { men, clashes };
  const golem = (m: Soldier) => (m.side ? s.b : s.a).units[m.unit].mob === "golem", clash = s.clash ?? { at: [(s.a.at[0] + s.b.at[0]) / 2, (s.a.at[1] + s.b.at[1]) / 2] as [number, number] }, depth = clash.depth ?? 9;
  const last = (m: Soldier) => m.keys[m.keys.length - 1], pos = (m: Soldier): [number, number] => [last(m).at[0], last(m).at[2]];
  const key = (m: Soldier, f: number, p: [number, number], facing: number) => { const l = last(m); const q = inside(s, p); m.keys.push({ f: Math.max(l.f + 1, Math.round(f)), at: [q[0], y, q[1]], facing }); };
  const ax = [s.b.at[0] - s.a.at[0], s.b.at[1] - s.a.at[1]], aL = Math.hypot(ax[0], ax[1]) || 1, dir: [number, number] = [ax[0] / aL, ax[1] / aL], lat: [number, number] = [-dir[1], dir[0]];
  const free: [{ m: Soldier; t: number }[], { m: Soldier; t: number }[]] = [[], []], END = s.charge + 700;
  const spots: [number, number][] = [];
  /** a and b run together, meet round `spot` and fight till one falls; returns the winner and when he is free */
  const duel = (a: Soldier, b: Soldier, t0a: number, t0b: number, spot: [number, number]): { win: Soldier; t: number } => {
    a.mates.push({ f: Math.max(t0a, t0b), m: b }); b.mates.push({ f: Math.max(t0a, t0b), m: a });
    const pa = pos(a), pb = pos(b), gap = (golem(a) || golem(b) ? 1.55 : 0.98) + 0.1 * R();
    let D: [number, number] = [pb[0] - pa[0], pb[1] - pa[1]]; const L = Math.hypot(...D) || 1; D = [D[0] / L, D[1] / L];
    const ang = (R() - 0.5) * 1.1, ca = Math.cos(ang), sa = Math.sin(ang); D = [D[0] * ca - D[1] * sa, D[0] * sa + D[1] * ca];
    const ea: [number, number] = [spot[0] - D[0] * gap, spot[1] - D[1] * gap], eb: [number, number] = [spot[0] + D[0] * gap, spot[1] + D[1] * gap];
    const v = 0.185 + 0.05 * R(), need = Math.max(t0a + Math.hypot(ea[0] - pa[0], ea[1] - pa[1]) / v, t0b + Math.hypot(eb[0] - pb[0], eb[1] - pb[1]) / v, t0a + 8, t0b + 8), T = Math.ceil(need);
    for (const [m, e, t0, o] of [[a, ea, t0a, eb], [b, eb, t0b, ea]] as const) {
      const p = pos(m), d = Math.hypot(e[0] - p[0], e[1] - p[1]), go = Math.max(t0, T - d / 0.17), run = d > 1.2 ? yawTo(p, e) : yawTo(e, o);
      key(m, go, p, last(m).facing ?? 0);
      if (d > 2.5) { key(m, go + 3, [p[0] + (e[0] - p[0]) * 0.03, p[1] + (e[1] - p[1]) * 0.03], run); key(m, T - 5, [p[0] + (e[0] - p[0]) * (1 - 0.85 / d), p[1] + (e[1] - p[1]) * (1 - 0.85 / d)], run); }
      key(m, T, e, yawTo(e, o));
    }
    const ways = ["right", "left", "down", "up"], big = golem(a) || golem(b), aw = golem(a) ? !golem(b) || R() < 0.5 : golem(b) ? false : R() < (s.win ?? 0.6);
    const win = aw ? a : b, lose = aw ? b : a, beats = big ? 1 + Math.floor(R() * 2) : 2 + Math.floor(R() * 4);
    let t = T + 3, off = 0, atk = R() < 0.5 ? a : b;
    for (let i = 0; i <= beats && t < END; i++) {
      const end = i === beats, hitr = end ? win : atk, vic = hitr === a ? b : a, pv = pos(vic), ph = pos(hitr), tgt: V3 = [pv[0], y + 1.1, pv[1]], P = 17 + Math.floor(R() * 11) + (big ? 6 : 0);
      if (vic === lose && golem(vic) && !end) { /* a giant takes it standing */ }
      hitr.acts.push({ f: t, kind: "swordSlash", n: 1, slashes: [ways[Math.floor(R() * (golem(hitr) ? 3 : 4))]], power: 1, lunge: 0.35, target: tgt, trail: false } as unknown as Act);
      hitr.foe.push({ f: t - 14, at: [pv[0], y + 1.4, pv[1]] }); vic.foe.push({ f: t - 14, at: [ph[0], y + 1.4, ph[1]] });
      const mid: V3 = [(pv[0] + ph[0]) / 2, y + 1.25, (pv[1] + ph[1]) / 2];
      if (end) {
        const far = golem(hitr) ? 5 + 3 * R() : 1.7 + 1.3 * R(), kb: Act = { f: t, kind: "knockback", target: [ph[0], y, ph[1]], dist: room(s, pv, ph, far), height: golem(hitr) ? 1.6 + R() : 0.45 + 0.3 * R(), len: 99999 } as Act;
        const mv = combatMove(kb, [pv[0], y, pv[1]], last(vic).facing ?? 0);
        vic.acts.push(mv ? { ...kb, move: mv } as Act : kb); vic.hurt.push(t); vic.fell = t;
        key(vic, t, pv, last(vic).facing ?? 0); key(hitr, t + 8, ph, last(hitr).facing ?? 0);
        clashes.push({ f: t, at: mid, big: golem(hitr) });
        return { win: hitr, t: t + 10 + R() * 10 };
      }
      clashes.push({ f: t, at: mid, big: false });
      if (golem(vic) || R() > 0.62) { vic.acts.push({ f: t - 1, kind: "flinch", side: R() < 0.5 ? "l" : "r" } as Act); vic.hurt.push(t); }
      else vic.acts.push({ f: t, kind: "parry", len: 7, power: 1 } as unknown as Act);
      // the blow drives the pair a step; they circle a little
      const push = 0.18 + 0.22 * R(), n: [number, number] = [(pv[0] - ph[0]), (pv[1] - ph[1])], nl = Math.hypot(...n) || 1, tw = (R() - 0.5) * 0.5;
      off += tw;
      const step: [number, number] = [(n[0] / nl) * push - (n[1] / nl) * tw, (n[1] / nl) * push + (n[0] / nl) * tw], pv2: [number, number] = [pv[0] + step[0], pv[1] + step[1]], ph2: [number, number] = [ph[0] + (n[0] / nl) * push, ph[1] + (n[1] / nl) * push];
      key(vic, t, pv, yawTo(pv, ph)); key(hitr, t, ph, yawTo(ph, pv)); key(vic, t + 9, pv2, yawTo(pv2, ph2)); key(hitr, t + 10, ph2, yawTo(ph2, pv2));
      if (R() < 0.68) atk = vic;
      t += P;
    }
    return { win, t };
  };
  const placeOk = (p: [number, number]): [number, number] => {
    for (const [cx, cz, r] of s.clear ?? []) { const dx = p[0] - cx, dz = p[1] - cz, d = Math.hypot(dx, dz); if (d < r) { const k = d > 0.01 ? r / d : 1; p = d > 0.01 ? [cx + dx * k, cz + dz * k] : [cx + r, cz]; } }
    // pairs keep out of each other's way
    for (let i = 0; i < 3; i++) for (const o of spots.slice(-160)) { const dx = p[0] - o[0], dz = p[1] - o[1], d = Math.hypot(dx, dz); if (d < 2.1 && d > 0.01) p = [p[0] + (dx / d) * (2.1 - d) * 0.6, p[1] + (dz / d) * (2.1 - d) * 0.6]; }
    p = inside(s, p, 1);
    spots.push(p);
    return p;
  };
  const side = (k: 0 | 1) => men.filter((m) => m.side === k), front = (m: Soldier) => ((m.side ? -1 : 1) * ((m.home[0] - clash.at[0]) * dir[0] + (m.home[1] - clash.at[1]) * dir[1]));
  const A = side(0).sort((p, r) => front(r) - front(p)), B = side(1).sort((p, r) => front(r) - front(p)), n = Math.min(A.length, B.length), wave = 24;
  const run: { win: Soldier; t: number }[] = [];
  // wave by wave, front ranks first, each man against the one across from him
  for (let i = 0; i < n; i += wave) {
    const byLat = (l: Soldier[]) => l.slice(i, Math.min(n, i + wave)).sort((p, r) => p.home[0] * lat[0] + p.home[1] * lat[1] - (r.home[0] * lat[0] + r.home[1] * lat[1])), wa = byLat(A), wb = byLat(B);
    wa.forEach((a, j) => {
      const b = wb[j], L = ((a.home[0] + b.home[0]) / 2 - clash.at[0]) * lat[0] + ((a.home[1] + b.home[1]) / 2 - clash.at[1]) * lat[1], dd = (R() - 0.5) * 2 * Math.min(depth, 2.5 + (i / wave) * 2.6);
      const g = () => s.charge! + (i / wave) * 9 + R() * 7;
      run.push(duel(a, b, g(), g(), placeOk([clash.at[0] + lat[0] * L + dir[0] * dd, clash.at[1] + lat[1] * L + dir[1] * dd])));
    });
  }
  // those left over come up behind the line and wait for an opening
  for (const [k, l] of [[0, A], [1, B]] as const) l.slice(n).forEach((m) => {
    const f = s.charge! + 14 + R() * 20, sgn = k ? 1 : -1, L = (m.home[0] - clash.at[0]) * lat[0] + (m.home[1] - clash.at[1]) * lat[1], e = placeOk([clash.at[0] + lat[0] * L * 0.9 + dir[0] * sgn * (depth + 2 + 5 * R()), clash.at[1] + lat[1] * L * 0.9 + dir[1] * sgn * (depth + 2 + 5 * R())]);
    const p = pos(m), d = Math.hypot(e[0] - p[0], e[1] - p[1]);
    key(m, f, p, last(m).facing ?? 0); key(m, f + d / 0.19, e, yawTo(p, e));
    free[k].push({ m, t: f + d / 0.19 });
  });
  // winners look for the next man
  run.sort((p, r) => p.t - r.t);
  while (run.length) {
    const { win, t } = run.shift()!;
    if (t > END) continue;
    const foes = free[win.side ? 0 : 1], p = pos(win);
    let bi = -1, bd = 26;
    foes.forEach((o, i) => { const e = pos(o.m), d = Math.hypot(e[0] - p[0], e[1] - p[1]); if (d < bd) { bd = d; bi = i; } });
    if (bi < 0) { free[win.side].push({ m: win, t }); continue; }
    const o = foes.splice(bi, 1)[0], e = pos(o.m), t1 = Math.max(t, o.t + 4);
    const r = duel(win, o.m, t1, t1, placeOk([(p[0] + e[0]) / 2, (p[1] + e[1]) / 2]));
    let i = 0; while (i < run.length && run[i].t < r.t) i++;
    run.splice(i, 0, r);
  }
  // nobody left near them: they run on at the enemy's ground
  for (const k of [0, 1] as const) for (const { m, t } of free[k]) {
    const p = pos(m), h = k ? s.a : s.b, sg = k ? -1 : 1, d = 9 + 9 * R(), e: [number, number] = [p[0] + dir[0] * sg * d + lat[0] * (R() - 0.5) * 6, p[1] + dir[1] * sg * d + lat[1] * (R() - 0.5) * 6];
    void h;
    key(m, t + 6, p, last(m).facing ?? 0); key(m, t + 6 + d / 0.18, e, yawTo(p, e));
  }
  return { men, clashes };
};

/** cut a man's story at frame f: he stops where he is */
const cutAt = (m: Soldier, f: number) => {
  const p = smoothPathAt(m.keys, f)!;
  m.keys = [...m.keys.filter((k) => k.f < f - 1), { f, at: [...p.at] as V3, facing: p.facing }];
  m.acts = m.acts.filter((a) => a.kind === "stance" || a.f < f); m.hurt = m.hurt.filter((h) => h < f);
};
/** the battle with the leads' blasts laid over it */
export const blasted = (s: ArmySpec) => {
  const b = armyBattle(s);
  for (const x of [...(s.blasts ?? [])].sort((p, q) => p.f - q.f)) for (const m of b.men) {
    if ((x.side && (x.side === "b" ? 1 : 0) !== m.side) || (m.fell !== undefined && m.fell <= x.f)) continue;
    const p = smoothPathAt(m.keys, x.f)!, d = Math.hypot(p.at[0] - x.at[0], p.at[2] - x.at[1]);
    if (d > x.r) continue;
    const f = x.f + Math.round(d * 0.5), k = (x.power ?? 1) * (1.15 - (0.7 * d) / x.r), at = smoothPathAt(m.keys, f)!, foe = [...m.mates].reverse().find((o) => o.f <= f)?.m;
    cutAt(m, f);
    const kb = { f, kind: "knockback", target: [x.at[0], 0, x.at[1]], dist: room(s, [at.at[0], at.at[2]], [x.at[0], x.at[1]], 2 + 4 * k), height: 0.6 + 2.2 * k, len: 99999 } as Act, mv = combatMove(kb, at.at, at.facing ?? 0);
    m.acts.push(mv ? ({ ...kb, move: mv } as Act) : kb); m.hurt.push(f); m.fell = f;
    if (foe && (foe.fell === undefined || foe.fell > f)) { cutAt(foe, f + 6); foe.fell = undefined; foe.acts.push({ f: f + 14, kind: "cheer", len: 200 } as Act); }
  }
  return { men: b.men, clashes: b.clashes.filter((c) => !(s.blasts ?? []).some((x) => c.f > x.f && Math.hypot(c.at[0] - x.at[0], c.at[2] - x.at[1]) < x.r)) };
};

// ------------------------------------------------------------------ the rune-stone golem
const GPAL = { plate: "#a3a69f", dark: "#6c706c", trim: "#5f7d3a", cloth: "#4f6d33", leather: "#7c8078", bone: "#c4c6bd", fur: "#5b7a38", glow: "#64e0ff" };
const golemParts = () => {
  const B = (m: Box["m"], at: V3, size: V3, rot?: V3, seg?: Box["seg"]): Box => ({ m, at, size, rot, seg, edge: undefined });
  const def: Record<string, { at: V3; boxes: Box[] }> = {
    head: { at: [0, -9, -2], boxes: [B("plate", [0, -5, -2], [9, 10, 9]), B("dark", [0, -8.6, -6.7], [9.6, 2.2, 1.2]), B("glow", [-2.2, -6.2, -6.6], [1.9, 1.5, 0.5]), B("glow", [2.2, -6.2, -6.6], [1.9, 1.5, 0.5]), B("bone", [0, -3.4, -7.2], [2.4, 5, 2]), B("cloth", [0, -10.3, -1.6], [9.6, 1, 9.6])] },
    body: { at: [0, 0, 0], boxes: [B("plate", [0, -3.4, 0], [19, 11.5, 11]), B("bone", [0, -4.2, -5.8], [13, 7.6, 1.4]), B("glow", [0, -4.2, -6.7], [3, 3, 0.6], [0, 0, Math.PI / 4]), B("glow", [-4.6, -4.2, -6.6], [3.6, 0.7, 0.4]), B("glow", [4.6, -4.2, -6.6], [3.6, 0.7, 0.4]), B("glow", [0, -0.9, -6.6], [0.7, 2.4, 0.4]),
      B("dark", [0, 4.6, 0], [11, 5.2, 7]), B("plate", [0, 7.4, 0], [12.5, 2.2, 8]), B("cloth", [-5, -9.4, 0], [8.5, 1.1, 11.4]), B("cloth", [-9.7, -5, 2.4], [0.8, 7, 4.4]), B("fur", [6.6, -5, 5.8], [4, 9, 0.8])] },
  };
  for (const s of [1, -1]) {
    def[s < 0 ? "right_arm" : "left_arm"] = { at: [s * 11.8, -7, 0], boxes: [B("dark", [0, 5, 0], [5, 14, 6]), B("plate", [s * 0.7, -0.8, 0], [7.4, 6, 8.6]), B("cloth", [s * 0.7, -4.2, 0], [7.8, 1, 9]), B("plate", [s * 0.3, 15.4, 0], [7.2, 11, 7.8]), B("glow", [s * 4.0, 14.6, 0], [0.5, 6.5, 0.9]), B("glow", [0.3 * s, 14.6, -4.1], [0.9, 6.5, 0.5]), B("bone", [s * 0.3, 21.6, 0], [6.6, 2.4, 7.2])] };
    def[s < 0 ? "right_leg" : "left_leg"] = { at: [s * 4.4, 9, 0], boxes: [B("dark", [0, 5.5, 0], [5.8, 11, 5.6]), B("plate", [0, 12, -0.4], [7.2, 6, 7.4]), B("glow", [0, 6.5, -3.0], [0.8, 4, 0.5]), B("cloth", [s * 3.2, 11, 0.6], [0.9, 4, 4])] };
  }
  const root = new THREE.Group(), parts = new Map<string, THREE.Group>();
  root.position.y = 1.5; root.rotation.x = Math.PI; root.scale.setScalar(1 / 16);
  let i = 0;
  for (const [name, d] of Object.entries(def)) {
    const g = new THREE.Group(); g.position.set(...d.at); g.rotation.order = "ZYX"; g.userData.base = g.rotation.clone();
    for (const m of sculpt(d.boxes, GPAL, "#50544c", (i += 41), 2)) g.add(m);
    root.add(g); parts.set(name, g);
  }
  const model = { tex: [64, 64], rig: "humanoid", parts: [], head: "head", defaultTexture: "sculpt/golem", textures: () => false, scale: 1.12 } as unknown as MobModel;
  return { root, parts, model };
};

// ------------------------------------------------------------------ one kind of soldier: its rig and its instanced meshes
type Piece = { host: THREE.Object3D; mesh: THREE.InstancedMesh; lit: boolean };
type Kind = { model: MobModel; root: THREE.Group; parts: Map<string, THREE.Group>; pieces: Piece[]; scale: number };
/** a limb's mesh in two rigid halves (above and below the joint) */
const halves = (g: THREE.BufferGeometry, bend: number): [THREE.BufferGeometry, THREE.BufferGeometry] => {
  const P = g.getAttribute("position"), N = g.getAttribute("normal"), U = g.getAttribute("uv"), S = g.getAttribute("skinIndex");
  const make = (low: boolean) => {
    const p: number[] = [], n: number[] = [], u: number[] = [];
    for (let t = 0; t < P.count; t += 3) {
      const b = [0, 1, 2].map((k) => S.getX(t + k)), isLow = b.includes(2);
      if (isLow !== low) continue;
      for (let k = 0; k < 3; k++) { p.push(P.getX(t + k), P.getY(t + k) - (low ? bend : 0), P.getZ(t + k)); n.push(N.getX(t + k), N.getY(t + k), N.getZ(t + k)); u.push(U.getX(t + k), U.getY(t + k)); }
    }
    const o = new THREE.BufferGeometry();
    o.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); o.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); o.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2));
    return o;
  };
  return [make(false), make(true)];
};
const gearOf = (u: ArmyUnit): GearState => ({ held: u.weapon ? gearTexKey(u.weapon) : null, offhand: u.offhand ? gearTexKey(u.offhand) : null, glint: { held: 0, offhand: 0 }, glintColor: "#fff", phase: 0, emissive: { held: 0, offhand: 0 }, bowPull: 0, tex: {} });
const buildKind = (u: ArmyUnit, lw: LoadedWorld, cap: number): Kind | null => {
  let model: MobModel, root: THREE.Group, parts: Map<string, THREE.Group>;
  if (u.mob === "golem") ({ root, parts, model } = golemParts());
  else {
    const tpl = lw.world.mobs.find((m) => m.id === u.mob), mm = tpl && (u.armed && tpl.mob === "villager" ? VILLAGER_ARMED : modelFor(tpl.mob, tpl.textures[0]));
    if (!tpl || !mm) return null;
    model = mm;
    const b = buildMob(mm, [stackSkins(tpl.textures.map((t) => lw.textures[t])), ...tpl.slots.map((t) => lw.textures[t])], [undefined, ...(mm.slots ?? []).map((s) => s.tint)]);
    root = b.root; parts = b.parts;
    if (u.armor) for (const p of ARMOR_PIECES) buildSculpted(parts, u.armor, p);
    if (model.rig === "illager") { const arms = parts.get("arms"); if (arms) arms.visible = false; }
  }
  syncGear(parts, model, gearOf(u), { r: null, l: null }, 0, false);
  const pieces: Piece[] = [];
  const add = (host: THREE.Object3D, geo: THREE.BufferGeometry, src: THREE.Mesh) => {
    if (!geo.getAttribute("position").count) return;
    const mesh = new THREE.InstancedMesh(geo, src.material as THREE.Material, cap), lit = !(src.material as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    mesh.castShadow = lit; mesh.receiveShadow = lit; mesh.frustumCulled = false;
    if (src.customDepthMaterial) mesh.customDepthMaterial = src.customDepthMaterial;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    pieces.push({ host, mesh, lit });
  };
  const shown = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh || !shown(m)) return;
    if (m.isSkinnedMesh) {
      const g = m.parent!, bend = g.userData.bend as Bend, [up, low] = halves(m.geometry, bend.at);
      add(g, up, m); add(bend.low, low, m);
    } else add(m, m.geometry, m);
  });
  return { model, root, parts, pieces, scale: (model.scale ?? 1) };
};

/** the lens of the shot: where it stands and what it frames at a shot frame, and the shot's length */
export type ArmyView = { at: (f: number) => { pos: V3; focus: V3 } | null; len: number };
/** where a man's body is at battle frame f: on his path, or where the blow that felled him has thrown him */
export const bodyAt = (m: Soldier, f: number): V3 => {
  const p = smoothPathAt(m.keys, f)!.at;
  if (m.fell === undefined || f <= m.fell) return p;
  const mv = (m.acts.find((a) => a.kind === "knockback") as (Act & { move?: [number, number] }) | undefined)?.move ?? [0, 0], u = Math.min(1, (f - m.fell) / 12);
  return [p[0] + mv[0] * u, p[1], p[2] + mv[1] * u];
};
/** the soldiers who would stand in the lens or between it and what it frames: out for the whole shot, so nobody pops */
export const inTheWay = (men: Soldier[], clock: number, v: ArmyView | undefined, big: (m: Soldier) => boolean, reach = 9): Set<Soldier> => {
  const out = new Set<Soldier>();
  if (!v) return out;
  for (let f = 0; f <= v.len; f += 3) {
    const c = v.at(f);
    if (!c) continue;
    const a = new THREE.Vector3(...c.pos), d = new THREE.Vector3(...c.focus).sub(a), L = d.length(), far = Math.min(L * 0.82, reach);
    d.normalize();
    for (const m of men) {
      if (out.has(m)) continue;
      const p = bodyAt(m, f + clock), b = new THREE.Vector3(p[0], p[1] + (big(m) ? 1.5 : 1.0), p[2]).sub(a), t = Math.max(0, Math.min(far, b.dot(d))), off = b.addScaledVector(d, -t).length();
      if (off < (big(m) ? 2.1 : 1.35) + Math.max(0.1 * t, 1.6 - 0.15 * t)) out.add(m);
    }
  }
  return out;
};
const HIP = 0.75, WHITE = new THREE.Color(1, 1, 1);
const ArmyOne: React.FC<{ s: ArmySpec; lw: LoadedWorld; view?: ArmyView }> = ({ s, lw, view }) => {
  const f = useMcFrame() + (s.clock ?? 0);
  const { men, clashes } = useMemo(() => blasted({ ...s, clock: 0 }), [s]);
  const gone = useMemo(() => inTheWay(men, s.clock ?? 0, view, (m) => (m.side ? s.b : s.a).units[m.unit].mob === "golem", s.lens), [men]); // eslint-disable-line react-hooks/exhaustive-deps
  const kinds = useMemo(() => ([s.a, s.b] as const).map((h, side) => h.units.map((u, i) => buildKind(u, lw, Math.max(1, men.filter((m) => m.side === side && m.unit === i).length)))), [s, lw, men]);
  // men still behind their gate's plane are cut away, a limb at a time as they step through
  const { gl } = useThree();
  useLayoutEffect(() => {
    ([s.a, s.b] as const).forEach((h, i) => {
      if (!h.gate) return;
      const pl = gatePlane(h.gate.at, h.gate.facing); gl.localClippingEnabled = true;
      for (const k of kinds[i]) for (const q of k?.pieces ?? []) clipTo(q.mesh.material, pl);
    });
  }, [kinds, s, gl]);
  const bursts = useMemo(() => clashes.map((c): SparkBurst => ({ f: c.f, at: c.at, n: c.big ? 26 : 12, dir: [0, 0.35, 0], speed: c.big ? 0.42 : 0.26, size: c.big ? 0.045 : 0.028, spread: 0.7, color: "#ffc05a", len: c.big ? 16 : 11 })), [clashes]);
  const puffs: Puff3[] = [], dust = new THREE.Color("#cbb390");
  useLayoutEffect(() => {
    const M = new THREE.Matrix4(), T = new THREE.Matrix4(), hurtC = new THREE.Color();
    kinds.forEach((list, side) => list.forEach((k, ui) => {
      if (!k) return;
      const mine = men.filter((m) => m.side === side && m.unit === ui), unit = (side ? s.b : s.a).units[ui];
      mine.forEach((m, i) => {
        if (gone.has(m)) { T.makeScale(0, 0, 0); for (const q of k.pieces) q.mesh.setMatrixAt(i, T); return; }
        const p = smoothPathAt(m.keys, f)!, yaw = (-(p.facing ?? 0) * Math.PI) / 180, at = new THREE.Vector3(...p.at), amt = p.amt ?? 0, age = (f / 30) * 20 + m.seed;
        // moving men drop the guard stance, and a giant stands straight (its thick arms would hide it); blows and falls play over the run
        const acts = m.acts.filter((a) => (a.kind === "stance" ? amt < 0.25 && unit.mob !== "golem" : f >= a.f - 26 && f <= a.f + (a.len ?? 30) + 40));
        const look = [...m.foe].reverse().find((l) => f >= l.f && f < l.f + 40), down = m.fell !== undefined && f >= m.fell;
        const pose: MobPose = { age, action: p.gait === "run" ? "run" : p.gait ? "walk" : "idle", seed: m.seed, look: look && !down ? new THREE.Vector3(...look.at) : null, acts, frame: f, stride: (p.stride ?? 0) + m.seed * 3, speed: p.speed, amt, runK: p.runK };
        const ac = mobActs(k.model, k.parts, at, yaw, acts, f), b = { dy: 0, pitch: 0, roll: 0, yaw: 0, fwd: 0, lat: 0, ...(ac?.body ?? {}) }, w = Math.min(1, amt / 0.5), ph = (pose.stride ?? 0) * 0.6662;
        const st = down ? 0 : 1;
        b.pitch += (0.2 * (p.runK ?? 0) * w + 0.03 * w) * st; b.dy += (0.03 + 0.04 * (p.runK ?? 0)) * w * Math.abs(Math.sin(ph)) * st; b.roll += 0.035 * w * Math.sin(ph) * st;
        poseMob(k.model, k.parts, at, yaw, pose, ac, b.pitch);
        if (k.model.rig === "illager") { const rs = raidState(k.model, undefined, f, age, m.seed, p.at, yaw, k.scale); rs.armed = true; poseRaid(k.model, k.parts, rs, age, m.seed, pose.action, ac); }
        const sc = k.scale * m.scale, tp = ((p.tilt?.[0] ?? 0) * Math.PI) / 180 + b.pitch, tr = ((p.tilt?.[1] ?? 0) * Math.PI) / 180 + b.roll, cy = Math.cos(yaw), sy = Math.sin(yaw), hip = unit.mob === "golem" ? 0.95 : HIP;
        M.compose(new THREE.Vector3(p.at[0] + sy * b.fwd + cy * b.lat, p.at[1] + b.dy, p.at[2] + cy * b.fwd - sy * b.lat), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + b.yaw, 0)), new THREE.Vector3(sc, sc, sc))
          .multiply(T.makeTranslation(0, hip, 0)).multiply(T.makeRotationFromEuler(new THREE.Euler(tp, 0, tr))).multiply(T.makeTranslation(0, -hip, 0));
        k.root.updateMatrixWorld(true);
        const hk = m.hurt.reduce((v, h) => Math.max(v, f >= h && f < h + 9 ? 1 - (f - h) / 9 : 0), 0);
        hurtC.copy(WHITE).lerp(new THREE.Color(1.5, 0.35, 0.3), hk * 0.8);
        for (const q of k.pieces) { q.mesh.setMatrixAt(i, T.multiplyMatrices(M, q.host.matrixWorld)); if (q.lit) q.mesh.setColorAt(i, hurtC); }
      });
      for (const q of k.pieces) { q.mesh.count = mine.length; q.mesh.instanceMatrix.needsUpdate = true; q.mesh.instanceColor!.needsUpdate = true; }
    }));
  });
  // dust kicked up behind the runners and where men fall
  men.forEach((m, i) => {
    if (m.keys.length < 2 || gone.has(m)) return;
    for (let j = 0; j < 4; j++) {
      const g = Math.floor((f + (i % 6)) / 6 - j) * 6 - (i % 6), age = (f - g) / 24;
      if (age < 0 || age >= 1) continue;
      const p = smoothPathAt(m.keys, g);
      if (!p || (p.runK ?? 0) < 0.5 || (p.amt ?? 0) < 0.3) continue;
      puffs.push({ p: [p.at[0] + (rnd(i + g, 1) - 0.5) * 0.5, p.at[1] + 0.2 + 0.5 * age, p.at[2] + (rnd(i + g, 2) - 0.5) * 0.5], s: 0.5 + 1.5 * age, a: 0.2 * (1 - age), c: dust, roll: rnd(i, 3) * 6 });
    }
    if (m.fell !== undefined && f > m.fell + 8 && f < m.fell + 30) { const u = (f - m.fell - 8) / 22, l = smoothPathAt(m.keys, m.fell)!, kb = m.acts.find((a) => a.kind === "knockback") as (Act & { move?: [number, number] }) | undefined, mv = kb?.move ?? [0, 0]; for (let j = 0; j < 4; j++) puffs.push({ p: [l.at[0] + mv[0] + Math.cos(j * 1.57 + i) * 0.7 * u, l.at[1] + 0.2 + 0.3 * u, l.at[2] + mv[1] + Math.sin(j * 1.57 + i) * 0.7 * u], s: 0.6 + 1.1 * u, a: 0.28 * (1 - u) * c01(u * 6), c: dust, roll: j }); }
  });
  return <group>
    {kinds.flatMap((l, a) => l.flatMap((k, b) => k?.pieces.map((q, c) => <primitive key={`${a}-${b}-${c}`} object={q.mesh} />) ?? []))}
    <PuffField puffs={puffs} order={18} />
    {bursts.length > 0 && <SparkField bursts={bursts} f={f} />}
  </group>;
};
export const Armies: React.FC<{ specs: ArmySpec[]; lw: LoadedWorld; view?: ArmyView }> = ({ specs, lw, view }) => <>{specs.map((s, i) => <ArmyOne key={i} s={s} lw={lw} view={view} />)}</>;
