// Words on the picture, in letters of square pixels drawn here (no font file, the same on every machine): a line that comes in letter by
// letter over a thin red stroke, an optional small line under it, and both go again. direction: titles: [{ text, sub?, f, f1, y?, size? }]
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { KEY_FPS } from "./mcTime";

export type Title = {
  text: string; sub?: string;
  /** first and last frame, in frames of the finished shot at 30 a second (slow motion does not stretch it) */
  f: number; f1: number;
  /** the middle of the line, 0..1 of the height (default 0.8); height of a letter, 0..1 of the height (default 0.062) */
  y?: number; size?: number;
};

const GLYPHS: Record<string, string> = {
  A: "01110100011000111111100011000110001", B: "11110100011000111110100011000111110", C: "01110100011000010000100001000101110", D: "11110100011000110001100011000111110",
  E: "11111100001000011110100001000011111", F: "11111100001000011110100001000010000", G: "01110100011000010111100011000101111", H: "10001100011000111111100011000110001",
  I: "11111001000010000100001000010011111", J: "00111000100001000010000101001001100", K: "10001100101010011000101001001010001", L: "10000100001000010000100001000011111",
  M: "10001110111010110101100011000110001", N: "10001110011010110011100011000110001", O: "01110100011000110001100011000101110", P: "11110100011000111110100001000010000",
  Q: "01110100011000110001101011001001101", R: "11110100011000111110101001001010001", S: "01111100001000001110000010000111110", T: "11111001000010000100001000010000100",
  U: "10001100011000110001100011000101110", V: "10001100011000110001100010101000100", W: "10001100011000110101101011101110001", X: "10001100010101000100010101000110001",
  Y: "10001100010101000100001000010000100", Z: "11111000010001000100010001000011111", "'": "00100001000000000000000000000000000", "-": "00000000000000011111000000000000000", ".": "00000000000000000000000000110001100",
};
const ease = (v: number) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };

const Line: React.FC<{ text: string; px: number; gap: number; color: string; from: number; per: number; t: number }> = ({ text, px, gap, color, from, per, t }) => {
  const chars = [...text.toUpperCase()], step = (5 + gap) * px, w = chars.length * step - gap * px;
  return (
    <svg width={w + 2 * px} height={9 * px} viewBox={`${-px / 2} ${-px / 2} ${w + 2 * px} ${9 * px}`} style={{ display: "block", overflow: "visible" }} shapeRendering="crispEdges">
      {chars.map((c, i) => {
        const g = GLYPHS[c], k = ease((t - from - i * per) / 7);
        if (!g || k <= 0) return null;
        const cells = [...g].flatMap((b, j) => (b === "1" ? [[(j % 5) * px, Math.floor(j / 5) * px]] : []));
        return (
          <g key={i} transform={`translate(${Math.round(i * step)} ${((1 - k) * 1.6 * px).toFixed(2)})`} opacity={k}>
            {cells.map(([x, y], j) => <rect key={`s${j}`} x={x + px * 0.55} y={y + px * 0.55} width={px + 0.3} height={px + 0.3} fill="#0a0c14" opacity={0.75} />)}
            {cells.map(([x, y], j) => <rect key={j} x={x} y={y} width={px + 0.3} height={px + 0.3} fill={color} />)}
          </g>
        );
      })}
    </svg>
  );
};

export const Titles: React.FC<{ specs: Title[] }> = ({ specs }) => {
  const { fps, height } = useVideoConfig(), f = (useCurrentFrame() * KEY_FPS) / fps;
  return (
    <>
      {specs.map((s, i) => {
        if (f < s.f || f > s.f1) return null;
        const t = f - s.f, out = ease((s.f1 - f) / 10), px = Math.max(1, Math.round(((s.size ?? 0.062) * height) / 7)), small = Math.max(1, Math.round(px * 0.42)), n = s.text.length;
        const bar = ease((t - 4) / 16);
        return (
          <AbsoluteFill key={i} style={{ opacity: out }}>
            <AbsoluteFill style={{ background: `linear-gradient(to bottom, rgba(6,8,16,0) ${(s.y ?? 0.8) * 100 - 20}%, rgba(6,8,16,0.55) ${(s.y ?? 0.8) * 100}%, rgba(6,8,16,0.35) 100%)`, opacity: ease(t / 10) }} />
            <div style={{ position: "absolute", left: 0, right: 0, top: `${(s.y ?? 0.8) * 100}%`, transform: "translateY(-50%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 * px }}>
              <Line text={s.text} px={px} gap={2} color="#fff3d6" from={2} per={1} t={t} />
              <div style={{ width: `${(bar * n * 5.2 * px).toFixed(1)}px`, height: Math.max(2, Math.round(px * 0.5)), background: "#e8352a" }} />
              {s.sub ? <Line text={s.sub} px={small} gap={3} color="#f0c878" from={8 + n * 0.6} per={0.6} t={t} /> : null}
            </div>
          </AbsoluteFill>
        );
      })}
    </>
  );
};
