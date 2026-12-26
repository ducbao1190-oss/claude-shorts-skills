// Woven patterns for sculpted clothes (armor3d.ts, a box's `pat`): old Japanese motifs drawn finely on each face, in our own
// colours. ripple = rings on water; waves = fans of arcs; snow = snow roundels; bamboo = leaves in threes; thunder = square
// spirals; arrows = arrow feathers; plum = five petals; gold = cracks mended with gold; shell = six-sided plates; cloud = curls over
// a flat foot; hair = strands, a band of light and an ink edge down each side of a lock.
import * as THREE from "three";

export type Pattern = { k: "ripple" | "waves" | "snow" | "bamboo" | "thunder" | "arrows" | "plum" | "gold" | "shell" | "cloud" | "hair"; /** its colour */ c: string; c2?: string; /** size of one motif in model pixels (default 3.2) */ s?: number; /** a band at the lower edge */ hem?: string };
export const PATTERN_RES = 12;                                     // painted dots per model pixel
const h = (a: number, b: number) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const rgb = (c: string) => new THREE.Color(c).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
const css = (a: { r: number; g: number; b: number }, k = 1) => `rgb(${[a.r, a.g, a.b].map((v) => Math.round(255 * Math.min(1, v * k))).join(",")})`;
const lerp = (a: { r: number; g: number; b: number }, b: typeof a, t: number) => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t });

export const paintPattern = (g: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, base: string, to: string | undefined, p: Pattern, seed: number, lower?: number) => {
  const A = rgb(base), Z = to ? rgb(to) : A, W = r.w, H = r.h, s = (p.s ?? 3.2) * PATTERN_RES;
  g.save(); g.beginPath(); g.rect(r.x - 1, r.y - 1, W + 2, H + 2); g.clip(); g.translate(r.x, r.y); g.lineCap = g.lineJoin = "round";
  const gr = g.createLinearGradient(0, 0, 0, H); for (const t of [0, 0.35, 0.6, 0.8, 1]) gr.addColorStop(t, css(lerp(A, Z, lower ?? Math.pow(t, p.k === "hair" ? 2.3 : 1.7)))); g.fillStyle = gr; g.fillRect(-1, -1, W + 2, H + 2);
  const line = (w: number, c = p.c) => { g.strokeStyle = c; g.lineWidth = w * PATTERN_RES; };
  if (p.k === "hair") {
    if (lower === undefined) {
      for (let q = 0; q < Math.max(2, Math.round(W / (0.8 * PATTERN_RES))); q++) { const x = (q + 0.2 + 0.6 * h(q, seed)) * 0.8 * PATTERN_RES, y0 = H * 0.5 * h(seed, q); g.strokeStyle = q % 3 === 1 ? "rgba(255,255,255,0.13)" : "rgba(0,0,8,0.3)"; g.lineWidth = PATTERN_RES * (0.08 + 0.12 * h(q, seed + 4)); g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (h(q, seed + 1) - 0.5) * PATTERN_RES * 0.5, H); g.stroke(); }
      if (H > 2.4 * PATTERN_RES) { g.fillStyle = p.c; g.globalAlpha = 0.34; g.beginPath(); const y = H * 0.24, n = Math.max(3, Math.round(W / (0.7 * PATTERN_RES))); g.moveTo(0, y); for (let q = 0; q <= n; q++) g.lineTo((q / n) * W, y - (q % 2 ? 0.55 : 0.15) * PATTERN_RES); for (let q = n; q >= 0; q--) g.lineTo((q / n) * W, y + (q % 2 ? 0.75 : 0.2) * PATTERN_RES); g.fill(); g.globalAlpha = 1; }
      const e = Math.min(0.22 * PATTERN_RES, W * 0.09); g.fillStyle = "#0b0810"; g.fillRect(-1, -1, e + 1, H + 2); g.fillRect(W - e, -1, e + 2, H + 2);
    }
    g.restore(); return;
  }
  const cols = Math.ceil(W / s) + 2, rows = Math.ceil(H / s) + 2;
  if (p.k === "ripple") for (let j = -1; j < rows; j++) for (let i = -1; i < cols; i++) {
    if (h(i + seed, j * 3.1) < 0.3) continue;
    const x = (i + (j % 2 ? 0.5 : 0) + 0.25 * h(i, j)) * s, y = (j + 0.5) * s * 0.86, k = 0.7 + 0.5 * h(j, i + 2);
    [0.42, 0.27, 0.12].forEach((q, n) => { line(0.16 - 0.03 * n); g.beginPath(); const a = 6.28 * h(i + n, j + 5); g.ellipse(x, y, q * s * k, q * s * k * 0.62, 0, a, a + 5.3); g.stroke(); });
  } else if (p.k === "waves") for (let j = -1; j < rows * 3; j++) for (let i = -1; i < cols; i++) {
    const x = (i + (j % 2 ? 0.5 : 0)) * s, y = j * s * 0.26 + s * 0.5; g.fillStyle = css(lerp(A, Z, lower ?? Math.pow(Math.min(1, Math.max(0, y / H)), 1.7))); g.beginPath(); g.arc(x, y, s * 0.5, Math.PI, 0); g.fill();
    for (const q of [0.48, 0.33, 0.18]) { line(0.17); g.beginPath(); g.arc(x, y, q * s, Math.PI, 0); g.stroke(); }
  } else if (p.k === "snow") for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
    if (h(i * 3 + seed, j) < 0.35) continue;
    const x = (i + (j % 2 ? 0.55 : 0.1) + 0.3 * h(j, i)) * s, y = (j + 0.4) * s * 0.9, R = s * (0.2 + 0.16 * h(i, j + 9)); g.save(); g.translate(x, y); g.rotate(h(i, j) * 3); line(0.13); g.beginPath();
    for (let q = 0; q < 6; q++) { const a = (q / 6) * 6.283; g.arc(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72, R * 0.42, a - 1.25, a + 1.25); } g.closePath(); g.stroke(); line(0.1); for (let q = 0; q < 3; q++) { const a = (q / 3) * 3.1416; g.beginPath(); g.moveTo(-Math.cos(a) * R * 0.6, -Math.sin(a) * R * 0.6); g.lineTo(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6); g.stroke(); } g.restore();
  } else if (p.k === "bamboo") for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
    if (h(i + 1, j * 2 + seed) < 0.2) continue;
    g.save(); g.translate((i + (j % 2 ? 0.6 : 0.1)) * s, (j + 0.2) * s * 0.95); g.rotate(-0.5 + h(i, j) * 1.0); for (const [a, L] of [[-0.62, 0.62], [0, 0.8], [0.62, 0.62]] as const) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.13, L * s * 0.45, 0, L * s); g.quadraticCurveTo(-s * 0.13, L * s * 0.45, 0, 0); g.fillStyle = h(i + a, j) < 0.5 ? p.c : p.c2 ?? p.c; g.fill(); g.restore(); } g.restore();
  } else if (p.k === "thunder") for (let j = -1; j < rows; j++) for (let i = -1; i < cols; i++) {
    g.save(); g.translate((i + 0.5) * s, (j + 0.5) * s); if ((i + j) % 2) g.scale(-1, 1); line(0.22); const q = s * 0.4; g.lineJoin = "miter"; g.beginPath(); g.moveTo(-q * 1.25, q); g.lineTo(q, q); g.lineTo(q, -q); g.lineTo(-q * 0.72, -q); g.lineTo(-q * 0.72, q * 0.42); g.lineTo(q * 0.42, q * 0.42); g.lineTo(q * 0.42, -q * 0.42); g.lineTo(-q * 0.12, -q * 0.42); g.stroke(); g.restore();
  } else if (p.k === "arrows") for (let i = -1; i < cols * 2; i++) for (let j = -2; j < rows; j++) {
    const x = i * s * 0.5, y = (j + (i % 2 ? 0.5 : 0)) * s * 1.2, w = s * 0.5; g.fillStyle = (i + j) % 2 ? p.c : p.c2 ?? "rgba(0,0,0,0)"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y + w * 0.5); g.lineTo(x + w, y); g.lineTo(x + w, y + s * 0.62); g.lineTo(x + w / 2, y + s * 0.62 + w * 0.5); g.lineTo(x, y + s * 0.62); g.closePath(); g.fill();
  } else if (p.k === "plum") for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
    if (h(i * 2 + seed, j + 1) < 0.3) continue;
    const x = (i + (j % 2 ? 0.5 : 0) + 0.2 * h(j, i)) * s, y = (j + 0.4) * s * 0.9, R = s * (0.15 + 0.08 * h(i, j)); g.fillStyle = h(j, i + 4) < 0.5 ? p.c : p.c2 ?? p.c; for (let q = 0; q < 5; q++) { const a = (q / 5) * 6.283 + i; g.beginPath(); g.arc(x + Math.cos(a) * R, y + Math.sin(a) * R, R * 0.66, 0, 7); g.fill(); } g.fillStyle = base; g.beginPath(); g.arc(x, y, R * 0.4, 0, 7); g.fill();
  } else if (p.k === "gold") for (let q = 0; q < Math.max(1, Math.round((W * H) / (s * s * 5))); q++) {
    let x = h(q, seed) * W, y = h(seed, q) * H, a = h(q + 3, seed) * 6.28; line(0.22); g.beginPath(); g.moveTo(x, y); for (let n = 0; n < 5; n++) { a += (h(q * 5 + n, seed) - 0.5) * 1.7; x += Math.cos(a) * s * 0.42; y += Math.sin(a) * s * 0.42; g.lineTo(x, y); if (n === 2) { g.lineTo(x + Math.cos(a + 1.2) * s * 0.4, y + Math.sin(a + 1.2) * s * 0.4); g.moveTo(x, y); } } g.stroke();
  } else if (p.k === "shell") for (let j = -1; j < rows * 1.3; j++) for (let i = -1; i < cols; i++) {
    const R = s * 0.5, x = (i + (j % 2 ? 0.5 : 0)) * s, y = j * R * 1.5; for (const [q, w] of [[0.98, 0.14], [0.55, 0.1]] as const) { line(w); g.beginPath(); for (let n = 0; n < 6; n++) { const a = (n / 6) * 6.283 + 0.5236; g.lineTo(x + Math.cos(a) * R * q * 1.13, y + Math.sin(a) * R * q * 1.0); } g.closePath(); g.stroke(); }
  } else for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
    if (h(i + seed, j * 2) < 0.4) continue;
    g.save(); g.translate((i + (j % 2 ? 0.6 : 0.1)) * s, (j + 0.5) * s * 0.9); if (h(i, j) < 0.5) g.scale(-1, 1); line(0.17); const q = s * 0.17;
    g.beginPath(); g.moveTo(-q * 2.6, q); g.arc(-q * 1.5, 0, q, Math.PI * 0.7, -0.5); g.arc(q * 0.1, -q * 0.6, q * 1.15, Math.PI * 1.1, -0.2); g.arc(q * 1.7, q * 0.1, q * 0.9, -Math.PI * 0.6, Math.PI * 0.5); g.lineTo(-q * 2.9, q); g.stroke();
    g.beginPath(); for (let n = 0; n <= 16; n++) { const a = -0.4 - n * 0.42, R = q * (0.78 - 0.045 * n); g.lineTo(q * 0.1 + Math.cos(a) * R, -q * 0.45 + Math.sin(a) * R); } g.stroke(); g.beginPath(); g.moveTo(-q * 1.6, q * 1.5); g.lineTo(q * 2.9, q * 1.5); g.stroke(); g.restore();
  }
  if (lower === undefined) { const e = 0.16 * PATTERN_RES; g.fillStyle = "rgba(10,8,18,0.85)"; g.fillRect(-1, -1, e + 1, H + 2); g.fillRect(W - e, -1, e + 2, H + 2); if (to) g.fillRect(-1, H - e, W + 2, e + 2); }
  if (p.hem && lower === undefined && H > 4 * PATTERN_RES) { g.fillStyle = p.hem; g.fillRect(-1, H - 0.85 * PATTERN_RES, W + 2, PATTERN_RES); }
  // the light from above, and folds
  const sh = g.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, "rgba(255,255,255,0.08)"); sh.addColorStop(0.4, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,10,0.24)"); g.fillStyle = sh; g.fillRect(-1, -1, W + 2, H + 2);
  g.fillStyle = "rgba(0,0,20,0.13)"; for (let q = 0; q < Math.round(W / (2.6 * PATTERN_RES)); q++) { const x = (q + 0.3 + 0.5 * h(q, seed)) * 2.6 * PATTERN_RES, w = PATTERN_RES * (0.25 + 0.35 * h(seed, q)); g.beginPath(); g.moveTo(x, H); g.lineTo(x + w, H * (0.1 + 0.4 * h(q, seed + 2))); g.lineTo(x + w * 2.2, H); g.fill(); }
  g.restore();
};
