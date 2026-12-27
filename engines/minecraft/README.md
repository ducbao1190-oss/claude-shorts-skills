# Minecraft engine (Remotion + three.js)

The voxel renderer behind the Minecraft shorts on [RubyBlocked](https://www.youtube.com/@RubyBlocked): blocks, mobs,
acting, cameras, water/lava, particles and the post look, all drawn with three.js inside [Remotion](https://www.remotion.dev/).
No game client runs while rendering, and there's no screen recording.

**There are no Minecraft textures in this folder, and there never will be.** The block, mob and item pictures belong to
Mojang. You extract them yourself from **your own copy of Minecraft Java Edition** with `tools/mc_extract.py`. They stay on
your PC (`mc-assets/` and `public/mc-preview/` are git-ignored). Don't commit or share them.

![demo frames: a wide shot of the hero walking to the cottage, then an over-the-shoulder talk with the villager](docs/demo-board.jpg)

## What you need

- **Minecraft Java Edition** installed, with the version you want launched at least once so its client `.jar` exists.
  The jar lives in `versions/<version>/<version>.jar` inside your game folder:
  - Windows: `%APPDATA%\.minecraft\versions\`
  - macOS: `~/Library/Application Support/minecraft/versions/`
  - Linux: `~/.minecraft/versions/`
- **Node 24+**: the CLI runs `.ts` files directly.
- **Python 3.10+** with `Pillow` (texture extraction), `numpy` and `scipy` (the keying gate): `pip install pillow numpy scipy`.
- A GPU is strongly recommended. `remotion.config.ts` renders with ANGLE, which is about 20x faster than software GL.

## Quick start

```bash
cd engines/minecraft
npm install

# 1. textures from YOUR game (reads the jar, writes mc-assets/; never downloads anything)
python -I tools/mc_extract.py --jar "%APPDATA%\.minecraft\versions\1.21.5\1.21.5.jar"               # Windows
python3 -I tools/mc_extract.py --jar "$HOME/Library/Application Support/minecraft/versions/1.21.5/1.21.5.jar"  # macOS
python3 -I tools/mc_extract.py --jar ~/.minecraft/versions/1.21.5/1.21.5.jar                        # Linux

# 2. the demo: a village yard set, two shots, a silent voice track
python demo/build_demo.py   # use python3 on macOS / Linux

# 3. look at it
npx remotion studio src/index.ts                                  # composition McDemo
npx remotion render src/index.ts McDemo out/demo.mp4
```

No game at hand (a CI box, a quick look at the engine)? `python -I tools/mc_placeholder_jar.py` writes a placeholder
"jar" of flat-colour textures drawn by the script, then `python -I tools/mc_extract.py --jar .cache/placeholder-jar
--version placeholder` makes a manifest from it. Good for shapes, motion and framing, not for the look.

If a frame is all black, the post-processing packages were upgraded: keep the exact versions in `package.json`
(`@react-three/postprocessing` 3.0.4 with `n8ao` 1.10.3). Newer ones render black.

## 9:16 shorts and 16:9 YouTube

The picture size comes from `plan.json` `"aspect"`: `"9:16"` (1080x1920, the default) or `"16:9"` (1920x1080).
`scripts/mcshort` writes it from `anim/project.json` (`new_project.py <slug> --aspect 16:9`), `McShort`'s
`calculateMetadata` sizes the composition from it, and `render_final.mjs --scale 4/3` gives 1440x2560 or 2560x1440.
The demo builds both: `McDemo` (9:16) and `McDemoWide` (16:9), plus `McPreviewWide` for a 16:9 still of a set.

- Camera `fov` stays vertical (three.js), so the same fov shows much more to the sides in 16:9.
- Sizes written in px (HUD text, outline widths, name tag `px`, `dof`, grain) are px of a frame whose short side is
  1080 (`src/minecraft/frame.ts`): the same number gives the same pixel size in both aspects. % positions stay %.
- The gate (`mcq.py gate`) projects with the plan's aspect. `SAFE_ZONE` (the Shorts buttons) applies to 9:16 only.

## Face rig (emotions)

`direction.json` `emotion` per mob draws brows, pupils that move, lids and a mouth over the painted face
(`src/minecraft/mobs/face.ts`). It reads the eye row, eye whites, pupils, skin and hair colours off the skin, so
`neutral` is the painted face unchanged. Heads with the humanoid 8x8x8 face only: player, zombie, skeleton.

```json
"emotion": { "hero": [{ "f": 0, "emotion": "determined" },
                      { "f": 40, "emotion": "shocked", "len": 3, "pupils": [0.6, 0] }] }
```

`emotion`: `neutral`, `angry`, `determined`, `shocked`, `pain`, `smirk`, `smile`, `sad`, `cry` (tears that run down). `len` = blend frames from the key before
(default 5), `k` = strength 0..1, `pupils` = [x, y] -1..1 inside the eye. A `blink` act closes the rig's lids.
The demo's `McFaces` (16:9) shows all six on a player and a zombie in the `demo-arena` set.

## Weapons and armor (gear)

`gear` gives any mob with arms (player, zombie, skeleton, piglin, illager) an item in each hand and worn armor
(`src/minecraft/mobs/gear.ts`). Put a default on the mob in `voxel.json`, and change it over time in `direction.json`.
Each key changes only the fields it names; the others carry on from the key before.

```json
"gear": { "hero": [{ "f": 0, "heldItem": "diamond_sword", "offhandItem": "shield", "armor": "diamond" },
                   { "f": 40, "enchantGlint": ["held", "armor"] },
                   { "f": 100, "heldItem": "netherite_sword", "emissive": { "held": 1.2 } }] }
```

- `heldItem`, `offhandItem`: an item id (`diamond_sword`, `iron_sword`, `netherite_sword`, `golden_axe`, `bow`,
  `trident`, `shield`, ...), or `null` for no item (an illager keeps its own
  axe or crossbow; `"none"` empties its hands and lets the arms hang, also a villager's, who otherwise keeps them folded). The item is the game's sprite, extruded 1 px. It hangs on the
  hand at the end of the forearm bone, so it follows a bent elbow.
  Our own sculpted 3D weapons need no game texture either (`src/minecraft/mobs/weapon3d.ts`): `runeblade`,
  `crystal_blade`, `guard_sword`, `magma_cleaver`, `earthsplitter`, `war_hammer`, `war_spear`, `halberd`,
  `piglin_glaive`, `piglin_axe`, `ember_staff`, `stormbow` (drawn by `bowPull`), `tower_shield`, `brute_shield`,
  the northern `ice_spear`, `frostbrand` and `frost_shield`, the shadows' `void_scythe` and `void_blade`,
  a `broken_blade`, the crystal blade cracked and gone (`crystal_cracked`, `crystal_hilt`), the piglins' `hunter_bow`, the villagers' tools `pitchfork`, `field_hoe`, `felling_axe`,
  `smith_hammer`, a loaf of `bread` to hold out, an armful of `firewood`, a `log`, a burning `firebrand`, and an old guard's
  shield with two, three or four claw marks (`old_shield`, `old_shield_3`, `old_shield_4`) that breaks in two
  (`half_shield_l`, `half_shield_r`). For a sword story (`src/minecraft/mobs/bellweapons.ts`): the black sword `oath_0` to
  `oath_7` (so many of its seven notches burn), `white_blade` and `white_blade_broken`, the wooden `bokken`, `hatchet`,
  `bell_spear`, `iron_oar`, `iron_club`, `great_glaive`, `ash_spear`. Their slash trail
  takes the weapon's own length and glow. A villager with a `heldItem` gets two free arms.
  Illagers (and that villager) also play the everyday acts `tap`, `reach`, `point`, `wave`, `talk`, `pose`, `nod`,
  `headDrop`, `lookUp`, `kneel` and `panicJump`; a villager with folded arms plays `nod`, `headDrop`, `lookUp`, `panicJump`.
- `armor`: `leather`, `chainmail`, `iron`, `gold`, `diamond`, `netherite`, `none`, or `{ "tier", "pieces", "dye" }`.
  Illagers wear it too, cut to their taller head and deeper chest.
  Fifteen sculpted 3D sets need no game texture (`src/minecraft/mobs/armor3d.ts`): `knight` (steel and gold, blue plume and
  cape), `crystal` (the same in pale diamond), `warlord` (black iron, horns, spikes, ember light), `guard` (a soldier's kit),
  `horde` (the same kit in black, red and gold with tusks), `frost` (pale steel, fur, a crest of ice), `farm` (a straw hat,
  apron and gloves), `void` (a hooded shadow with burning eyes), `overlord` (the same with a crown of spikes and a cloak),
  `hero` (`knight` with a lit crystal on the chest) and `hero_dark` (the crystal gone out).
  Four more for a story with lasers: `dawn` (graphite and cyan, an orange scarf at the neck), `dawn_plain` (the same with
  a dark collar), `vesper` (white and pink) and `bastion` (heavy, green and amber).
  Robes and straw for a sword story (`src/minecraft/mobs/bells3d.ts`): `ronin_0` to `ronin_7` (so many bells at the hip),
  `white_mask`, `white_robe`, `old_master`, `woodcutter`, `storm_lancer`, `boatman`, `potter`, `iron_monk`, `red_general`,
  `ashigaru`, `potter_girl`; `ronin_whole` is `ronin_0` before the hat lost its corner. Their `pieces` are parts of the costume: `helmet` = hat, mask or hair, `chest` = all the
  clothes, `legs` = the bells, `boots` = what hangs on the back.
- `enchantGlint`: `true`, or a list of `"held"`, `"offhand"`, `"armor"`. `glintColor` changes its purple.
- `emissive`: 0..2, the item glows in its own colours. One number for both hands, or `{ "held", "offhand" }`.
- `bowPull`: 0..3, the bow drawn back.

An act that puts its own item in a hand (`hold`, `block`, `drink`, `totem`) wins on that side. A `block` act raises a
gear shield, sculpted ones too. The item textures come from `scripts/mc_fx_textures.py`. The demo's `McGear` (16:9) shows a sword and
shield, gold and diamond armor, a glint, a glowing sword and a bow.

## Combat acts

Ten acts for any mob with arms (`src/minecraft/mobs/combat.ts`), keyed like the other acts in `acts`:

```json
"acts": { "hero": [{ "f": 12, "kind": "swordDraw", "len": 14 },
                   { "f": 40, "kind": "swordSlash", "n": 3, "every": 10, "target": "zom", "slashes": ["right", "left", "down"] },
                   { "f": 105, "kind": "jumpSlash", "height": 1 },
                   { "f": 158, "kind": "dodgeRoll", "way": "right", "dist": 1.5 }],
          "zom":  [{ "f": 60, "kind": "parry", "len": 6 },
                   { "f": 106, "kind": "knockback", "target": "hero", "dist": 1.4 }],
          "skel": [{ "f": 150, "kind": "bowShoot", "target": [-0.8, 1.3, 0.5], "ein": 16 }] }
```

- `sprint` (f..f+len): lean in, arms pumping. Pair it with a path `gait: "run"`.
- `swordDraw` (f = the blade out): the hand reaches over the shoulder, the gear item pops in, then guard.
- `swordSlash`: `n` hits every `every` frames; `slashes` = `right`, `left`, `down`, `up` per hit. Each strike draws a
  blade trail (`trail`: `false`, or a colour). The wind-up coils the shoulders and sinks the hips, the strike whips
  through in about 4 frames with a step in (`lunge`, default 0.25 blocks, springs back), and the blade carries past
  its end pose and settles. `hit` = the mob it strikes: every hit that mob does not parry, block or roll away from
  makes it flinch.
- `swordBlock`, `parry`: the blade across the face; `parry` adds a deflect kick and metal sparks.
- `jumpSlash` (f = the landing chop): crouch, a parabola jump of `height` blocks, chop and landing dust; `dist` moves it forward.
- `dodgeRoll` (f..f+len): a full roll toward `way` (`back`, `forward`, `left`, `right`), `dist` blocks.
- `knockback` (f = the hit from `target`): red flash, thrown `dist` blocks away, onto its back (`down`), up after `len` + `eout`.
- `bowShoot` (f = the release at `target`, a mob id or a point): the bow draws over `ein` frames and a 3D arrow flies;
  `hit` = the mob it hits. A miss flies on and sticks in the floor.
- `flinch` (f = struck): the head snaps back, the chest rocks back half a step and springs back, arms out, crit stars.
  You rarely key it: a `swordSlash` or `jumpSlash` with `hit` adds one on each landed hit, with the red flash and a
  `pain` face that hands back to the mob's own emotion keys after 14 frames.
- `stance` (f..f+len): the ready pose between blows: feet apart, knees bent, the weapon in guard, a light bounce.
- `cheer` (f..f+len): a watching crowd: the weapon arm pumps every `every` frames, with small hops.

**Full-body blows.** `power` (0..1) on a `swordSlash` turns an arm swing into a lunge on bent legs with the shoulders
thrown round; on a `parry` it braces the guard. A powered slash that another mob parries on the same frame is caught at
the blade and thrown back. Illagers take all these acts too (`vindicator` with an axe, `pillager`, `evoker`). For a
cinematic fight: `power: 1`, `stance` before and after, shots of 2-3 s, and a low camera keyed on an arc round the two.

**Hit-stop.** `"hitstop": true` on a shot freezes the picture on every contact: 2 frames per landed slash, 3 on a parry
or a knockback, 4 on a jump-slash landing (`"hitstop": 3` = 3 on every hit; an act's own `hitstop` overrides it, `false`
skips it). The frame punches in, shakes and flashes in real time while the shot is frozen. The freezes go into the
shot's `timeScale` (they work with slow motion too), so the story runs late by the frozen frames: leave room at the end
of the shot. The gate and `cues.py` read the same timing, so the slash sounds land on the frozen frame.

**Duels.** `scripts/mcshort/duel.py` turns exchanges into the acts and paths of one shot:

```python
from duel import duel          # scripts/mcshort on sys.path
d = duel({"ren": (-1.2, 0.5), "gorrak": (0.8, 0.5)},
         ["ren slash2 gorrak hit", "gorrak overhead ren dodge", "ren jump gorrak stagger", "ren slash3 gorrak knock"])
shot = {"hitstop": True, "acts": d["acts"], "mobs": d["mobs"]}   # cut it at d["end"] + d["freeze"]
```

Each exchange is `<attacker> <slash|slash2|slash3|overhead|jump> <defender> <parry|block|dodge|hit|knock|stagger|miss>`.
A fighter too far for its move runs in first, the two keep facing each other, and the rolls, jumps and knockbacks are
tracked the way the engine moves the bodies. `python scripts/mcshort/duel.py "a slash3 b parry" "b jump a knock"` prints one.

The moves of `jumpSlash`, `dodgeRoll` and `knockback` stay after the act, fixed in the world at the act's frame. The gate
follows them, and its `OVERLAP` rule fails two standing bodies inside each other (tag `contact:<id>` for a hug or a
grab). The demo's `McCombat` (16:9) shows them all; `McDuel` shows a five-exchange duel with hit-stop and hit reactions.

## Stone giants and loose pieces

- `giants` (`src/minecraft/Giant.tsx`): a stone colossus about eleven blocks tall, built from the set's own block textures.
  Its keys set joints in degrees, and a joint a key leaves out keeps its last value: `hip` (height of the pelvis), `body`,
  `waist`, `head`, `r_arm`/`l_arm`, `r_elbow`, `r_wrist`, `r_leg`, `r_knee`, `r_curl` (0 open hand .. 1 fist) and `r_fingers`
  (one number per finger, on top of the curl). `eyes`, `runes`, `crack` and `snow` are `[frame, amount]` keys, `gone` breaks
  a part off, `band` ties a cloth round a finger, `wound` splits one with a black crack, and `stuck` leaves arrows in the stone
  that move with the limb (`{part, at, dir, f, f1}`: they hit on frame `f` and snap off on `f1`).
- `pieces` (`src/minecraft/Pieces.tsx`): boxes in the set's block textures that turn on a pivot or lie about: a plank door
  that slams, a shutter, a dead torch on the floor. `turn: [[frame, degrees], ...]` swings it.
  `path: [[frame, x, y, z, rx, ry, rz], ...]` moves and turns it (a bolt in the air), and `on: "<mob id>"` puts `at` and
  `path` in that mob's own frame (x to its left, z ahead of it), so a thing carried in both arms goes where the mob goes.
  A box may have `alpha` (0..1: clear ice, glass, a sheet of water).
  `only: "+y"` (or any other side) draws just that side of it: flour on a floor, a scratch on a wall, without thin lines along the edges.
  `weapon: "war_spear"` (and `size`) instead of `boxes` puts one of the sculpted weapons there, upright about its middle:
  a spear that leans on a wall, a shield on somebody's back.
- `fires` take `power: [[frame, 0..1], ...]`: the fire dies down or is fed (its height and its light).
- anime kind `armor`: a loose helmet that flies and rolls, keys `[frame, x, y, z, lean, yaw, roll]`; `lit: false` = its eyes are out.
- `eyes`: `dy: 1` puts the glow right on the eyes of a player skin. `dim` below 0 makes the hour lighter.

```json
"giants": [{ "id": "golem", "at": [0, 0, 0], "facing": 180, "eyes": [[0, 0], [20, 1]],
             "keys": [{ "f": 0, "pose": { "r_arm": [-60, 0, 0], "r_curl": 0 } }, { "f": 30, "pose": { "r_curl": 1 }, "ease": "easeIn" }] }],
"pieces": [{ "at": [4, 0, 0.7], "turn": [[0, 80], [13, 80], [19, 0]],
             "boxes": [{ "c": [-0.5, 1, 0], "s": [1, 2, 0.14], "block": "spruce_planks" }] }]
```

## Armies, anime effects, smooth movement

- `army`: two hosts of hundreds of soldiers (`src/minecraft/Army.tsx`). They stand in ranks, cheer, charge, pair off and
  fight with the same rig and combat acts as the leads; the losers fall, the winners take the next man. All soldiers of
  one kind are drawn together, so 300 of them cost far less than 300 mobs. A unit is a mob of the set plus `armor`,
  `weapon`, `offhand`, or `"golem"`, a rune-stone giant built in code. Several shots can cut around in one battle: same
  spec, `clock` = the battle frame each shot starts on. `clear` keeps circles free for the leads, `blasts` throw everyone
  near a point into the air, `bounds: [x0, z0, x1, z1]` keeps everyone on a street between houses (soldiers know nothing
  of walls), `march: { f0, f1, dist }` on a side walks its ranks forward in formation, and soldiers standing in the lens, or thrown into it, are left out of that shot.
- `anime`: battle effects (`src/minecraft/AnimeFx.tsx`), a list of `{ "kind", "f", ... }`: `slash` (a crescent of light,
  `fly` sends it off), `hit`, `sparks`, `shock` (ring, dust, debris), `crack` (glowing ground cracks;
  `stand` puts them on a wall, `arms: 2` makes one torn line, `dur` slows them), `aura`, `circle` (a
  magic circle), `bolt`, `orb`, `pillar`, `dash`, `volley` (arrows; `puff: "#colour"` turns each into a puff of smoke where it ends, `stay` = frames the shafts stay there),
  `smoke`, `dust` (a cloud thrown out of a point when a wall breaks: `at`, `r`, `n`, `dur`, `fall`, `k` = how thick), `shard`
  (a crystal with a halo: `at` a point or `[frame, x, y, z]` keys, `lit` its light over time), `weapon` (a sculpted weapon nobody
  holds, such as a halberd stuck in the ground: `id`, `at` = its lowest point, `rot` = lean, yaw, roll), `eyes` (pairs of glowing
  eyes that open row after row in the dark: `at`, `rows`, `n`, `gap`, `deep`, `every` = frames between rows, `body: true` = black
  figures that rise out of the ground under them; `shock` takes `dust`, the colour of its cloud,
  `stay: true` = the pieces lie where they fell, `clear: [[x0, z0, x1, z1]]` = ground where none comes to rest), and over the picture `lines`, `flash` and
  `impact` (two frames of torn black and white).
- Night that falls (`style: "vivid"`): `lamps: { glow, near: [x, y, z], out: { at: [x, z], keys: [[frame, radius], ...], scatter } }`
  puts out every lamp farther than a shrinking radius from a point, one after another; `near` keeps the few real lights around
  that point. `dim: [[frame, 0..1], ...]` makes the hour darker, and a portal's `open: [[frame, 0..1], ...]` lets it grow from its middle.
- `wreck`: a part of a building breaks off and falls in big pieces (`src/minecraft/Wreck.tsx`). Stage two sets, the ruin and the
  whole building; the shot stands in the ruin and each piece is `{ set, box: [from, to], f, pivot, keys: [[frame, dx, dy, dz, pitch, yaw, roll], ...], gone }`:
  the blocks inside `box` that only `set` has move as one body. Until `f` the ruin's own rubble in the box is hidden.
- Gates to other places (`src/minecraft/GateFx.tsx`): anime kind `gate` bursts from a spark, floating rune stones fly out
  into a ring and another land shows in it: `place` = `forest`, `city`, `village`, `nether` or `snow` (each with its own
  colour, `color` changes it). `at` = the ground point, `stand` = the yaw it faces, `r` = radius, `f1` = when it closes,
  `crowd: 1` = shapes of people walking up behind, `light: 0` for the many far ones. People step out of its plane limb by
  limb: an army side takes `gate: { at: [x, z], facing, w, f0, f1, speed }` and then goes to its ranks; a lead mob takes the
  shot key `throughGate: { "id": { at: [x, z], facing } }` and a path that starts behind the gate. An army unit of
  villagers with `armed: true` has free arms for a tool.
- `smoothMove: true`: mobs run through their path keys on one continuous curve, turn gradually, lean into the start and
  the stop, and their steps match the distance covered. Two keys at the same place hold the mob still.
- `carried: true` on a mob's path keys: something carries it (a ship, a cart). No steps, and the legs keep their pose.
- `fluidActs: true` (with `smoothMove`): the acts of a shot run into each other, every joint evened out over about 4
  frames, and a humanoid's feet stand: a foot on the ground keeps its spot and is lifted and set down when the body has
  moved on. Give a `swordSlash` `flow: true` for one long movement through the contact frame.
- With `flow`, `slashes` also takes `cutR` and `cutL`: level cuts at the chest, the blade straight ahead on the contact.
- `base: true` on a `pose` makes it a fighting stance: a blow or a guard takes the arms and legs over instead of adding to it.
  `catch` (0..1) on a `swordSlash` that is parried: how far it has swung when the other blade stops it (0.8 for an overhead
  blow that meets a guard above the head). `trail: false` on a `parry` leaves out its square sparks.
- `moves` (`mobs/moves.ts`) is a whole fight as key poses, for blows that use the whole body. It rules the body alone while it lasts.
  `keys: [{f, hand, blade, two, left, foot_r, foot_l, lean, tilt, turn, spin, sink, fwd, side, head, hit}]`: the place of the right
  fist and the way the blade points, the left fist (`two: 1` = both on the hilt), where each foot stands `[left, forward, height]`,
  and what hips, chest and head do (blocks and radians, in the fighter's own space: x = its left, y = up, z = forward). A key keeps
  what it does not name from the key before; `hit: true` is reached at full speed and stops dead. The sharp side looks after itself:
  away from the holder while the blade is held, the way it travels in a cut. `cuts: [[from, to]]` = the frames
  on which the blade draws its trail. `stride: true` = only from the hips up: the legs walk or run as the path has them (a charge
  with the blade trailing behind). `grip` = where on the shaft the left fist is, in blocks along the blade from the right one
  (default -0.17, a sword's hilt; about 0.5 for a spear or an oar). `blade_l` = the way the left hand's own weapon points (two axes).
  `ring: false` on a `hit` effect leaves only the sparks.
- Coat tails, tied hair and small bells on sculpted clothes swing (`mobs/swing.ts`, in shots with `fluidActs`): they hang from a
  hinge, lag behind a turn, stand out in a run and lift in a fall. Give a box in `mobs/armor3d.ts` a `hang`
  (`{at, len, x, z, leg, after}`) to make it do the same.
- `ink: { "px": 2.6 }` on a direction draws a dark outline round every figure and weapon. Boxes in `mobs/armor3d.ts`
  take `pat` (a woven pattern in the game's own square pixels: ripple, waves, snow, bamboo, thunder, arrows, plum, gold,
  shell, cloud) and `to` (the
  colour the lower end runs into).
- `quakes: [{ "f": 40, "at": [x, 0, z], "r": 5, "h": 0.4 }]` on a shot: a heavy blow makes the ground's own blocks jump
  in rings round it, with dust and a shake of the camera.
- `groves`: bamboo that sways and falls where it is cut (`{stalks: [[x, z, height, y]], wind, falls: [{i, f, dir, len, cut, to}]}`);
  `chains`: iron chains between two points that hang, pull tight, glow and break (`{a, b, sag, size, snap: {f, at, floor}, shake, glow}`);
  `greatBells`: a great bronze bell with seven seals round it (`{keys: [[f, x, y, z, rx, ry, rz]], size, seals, rings, glow}`). All in
  `src/minecraft/Grove.tsx`.
- `hollow`: tall visitors of black glass, `oni` (a demon in the great armour of a samurai lord: horned helmet, white mane, torn cloak, four long swords; `pose.open` 0..2 breaks the old man's mask off its face, `r_at`/`r_dir` and the like place each hand and the way its sword points; `src/minecraft/oni3d.ts`) and a small robot (`src/minecraft/Hollow.tsx`); `ships`: ring ships, a mother ship and
  fighters, with a column of light below them (`src/minecraft/Ships.tsx`).
- `swarms`: hundreds of small things at once (`src/minecraft/Swarm.tsx`): paper `lantern`s, glass `pod`s with a sleeper,
  `person`s adrift in the air, `star`s. Give them a box (`n`, `from`, `to`), exact places (`at`) or a round `wall`; light runs
  over them in a `wave`, a point can `pull` them in. `hearts`: the crystal heart of a ship, charged until it cracks and `burst`s.
- `fall`: rain or snow (`src/minecraft/Fall.tsx`) that leaves the shot's own light alone; `storm` turns the sky grey.
- A `crowd` can carry things and act: `gear: { held, then, wave }` (a lantern that lights when the wave gets there), `acts`,
  and `sync: true` for steps that match the ground. An army side takes `acts` too. A ship with `burst` breaks into its pieces.
- `haze`: how thick the air of `style: "vivid"` is (default 1). 0.3 keeps a castle 100 blocks away readable.
- 60 fps: give the composition `fps={60}` and `outFps: 60`. Every key stays in 30 fps frames.

```json
"army": [{ "a": { "units": [{ "mob": "knight1", "armor": "knight", "weapon": "guard_sword", "offhand": "tower_shield" }],
                  "n": 150, "at": [0, -3], "facing": 0, "width": 46 },
           "b": { "units": [{ "mob": "piglin1", "armor": "horde", "weapon": "piglin_glaive" }],
                  "n": 170, "at": [0, 40], "facing": 180, "width": 50 },
           "charge": 0, "clock": 90, "win": 0.55, "seed": 4 }],
"anime": [{ "kind": "slash", "f": 14, "at": [0, 1.3, 12], "color": "#4fb4ff" }, { "kind": "hit", "f": 16, "at": [0, 1.3, 13] }]
```

`acts` also has `raiseBlade`: the weapon lifted overhead, point to the sky.

## Camera and look

Camera keys (`cam`) and a few shot fields give the fight its film language (`src/minecraft/direction.ts`, `McPost.tsx`):

```json
"K": { "grade": "cinematic", "bloom": 1.3, "vignette": 0.35,
       "timeScale": [[0, 1], [70, 1], [73, 0.3], [110, 0.3], [114, 1]],
       "cam": [{ "f": 0,  "pos": [-0.6, 1.9, -8.5], "look": [0, 1.1, 0.5], "fov": 40, "roll": -8 },
               { "f": 30, "pos": [-0.2, 1.6, -4.6], "look": [0, 1.1, 0.5], "fov": 44, "ease": "easeOut" },
               { "f": 31, "pos": [3.4, 1.85, -1.9], "look": [-0.8, 1.45, 0.5], "fov": 34, "focusMob": "hero", "ease": "instant" }] }
```

- `ease` on a key shapes the move into it: `easeInOut` (default `inOut`), `easeOut`, `easeIn`, `linear`, or
  `instant`, a hard jump on that key's frame (no smoothing across it, like `cut`).
- `roll`: a dutch angle in degrees; + turns the picture clockwise.
- `shake` [{f, amp, len}] shakes the camera. A `jumpSlash` landing, a `knockback` and a `parry` add their own jolt
  (the act's `shake`: [amp, len] or `false`).
- `style: "vivid"` (day, sunset, night and nether sets): an animated-film finish in one switch (`src/minecraft/Vivid.tsx`):
  coloured light and fog, a key and a rim on the figures, sharp shadows, a painted sky with sun shafts, soft
  backgrounds, and motion blur of the camera and of every arm, blade and body. Use it without `grade`; `sunAim` turns the sun,
  `faceLight` (default 1) lifts the key light on the figures when they stand against a bright gate or sun.
  `faceColor` tints that light: a cold blue keeps ice and snow white at sunset. `hour: "afterglow"` is a night with the last
  of the sunset low behind the trees, warm against cold. `hour: "dawn"` swaps the set's
  sky for a pale gold and rose first light.
- `timeScale`: slow motion, [frame, speed] keys in output frames. Everything else in the shot is keyed in story frames,
  so the camera, mobs, acts and effects slow down together.
- `focusMob` (a mob id, its head) or `focusPoint` (a world point): where the lens focuses. A shot that uses either one
  turns the depth of field on (`dof` = the blur strength, default 9). Shots without them stay sharp front to back.
- `grade`: `night` (the default), `cinematic` (teal shadows, warm highlights, more contrast and vignette), `day`, `none`.
  `bloom` scales the glow (0 = none), and `vignette` (0..1) overrides the grade's.

The gate follows the roll, the instant keys, the jolts and the slow motion. Its `CAM_SOLID` rule fails a camera inside a
block. The demo's `McCamera` (16:9) shows them all.

## The Nether

Six more mobs (`src/minecraft/mobs/models.ts`, motion in `mobs/nether.ts`):

- `piglin`, `piglin_brute`: the piglin model, with their weapon from `gear` (`golden_sword`, `golden_axe`, `crossbow`).
- `wither_skeleton`: the skeleton, 1.2 x as big.
- `blaze`: the head and twelve rods circling in three rings, drawn full bright.
- `ghast`: the 4.5 x cube with nine swaying tentacles. A `charge` act opens its eyes and mouth (the shooting face).
- `ender_dragon`: it flies. The wings beat, the legs trail back, five neck segments arc up to the head and twelve tail
  segments wave behind. A `roar` act opens the jaw, and `glide` holds the wings out. The eyes glow.
  A `perch` act stands it on the ground (`at` y = the floor): four legs, wings folded, neck up, tail along the ground. With
  it, `headDrop` brings the head down to someone small, `wings` spreads the wings high, and `block` closes them round what
  stands before it (`amt` 0..1: how far).

These mobs fly: key their height in the path (`at` y). The set check (`flyers` in `src/director/config/minecraft.json`)
does not ask for a floor under them.

Shot effects for a Nether scene:

```json
"portals": [{ "at": [-3, 1, 10], "w": 2, "h": 3, "swirl": 1 }],
"particles": [{ "kind": "embers", "f": 0, "len": 180, "at": [8.5, 0, 8], "area": [5, 0.2, 4] },
              { "kind": "ash", "f": 0, "len": 180, "at": [0, 3, 6], "area": [16, 8, 14] },
              { "kind": "portal", "f": 0, "len": 180, "at": [-2, 2.5, 10.5], "area": [2, 3, 0.3] },
              { "kind": "sparks", "f": 60, "at": [-0.6, 1.6, 1.4] },
              { "kind": "dust", "f": 140, "at": [0, 0, 3] }],
"shocks": [{ "f": 140, "at": [0, 0, 3], "radius": 6, "rings": "ground" }]
```

- `portals` with `swirl` (0..2): the portal texture twists around the opening's centre and glows.
- `particles`: `sparks` and `dust` are bursts on `f` (`n` particles); `embers`, `ash` and `portal` emit over `f`..`f+len`
  inside an `area` (`n` per second). `color`, `size` and `speed` change the look. All of them are seeded, so a frame
  always renders the same.
- `shocks` is the shockwave ring.

The demo's `McNether` (16:9) shows the six mobs, the portal and the particles.

## Sound, music and long-form

**Auto SFX.** `python scripts/mcsound/autocues.py <slug>` reads the keyed shots (`direction.json`) and writes
`audio/AUTO_CUES.md`. This is a `## Cues` table with one row per sound, each timed on its act. A slash combo gets a sweep on every strike
(and a hit where no parry meets it). A parry gets a shield clank and a ring. A jump slash gets the chop, a crit and a landing thud.
A knockback gets the hit, the mob's hurt voice and the fall when it lands. A bow gets a draw and a release. The ghast
`charge` and the dragon `roar` get their own sounds, and booms, shocks and bolts get explosions or thunder that dip the music. Portals hum. The
sounds are the game's recordings from your own install (`tools/mc_extract.py --sounds`, copied to `audio/mc_sfx/` with
`/` -> `_`), named the way `cues.py` reads them (`entity_player_attack_sweep*`). Rows whose sound you don't have are
left out and listed. `--map rules.json` changes the rules of any act kind. `cues.py` then places them together with
your hand-written plan:

```
python scripts/mcsound/cues.py <slug> --plan projects/<slug>/audio/SOUND_PLAN.md --plan projects/<slug>/audio/AUTO_CUES.md
```

In a slow-motion shot (`timeScale`), `cues.py` reads an event's frame (and its `+N`) as a story frame and puts the sound
where that moment plays.

**Music and mix.** `python scripts/mcsound/mix.py <slug> --music <your track> [--music <next>] [--loop]` mixes the
voice, the SFX stems and your music:

- The music sits `--music-lu` (-8) LU under the voice. With no voice it sits at `--music-lufs` (-22): use -17 for quiet, low music that phone speakers would lose.
- It ducks a further `--duck` (9) dB while the voice speaks: a sidechain on the voice's level, 70 ms attack and 450 ms release.
- It dips `--dip` (7) dB on every `dip` cue.
- Several files play as a playlist with crossfades, and `--loop` repeats it to the end.
- The whole mix is mastered to -14 LUFS with a true peak of -1 dBTP or less.

It writes `vo / sfx / music / mix_no_music / mix` (+ `mix_report.json`) to `out/<slug>/final/stems/`, where
`render_final.mjs` picks up `mix.wav`. It measures in blocks, so a 12-minute mix runs in about a minute. Bring
music you may use. Nothing here makes or downloads any.

**Long-form 16:9 (3-12 min).** Split the video into scenes of 30-60 s, render them, and join them:

1. `python scripts/mcshort/new_project.py <slug> --aspect 16:9`
2. `python scripts/mcshort/scenes.py <slug> --write`. This writes the scenes to project.json `sections`: whole shots,
   every scene 30-60 s when the shots allow, each near 45 s. Without `--write` it only reports. A scene is a section,
   so each one gets its own keying agent and its own storyboard gate.
3. Key, check and mix as for a short.
4. `node scripts/mcshort/render_final.mjs <slug> "<Title>" --scenes`. No render chunk crosses a scene, so each scene
   is rendered as its own part or parts. ffmpeg then joins the parts (concat, `-c copy`) and muxes `stems/mix.wav`.
   A re-run keeps the parts that are already done.

## How a short is built

| Piece | File | Made by |
|---|---|---|
| A set (the world) | `<set>.voxel.json`: palette + ops (`fill`, `hollow`, `walls`, `block`, `replace`), sky, mobs, props, named cameras | you / the `world` agent; schema in `src/director/schema/minecraft.ts` |
| Staged set | `public/mc-preview/<story>/<set>/world.json` + only the textures that set uses | `npm run mc -- mc-stage <set>.voxel.json --out public/mc-preview/<story>/<set>` |
| Timeline | `public/mc-preview/<story>/short/plan.json`: shots with frames and the set each one uses (30 fps) | your build script |
| Direction | `.../short/direction.json`: per shot camera keys, mob keys (`at`, `facing`), acts (`wave`, `talk`, `point`, `nod`, ... 70+ kinds), `emotion` keys (the face rig, below), `gear` keys (weapons and armor), effects | your build script / the keying agents |
| Voice | `.../short/voice.wav` | your VO (McShort needs one; the demo writes a silent one) |
| Composition | one `<Composition component={McShort} ...>` per story in `src/Root.tsx` | you |

`demo/build_demo.py` is a complete small example of all of the above. Start a new story by copying it.

### A full short: `projects/<slug>/` + mcshort

For a whole short, the `minecraft-story` skill keeps each story in `projects/<slug>/` (SCRIPT, SHOTLIST, STORYBOARD,
`sets/*.voxel.json`, `anim/`, `audio/vo.wav` + `audio/words.json`) and builds it with the shared library in
`scripts/mcshort`. Nothing is copied into a project. Each tool prints its own usage with `-h` or in its docstring.

| Step | Command |
|---|---|
| New project from SHOTLIST.md (project.json, sections, hooks, the Root.tsx lines to paste) | `python scripts/mcshort/new_project.py <slug>` |
| Shotlist timing check | `python scripts/mcshort/check_shotlist.py <slug>` |
| Sets: staged vs source, stale check | `python scripts/mccheck/sets.py <slug>` |
| Blocking from `anim/autokey.json` | `python scripts/mcshort/autokey.py <slug> [sids]` |
| Build one or more sections (+ the gate) | `python scripts/mcshort/build.py <slug> [2,3] [--base key-2]` |
| Key stills + contact sheet | `python scripts/mcshort/keys.py frames <slug> <base>`, `node scripts/mcshort/render_key.mjs <slug> <base>`, `python scripts/mcshort/keys.py sheet <slug> <base>` |
| Storyboard board | `python scripts/mcshort/keys.py board <slug>` then `boardsheet` |
| SFX rows from the keyed acts and events (`audio/AUTO_CUES.md`) | `python scripts/mcsound/autocues.py <slug>` |
| SFX from the `## Cues` table in `audio/SOUND_PLAN.md` | `python scripts/mcsound/cues.py <slug> --check`, then without `--check` |
| Mix: voice + SFX + your music (ducked), -14 LUFS, stems | `python scripts/mcsound/mix.py <slug> --music <file>` |
| Long-form: scenes of 30-60 s as sections | `python scripts/mcshort/scenes.py <slug> [--write]` |
| Final 2K 60 fps in shot-aligned chunks | `node scripts/mcshort/render_final.mjs <slug> "<Upload Title>" [--scenes]` |
| Field and act reference for keying agents | `python scripts/mcshort/catalog.py --out <file>` |

Sound sources are recorded files you supply in `projects/<slug>/audio/mc_sfx/` and `audio/sfx_raw/` (for game
sounds, `tools/mc_extract.py --sounds` from your own game). They are git-ignored like the textures.

Render scripts use Remotion's own browser unless `CHROME_PATH` / `REMOTION_CHROME` is set or Chrome is installed in the
usual place. `REMOTION_GL=swangle` renders without a GPU (slow). `REMOTION_TMP=<folder>` moves the ~300 MB bundle
copies to a roomier drive.

**Your own player skins:** put 64x64 skin PNGs in `mc-assets/custom/skins/wide/<name>.png` (or `slim/`). The player mob
then accepts `"variant": "<name>"`. They are kept outside the extracted manifest, so a re-extract keeps them.

Other tools:

- `npm run mc -- mc-validate <file|dir>`: check sets against your manifest (unknown blocks, mobs inside blocks, size).
- `npm run mc -- mc-preview <set>.voxel.json`: stage the set and render one still per named camera to `out/mc-preview/`.
- `python scripts/mc_fx_textures.py`: stage the shared effect textures (cracks, smoke, splashes, explosions, raid props).
  `demo/build_demo.py` runs it for you.
- `python scripts/mccheck/mcq.py gate <story>/short <shots> -v`: the staging gate. It checks the numbers for cameras inside
  blocks, floating feet, clipping, head cuts and the Shorts safe zone, with no render. Run it before every still.
  `mcq.py` also answers keying questions (`words`, `at`, `keys`, `acts`, `set`, `ground`). See `scripts/mccheck/README.md`.
- `python scripts/mccheck/check/plant_test.py`: the gate's own regression test (needs the demo built first).

With Claude Code, the [`minecraft-story`](../../skills/minecraft-story) skill's **jalur R** drives all of this: VO lock,
one-world shotlist, parallel build agents, per-section keying with the gate, review, sound, and the final 2K 60 fps render.
The [`cartoon-3d-short`](../../skills/cartoon-3d-short) skill's Minecraft mode uses the same engine.

## Game versions

Tested with 1.21.5 (a fresh extract) and 26.4 snapshots (the shorts on the channel). Block, mob and item names are
checked against *your* manifest, so a set that names a block your version doesn't have fails validation and tells you
which one. A few textures moved between versions; the stagers try the older names (`ALIASES` in
`src/director/minecraft/compile.ts` and `scripts/mc_fx_textures.py`). Add a line there if you find another.

## Folder map

```
src/minecraft/            the renderer: McShort (whole short), McPreview (one still), VoxelWorld, Actors, mobs/ (models,
                          rigs, 70+ acts), Fluids, Weather, effects, McPost (look: AO, bloom, grade, grain)
src/director/             voxel-set schema, validator and stager (mc.ts is the CLI)
src/videos/court|alfatih  post effects McPost uses (lens blur, grain, colour grade)
tools/mc_extract.py       texture + block model extractor (your jar -> mc-assets/manifest.json)
scripts/                  fx texture stager, mccheck (gate, queries, set check), mcshort (project build, keys, final
                          render, scenes), mcsound (auto cues, SFX from the cue table, mix), lib/bundle.mjs (bundle cleanup)
demo/                     build_demo.py + a small sky island set (cg-a-i0) the gate's plant test uses
```

## What is in here, legally

All code here is MIT (see the repo `LICENSE`). Mob shapes and acting are written in code: box sizes and joints, no image
data. `src/minecraft/redstoneModels.ts` inlines the box coordinates of three vanilla block models (piston, piston head,
repeater) as numbers. The game font (name tags, HUD text) is not included either: `tools/mc_extract.py` reads
`textures/font/ascii.png` from your jar into `mc-assets/font/ascii.json`, and `scripts/mc_fx_textures.py` stages it for
the renderer (`src/minecraft/mcFont.ts`). No PNG, sound, font or other game file is included. Minecraft is a trademark of Mojang Synergies AB, and
this project is not affiliated with Mojang or Microsoft.

## Bahasa Indonesia (ringkas)

Engine ini **tidak membawa tekstur Minecraft**. Ekstrak sendiri dari Minecraft Java milikmu:
`python -I tools/mc_extract.py --jar <file .jar versi game>`. Hasilnya `mc-assets/` dan `public/mc-preview/` hanya di PC-mu
(sudah masuk `.gitignore`), jangan di-commit atau dibagikan. Lalu jalankan `npm install`, `python demo/build_demo.py`,
dan `npx remotion render src/index.ts McDemo out/demo.mp4`. Kalau gambarnya hitam semua, kembalikan versi paket ke yang
tertulis di `package.json`.

Untuk satu short utuh, skill `minecraft-story` menyimpan cerita di `projects/<slug>/` dan membangunnya dengan
`scripts/mcshort` (build per section, still kunci, storyboard, render final 2K 60 fps, `scenes.py` untuk video panjang
16:9 dalam adegan 30-60 dtk + `render_final.mjs --scenes`) serta `scripts/mcsound` (`autocues.py`: SFX otomatis dari
aksi; `cues.py`: SFX dari tabel `## Cues`; `mix.py`: musik di-duck di bawah VO, -14 LUFS, stems). Skin pemain sendiri: `mc-assets/custom/skins/wide/<nama>.png`.
Pertarungan: `"power": 1` di `swordSlash` dan `parry` membuat pukulan seluruh badan, `stance` pose siap, `cheer` penonton
bersorak (illager juga bisa bertarung). `"hitstop": true` di shot membekukan gambar beberapa frame tiap kena pukul; `hit` di `swordSlash` membuat
lawan tersentak (kilat merah, wajah kesakitan); `scripts/mcshort/duel.py` menyusun duel dari daftar serangan (demo `McDuel`).
