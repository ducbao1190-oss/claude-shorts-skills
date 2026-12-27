// Per-shot direction over the plan (public/mc-preview/<story>/direction.json): keyframed camera with FOV punches and
// impact shakes, mob paths (walk while moving), cast moves (jumps on an arc), prop flights, dark volumes and glowing
// eyes. Pure functions only, so a node check can evaluate the same camera the render uses.
export type V3 = [number, number, number];
/** easeInOut = inOut, easeOut = cubicOut, easeIn = cubic in; instant = a hard jump to the key on its frame (on a camera
 *  key it also stops the smoothing across that key, like `cut`) */
export type EaseName = "linear" | "inOut" | "cubicOut" | "expoOut" | "backOut" | "expoIn" | "easeInOut" | "easeOut" | "easeIn" | "instant";
export type CamKey = { f: number; pos: V3; look: V3; fov: number; ease?: EaseName; /** a hard cut lands on this key: no smoothing across it */ cut?: boolean; /** where the lens focuses (the lead subject); default the look point */ focus?: V3;
  /** mc-villager R13: the screen-up direction (world vector, default [0, 1, 0]); a straight-down map camera needs it
   *  (e.g. [1, 0, 0] = east at the top of the frame). Lerped between keys and normalized; no gimbal flip at top-down */
  up?: V3;
  /** dutch angle in degrees (eased like the key): + turns the picture clockwise (the horizon falls to the right) */
  roll?: number;
  /** the lens focuses on this mob (head height) from this key on: turns the depth of field on for the shot */
  focusMob?: string;
  /** the lens focuses on this world point (same as `focus`, and also turns the depth of field on for the shot) */
  focusPoint?: V3 };
export type Shake = { f: number; amp: number; len: number };
export type PathKey = { f: number; at: V3; ease?: EaseName; arc?: number; facing?: number; look?: V3 | null; hidden?: boolean; rot?: V3;
  /** mobs: overall size (spawn pop), default 1 */
  scale?: number;
  /** mobs: whole-body tilt in degrees [pitch (+ forward, 90 = face down), roll] about the hips (eased like the path) */
  tilt?: [number, number];
  /** mobs: bow-draw / arms-forward pose 0..1; cast: crouch squash 0..1 (+) or stretch (-) */
  aim?: number; squash?: number;
  /** mobs: the gait while moving between this key and the next: "walk" (default) or "run" (a sprint: longer stride,
   *  pumping elbows, forward lean, a bob). Set it on the key the run ends on. */
  gait?: "walk" | "run";
  /** mobs, with `smoothMove`: something carries it to this key (it stands on a ship, a cart): no steps, no lean of its
   *  own, and the legs keep their pose under the tilted body instead of holding on to a spot of the ground */
  carried?: boolean;
  /** mobs, with `smoothMove`: it walks or runs along something narrow above the ground (a fallen trunk, a chain, a rope):
   *  how much that rises per block ahead (0 = level, negative = down). Set it on every key of that way, with `at` on the
   *  top of it: the feet step along it, one in front of the other, at its own height */
  beam?: number };
/** what a mob holds in its right hand from frame f: a prop id (a set prop with heldBy = that mob) or null (empty hand).
 *  Each switch pops the new item in (0 -> 108 % -> 100 % over 4 f). */
export type HeldKey = { f: number; item: string | null };
export type DirEvent = { startFrame: number; endFrame: number; action: string; params: Record<string, unknown>; target: { kind: string; id: string }; intensity?: number };
/** the raid fields (mc-raid Wave A: HUD, bell, arrows, shocks, boundary, imagined look, flows, vex rings, banners) are
 *  documented in types.ts (RaidFxDir) and projects/mc-raid/FX.md */
export type ShotDirection = import("./types").RaidFxDir & import("./types").MountainFxDir & import("./types").ChickFxDir & import("./types").JoaquinFxDir & import("./types").Itw03FxDir & import("./types").Itw03MudDir & import("./types").Itw04FxDir & import("./types").ThunderFxDir & import("./types").TintedFxDir & import("./types").VillagerFxDir & import("./types").NoSleepFxDir & {
  cam?: CamKey[]; shake?: Shake[];
  /** the set's lamps: which ones cast real light, and lamps going out one after another toward a point (VoxelWorld.tsx) */
  lamps?: import("./VoxelWorld").LampSpec;
  /** slow motion: [frame, speed] keys in output frames, linear between (1 normal, 0.2 = 5x slower); all other keys of
   *  the shot are in story frames (storyFrame), so a hit keyed at f 60 lands when the slowed clock reaches 60 */
  timeScale?: [number, number][];
  /** hit-stop: the picture freezes for a few frames on every hit (sword contacts, parries, landing chops, knockbacks),
   *  the frame jolts and flashes, then the action goes on; true = the default lengths (see Act.hitstop), a number =
   *  that many frames on every hit. Merged into timeScale (effTimeScale), so the shot's later story frames run late */
  hitstop?: boolean | number;
  /** the colour grade: "night" (default, the Minecraft night curve), "cinematic" (teal shadows, warm highlights, more
   *  contrast and vignette), "day" (warm, saturated), "none" */
  grade?: "night" | "cinematic" | "day" | "none";
  /** "vivid": the animated-film finish (Vivid.tsx) for day / sunset / night sets: clear coloured light and fog, a key and
   *  a rim on the figures, sharp shadows round the action, a painted sky with sun shafts, soft backgrounds, camera
   *  motion blur. The shot's own light, atmo, grade and dof still win; absent = the finish as before */
  style?: "vivid";
  /** bloom strength x (default 1; 0 = none) */
  bloom?: number;
  /** vignette strength 0..1 (overrides the grade's) */
  vignette?: number;
  /** this shot's dissolve IN length in frames (overrides the default 12 when the plan dissolves into it); the shot
   *  before runs on for the same length. Short (~6) for two angles of the same character, so no ghost double. */
  dissolve?: number;
  /** an imagined / hypothetical picture: keys [frame, 0..1] (eased) of a warm soft vignette, slight desaturation and
   *  a gentle wobble, so a "this COULD happen" preview never reads as real */
  dream?: [number, number][];
  /** style "vivid": how thick the air is (default 1; 0.3 = a far castle still reads clearly) */
  haze?: number;
  /** style vivid: [frame, 0..1] keys, how dark the hour is (0 = the look as it is, 1 = hardly any light but lamps and effects; below 0, e.g. -0.3, = lighter shade) */
  dim?: [number, number][];
  /** style "vivid": another hour than the set's sky preset: "dawn" = a pale gold and rose first light, softer than "sunset" */
  hour?: "dawn" | "afterglow";
  /** style "vivid": the light on the faces from the lens's side (default 1); 2 for people with a bright gate or the sun behind them */
  faceLight?: number;
  /** style "vivid": the colour of that light (default the sky's own); a cold blue keeps ice and snow white at sunset */
  faceColor?: string;
  /** two hosts of hundreds of soldiers: ranks, charge, melee (Army.tsx) */
  army?: import("./Army").ArmySpec[];
  /** stone giants with a full rig: hands that close, eyes and runes that wake, cracks, snow, limbs that break off (Giant.tsx) */
  giants?: import("./Giant").GiantSpec[];
  /** the Hollow: black glass people from another sky (stalker, crawler, umbra), and the little lamp robot dot (Hollow.tsx) */
  hollow?: import("./Hollow").HollowSpec[];
  /** their ships: a ring, a mother as wide as a city, small darts (Ships.tsx) */
  ships?: import("./Ships").ShipSpec[];
  /** hundreds of small things in one go: paper sky lanterns, glass cocoons with sleepers, limp figures in the air, points of light (Swarm.tsx) */
  swarms?: import("./Swarm").SwarmSpec[];
  /** rain or snow that leaves the light of the shot alone (Fall.tsx); `storm` turns the look to a grey overcast */
  fall?: import("./Fall").FallSpec;
  /** the crystal heart of a ship, with its arteries of light (Swarm.tsx) */
  hearts?: import("./Swarm").HeartSpec[];
  /** loose cloth on somebody's back: a torn scarf, a half cape (Cloth.tsx) */
  cloths?: import("./Cloth").ClothSpec[];
  /** loose pieces of the set made of boxes in its own block textures: a plank door that slams, a shutter, a dead torch (Pieces.tsx) */
  pieces?: import("./Pieces").PieceSpec[];
  /** bamboo that sways and falls where it is cut; iron chains that hang, pull tight and snap; a great bronze bell with seven seals (Grove.tsx) */
  groves?: import("./Grove").GroveSpec[]; chains?: import("./Grove").ChainSpec[]; greatBells?: import("./Grove").BellSpec[];
  /** anime battle effects: slash arcs, impact stars, shocks, cracks, auras, magic circles, bolts, orbs, volleys, speed
   *  lines, impact pictures (AnimeFx.tsx) */
  anime?: import("./AnimeFx").AnimeSpec[];
  /** a heavy blow shakes the ground: the blocks round the point jump in rings, dust, a camera shake (Quake.tsx) */
  quakes?: QuakeSpec[];
  /** a mob that comes out of a gate (anime kind "gate"): the gate's ground point [x, z] and the yaw it faces. Whatever of
   *  its body is still behind the gate's plane is not drawn (an army side has its own `gate`) */
  throughGate?: Record<string, { at: [number, number]; facing: number }>;
  /** mobs move without a stop at every key: one continuous ground track through the keys, gradual turns (toward the way
   *  they go when no key gives a facing), legs that follow the ground speed, walk and run blended (smoothMove.ts) */
  smoothMove?: boolean;
  /** the acts of every mob in the shot run into each other: each joint's angle is evened out over about 4 frames (poses,
   *  blows and body moves alike), so nothing starts or stops in one frame. Give a blow `flow: true` too. With `smoothMove` a humanoid's feet also
   *  stand: a foot on the ground keeps its spot and is lifted and set down when the body has moved on (mobs/feet.ts) */
  fluidActs?: boolean;
  mobs?: Record<string, PathKey[]>; cast?: Record<string, PathKey[]>; props?: Record<string, PathKey[]>;
  /** keys: [frame, opacity] pairs (eased) that override opacity, e.g. the pit sinking into darkness */
  dark?: { min: V3; max: V3; opacity: number; keys?: [number, number][] }[];
  /** blocks still standing at the start that are broken one by one: each block [x,y,z] (block coords) breaks on frame f */
  dig?: { blocks: [number, number, number, number][]; top?: string; fill?: string };
  /** a cool back light that rims silhouettes against the dark (direction it shines FROM) */
  rim?: { from: V3; color?: string; i: number };
  /** a dark veil over the lens ([frame, opacity] keys): everything darkens except glowing eyes (drawn after it) */
  veil?: [number, number][];
  /** the whole picture to black ([frame, opacity] keys), laid over everything: haze and glow go dark too */
  blackout?: [number, number][];
  /** night sky dressing: a square moon in direction `moon`, n stars */
  sky?: { moon?: V3; stars?: number };
  /** low ground mist: soft drifting sheets over the grass (y) and in the pit (pitY), n puffs */
  mist?: { y: number; pitY?: number; n?: number; color?: string; opacity?: number };
  /** a glowing streak behind a flying prop (the last `len` frames of its path) */
  trails?: { prop: string; color?: string; len?: number }[];
  /** G3 time-lapse: [frame, days elapsed] keys (linear between keys, so days pass at a steady rate); sun arcs, night falls, dawn */
  cycle?: [number, number][];
  /** depth of field strength: blur (authored px: a frame whose short side is 1080, so 9:16 and 16:9 alike) of things at infinity; 0 = all sharp (default 9). Only used when
   *  the lens is turned on (inputProps { post: { lens: true } }); it is OFF by default since 2026-11-25 (user rule) */
  dof?: number;
  /** glowing eyes: tease = half-lit slit before they snap open on `open` */
  eyes?: { mob: string; open: number; tease?: number; color?: string; /** head pixels lower: 1 = right on the eyes of a player skin (default 0) */ dy?: number; /** [frame, glow] keys override open/tease (snap: keys 1-2 frames apart) */ keys?: [number, number][] }[];
  /** block-break debris: n cubes thrown up from `at` on frame f, falling under gravity */
  bursts?: { f: number; at: V3; colors: string[]; n?: number; speed?: number; size?: number }[];
  /** block states over time (BlockFx.tsx): glassy / gone / taps per block or box */
  /** acting beats per mob id (mobs/acts.ts). Player: tap, wave, talk, point, headDrop, nod, doubleTake, shrug, lift,
   *  reach, pose; swings at a world point: punch (n hits every 8 f, amt > 1 = big wind-up, crouch 0..1), place, knock
   *  (3 raps), press; gestures held `len`: idea, frame, hipsHands, armsCrossed, headGrab, panicJump (hops every 11 f),
   *  wipeBrow, brushShoulder, thumbsUp, lookCam (target = the lens), sigh; full body: sit (ein = frames to sit down),
   *  fallBack (f = the blast, lands sitting). Zombie: hit / bump (target = the face the hands land on at f), giveUp.
   *  e.g. {"f": 30, "kind": "punch", "target": [0.5, 0.05, -3], "n": 3, "crouch": 0.6} */
  acts?: Record<string, import("./mobs/acts").Act[]>;
  /** the face rig per mob id (mobs/face.ts): brows, moving pupils, lids and mouth over the painted face, for heads with
   *  the humanoid 8x8x8 face (player, zombie, skeleton). Keys blend in over `len` frames (default 5):
   *  [{f: 0, emotion: "determined"}, {f: 40, emotion: "shocked", len: 3, pupils: [0.6, 0]}]; emotion = neutral (the
   *  painted face) | angry | determined | shocked | pain | smirk | sad | cry | smile; k = strength 0..1; pupils [x, y] -1..1 in the eye */
  emotion?: Record<string, import("./mobs/face").EmotionKey[]>;
  /** the drawn look: a black line round every mob and what it wears (InkLine.ts) */
  ink?: import("./InkLine").InkLine;
  /** gear per mob id over time (mobs/gear.ts), on top of the voxel.json default: each key changes only the fields it
   *  names. [{f: 0, heldItem: "diamond_sword", offhandItem: "shield", armor: "netherite", enchantGlint: ["held"]},
   *  {f: 90, heldItem: "bow", bowPull: 3}]; armor = leather | chainmail | iron | gold | diamond | netherite | none or
   *  {tier, pieces, dye}; enchantGlint = true or ["held" | "offhand" | "armor"]; emissive 0..2 (one number or
   *  {held, offhand}); bowPull 0..3. Works on any mob with arms (player, zombie, skeleton, piglin, illager) */
  gear?: Record<string, import("./mobs/gear").GearKey[]>;
  /** the held item per mob id over time: [{f: 0, item: "dirt"}, {f: 40, item: null}, {f: 52, item: "pick"}]; without
   *  keys a mob holds the first prop with its heldBy */
  held?: Record<string, HeldKey[]>;
  /** a held item's tip angle per mob id: [frame, degrees] keys (eased), + = the top tips forward (a bucket pouring) */
  tip?: Record<string, [number, number][]>;
  blockfx?: import("./BlockFx").BlockFxSpec[];
  /** N1 build waves: cells that change from one block to another (pop in, break into motes, lava fizzing to obsidian) */
  waves?: import("./Build").WaveSpec[];
  /** N7 water poured from a bucket point onto cells (a film spreads; pair with a fizz wave) */
  pours?: import("./Build").PourSpec[];
  /** N2 doors on hinges (hits, cracks, break, pop, open/close keys) */
  doors?: import("./Doors").DoorSpec[];
  /** N2 buttons (pop, press, selection outline) */
  buttons?: import("./Doors").ButtonSpec[];
  /** glowing ownership outlines around boxes of blocks */
  outlines?: import("./BlockFx").OutlineSpec[];
  /** replaces the plan's events for this shot */
  events?: DirEvent[];
  /** a part of a building breaks off and falls in big pieces; the shot's set is the ruin, `set` the whole building (Wreck.tsx) */
  wreck?: import("./Wreck").WreckSpec[];
  /** blocks that break apart with physics on frame f (Shatter.tsx) */
  shatter?: import("./Shatter").ShatterSpec[];
  /** wind buffeting: [frame, amplitude in blocks] keys (linear); a fast jitter added after the smoothing */
  rumble?: [number, number][];
  /** speed streaks over the picture (Overlays.tsx): [frame, 0..1] keys, "up" = the world rushing up past a fall */
  speedlines?: import("./Overlays").SpeedLinesSpec;
  /** an on-screen counter (altitude, speed ...): value keys counted linearly between */
  hud?: import("./Overlays").HudSpec[];
  /** N3 fire on blocks (Fire.tsx): cells ignite in order (spread), flames on their open faces, light, embers, smoke,
   *  optional charring (`char`) and burning away (`gone`) */
  fires?: import("./Fire").FireSpec[];
  /** N3 lava embers: one bright drop popping out of the lava on f and arcing to `to` (a pop splash, sparks on landing) */
  embers?: import("./Fire").EmberSpec[];
  /** shot particles (Particles.tsx): sparks / dust bursts, embers / ash / portal emitters */
  particles?: import("./Particles").ParticleSpec[];
  /** N3 random small lava pops over a lake rectangle */
  lavapops?: import("./Fire").LavaPopSpec[];
  /** N4 storm (Weather.tsx): [frame, 0..1] keys (eased) blend the sky to overcast, low light, a grey grade and 3D rain */
  storm?: import("./Weather").StormSpec;
  /** N4 lightning: a jagged bolt to `to` on f, then a 2 f white flash, ~6 f of flicker light and a damped shake */
  bolts?: import("./Weather").BoltSpec[];
  /** N5 explosions (Boom.tsx): a creeper fuse (swell, white flashes), then flash, puffs, debris from `cells`, shake,
   *  lingering smoke; no `cells` = a blast that breaks nothing; f < 0 = the shot opens in its smoke */
  booms?: import("./Boom").BoomSpec[];
  // ---------------------------------------------------------------- The Tapper fx (TapperFx.tsx; examples in
  // projects/itw-01/FX.md). Shots without these fields render exactly as before.
  /** black jagged staircase cracks across a block face (one block step per `rate` f), chips, glassy crack faces, zip shut */
  cracks?: import("./Crack").CrackSpec[];
  /** water drops swelling on a face and sliding down it, then falling */
  drips?: import("./Water").DripSpec[];
  /** a thin meandering trickle down a face, with a splash */
  trickles?: import("./Water").TrickleSpec[];
  /** spray arcs (mist, rainbow without red) or a hard jet, strength keyed (shrink to a drip, then nothing) */
  sprays?: import("./Water").SpraySpec[];
  /** pixel-font words on a block face (carved lintel / painted / chalk), lit word by word, palm flashes */
  texts?: import("./BlockText").TextSpec[];
  /** a wooden sign on a post (hammered on, lights up) */
  signs?: import("./BlockText").SignSpec[];
  /** Ruby's chalk book: tick boxes filling, page flips, empty boxes lighting */
  books?: import("./Book").BookSpec[];
  /** a 4-point star glint on an actor (gem head / badge): joy, hurt, realise, tink */
  glints?: import("./Glint").GlintSpec[];
  /** 60+ cheap extras from template mobs: beats (cheer, clap, press ...), surge, caps tossed */
  crowds?: import("./Crowd").CrowdSpec[];
  /** light shafts (a chink of daylight) that can follow `cycle` */
  beams?: import("./TapperFx").BeamSpec[];
  /** a square sun / moon riding `cycle` */
  sunDisc?: { size?: number };
  /** a vine curtain over a gap that parts on f */
  curtains?: import("./TapperFx").CurtainSpec[];
  /** a fishing line from a rod tip (or a mob) to a bobbing bobber */
  fishLines?: import("./TapperFx").FishLineSpec[];
  /** a ring of SOLID tap flashes running out from a point through a box of blocks (adds taps to blockfx) */
  ripples?: import("./TapperFx").RippleSpec[];
  /** own pixel-art items placed in the world (rest at `at`, fly with `props` paths); hold them with held "fx:<name>" */
  fxProps?: import("./TapperFx").TapperFxDir["fxProps"];
  /** actor size per mob id (Young Ruby 0.75) */
  sizes?: Record<string, number>;
  /** words on the picture in square pixel letters (Titles.tsx) */
  titles?: import("./Titles").Title[];
  /** warm faded flashback grade: [frame, 0..1] keys (eased), no card */
  flashback?: [number, number][];
  /** whip-pan directional blur (8 f) */
  whip?: import("./TapperFx").WhipSpec[];
  /** a soft double-exposed sign over a close-up (a memory) */
  memories?: import("./TapperFx").MemorySpec[];
};
/** `atmo` at the top = the default fog for every shot (a shot's own `atmo` wins) */
export type Direction = import("./types").ChickFxTop & { shots: Record<string, ShotDirection>; atmo?: import("./types").AtmoSpec | false; /** itw-02 default `imagineKeep` for every shot */ imagineKeep?: string[] };

const c01 = (v: number) => Math.max(0, Math.min(1, v));
export const EASE: Record<EaseName, (t: number) => number> = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  cubicOut: (t) => 1 - Math.pow(1 - t, 3),
  expoOut: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  expoIn: (t) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  backOut: (t) => { const s = 1.9; const u = t - 1; return 1 + (s + 1) * u * u * u + s * u * u; },
  easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  easeOut: (t) => 1 - Math.pow(1 - t, 3),
  easeIn: (t) => t * t * t,
  instant: (t) => (t >= 1 ? 1 : 0),
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/** the segment f falls in: previous key, next key, eased progress (holds before the first / after the last key) */
export const seg = <K extends { f: number; ease?: EaseName }>(keys: K[], f: number): [K, K, number, number] => {
  if (f <= keys[0].f) return [keys[0], keys[0], 1, 1];
  for (let i = 1; i < keys.length; i++) if (f < keys[i].f) {
    const raw = c01((f - keys[i - 1].f) / (keys[i].f - keys[i - 1].f));
    return [keys[i - 1], keys[i], EASE[keys[i].ease ?? "inOut"](raw), raw];
  }
  const last = keys[keys.length - 1];
  return [last, last, 1, 1];
};

/** the raw keyed camera (eased per segment) + impact shakes, before smoothing */
const UP0: V3 = [0, 1, 0];
const norm3 = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** a mob's lens focus point at frame f (McShort: its path + head height); null = unknown id */
export type FocusOf = (id: string, f: number) => V3 | null;
export type CamPose = { pos: V3; look: V3; fov: number; focus: V3; up?: V3; roll: number };
const keyFocus = (c: CamKey, f: number, focusOf?: FocusOf): V3 =>
  c.focusPoint ?? c.focus ?? (c.focusMob && focusOf ? focusOf(c.focusMob, f) : null) ?? c.look;
/** the shot turns the lens (depth of field) on itself: a camera key names focusMob / focusPoint */
export const autoLens = (d: ShotDirection | undefined) => !!d?.cam?.some((c) => c.focusMob || c.focusPoint);
const camRaw = (d: ShotDirection, f: number, focusOf?: FocusOf): CamPose => {
  const [a, b, k] = seg(d.cam!, f);
  const pos = lerp3(a.pos, b.pos, k), look = lerp3(a.look, b.look, k), focus = lerp3(keyFocus(a, f, focusOf), keyFocus(b, f, focusOf), k);
  const fov = lerp(a.fov, b.fov, k), roll = lerp(a.roll ?? 0, b.roll ?? 0, k);
  const up = a.up || b.up ? norm3(lerp3(a.up ?? UP0, b.up ?? UP0, k)) : undefined;
  // it comes in over the frame before it: the smoothing below takes whole-frame steps, and in slow motion a hard start shows
  // as a jolt at every step
  for (const s of d.shake ?? []) if (f > s.f - 1 && f < s.f + s.len) {
    const e = Math.pow(1 - Math.max(0, f - s.f) / s.len, 2) * s.amp * Math.min(1, f - s.f + 1);
    look[0] += Math.sin(f * 1.3) * e; look[1] += Math.cos(f * 1.7) * e; look[2] += Math.sin(f * 1.1 + 1) * e * 0.6;
  }
  return up ? { pos, look, fov, focus, up, roll } : { pos, look, fov, focus, roll };
};

/** camera smoothing window: a gaussian over +-CAM_SMOOTH*2 frames, so a whip keeps its speed but never jerks
 *  (no velocity jump at a key, shakes become soft bumps). 0 = off. */
export const CAM_SMOOTH = 2.0;

/** camera this frame: keys, smoothed in time, + a never-still handheld drift */
export const camAt = (d: ShotDirection, f: number, seed = 0, focusOf?: FocusOf): CamPose | null => {
  if (!d.cam?.length) return null;
  // a hard cut (or an instant key) lands on a whole key frame: an in-between frame just before it still shows the old shot
  const isCut = (k: CamKey) => k.cut || k.ease === "instant";
  for (const k of d.cam) if (isCut(k) && f > k.f - 1 && f < k.f) f = k.f - 1;
  let out = camRaw(d, f, focusOf);
  if (CAM_SMOOTH > 0) {
    const pos: V3 = [0, 0, 0], look: V3 = [0, 0, 0], focus: V3 = [0, 0, 0]; let fov = 0, roll = 0, ws = 0;
    const R = Math.ceil(CAM_SMOOTH * 2);
    // never smooth across a hard cut: clamp each sample to the side of the cut this frame is on
    const cuts = d.cam.filter(isCut).map((k) => k.f);
    const side = (g: number) => { for (const c of cuts) { if (f < c && g >= c) return c - 1; if (f >= c && g < c) return c; } return g; };
    for (let i = -R; i <= R; i++) {
      const w = Math.exp(-(i * i) / (2 * CAM_SMOOTH * CAM_SMOOTH)), c = camRaw(d, side(f + i), focusOf);
      for (let j = 0; j < 3; j++) { pos[j] += c.pos[j] * w; look[j] += c.look[j] * w; focus[j] += c.focus[j] * w; }
      fov += c.fov * w; roll += c.roll * w; ws += w;
    }
    const up0 = out.up;
    out = { pos: pos.map((v) => v / ws) as V3, look: look.map((v) => v / ws) as V3, fov: fov / ws, focus: focus.map((v) => v / ws) as V3, roll: roll / ws };
    if (up0) out.up = up0;   // R13: the up vector is not smoothed (keys hold it; a slerp-free lerp is enough)
  }
  // handheld: two slow sines, ~1.5 cm
  out.pos[0] += Math.sin(f / 23 + seed) * 0.015; out.pos[1] += Math.sin(f / 29 + seed * 1.7) * 0.012;
  // impact shakes (lightning, explosions): after the smoothing so they keep their snap; damped (1 - u/len)^2 to a soft stop
  for (const [f0, amp, len] of fxShakes(d)) {
    const u = f - f0;
    if (u < 0 || u >= len) continue;
    const e = amp * Math.pow(1 - u / len, 2);
    const n = (a: number, b: number, c: number) => (Math.sin(u * a + f0) + 0.55 * Math.sin(u * b + f0 * 1.7) + 0.3 * Math.sin(u * c + 2.1)) / 1.85;
    out.look[0] += n(2.1, 3.7, 5.3) * e; out.look[1] += n(2.6, 4.1, 5.9) * e; out.look[2] += n(1.9, 3.3, 4.7) * e * 0.5;
    out.pos[0] += n(1.7, 2.9, 4.4) * e * 0.12; out.pos[1] += n(2.3, 3.1, 4.9) * e * 0.12;
    out.roll += n(1.3, 2.2, 3.9) * e * 4;               // a little rotational kick (degrees), the hit reads as a jolt
  }
  // wind buffeting: fast, uneven (three sines per axis, never a clean wobble)
  const ru = d.rumble?.length ? keysAt(d.rumble, f) : 0;
  if (ru > 0) {
    const n = (a: number, b: number, c: number) => (Math.sin(f * a + seed) + 0.6 * Math.sin(f * b + seed * 2.1) + 0.35 * Math.sin(f * c + 1.3)) / 1.95;
    out.look[0] += n(1.31, 2.27, 3.71) * ru; out.look[1] += n(1.73, 2.91, 4.13) * ru; out.look[2] += n(1.07, 2.53, 3.29) * ru * 0.6;
    out.pos[0] += n(0.93, 1.87, 3.07) * ru * 0.25; out.pos[1] += n(1.19, 2.39, 3.53) * ru * 0.25;
  }
  return out;
};

/** gaitSync: leg swing amount for a ground speed (blocks per 30 fps frame; vanilla limbSwingAmount = 4 x blocks per
 *  tick), capped at a stroll (walk) or a sprint (run) */
export const gaitAmt = (spd: number, run: boolean, vanilla = false) => Math.max(0.15, Math.min(vanilla ? (run ? VAN_RUN : VAN_WALK) : run ? 0.82 : 0.6, 6 * spd));
/** motion "vanilla": the swing amount of a walk / sprint (legs 1.4 x, arms 1 x this, rad): between the old stroll and the game's 0.86 / 1 */
export const VAN_WALK = 0.62, VAN_RUN = 0.81;
/** gaitSync: leg phase per block so the planted foot moves with the ground (0.75-block legs, half a swing cycle =
 *  one foot's stance = 2 L sin(1.4 amt) blocks) */
const gaitRate = (amt: number) => (Math.PI / 0.6662) / Math.max(0.25, 1.5 * Math.sin(1.4 * amt));
const GAIT_MIN = 0.004, GAIT_RUN = 0.17, GAIT_JUMP = 1.5, GAIT_WARP = 1.5, GAIT_HOP = 0.2;
/** gaitSync: leg phase per frame never faster than a brisk walk / a sprint cadence (a very fast key move slides a
 *  little instead of a blur of legs) */
const GAIT_CAD = (run: boolean) => (run ? 1.2 : 0.8);
/** the leg phase after `dist` blocks at that speed (blocks a frame), as gaitSync has it, and how far the legs swing */
export const strideAfter = (dist: number, speed: number, run: boolean) => { const s = Math.max(speed, 1e-4), amt = gaitAmt(s, run); return { stride: dist * Math.min(gaitRate(amt), GAIT_CAD(run) / s), amt }; };
const gaitRun = (k: PathKey, s: number) => k.gait === "run" || (k.gait === undefined && s > GAIT_RUN);
/** a path's state this frame: position (with jump arc), facing, look, moving, hidden, rotation. sync (gaitSync):
 *  moving also on the key frame itself, and `stride` (leg phase from the distance walked) + `speed` */
export const pathAt = (keys: PathKey[] | undefined, f: number, sync = false, vanilla = false) => {
  if (!keys?.length) return null;
  const [a, b, k, raw] = seg(keys, f);
  const segD = Math.hypot(b.at[0] - a.at[0], b.at[2] - a.at[2]), segS = a !== b ? segD / Math.max(1e-6, b.f - a.f) : 0;
  // gaitSync: a key jump faster than 1.5 blocks / frame is a warp (cut / hidden move): no in-between position
  const warp = sync && segS > GAIT_WARP;
  const at = warp ? [...(raw < 1 ? a.at : b.at)] as V3 : lerp3(a.at, b.at, k);
  // vanilla: autokey's small run hop (arc <= GAIT_HOP) is ground, no bob and no airborne stop of the legs
  const hop = (k: PathKey) => !!k.arc && !(vanilla && k.arc <= GAIT_HOP);
  if (hop(b) && a !== b) at[1] += 4 * b.arc! * raw * (1 - raw);
  // gaitSync: airborne segments (an arc jump, or a drop / climb of more than 1.5 blocks in one key; stairs still walk)
  const air = sync && (hop(b) || Math.abs(b.at[1] - a.at[1]) > GAIT_JUMP);
  const moving = sync ? a !== b && segS > GAIT_MIN && !warp && !air && raw >= 0 && raw < 1 : a !== b && segD > 0.05 && raw > 0 && raw < 1;
  let stride: number | undefined, speed: number | undefined;
  if (sync) {
    stride = 0;
    for (let i = 1; i < keys.length; i++) {
      const p = keys[i - 1], q = keys[i];
      if (p.f >= f) break;
      const d = Math.hypot(q.at[0] - p.at[0], q.at[2] - p.at[2]), s = d / Math.max(1e-6, q.f - p.f);
      if (s <= GAIT_MIN || s > GAIT_WARP || hop(q) || Math.abs(q.at[1] - p.at[1]) > GAIT_JUMP) continue;
      const part = q.f <= f ? 1 : (p === a && q === b ? k : 0), run = gaitRun(q, s);
      stride += d * part * Math.min(gaitRate(gaitAmt(s, run, vanilla)), GAIT_CAD(run) / s);
    }
    speed = moving ? segS : 0;
  }
  const facing = b.facing !== undefined && a.facing !== undefined ? lerp(a.facing, b.facing, c01(raw * 3)) : (a.facing ?? b.facing);
  const num = (x?: number, y?: number) => (x === undefined && y === undefined ? undefined : lerp(x ?? 0, y ?? 0, k));
  return { at, facing, look: a.look, moving, aim: num(a.aim, b.aim), squash: num(a.squash, b.squash), hidden: !!(raw >= 1 ? b.hidden : a.hidden), scale: a.scale === undefined && b.scale === undefined ? undefined : lerp(a.scale ?? 1, b.scale ?? 1, k), rot: a.rot && b.rot ? lerp3(a.rot, b.rot, k) : (b.rot ?? a.rot),
    tilt: a.tilt === undefined && b.tilt === undefined ? undefined : ([lerp(a.tilt?.[0] ?? 0, b.tilt?.[0] ?? 0, k), lerp(a.tilt?.[1] ?? 0, b.tilt?.[1] ?? 0, k)] as [number, number]),
    gait: moving ? (sync ? (gaitRun(b, segS) ? "run" : "walk") : (b.gait ?? "walk")) : undefined, stride, speed };
};

/** the held item this frame: prop id (null = empty hand, undefined = no keys) and its pop-in scale */
export const heldAt = (keys: HeldKey[] | undefined, f: number): { item: string | null; pop: number } | undefined => {
  if (!keys?.length) return undefined;
  let cur: HeldKey | undefined;
  for (const k of keys) if (f >= k.f) cur = k;
  if (!cur) return { item: null, pop: 1 };
  const u = (f - cur.f) / 4;
  // 0 -> 1.08 (frame 3) -> 1 (frame 4)
  const pop = u >= 1 ? 1 : u < 0.75 ? 1.08 * EASE.cubicOut(u / 0.75) : 1.08 - 0.08 * ((u - 0.75) / 0.25);
  return { item: cur.item, pop: Math.max(0.001, pop) };
};

/** a keyed scalar ([frame, value] pairs, smooth in-out between), or the fallback */
export const keyed = (keys: [number, number][] | undefined, f: number, fallback: number) => {
  if (!keys?.length) return fallback;
  const [a, b, k] = seg(keys.map(([kf, v]) => ({ f: kf, v })), f);
  return lerp(a.v, b.v, k);
};

/** linear [frame, value] keys (holds outside) */
export const keysAt = (keys: [number, number][], f: number) => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (f < keys[i][0]) {
    const [f0, v0] = keys[i - 1], [f1, v1] = keys[i];
    return v0 + (v1 - v0) * (f - f0) / (f1 - f0);
  }
  return keys[keys.length - 1][1];
};

// ---------------------------------------------------------------- N3-N5 weather, lightning, explosions (pure)
/** storm amount 0..1 this frame */
export const stormAt = (d: ShotDirection | undefined, f: number) => (d?.storm ? keyed(d.storm.keys, f, 0) : 0);

/** a bolt's brightness u frames after its strike: a dim leader the frame before, the strike, then the return-stroke flicker */
const BOLT = [1, 1, 0.85, 0.2, 1, 0.55, 0.15, 0.45, 0.1];
// u may be fractional (60 fps): the table steps on whole key frames, so each brightness holds 1/30 s as at 30 fps
export const boltK = (uIn: number, glow = 6) => { const u = Math.floor(uIn); return u === -1 ? 0.35 : u < 0 || u >= Math.min(BOLT.length, 3 + glow) ? 0 : BOLT[u]; };
/** creeper fuse frames (the game's 30 ticks) */
export const FUSE = 45;

/** white over the whole picture: bolts flash on the 2 frames after the strike (the bolt reads alone on its own frame),
 *  explosions on their first 2 frames; never full white for more than 1 frame */
export const flashAt = (d: ShotDirection | undefined, f: number) => {
  let w = 0;
  // whole key frames: a 1-frame white stays 1/30 s at any output fps
  // bolt flash: whole number = white frames (old meaning, full strength); 0 < flash < 1 = strength over the default 2 frames
  for (const b of d?.bolts ?? []) {
    const fl = b.flash ?? 2, weak = fl > 0 && fl < 1, n = weak ? 2 : fl, k = weak ? fl : 1, u = Math.floor(f - b.f - 1);
    if (u >= 0 && u < n) w = Math.max(w, k * (u === 0 ? 1 : 0.55 * (1 - (u - 1) / n)));
  }
  for (const b of d?.booms ?? []) { const u = Math.floor(f - b.f); if (b.flash !== 0 && u >= 0 && u < (b.flash ?? 2)) w = Math.max(w, u === 0 ? 0.92 : 0.45 * (1 - (u - 1) / (b.flash ?? 2))); }
  return w;
};
/** scene light boost 0..1 (sky and fill brighten): the lightning flicker after a strike */
export const glowAt = (d: ShotDirection | undefined, f: number) => {
  let g = 0;
  // a soft bolt (0 < flash < 1) also lifts the scene by that strength; whole-number / 0 / unset flash = the old full lift
  for (const b of d?.bolts ?? []) g = Math.max(g, boltK(f - b.f, b.glow) * (b.flash !== undefined && b.flash > 0 && b.flash < 1 ? b.flash : 1));
  return g;
};
/** a blow that shakes the ground (Quake.tsx), and its camera shake */
export type QuakeSpec = { f: number; /** the point on the ground (y = the surface) */ at: V3; /** how far it runs, blocks (5) */ r?: number; /** how high the first ring jumps, blocks (0.4) */ h?: number; /** rings a frame (0.75) */ speed?: number; /** camera shake [amp, frames], false = none (default from h) */ shake?: [number, number] | false; dust?: boolean };
export const quakeShake = (q: QuakeSpec): [number, number, number][] => (q.shake === false ? [] : [[q.f, ...(q.shake ?? [0.3 * (q.h ?? 0.4) + 0.03, 14])] as [number, number, number]]);
/** every impact shake of a shot as [frame, amp, len]: plain shakes are in `shake`; these come from bolts and booms */
export const fxShakes = (d: ShotDirection): [number, number, number][] => [
  ...(d.bolts ?? []).filter((b) => b.shake !== false).map((b) => [b.f, ...((b.shake || [0.35, 9]) as [number, number])] as [number, number, number]),
  ...(d.booms ?? []).filter((b) => b.shake !== false && b.f >= 0).map((b) => [b.f, ...((b.shake || [0.32, 10]) as [number, number])] as [number, number, number]),
  // mc-raid R10 crash / roar shockwaves
  ...(d.shocks ?? []).filter((s) => s.shake !== false).map((s) => [s.f, ...((s.shake || [0.3, 12]) as [number, number])] as [number, number, number]),
  // a heavy blow on the ground (Quake.tsx)
  ...(d.quakes ?? []).flatMap(quakeShake),
  // itw-02 R7 lava heave (and its small jolts before)
  ...(d.heaves ?? []).filter((h) => h.shake !== false).flatMap((h) => [[h.f, ...((h.shake || [0.28, 12]) as [number, number])] as [number, number, number],
    ...(h.jolts ?? []).map((j) => [j, 0.1, 6] as [number, number, number])]),
  // combat impacts (mobs/combat.ts): a landing chop, a knockback hit, a parry clash; the act's `shake` = [amp, len] or false
  ...Object.values(d.acts ?? {}).flatMap((l) => l.filter((a) => a.shake !== false && a.kind in COMBAT_SHAKE)
    .map((a) => [a.f, ...((a.shake || COMBAT_SHAKE[a.kind]) as [number, number])] as [number, number, number])),
];
/** the default camera jolt [amp, len] of the combat acts that land a hit */
export const COMBAT_SHAKE: Record<string, [number, number]> = { jumpSlash: [0.14, 8], knockback: [0.1, 7], parry: [0.05, 5] };

/** slow motion: the story frame the shot shows at output (key) frame f. `timeScale` keys [frame, speed] are in
 *  output frames, linear between keys (1 = normal, 0.25 = quarter speed, 0 = frozen); everything keyed in the
 *  direction (cameras, paths, acts, fx) runs on story frames. Exact integral of the piecewise-linear speed. */
export const storyFrame = (keys: [number, number][] | undefined, f: number): number => {
  if (!keys?.length) return f;
  if (f <= 0) return f * keys[0][1];
  const ks = [...keys].sort((a, b) => a[0] - b[0]);
  let t = 0, prev = 0, v = ks[0][1];
  for (const [kf, kv] of ks) {
    if (kf <= prev) { v = kv; continue; }
    const end = Math.min(kf, f), slope = (kv - v) / (kf - prev);
    if (end > prev) { const vEnd = v + slope * (end - prev); t += ((v + vEnd) / 2) * (end - prev); }
    if (f <= kf) return t;
    prev = kf; v = kv;
  }
  return t + v * (f - prev);
};
/** the inverse of storyFrame: the first output frame that shows story frame s (a frozen stretch: its start) */
export const videoFrame = (keys: [number, number][] | undefined, s: number): number => {
  if (!keys?.length) return s;
  if (s <= 0) return s / Math.max([...keys].sort((a, b) => a[0] - b[0])[0][1], 1e-6);
  let lo = 0, hi = 1;
  while (storyFrame(keys, hi) < s && hi < 1e6) hi *= 2;
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (storyFrame(keys, mid) < s) lo = mid; else hi = mid; }
  return hi;
};

/** the default freeze (frames) of a hit under `hitstop`, per act kind */
export const HITSTOP: Record<string, number> = { swordSlash: 2, parry: 3, knockback: 3, jumpSlash: 4 };
/** the hits that freeze the picture in a shot with `hitstop`: [story frame, frames], sorted; hits 1 f apart merge */
export const hitstopHits = (d: ShotDirection | undefined): [number, number][] => {
  if (!d?.hitstop) return [];
  const all: [number, number][] = [];
  for (const list of Object.values(d.acts ?? {})) for (const a of list) {
    const k = HITSTOP[a.kind];
    if (k === undefined || a.hitstop === false) continue;
    const L = typeof a.hitstop === "number" ? a.hitstop : typeof d.hitstop === "number" ? d.hitstop : k;
    if (a.kind === "swordSlash") {
      if (!a.target && !a.hit) continue;                 // a slash at the air does not land
      const n = a.n ?? a.slashes?.length ?? 1, P = a.every ?? 10;
      for (let i = 0; i < n; i++) all.push([a.f + i * P, L]);
    } else all.push([a.f, L]);
  }
  all.sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const h of all) {
    const last = out[out.length - 1];
    if (last && h[0] - last[0] <= 1) last[1] = Math.max(last[1], h[1]);
    else out.push([...h]);
  }
  return out;
};
/** the shot's timeScale with the hit-stop freezes put in: at each hit's output frame the speed steps to 0 for its
 *  frames, then back; the later keys move late by the frozen frames (keys on one frame = a step, see storyFrame) */
export const effTimeScale = (d: ShotDirection | undefined): [number, number][] | undefined => {
  const hits = hitstopHits(d), base = d?.timeScale?.length ? [...d.timeScale].sort((a, b) => a[0] - b[0]) : undefined;
  if (!hits.length) return base;
  const speed = (o: number) => {                        // the base speed at output frame o
    if (!base) return 1;
    if (o <= base[0][0]) return base[0][1];
    for (let i = 1; i < base.length; i++) if (o <= base[i][0]) {
      const [f0, v0] = base[i - 1], [f1, v1] = base[i];
      return f1 > f0 ? v0 + ((v1 - v0) * (o - f0)) / (f1 - f0) : v1;
    }
    return base[base.length - 1][1];
  };
  const stops = hits.map(([s, L]) => [videoFrame(base, s), L] as [number, number]);
  const out: [number, number][] = [];
  let shift = 0, j = 0;
  const flush = (upTo: number) => { for (; base && j < base.length && base[j][0] <= upTo; j++) out.push([base[j][0] + shift, base[j][1]]); };
  for (const [o, L] of stops) {
    flush(o);
    const v = speed(o);
    out.push([o + shift, v], [o + shift, 0], [o + shift + L, 0], [o + shift + L, v]);
    shift += L;
  }
  flush(Infinity);
  return out;
};
/** the frozen stretches [start, frames] in output (key) frames of a shot's effective timeScale (the hit jolts) */
export const freezeWindows = (keys: [number, number][] | undefined): [number, number][] => {
  const out: [number, number][] = [];
  if (!keys) return out;
  for (let i = 0; i + 1 < keys.length; i++) if (keys[i][1] === 0 && keys[i + 1][1] === 0 && keys[i + 1][0] > keys[i][0]) out.push([keys[i][0], keys[i + 1][0] - keys[i][0]]);
  return out;
};

/** a creeper's fuse this frame: swell [width, height], white flash, gone after the blast */
export const boomCue = (d: ShotDirection | undefined, id: string, f: number): { swell?: [number, number]; white?: number; hidden?: boolean } | null => {
  const b = d?.booms?.find((x) => x.mob === id);
  if (!b) return null;
  if (f >= b.f) return { hidden: true };
  const fuse = b.fuse ?? FUSE, g = c01((f - (b.f - fuse)) / fuse);
  if (g <= 0) return null;
  // the game's swell (sharpest at the end), with a fast wobble growing with it
  const h = 1 + Math.sin(f * 1.9) * g * 0.03, g3 = g * g * g;
  return { swell: [(1 + g3 * 0.15) * h, (1 + g3 * 0.06) / h], white: Math.floor(g * 10) % 2 ? Math.max(0.5, g) * 0.85 : 0 };
};
