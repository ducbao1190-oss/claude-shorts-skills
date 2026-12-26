// Woven patterns for sculpted clothes (armor3d.ts, a box's `pat`): old Japanese motifs in the game's own way, one flat square per
// model pixel like a skin. ripple = rings on water; waves = fans; snow = snow crystals; bamboo = leaves; thunder = square spirals;
// arrows = arrow feathers; plum = blossoms; gold = cracks mended with gold; shell = six-sided plates; cloud = clouds; hair = strands.
import * as THREE from "three";

export type Pattern = { k: "ripple" | "waves" | "snow" | "bamboo" | "thunder" | "arrows" | "plum" | "gold" | "shell" | "cloud" | "hair"; /** its colour */ c: string; c2?: string; /** size of one motif in model pixels (default 3.2): the space between two of them follows it */ s?: number; /** a band at the lower edge */ hem?: string };
export const PATTERN_RES = 12;                                     // painted dots per model pixel
const h = (a: number, b: number) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
type C = { r: number; g: number; b: number };
const rgb = (c: string): C => new THREE.Color(c).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
const css = (a: C, k = 1) => `rgb(${[a.r, a.g, a.b].map((v) => Math.round(255 * Math.max(0, Math.min(1, v * k)))).join(",")})`;
const lerp = (a: C, b: C, t: number): C => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t });

/** one motif each: # = its colour, o = its second colour; `every` = the share of places that carry one, `gap` = empty pixels between */
const MOTIF: Record<Exclude<Pattern["k"], "hair">, { rows: string[]; every: number; gap: number }> = {
  ripple: { rows: [".###.", "#...#", "#.#.#", "#...#", ".###."], every: 0.62, gap: 1 },
  waves: { rows: [".##.", "#..#"], every: 1, gap: 0 },
  snow: { rows: ["#.#.#", ".###.", "##.##", ".###.", "#.#.#"], every: 0.5, gap: 2 },
  bamboo: { rows: ["#..o", ".#.o", ".##.", "..#."], every: 0.75, gap: 1 },
  thunder: { rows: ["####", "#..#", "#.##", "#..."], every: 1, gap: 1 },
  arrows: { rows: ["#.o", "#.o", "##o", ".#."], every: 1, gap: 1 },
  plum: { rows: [".#.", "#o#", ".#."], every: 0.6, gap: 2 },
  gold: { rows: ["#...", "##..", ".#..", ".###"], every: 0.4, gap: 3 },
  shell: { rows: [".##.", "#..#", "#..#", ".##."], every: 1, gap: 0 },
  cloud: { rows: [".##..", "####.", "#####"], every: 0.55, gap: 2 },
};

/** paint one face; `to` = the cloth is dyed towards this colour at its lower edge, `lower` = a face that is dyed all over (0..1) */
export const paintPattern = (g: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, base: string, to: string | undefined, p: Pattern, seed: number, lower?: number) => {
  const A = rgb(base), Z = to ? rgb(to) : A, nx = Math.max(1, Math.round(r.w / PATTERN_RES)), ny = Math.max(1, Math.round(r.h / PATTERN_RES)), dx = r.w / nx, dy = r.h / ny, one = rgb(p.c), two = rgb(p.c2 ?? p.c);
  const m = p.k === "hair" || lower !== undefined ? null : MOTIF[p.k];
  g.save(); g.beginPath(); g.rect(r.x - 1, r.y - 1, r.w + 2, r.h + 2); g.clip();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const t = (j + 0.5) / ny, n = h(i + seed * 7, j + seed * 3);
    let c = lerp(A, Z, lower ?? Math.min(1, Math.max(0, Math.pow(t, 2.2) + (n - 0.5) * 0.12 * (to ? 1 : 0)))), k = 0.95 + 0.1 * n;
    if (p.k === "hair") { c = lerp(c, one, 0.13 * h(i, seed)); k = 0.86 + 0.24 * h(i + 3, seed) + 0.12 * (n - 0.5); }          // strands: each column its own shade
    else if (m) {
      const bw = m.rows[0].length + m.gap, bh = m.rows.length + m.gap, q = Math.floor((j + seed) / bh), off = q % 2 ? Math.floor(bw / 2) : 0, u = i + off, o = Math.floor(u / bw), ch = m.rows[(j + seed) % bh]?.[u % bw];
      if ((ch === "#" || ch === "o") && h(o * 3 + seed, q * 5) <= m.every) c = lerp(c, ch === "o" ? two : one, 0.62);
      if (p.hem && ny > 4 && j === ny - 1) c = rgb(p.hem);
    }
    if (p.k !== "hair") k *= 1.04 - 0.14 * t;                                    // the light from above
    g.fillStyle = css(c, k); g.fillRect(Math.floor(r.x + i * dx) - (i ? 0 : 1), Math.floor(r.y + j * dy) - (j ? 0 : 1), Math.ceil(dx) + 2, Math.ceil(dy) + 2);
  }
  g.restore();
};
