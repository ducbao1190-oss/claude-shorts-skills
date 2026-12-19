"""Build the demo: a small village yard (a cottage, trees, a path, flowers), a player and a villager, two shots.
Proves the whole chain on your machine: your extracted textures -> mc-stage -> McShort.

  python demo/build_demo.py
  npx remotion still src/index.ts McDemo out/demo.png --frame=150
  npx remotion render src/index.ts McDemo out/demo.mp4
  npx remotion still src/index.ts McDemoWide out/demo-wide.png --frame=60     (16:9)

Writes (all git-ignored, they hold Mojang textures):
  public/mc-preview/demo/demo-yard/   the staged set (world.json + only the textures it uses)
  public/mc-preview/demo/cg-a-i0/     a small sky island (scripts/mccheck/check/plant_test.py uses it)
  public/mc-preview/demo/short/       plan.json + direction.json + a silent voice.wav (McShort needs one; swap in your VO)
  public/mc-preview/demo/demo-arena/  a small stone arena (16:9 tests): a player, a zombie, a skeleton, a vindicator
  public/mc-preview/demo/faces/       16:9 close-ups of the face rig, one emotion every 24 frames (McFaces)
  public/mc-preview/demo/short-wide/  the same yard framed for 16:9 (composition McDemoWide, 1920x1080): a two-shot,
                                      an over-the-shoulder, a name tag, a glow outline and a HUD counter
  public/mc-preview/_fx/              shared fx textures (scripts/mc_fx_textures.py)
Needs your manifest first:  python -I tools/mc_extract.py --jar <your Minecraft client .jar>
"""
import json
import random
import subprocess
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HERE = ROOT / "demo"
STAGE = ROOT / "public/mc-preview/demo"
SHORT = STAGE / "short"
WIDE = STAGE / "short-wide"
FPS = 30


def node_stage(voxel: Path, out: Path):
    r = subprocess.run(["node", "src/director/mc.ts", "mc-stage", str(voxel), "--out", str(out)], cwd=ROOT, capture_output=True, text=True)
    print(r.stdout.strip())
    if r.returncode:
        print(r.stderr.strip())
        raise SystemExit(f"mc-stage failed for {voxel.name}")


# ------------------------------------------------------------------ the set
def yard():
    pal = {"g": "grass_block", "d": "dirt", "p": "dirt_path", "c": "cobblestone", "w": "oak_planks", "l": "oak_log",
           "r": "spruce_planks", "gl": "glass", "a": "air", "lv": "oak_leaves", "sg": "short_grass", "po": "poppy",
           "da": "dandelion", "tn": "wall_torch[facing=north]",
           "sn": "spruce_stairs[facing=south,half=bottom,shape=straight]",
           "ss": "spruce_stairs[facing=north,half=bottom,shape=straight]"}
    ops = []
    fill = lambda a, b, k: ops.append({"op": "fill", "from": list(a), "to": list(b), "block": k})
    blk = lambda a, k: ops.append({"op": "block", "at": list(a), "block": k})
    # ground: grass on dirt, far enough out that the fog hides the edge
    fill((-40, -3, -40), (40, -2, 40), "d")
    fill((-40, -1, -40), (40, -1, 40), "g")
    # path from the camera side to the door (x -1..1)
    fill((-1, -1, -30), (1, -1, 3), "p")
    # cottage x -4..4, z 4..10: cobblestone base, plank walls, log corners
    fill((-4, -1, 4), (4, -1, 10), "w")
    ops.append({"op": "walls", "from": [-4, 0, 4], "to": [4, 0, 10], "block": "c"})
    ops.append({"op": "walls", "from": [-4, 1, 4], "to": [4, 3, 10], "block": "w"})
    for x in (-4, 4):
        for z in (4, 10):
            fill((x, 0, z), (x, 3, z), "l")
    # door opening, windows, torch by the door
    fill((0, 0, 4), (0, 1, 4), "a")
    for x in (-2, 2):
        fill((x, 1, 4), (x, 2, 4), "gl")
    for z in (6, 8):
        blk((-4, 2, z), "gl")
        blk((4, 2, z), "gl")
    blk((-1, 2, 3), "tn")
    # gable ends, then the stair roof (ridge along x)
    for k, (z0, z1) in enumerate([(4, 10), (5, 9), (6, 8), (7, 7)]):
        for x in (-4, 4):
            fill((x, 4 + k, z0), (x, 4 + k, z1), "w")
    for k in range(4):
        fill((-5, 4 + k, 3 + k), (5, 4 + k, 3 + k), "sn")
        fill((-5, 4 + k, 11 - k), (5, 4 + k, 11 - k), "ss")
    fill((-5, 8, 7), (5, 8, 7), "r")
    # trees: leaves first, the trunk wins where they overlap
    trees = [(-10, 9), (9, 13), (-15, -4), (14, -9), (-7, 20), (18, 6)]
    for x, z in trees:
        fill((x - 2, 3, z - 2), (x + 2, 4, z + 2), "lv")
        fill((x - 1, 5, z - 1), (x + 1, 6, z + 1), "lv")
        fill((x, 0, z), (x, 4, z), "l")
    # flowers and grass tufts, kept off the path, the house, the trees and where the actors stand
    rng = random.Random(7)
    keep_out = lambda x, z: (-2 <= x <= 2) or (-5 <= x <= 5 and 3 <= z <= 11) or any(abs(x - tx) <= 1 and abs(z - tz) <= 1 for tx, tz in trees) or (1 <= x <= 5 and -4 <= z <= 2)
    for _ in range(260):
        x, z = rng.randint(-26, 26), rng.randint(-26, 26)
        if not keep_out(x, z):
            blk((x, 0, z), rng.choice(["sg", "sg", "sg", "po", "da"]))
    return {
        "schemaVersion": "1.0.0", "kind": "VoxelSet", "id": "demo-yard", "theme": "village", "mcVersion": "any",
        "palette": pal, "ops": ops, "sky": {"preset": "day", "fogNear": 28, "fogFar": 75},
        "mobs": [
            {"id": "hero", "mob": "player", "variant": "wide/steve", "at": [0.5, 0, -6.5], "facing": 0, "action": "idle"},
            {"id": "vil", "mob": "villager", "at": [3.5, 0, -1.5], "facing": 180, "action": "idle"},
        ],
        "props": [], "characters": [],
        "cameras": [
            {"id": "wide", "position": [8.0, 2.6, -15.0], "lookAt": [0.0, 2.4, 5.0], "fov": 50},
            {"id": "close", "position": [-3.45, 1.62, -9.36], "lookAt": [2.0, 0.8, -2.2], "fov": 36},
        ],
    }


# ------------------------------------------------------------------ the short
def yaw(dx, dz):  # Minecraft yaw that looks along (dx, dz)
    import math
    return round(math.degrees(math.atan2(-dx, dz)), 1)


def short():
    A, B, END = 0, 105, 210
    to_vil = yaw(3.5 - 0.5, -1.5 + 3.5)
    to_hero = yaw(0.5 - 3.5, -3.5 + 1.5)
    shots = {
        "A": {  # wide: the hero walks up the path, the villager waves
            "cam": [{"f": 0, "pos": [3.0, 2.6, -21.0], "look": [0.9, 1.8, -3.0], "fov": 50},
                    {"f": B - A, "pos": [3.2, 2.0, -13.0], "look": [1.6, 1.3, -2.0], "fov": 48}],
            "mobs": {"hero": [{"f": 0, "at": [0.5, 0, -9.5], "facing": 0},
                              {"f": 85, "at": [0.5, 0, -3.5], "facing": 0},
                              {"f": 100, "at": [0.5, 0, -3.5], "facing": to_vil}],
                     "vil": [{"f": 0, "at": [3.5, 0, -1.5], "facing": 200}, {"f": 60, "at": [3.5, 0, -1.5], "facing": to_hero}]},
            "acts": {"vil": [{"f": 62, "kind": "wave", "len": 16}]},
        },
        "B": {  # over the shoulder: they talk; the hero points at the cottage
            "cam": [{"f": 0, "pos": [-3.45, 1.62, -9.36], "look": [2.0, 0.8, -2.2], "fov": 36},
                    {"f": END - B, "pos": [-3.2, 1.62, -9.0], "look": [2.0, 0.8, -2.2], "fov": 36}],
            "mobs": {"hero": [{"f": 0, "at": [0.5, 0, -3.5], "facing": to_vil}],
                     "vil": [{"f": 0, "at": [3.5, 0, -1.5], "facing": to_hero}]},
            "acts": {"vil": [{"f": 4, "kind": "talk", "len": 30}, {"f": 78, "kind": "nod"}],
                     "hero": [{"f": 36, "kind": "doubleTake", "len": 6}, {"f": 50, "kind": "point", "target": [0.5, 2.0, 6.0], "len": 14}]},
        },
    }
    write_short(SHORT, shots, {"A": (A, B), "B": (B, END)}, END, "9:16")


def arena():
    """a 21x21 stone-brick floor with a low wall, torches, a grass margin: the 16:9 test set for faces and combat"""
    pal = {"g": "grass_block", "d": "dirt", "sb": "stone_bricks", "c": "cobblestone", "t": "torch", "l": "oak_log"}
    ops = [{"op": "fill", "from": [-30, -3, -30], "to": [30, -2, 30], "block": "d"},
           {"op": "fill", "from": [-30, -1, -30], "to": [30, -1, 30], "block": "g"},
           {"op": "fill", "from": [-10, -1, -10], "to": [10, -1, 10], "block": "sb"},
           {"op": "walls", "from": [-11, 0, -11], "to": [11, 0, 11], "block": "c"}]
    for x, z in ((-11, -11), (11, -11), (-11, 11), (11, 11)):
        ops.append({"op": "fill", "from": [x, 0, z], "to": [x, 2, z], "block": "l"})
        ops.append({"op": "block", "at": [x, 3, z], "block": "t"})
    return {
        "schemaVersion": "1.0.0", "kind": "VoxelSet", "id": "demo-arena", "theme": "village", "mcVersion": "any",
        "palette": pal, "ops": ops, "sky": {"preset": "day", "fogNear": 30, "fogFar": 80},
        "mobs": [
            {"id": "hero", "mob": "player", "variant": "wide/steve", "at": [-1.5, 0, 0.5], "facing": -90, "action": "idle"},
            {"id": "zom", "mob": "zombie", "at": [2.5, 0, 0.5], "facing": 90, "action": "idle"},
            {"id": "skel", "mob": "skeleton", "at": [2.5, 0, 4.5], "facing": 120, "action": "idle", "gear": {"heldItem": "bow"}},
            {"id": "vind", "mob": "vindicator", "at": [-2.5, 0, 4.5], "facing": -120, "action": "idle"},
        ],
        "props": [], "characters": [],
        "cameras": [{"id": "wide", "position": [0.5, 3.0, -9.0], "lookAt": [0.5, 1.0, 2.0], "fov": 40}],
    }


def nether():
    """a netherrack plaza (16:9 Nether test): a nether-brick wall with glowstone, a lava pool, an obsidian portal frame,
    a piglin, a piglin brute, a wither skeleton, a blaze, a ghast and the ender dragon"""
    pal = {"n": "netherrack", "nb": "nether_bricks", "o": "obsidian", "gs": "glowstone", "lv": "lava", "ss": "soul_sand", "m": "magma_block"}
    ops = [{"op": "fill", "from": [-40, -4, -40], "to": [40, -2, 40], "block": "n"},
           {"op": "fill", "from": [-40, -1, -40], "to": [40, -1, 40], "block": "n"},
           {"op": "fill", "from": [-6, -1, -4], "to": [-3, -1, -1], "block": "ss"},
           {"op": "fill", "from": [6, -1, 6], "to": [11, -1, 10], "block": "lv"},
           {"op": "fill", "from": [5, -1, 5], "to": [5, -1, 11], "block": "m"},
           {"op": "fill", "from": [-14, 0, 14], "to": [14, 3, 14], "block": "nb"},
           # the portal frame: 4 wide, 5 high, an opening of 2 x 3 at x -3..-2, y 1..3, z 10
           {"op": "fill", "from": [-4, 0, 10], "to": [-1, 0, 10], "block": "o"},
           {"op": "fill", "from": [-4, 4, 10], "to": [-1, 4, 10], "block": "o"},
           {"op": "fill", "from": [-4, 1, 10], "to": [-4, 3, 10], "block": "o"},
           {"op": "fill", "from": [-1, 1, 10], "to": [-1, 3, 10], "block": "o"}]
    for x in (-12, -6, 6, 12):
        ops.append({"op": "block", "at": [x, 4, 14], "block": "gs"})
    return {
        "schemaVersion": "1.0.0", "kind": "VoxelSet", "id": "demo-nether", "theme": "village", "mcVersion": "any",
        "palette": pal, "ops": ops, "sky": {"preset": "nether", "fogNear": 30, "fogFar": 90},
        "mobs": [
            {"id": "pig", "mob": "piglin", "at": [-2.5, 0, 1.0], "facing": 160, "action": "idle", "gear": {"heldItem": "golden_sword"}},
            {"id": "brute", "mob": "piglin_brute", "at": [-0.4, 0, 2.2], "facing": 180, "action": "idle", "gear": {"heldItem": "golden_axe"}},
            {"id": "wsk", "mob": "wither_skeleton", "at": [1.9, 0, 1.4], "facing": 200, "action": "idle", "gear": {"heldItem": "stone_sword"}},
            {"id": "blaze", "mob": "blaze", "at": [4.6, 1.2, 3.0], "facing": 160, "action": "idle"},
            {"id": "ghast", "mob": "ghast", "at": [-9.0, 7.0, 16.0], "facing": 160, "action": "idle"},
            {"id": "dragon", "mob": "ender_dragon", "at": [-30.0, 16.0, 34.0], "facing": -90, "action": "idle"},
        ],
        "props": [], "characters": [],
        "cameras": [{"id": "wide", "position": [0.0, 3.2, -9.0], "lookAt": [0.0, 2.5, 4.0], "fov": 50}],
    }


def short_nether():
    """16:9 Nether: the plaza from the front, the blaze's rods circling, the ghast opening its mouth, the dragon
    flying across the sky behind the wall, the portal swirling"""
    END = 180
    shots = {"N": {
        "cam": [{"f": 0, "pos": [0.0, 3.0, -8.6], "look": [0.0, 2.8, 4.0], "fov": 52},
                {"f": END, "pos": [0.8, 3.1, -8.0], "look": [0.2, 2.8, 4.0], "fov": 52}],
        "mobs": {"blaze": [{"f": 0, "at": [4.6, 1.2, 3.0], "facing": 160}, {"f": 90, "at": [4.6, 1.6, 3.0], "facing": 170},
                           {"f": END, "at": [4.6, 1.2, 3.0], "facing": 160}],
                 "ghast": [{"f": 0, "at": [-9.0, 7.0, 16.0], "facing": 160}, {"f": END, "at": [-8.0, 7.6, 16.0], "facing": 150}],
                 "dragon": [{"f": 0, "at": [-34.0, 15.0, 36.0], "facing": -90}, {"f": END, "at": [30.0, 17.0, 32.0], "facing": -95, "ease": "linear"}]},
        "acts": {"ghast": [{"f": 100, "kind": "charge", "len": 24}], "dragon": [{"f": 120, "kind": "roar", "len": 30}],
                 "brute": [{"f": 40, "kind": "swordUp", "len": 30}]},
        "portals": [{"at": [-3, 1, 10], "w": 2, "h": 3, "swirl": 1}],
        "particles": [{"kind": "embers", "f": -60, "len": 260, "at": [8.5, 0, 8.0], "area": [5, 0.2, 4]},
                      {"kind": "embers", "f": -60, "len": 260, "at": [4.6, 1.4, 3.0], "area": [0.8, 1.2, 0.8], "n": 8},
                      {"kind": "ash", "f": -150, "len": 340, "at": [0, 3, 6], "area": [16, 8, 14]},
                      {"kind": "portal", "f": -40, "len": 240, "at": [-2.0, 2.5, 10.5], "area": [2, 3, 0.3]},
                      {"kind": "sparks", "f": 60, "at": [-0.6, 1.6, 1.4]},
                      {"kind": "dust", "f": 140, "at": [0.0, 0.0, 3.0], "n": 20}],
        "shocks": [{"f": 140, "at": [0.0, 0.0, 3.0], "radius": 6, "rings": "ground"}],
    }}
    write_short(STAGE / "nether", shots, {"N": (0, END)}, END, "16:9", env="demo-nether")


def short_faces():
    """16:9 face close-ups: the hero and the zombie side by side facing the lens, the six emotions in turn (24 f each,
    a 5 f blend), pupils darting on the last beat"""
    emos = ["neutral", "angry", "determined", "shocked", "pain", "smirk"]
    END = 24 * len(emos) + 24
    keys = [{"f": 24 * i, "emotion": e} for i, e in enumerate(emos)] + [{"f": 24 * len(emos), "emotion": "determined", "pupils": [-1, 0]},
                                                                          {"f": 24 * len(emos) + 12, "emotion": "determined", "pupils": [1, 0], "len": 3}]
    shots = {"F": {
        "cam": [{"f": 0, "pos": [0.55, 1.62, -2.6], "look": [0.55, 1.55, 0.5], "fov": 34}],
        "mobs": {"hero": [{"f": 0, "at": [-0.3, 0, 0.5], "facing": 180, "look": [0.55, 1.62, -2.6]}],
                 "zom": [{"f": 0, "at": [1.4, 0, 0.5], "facing": 180, "look": [0.55, 1.62, -2.6]}]},
        "emotion": {"hero": keys, "zom": keys},
    }}
    write_short(STAGE / "faces", shots, {"F": (0, END)}, END, "16:9", env="demo-arena")


def short_gear():
    """16:9 gear: the hero (diamond sword, shield, diamond armor) squares up to a zombie (iron sword, gold helmet and
    chestplate); the shield comes up, the glint sweeps, the hero swaps to a glowing netherite sword; the skeleton
    behind draws its bow (its bow comes from the voxel.json default)"""
    END = 150
    shots = {"G": {
        "cam": [{"f": 0, "pos": [0.0, 1.7, -4.4], "look": [0.4, 1.1, 1.6], "fov": 44},
                {"f": END, "pos": [0.4, 1.65, -4.0], "look": [0.4, 1.1, 1.6], "fov": 42}],
        "mobs": {"hero": [{"f": 0, "at": [-0.6, 0, 0.5], "facing": -90}],
                 "zom": [{"f": 0, "at": [1.6, 0, 0.5], "facing": 90}],
                 "skel": [{"f": 0, "at": [3.6, 0, 3.6], "facing": 150}],
                 "vind": [{"f": 0, "at": [-2.6, 0, 3.5], "facing": -140}]},
        "gear": {"hero": [{"f": 0, "heldItem": "diamond_sword", "offhandItem": "shield", "armor": "diamond"},
                          {"f": 40, "enchantGlint": ["held", "armor"]},
                          {"f": 100, "heldItem": "netherite_sword", "emissive": {"held": 1.2}, "enchantGlint": ["held"]}],
                 "zom": [{"f": 0, "heldItem": "iron_sword", "armor": {"tier": "gold", "pieces": ["helmet", "chest"]}}],
                 "skel": [{"f": 60, "bowPull": 1}, {"f": 70, "bowPull": 2}, {"f": 80, "bowPull": 3}],
                 "vind": [{"f": 0, "heldItem": "golden_axe"}]},
        "acts": {"hero": [{"f": 60, "kind": "block", "len": 25}]},
    }}
    write_short(STAGE / "gear", shots, {"G": (0, END)}, END, "16:9", env="demo-arena")


def short_combat():
    """16:9 combat: the hero draws a diamond sword, a three-hit combo on the zombie (the zombie parries the last),
    a jump slash knocks the zombie down, the skeleton's arrow makes the hero roll aside, then the hero sprints off"""
    END = 215
    to_hero = yaw(-0.8 - 2.2, 0.5 - 2.6)
    shots = {"C": {
        "cam": [{"f": 0, "pos": [0.0, 1.45, -5.2], "look": [0.2, 1.0, 0.8], "fov": 46},
                {"f": END, "pos": [0.4, 1.5, -5.6], "look": [0.2, 1.0, 0.8], "fov": 46}],
        "mobs": {"hero": [{"f": 0, "at": [-0.8, 0, 0.5], "facing": -90}, {"f": 178, "at": [-0.8, 0, 0.5], "facing": -90},
                          {"f": 186, "at": [-0.8, 0, 0.5], "facing": 0},
                          {"f": END, "at": [-0.8, 0, 6.5], "facing": 0, "gait": "run"}],
                 "zom": [{"f": 0, "at": [0.8, 0, 0.5], "facing": 90}],
                 "skel": [{"f": 0, "at": [2.2, 0, 2.6], "facing": to_hero}],
                 "vind": [{"f": 0, "at": [-6.0, 0, 6.0], "facing": 0}]},
        "gear": {"hero": [{"f": 0, "heldItem": "diamond_sword", "armor": "iron", "enchantGlint": ["held"]}],
                 "zom": [{"f": 0, "heldItem": "iron_sword"}]},
        "acts": {
            "hero": [{"f": 12, "kind": "swordDraw", "len": 14},
                     {"f": 40, "kind": "swordSlash", "n": 3, "every": 10, "target": [0.8, 1.4, 0.5]},
                     {"f": 105, "kind": "jumpSlash", "len": 14, "height": 1.0},
                     {"f": 158, "kind": "dodgeRoll", "way": "right", "dist": 1.5, "len": 14},
                     {"f": 186, "kind": "sprint", "len": 40}],
            "zom": [{"f": 60, "kind": "parry", "len": 6},
                    {"f": 106, "kind": "knockback", "target": [-0.8, 0, 0.5], "dist": 1.4}],
            "skel": [{"f": 150, "kind": "bowShoot", "target": [-0.8, 1.3, 0.5], "ein": 16}],
        },
    }}
    write_short(STAGE / "combat", shots, {"C": (0, END)}, END, "16:9", env="demo-arena")


def short_duel():
    """16:9 impact: a five-exchange duel from scripts/mcshort/duel.py with `hitstop` on (every contact freezes the
    picture a few frames, the frame jolts and flashes), the wind-up / lunge / follow-through slashes and the hit
    reactions (flinch, red flash, pain face, crit stars)"""
    sys.path.insert(0, str(ROOT / "scripts" / "mcshort"))
    from duel import duel
    d = duel({"hero": (-1.2, 0.5), "zom": (0.8, 0.5)}, [
        "hero slash2 zom hit",
        "zom slash hero parry",
        "zom overhead hero dodge",
        "hero jump zom stagger",
        "hero slash3 zom knock",
    ], f0=8)
    END = d["end"] + d["freeze"] + 4                    # the hit-stop freezes push the story late
    shots = {"D": {
        "hitstop": True, "grade": "cinematic",
        "cam": [{"f": 0, "pos": [0.0, 1.55, -4.6], "look": [0.2, 1.05, 0.6], "fov": 46},
                {"f": END, "pos": [0.9, 1.5, -4.9], "look": [0.9, 1.0, 0.6], "fov": 46}],
        "mobs": {**d["mobs"], "skel": [{"f": 0, "at": [6.0, 0, 8.0], "facing": 180}],
                 "vind": [{"f": 0, "at": [-6.0, 0, 8.0], "facing": 180}]},
        "gear": {"hero": [{"f": 0, "heldItem": "diamond_sword", "armor": "iron"}],
                 "zom": [{"f": 0, "heldItem": "iron_sword"}]},
        "acts": d["acts"],
    }}
    write_short(STAGE / "duel", shots, {"D": (0, END)}, END, "16:9", env="demo-arena")
    return END


def short_camera():
    """16:9 camera language on a duel: an eased push-in out of a dutch angle, an instant cut to an over-the-shoulder
    with the lens focused on the hero (depth of field), an instant cut to a low tilted angle, a slow-motion jump slash
    with the auto jolt on the landing, an ease-out pull back; cinematic grade, stronger bloom"""
    END = 160                                                   # output frames; the story runs to ~131 (slow motion)
    shots = {"K": {
        "grade": "cinematic", "bloom": 1.3,
        "timeScale": [[0, 1], [70, 1], [73, 0.3], [110, 0.3], [114, 1]],
        "cam": [{"f": 0, "pos": [-0.6, 1.9, -8.5], "look": [0.0, 1.1, 0.5], "fov": 40, "roll": -8},
                {"f": 30, "pos": [-0.2, 1.6, -4.6], "look": [0.0, 1.1, 0.5], "fov": 44, "roll": 0, "ease": "easeOut"},
                {"f": 31, "pos": [3.4, 1.85, -1.9], "look": [-0.8, 1.45, 0.5], "fov": 34, "focusMob": "hero", "ease": "instant"},
                {"f": 62, "pos": [3.1, 1.85, -2.1], "look": [-0.8, 1.45, 0.5], "fov": 32, "focusMob": "hero", "ease": "linear"},
                {"f": 63, "pos": [0.2, 0.45, -3.0], "look": [0.2, 1.5, 0.6], "fov": 52, "roll": 9, "focusMob": "zom", "ease": "instant"},
                {"f": 90, "pos": [0.2, 0.5, -3.3], "look": [0.4, 1.3, 0.6], "fov": 50, "roll": 6, "focusMob": "zom", "ease": "linear"},
                {"f": 128, "pos": [0.0, 1.5, -6.0], "look": [0.6, 0.9, 0.6], "fov": 44, "roll": 0, "focusMob": "zom", "ease": "easeInOut"}],
        "mobs": {"hero": [{"f": 0, "at": [-0.8, 0, 0.5], "facing": -90}],
                 "zom": [{"f": 0, "at": [0.8, 0, 0.5], "facing": 90}]},
        "gear": {"hero": [{"f": 0, "heldItem": "netherite_sword", "armor": "diamond", "enchantGlint": ["held"], "emissive": {"held": 0.6}}],
                 "zom": [{"f": 0, "heldItem": "iron_sword", "armor": "chainmail"}]},
        "emotion": {"hero": [{"f": 0, "emotion": "determined"}], "zom": [{"f": 0, "emotion": "angry"}, {"f": 86, "emotion": "pain", "len": 2}]},
        "acts": {
            "hero": [{"f": 14, "kind": "swordDraw", "len": 14},
                     {"f": 40, "kind": "swordSlash", "n": 2, "every": 10, "target": [0.8, 1.4, 0.5]},
                     {"f": 84, "kind": "jumpSlash", "len": 14, "height": 1.1}],
            "zom": [{"f": 50, "kind": "parry", "len": 6},
                    {"f": 85, "kind": "knockback", "target": [-0.8, 0, 0.5], "dist": 1.4}],
        },
    }}
    write_short(STAGE / "camera", shots, {"K": (0, END)}, END, "16:9", env="demo-arena")


def write_short(out: Path, shots: dict, cuts: dict, end: int, aspect: str, env: str = "demo-yard"):
    plan_shots = []
    for sid, (s, e) in cuts.items():
        plan_shots.append({"shotId": sid, "take": None, "startSec": s / FPS, "endSec": e / FPS, "startFrame": s, "endFrame": e,
                           "environmentId": env, "charactersPresent": [], "narrationText": "",
                           "cameraDirectives": [{"id": f"c{sid}", "startFrame": s, "endFrame": e, "action": "camera.hold", "anchor": None, "params": {}, "sourceRefs": []}],
                           "animationEvents": [], "continuityState": [], "skipped": []})
    plan = {"schemaVersion": "1.0.0", "kind": "AnimationPlan", "script": {"file": "", "sha256": ""}, "fps": FPS, "aspect": aspect,
            "generatedBy": {"backend": "skill", "model": "demo"}, "shots": plan_shots}
    out.mkdir(parents=True, exist_ok=True)
    (out / "plan.json").write_text(json.dumps(plan, indent=1), encoding="utf-8")
    (out / "direction.json").write_text(json.dumps({"shots": shots}, indent=1), encoding="utf-8")
    with wave.open(str(out / "voice.wav"), "wb") as w:  # silent stand-in for the voice-over
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000)
        w.writeframes(b"\0\0" * int(48000 * end / FPS))
    print(f"wrote {out.relative_to(ROOT).as_posix()}/ plan.json, direction.json, voice.wav ({end} frames, {aspect})")


def short_wide():
    """16:9: a side-on two-shot with both actors well inside the frame, then an over-the-shoulder; the name tag,
    the glow outline and the HUD counter check that px sizes and % positions follow the landscape picture"""
    A, B, END = 0, 105, 210
    to_vil = yaw(3.5 - 0.5, -1.5 + 3.5)
    to_hero = yaw(0.5 - 3.5, -3.5 + 1.5)
    shots = {
        "A": {  # two-shot from the side: the hero walks in from the left, the villager waits on the right
            "cam": [{"f": 0, "pos": [-7.5, 1.7, -6.5], "look": [2.0, 1.0, -4.2], "fov": 38},
                    {"f": B - A, "pos": [-6.8, 1.6, -4.4], "look": [2.0, 1.0, -2.6], "fov": 34}],
            "mobs": {"hero": [{"f": 0, "at": [0.5, 0, -8.5], "facing": 0},
                              {"f": 70, "at": [0.5, 0, -3.5], "facing": 0},
                              {"f": 86, "at": [0.5, 0, -3.5], "facing": to_vil}],
                     "vil": [{"f": 0, "at": [3.5, 0, -1.5], "facing": to_hero}]},
            "acts": {"vil": [{"f": 0, "kind": "tag", "text": "Villager", "len": 999}, {"f": 72, "kind": "wave", "len": 16}],
                     "hero": [{"f": 30, "kind": "glowing", "len": 50}]},
            "hud": [{"label": "DISTANCE", "keys": [[0, 5], [70, 0]], "unit": "M", "x": 4, "y": 6}],
        },
        "B": {  # over the hero's shoulder onto the villager
            "cam": [{"f": 0, "pos": [-1.6, 1.75, -6.6], "look": [3.2, 1.2, -1.6], "fov": 30},
                    {"f": END - B, "pos": [-1.4, 1.75, -6.3], "look": [3.2, 1.2, -1.6], "fov": 30}],
            "mobs": {"hero": [{"f": 0, "at": [0.5, 0, -3.5], "facing": to_vil}],
                     "vil": [{"f": 0, "at": [3.5, 0, -1.5], "facing": to_hero}]},
            "acts": {"vil": [{"f": 4, "kind": "talk", "len": 30}, {"f": 78, "kind": "nod"}],
                     "hero": [{"f": 50, "kind": "point", "target": [0.5, 2.0, 6.0], "len": 14}]},
        },
    }
    write_short(WIDE, shots, {"A": (A, B), "B": (B, END)}, END, "16:9")


def main():
    r = subprocess.run([sys.executable, "scripts/mc_fx_textures.py"], cwd=ROOT)
    if r.returncode:
        raise SystemExit("mc_fx_textures.py failed (is the manifest there? see the README)")
    work = ROOT / "out/demo-sets"
    work.mkdir(parents=True, exist_ok=True)
    y = work / "demo-yard.voxel.json"
    y.write_text(json.dumps(yard(), indent=1), encoding="utf-8")
    node_stage(y, STAGE / "demo-yard")
    island = json.loads((HERE / "sets/cg-a-i0.voxel.json").read_text(encoding="utf-8"))
    i = work / "cg-a-i0.voxel.json"
    i.write_text(json.dumps(island, indent=1), encoding="utf-8")
    node_stage(i, STAGE / "cg-a-i0")
    a = work / "demo-arena.voxel.json"
    a.write_text(json.dumps(arena(), indent=1), encoding="utf-8")
    node_stage(a, STAGE / "demo-arena")
    nt = work / "demo-nether.voxel.json"
    nt.write_text(json.dumps(nether(), indent=1), encoding="utf-8")
    node_stage(nt, STAGE / "demo-nether")
    short()
    short_wide()
    short_faces()
    short_gear()
    short_combat()
    short_duel()
    short_camera()
    short_nether()


if __name__ == "__main__":
    main()
