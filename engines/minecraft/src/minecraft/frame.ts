// The picture's size, for any aspect: 9:16 shorts (1080x1920) and 16:9 YouTube (1920x1080), rendered larger with
// Remotion's --scale (4/3 -> 1440x2560 / 2560x1440). Everything sized "px at 1080 wide" (HUD text, outline widths,
// far-read minimum heights, name tag px) was authored on the 1080x1920 short: here that unit is a pixel of a frame
// whose SHORT side is 1080, so a 40 px name tag is 40 px on both aspects. Positions given in % of the picture stay %.
import { useVideoConfig } from "remotion";

/** the reference short side the "px" values in direction.json were written for */
export const REF_SHORT = 1080;

export type Frame = {
  /** composition width and height in px */
  W: number; H: number;
  /** authored px -> picture px (1 on 1080x1920 and on 1920x1080) */
  u: number;
  /** true for a tall picture (9:16 shorts): the Shorts safe zone and the portrait HUD layouts apply */
  portrait: boolean;
};

export const frameOf = (W: number, H: number): Frame => ({ W, H, u: Math.min(W, H) / REF_SHORT, portrait: H > W });

/** the picture size as live bindings, for the DOM HUD helpers that are plain functions (project(), anchors, safe-zone
 *  clamps): `import { PIC_W as W, PIC_H as H } from "./frame"`. useFrameSize() sets them during the render (a
 *  Remotion page renders one composition at a time), so read them inside a render, never at module load. */
export let PIC_W = 1080, PIC_H = 1920;

/** the composition's frame (width / height from <Composition>, so the same code serves 9:16 and 16:9) */
export const useFrameSize = (): Frame => {
  const { width, height } = useVideoConfig();
  PIC_W = width; PIC_H = height;
  return frameOf(width, height);
};
/** the frame the live bindings hold now */
export const picFrame = (): Frame => frameOf(PIC_W, PIC_H);

/** authored px of a "1920 px tall" reference (the old portrait height) as a fraction of THIS picture's height:
 *  px * u / H. On 1080x1920 it is px / 1920 exactly as before; on 1920x1080 a px is a pixel of the 1080 px height */
export const pxOfHeight = (px: number, f: Frame) => (px * f.u) / f.H;

/** the aspect presets McShort / McPreview compositions use (see src/Root.tsx) */
export const ASPECTS = {
  "9:16": { width: 1080, height: 1920 },
  "16:9": { width: 1920, height: 1080 },
} as const;
export type Aspect = keyof typeof ASPECTS;
