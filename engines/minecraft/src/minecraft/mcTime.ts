// Minecraft-mode time base. Plans and directions are keyed in KEY_FPS (30) frames; the video can render at any fps
// (60 for delivery). useMcFrame() is the current frame in KEY frames (fractional at 60 fps: 0, 0.5, 1, 1.5 ...), so
// every component keeps its 30 fps timing and simply gets the in-between frames for free. Time math uses KEY_FPS,
// never useVideoConfig().fps. Anything random per frame or stepped (flicker tables, spawn loops) must work on whole
// key frames (Math.floor, integer loops, keyNoise) so it steps at the same moments at any output fps.
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { storyFrame } from "./direction";

/** the frame rate plan.json / direction.json are keyed in */
export const KEY_FPS = 30;

/** output frames per key frame (2 at 60 fps) */
export const useMcScale = () => useVideoConfig().fps / KEY_FPS;

/** the current frame in key frames (fractional when the video runs faster than KEY_FPS) */
export const useMcFrame = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const warp = React.useContext(WarpCtx);
  const back = React.useContext(BackCtx);
  const k = (Math.max(0, f - back) * KEY_FPS) / fps;
  return warp ? storyFrame(warp, k) : k;
};

/** everything below shows the picture `n` output frames ago (Vivid.tsx: where each mob was, for its motion blur) */
const BackCtx = React.createContext(0);
export const FramesBack: React.FC<{ n: number; children: React.ReactNode }> = ({ n, children }) => React.createElement(BackCtx.Provider, { value: n }, children);
/** the key frame shown one output frame ago (story time: equal to this one inside a hit-stop) */
export const usePrevMcFrame = () => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), warp = React.useContext(WarpCtx), k = (Math.max(0, f - 1) * KEY_FPS) / fps;
  return warp ? storyFrame(warp, k) : k;
};

/** slow motion for one shot (direction `timeScale` [frame, speed] keys): every useMcFrame() below it gets the story
 *  frame instead of the output frame, so the camera, mobs, acts and effects all slow down together */
const WarpCtx = React.createContext<[number, number][] | null>(null);
export const TimeWarp: React.FC<{ keys?: [number, number][]; children: React.ReactNode }> = ({ keys, children }) =>
  keys?.length ? React.createElement(WarpCtx.Provider, { value: keys }, children) : React.createElement(React.Fragment, null, children);

/** a per-key-frame random value, blended smoothly between whole key frames (identical to r(frame) on whole frames) */
export const keyNoise = (r: (k: number) => number, frame: number) => {
  const a = Math.floor(frame), u = frame - a;
  return u < 1e-6 ? r(a) : r(a) + (r(a + 1) - r(a)) * u;
};
