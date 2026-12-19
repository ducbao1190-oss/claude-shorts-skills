import React from "react";
import { Composition } from "remotion";
import { McPreview, McPreviewDefaults } from "./minecraft/McPreview";
import { McShort, McShortDefaults, mcShortMetadata } from "./minecraft/McShort";

// McPreview: one still of a staged set (npm run mc -- mc-preview <set>.voxel.json).
// McShort:   a whole short. base = the staged folder with plan.json + direction.json + voice.wav; its sets are the
//            sibling folders (public/mc-preview/<story>/<set>/world.json). Duration comes from plan.json.
// The picture size comes from plan.json "aspect" ("9:16" 1080x1920 shorts, "16:9" 1920x1080 YouTube; render 2K with
// --scale 4/3); width / height below are only the fallback for plans without one. McPreviewWide = a 16:9 still.
// Add one <Composition> per story, like McDemo.
export const Root: React.FC = () => (
  <>
    <Composition id="McPreview" component={McPreview} durationInFrames={60} fps={30} width={1080} height={1920} defaultProps={{ ...McPreviewDefaults, dir: "mc-preview/demo/demo-yard", camera: "wide" }} />
    <Composition id="McPreviewWide" component={McPreview} durationInFrames={60} fps={30} width={1920} height={1080} defaultProps={{ ...McPreviewDefaults, dir: "mc-preview/demo/demo-yard", camera: "wide" }} />
    <Composition id="McDemo" component={McShort} durationInFrames={300} fps={30} width={1080} height={1920} defaultProps={{ ...McShortDefaults, base: "mc-preview/demo/short", tail: 0 }} calculateMetadata={mcShortMetadata} />
    <Composition id="McFaces" component={McShort} durationInFrames={300} fps={30} width={1920} height={1080} defaultProps={{ ...McShortDefaults, base: "mc-preview/demo/faces", tail: 0 }} calculateMetadata={mcShortMetadata} />
    <Composition id="McGear" component={McShort} durationInFrames={150} fps={30} width={1920} height={1080} defaultProps={{ ...McShortDefaults, base: "mc-preview/demo/gear", tail: 0 }} calculateMetadata={mcShortMetadata} />
    <Composition id="McCombat" component={McShort} durationInFrames={215} fps={30} width={1920} height={1080} defaultProps={{ ...McShortDefaults, base: "mc-preview/demo/combat", tail: 0 }} calculateMetadata={mcShortMetadata} />
    <Composition id="McDuel" component={McShort} durationInFrames={218} fps={30} width={1920} height={1080} defaultProps={{ ...McShortDefaults, base: "mc-preview/demo/duel", tail: 0 }} calculateMetadata={mcShortMetadata} />
    <Composition id="McCamera" component={McShort} durationInFrames={160} fps={30} width={1920} height={1080} defaultProps={{ ...McShortDefaults, base: "mc-preview/demo/camera", tail: 0 }} calculateMetadata={mcShortMetadata} />
    <Composition id="McNether" component={McShort} durationInFrames={180} fps={30} width={1920} height={1080} defaultProps={{ ...McShortDefaults, base: "mc-preview/demo/nether", tail: 0 }} calculateMetadata={mcShortMetadata} />
    <Composition id="McDemoWide" component={McShort} durationInFrames={300} fps={30} width={1920} height={1080} defaultProps={{ ...McShortDefaults, base: "mc-preview/demo/short-wide", tail: 0 }} calculateMetadata={mcShortMetadata} />
  </>
);
