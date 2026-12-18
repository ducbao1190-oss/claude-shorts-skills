"""Write a PLACEHOLDER "client jar" folder: flat-colour textures, simple block models, a few mob skins and items, all
drawn by this script (no Mojang file is read or copied). Feed it to tools/mc_extract.py to get a manifest without the
game, for tests, CI and machines without Minecraft:

  python -I tools/mc_placeholder_jar.py                      writes .cache/placeholder-jar/ (git-ignored)
  python -I tools/mc_extract.py --jar .cache/placeholder-jar --version placeholder

The picture is only for checking shapes, motion, framing and layout: every block is one tinted colour with a little
noise, every skin is coloured by body part (face, hair, shirt, sleeves, trousers, shoes) so wrong UVs show at once.
Re-run tools/mc_extract.py on your own jar for the real look.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from pathlib import Path

NS = "assets/minecraft/"

# blocks: id -> (shape, colour); shape: cube | column (log) | grass | cross | stairs | slab | torch | pane | portal
BLOCKS: dict[str, tuple[str, str]] = {
    "stone": ("cube", "#7d7d7d"), "cobblestone": ("cube", "#6f6f6f"), "stone_bricks": ("cube", "#7a7a7a"),
    "mossy_cobblestone": ("cube", "#5f7050"), "smooth_stone": ("cube", "#9e9e9e"), "deepslate": ("cube", "#4a4a50"),
    "dirt": ("cube", "#86603e"), "dirt_path": ("cube", "#9a7f48"), "grass_block": ("grass", "#6aa84f"),
    "sand": ("cube", "#dbd3a0"), "gravel": ("cube", "#857f7c"), "clay": ("cube", "#a0a6b4"),
    "oak_planks": ("cube", "#a2834f"), "spruce_planks": ("cube", "#73552f"), "dark_oak_planks": ("cube", "#432b14"),
    "oak_log": ("column", "#6b5130"), "spruce_log": ("column", "#3b2a16"), "oak_leaves": ("leaves", "#4f8a2f"),
    "glass": ("glass", "#c8e6f0"), "ice": ("cube", "#8fb5f7"), "snow_block": ("cube", "#f0f8f8"),
    "white_wool": ("cube", "#e9ecec"), "red_wool": ("cube", "#a02722"), "iron_block": ("cube", "#d8d8d8"),
    "gold_block": ("cube", "#f5d23a"), "diamond_block": ("cube", "#62ece0"), "obsidian": ("cube", "#14101e"),
    "crying_obsidian": ("cube", "#2a0a4a"), "netherrack": ("cube", "#6f3534"), "nether_bricks": ("cube", "#2c1519"),
    "red_nether_bricks": ("cube", "#45070a"), "blackstone": ("cube", "#2a2429"), "polished_blackstone_bricks": ("cube", "#302a30"),
    "gilded_blackstone": ("cube", "#3a2e20"), "basalt": ("column", "#4c4b50"), "soul_sand": ("cube", "#513e32"),
    "soul_soil": ("cube", "#4b3a2f"), "magma_block": ("cube", "#8e3f1a"), "glowstone": ("cube", "#ab8654"),
    "shroomlight": ("cube", "#f19a45"), "crimson_nylium": ("cube", "#821d1d"), "warped_nylium": ("cube", "#2b7265"),
    "crimson_planks": ("cube", "#653047"), "end_stone": ("cube", "#dbdea0"), "purpur_block": ("cube", "#a97da9"),
    "bedrock": ("cube", "#555555"), "tnt": ("cube", "#c0392b"), "bookshelf": ("cube", "#7a5a32"),
    "short_grass": ("cross", "#5f9e3a"), "poppy": ("cross", "#c0281e"), "dandelion": ("cross", "#f0d020"),
    "fire": ("cross", "#ff8a1e"), "soul_fire": ("cross", "#4ad8e0"),
    "torch": ("torch", "#ffd25a"), "wall_torch": ("torch", "#ffd25a"), "lantern": ("torch", "#ffb84a"),
    "spruce_stairs": ("stairs", "#73552f"), "oak_stairs": ("stairs", "#a2834f"), "stone_brick_stairs": ("stairs", "#7a7a7a"),
    "nether_brick_stairs": ("stairs", "#2c1519"), "stone_slab": ("slab", "#9e9e9e"), "oak_slab": ("slab", "#a2834f"),
    "nether_portal": ("portal", "#7a2cd8"), "water": ("fluid", "#3f76e4"), "lava": ("fluid", "#e8661a"),
    "redstone_torch": ("torch", "#e03020"), "lever": ("torch", "#7a6a50"), "rail": ("slab", "#8a7a6a"),
    "powered_rail": ("slab", "#c8a040"), "lightning_rod": ("torch", "#c07040"), "beacon": ("glass", "#80f0f0"),
    "item_frame": ("slab", "#8a6040"), "carved_pumpkin": ("cube", "#d07a18"), "jack_o_lantern": ("cube", "#e8a020"),
    "pumpkin": ("cube", "#d07a18"), "moss_block": ("cube", "#5a7a2e"), "snow": ("slab", "#f0f8f8"),
    "powder_snow": ("cube", "#f4fafa"), "suspicious_sand": ("cube", "#d8cc98"), "piston": ("cube", "#9a8a6a"),
    "repeater": ("slab", "#9e9e9e"), "redstone_wire": ("slab", "#a01010"),
}
# extra block textures some fx look up by name (scripts/mc_fx_textures.py)
EXTRA_BLOCK_TEX = {
    "fire_0": "#ff8a1e", "fire_1": "#ffb01e", "lava_still": "#e8661a", "lava_flow": "#d85010", "water_still": "#3f76e4",
    "water_flow": "#3a6ad8", "piston_side": "#9a8a6a", "piston_top": "#b09060", "piston_bottom": "#7a7a7a",
    "piston_inner": "#6a6a6a", "redstone_dust_dot": "#ffffff", "redstone_dust_line0": "#ffffff", "redstone_dust_line1": "#ffffff",
    "repeater_on": "#b0b0b0", "redstone_torch_off": "#603020", "pumpkin_side": "#d07a18", "pumpkin_top": "#b08a30",
    "suspicious_sand_3": "#d8cc98", "nether_portal": "#7a2cd8", "dried_ghast_hydration_0_north": "#a0a0a0",
    "dried_ghast_hydration_0_top": "#b0b0b0", "dried_ghast_hydration_0_east": "#a0a0a0",
    **{f"sniffer_egg_{st}_{fc}": "#8a3a2a" for st in ("not_cracked", "slightly_cracked", "very_cracked")
       for fc in ("top", "bottom", "north", "south", "east", "west")},
    **{f"destroy_stage_{i}": "#000000" for i in range(10)},
}

# skins drawn by body part on the 64x64 player layout (zombie, piglin etc. use their own 64x64 / 64x32 layouts; the
# part colours still tell head, body, arms and legs apart). id -> (texture key, size, colours)
SKIN_SETS = {
    "steve": {"skin": "#c8946c", "hair": "#3a2614", "shirt": "#2aa6b8", "sleeve": "#2aa6b8", "pants": "#3c3c9c", "shoe": "#4a4a4a", "eye": "#3b5fbf"},
    "alex": {"skin": "#f0c49c", "hair": "#d8701e", "shirt": "#5ea84a", "sleeve": "#5ea84a", "pants": "#7a5230", "shoe": "#5a3a20", "eye": "#3a9a4a"},
    "zombie": {"skin": "#4f8a3c", "hair": "#2f5a24", "shirt": "#2aa6b8", "sleeve": "#4f8a3c", "pants": "#3c3c9c", "shoe": "#4a4a4a", "eye": "#101010"},
    "skeleton": {"skin": "#c8c8c8", "hair": "#c8c8c8", "shirt": "#b0b0b0", "sleeve": "#c8c8c8", "pants": "#b0b0b0", "shoe": "#909090", "eye": "#202020"},
    "wither_skeleton": {"skin": "#303030", "hair": "#303030", "shirt": "#262626", "sleeve": "#303030", "pants": "#262626", "shoe": "#1a1a1a", "eye": "#0a0a0a"},
    "piglin": {"skin": "#e8a0a0", "hair": "#e8a0a0", "shirt": "#8a6a30", "sleeve": "#e8a0a0", "pants": "#6a4a20", "shoe": "#3a2a10", "eye": "#f0f0f0"},
    "villager": {"skin": "#b88a6a", "hair": "#b88a6a", "shirt": "#6a4a30", "sleeve": "#6a4a30", "pants": "#5a3a20", "shoe": "#3a2a20", "eye": "#4a8a3a"},
    "brute": {"skin": "#e8a0a0", "hair": "#e8a0a0", "shirt": "#2a2a2a", "sleeve": "#e8a0a0", "pants": "#3a3020", "shoe": "#1a1a10", "eye": "#f0f0f0"},
    "blaze": {"skin": "#f2b21c", "hair": "#c86a10", "shirt": "#f5c84a", "sleeve": "#f5c84a", "pants": "#e89a20", "shoe": "#c86a10", "eye": "#202020"},
    "dragon": {"skin": "#1c1a22", "hair": "#2a2632", "shirt": "#24202c", "sleeve": "#2c2836", "pants": "#1a1820", "shoe": "#121016", "eye": "#c050f0"},
    "plain": {"skin": "#b0b0b0", "hair": "#909090", "shirt": "#a0a0a0", "sleeve": "#a0a0a0", "pants": "#808080", "shoe": "#606060", "eye": "#202020"},
}
ENTITIES: dict[str, tuple[str, tuple[int, int]]] = {
    "player/wide/steve": ("steve", (64, 64)), "player/slim/alex": ("alex", (64, 64)),
    "zombie/zombie": ("zombie", (64, 64)), "skeleton/skeleton": ("skeleton", (64, 32)),
    "skeleton/wither_skeleton": ("wither_skeleton", (64, 32)), "piglin/piglin": ("piglin", (64, 64)),
    "piglin/piglin_brute": ("brute", (64, 64)), "piglin/zombified_piglin": ("piglin", (64, 64)),
    "villager/villager": ("villager", (64, 64)), "villager/type/plains": ("villager", (64, 64)),
    "villager/profession/librarian": ("villager", (64, 64)), "zombie_villager/zombie_villager": ("zombie", (64, 64)),
    "zombie_villager/type/plains": ("zombie", (64, 64)), "zombie_villager/profession/librarian": ("zombie", (64, 64)),
    "illager/pillager": ("plain", (64, 64)), "illager/vindicator": ("plain", (64, 64)), "illager/evoker": ("plain", (64, 64)),
    "witch": ("plain", (64, 128)), "creeper/creeper": ("zombie", (64, 32)), "creeper/creeper_armor": ("plain", (64, 32)),
    "cow/cow_temperate": ("plain", (64, 64)), "pig/pig_temperate": ("piglin", (64, 64)), "sheep/sheep": ("plain", (64, 32)),
    "sheep/sheep_wool": ("plain", (64, 32)), "chicken/chicken_temperate": ("plain", (64, 32)),
    "blaze": ("blaze", (64, 32)),
    "ghast/happy_ghast": ("plain", (64, 64)), "enderdragon/dragon": ("dragon", (256, 256)),
    "phantom": ("plain", (64, 64)), "phantom_eyes": ("plain", (64, 64)), "illager/ravager": ("plain", (128, 128)),
    "illager/vex": ("plain", (32, 32)), "horse/horse_brown": ("plain", (64, 64)),
    "projectiles/arrow": ("plain", (32, 32)), "chest/normal": ("plain", (64, 64)), "bell/bell_body": ("plain", (32, 32)),
    "banner/banner_base": ("plain", (64, 64)), "minecart/minecart": ("plain", (64, 32)),
    "beacon/beacon_beam": ("plain", (16, 16)),
    "equipment/happy_ghast_body/brown_harness": ("plain", (64, 64)),
    **{f"banner/{p}": ("plain", (64, 64)) for p in ("base", "rhombus", "stripe_bottom", "stripe_center", "border",
                                                    "stripe_middle", "half_horizontal", "circle")},
}
# armor layers (64x32, drawn by armor_png on the humanoid armor layout): tier -> colour
ARMOR = {"leather": "#c8c8c8", "leather_overlay": "#000000", "chainmail": "#8a8a8a", "iron": "#d8d8d8", "gold": "#f5d23a",
         "diamond": "#4fe0d8", "netherite": "#4a4446"}
# items: id -> (sprite, colour); sprite: sword | axe | bow | trident | stick | ingot | gem | round | bucket | book
ITEMS: dict[str, tuple[str, str]] = {
    "wooden_sword": ("sword", "#a2834f"), "stone_sword": ("sword", "#8a8a8a"), "iron_sword": ("sword", "#e0e0e0"),
    "golden_sword": ("sword", "#f5d23a"), "diamond_sword": ("sword", "#62ece0"), "netherite_sword": ("sword", "#4a4048"),
    "iron_axe": ("axe", "#e0e0e0"), "golden_axe": ("axe", "#f5d23a"), "diamond_axe": ("axe", "#62ece0"),
    "netherite_axe": ("axe", "#4a4048"), "iron_pickaxe": ("axe", "#e0e0e0"), "diamond_pickaxe": ("axe", "#62ece0"),
    "bow": ("bow", "#8a6a3a"), "bow_pulling_0": ("bow", "#8a6a3a"), "bow_pulling_1": ("bow", "#8a6a3a"),
    "bow_pulling_2": ("bow", "#8a6a3a"), "crossbow": ("bow", "#6a5030"), "crossbow_standby": ("bow", "#6a5030"),
    "wooden_axe": ("axe", "#a2834f"), "stone_axe": ("axe", "#8a8a8a"), "mace": ("axe", "#9a9aa8"), "trident": ("trident", "#5ab0a0"), "arrow": ("stick", "#c0c0c0"),
    "stick": ("stick", "#8a6a3a"), "iron_ingot": ("ingot", "#d8d8d8"), "gold_ingot": ("ingot", "#f5d23a"),
    "copper_ingot": ("ingot", "#c07040"), "emerald": ("gem", "#20c060"), "diamond": ("gem", "#62ece0"),
    "redstone": ("round", "#c01010"), "egg": ("round", "#e8d8b8"), "brown_egg": ("round", "#a87850"),
    "blue_egg": ("round", "#7aa0d8"), "ender_pearl": ("round", "#208070"), "golden_apple": ("round", "#f5d23a"),
    "totem_of_undying": ("gem", "#e8c040"), "bucket": ("bucket", "#c0c0c0"), "lava_bucket": ("bucket", "#e8661a"),
    "water_bucket": ("bucket", "#3f76e4"), "book": ("book", "#7a4a2a"), "enchanted_book": ("book", "#9a40c0"),
    "paper": ("book", "#f0f0e8"), "lead": ("stick", "#a08060"), "potion": ("round", "#c040c0"),
    "splash_potion": ("round", "#c040c0"), "potion_overlay": ("round", "#ffffff"), "fire_charge": ("round", "#e86010"),
    "blaze_rod": ("stick", "#f0c020"), "netherite_ingot": ("ingot", "#4a4048"),
}
PARTICLES = ([f"big_smoke_{i}" for i in range(12)] + [f"generic_{i}" for i in range(8)] + [f"splash_{i}" for i in range(4)]
             + [f"explosion_{i}" for i in range(16)] + ["lava", "flame", "soul_fire_flame", "flash", "bubble", "bubble_pop_0",
                "bubble_pop_1", "bubble_pop_2", "glint", "effect_0", "effect_3", "effect_6", "critical_hit", "enchanted_hit",
                "spark_0", "spark_1", "sweep_0", "sweep_1", "sweep_2", "sweep_3", "drip_hang", "angry", "heart"])
SKY = ["sun", "moon_phases", "rain", "snow", "clouds", "end_sky"]


def tone(hex_: str, k: float) -> tuple[int, int, int, int]:
    r, g, b = (int(hex_[i:i + 2], 16) for i in (1, 3, 5))
    return (max(0, min(255, int(r * k))), max(0, min(255, int(g * k))), max(0, min(255, int(b * k))), 255)


def noise(seed: str, x: int, y: int) -> float:
    """deterministic 0..1 per pixel (no random module: the same folder every run)"""
    return hashlib.md5(f"{seed}:{x}:{y}".encode()).digest()[0] / 255


def solid(Image, seed: str, col: str, w=16, h=16, spread=0.16, alpha=255):
    im = Image.new("RGBA", (w, h))
    for y in range(h):
        for x in range(w):
            r, g, b, _ = tone(col, 1 - spread / 2 + spread * noise(seed, x, y))
            im.putpixel((x, y), (r, g, b, alpha))
    return im


def block_textures(Image, bid: str, shape: str, col: str) -> dict[str, object]:
    """texture name (block/...) -> image"""
    if shape == "grass":
        side = solid(Image, bid, "#86603e")
        for x in range(16):
            for y in range(3 + int(noise(bid, x, 99) * 2)):
                side.putpixel((x, y), tone("#7c7c7c", 1))  # grey: the tint overlay goes on top
        ov = Image.new("RGBA", (16, 16))
        for x in range(16):
            for y in range(3 + int(noise(bid, x, 99) * 2)):
                ov.putpixel((x, y), tone("#9a9a9a", 0.9 + 0.2 * noise(bid, x, y)))
        return {f"block/{bid}_top": solid(Image, bid, "#9a9a9a"), f"block/{bid}_side": side,
                f"block/{bid}_side_overlay": ov, f"block/{bid}_snow": solid(Image, bid, "#f0f8f8")}
    if shape == "column":
        top = solid(Image, bid + "t", col, spread=0.1)
        for i in range(16):
            for j in range(16):
                if max(abs(i - 7.5), abs(j - 7.5)) in (2.5, 5.5):
                    top.putpixel((i, j), tone(col, 1.25))
        side = solid(Image, bid, col)
        for x in (3, 8, 12):
            for y in range(16):
                side.putpixel((x, y), tone(col, 0.75))
        return {f"block/{bid}": side, f"block/{bid}_top": top}
    if shape == "leaves":
        im = solid(Image, bid, "#9a9a9a")
        for y in range(16):
            for x in range(16):
                if noise(bid + "a", x, y) < 0.18:
                    im.putpixel((x, y), (0, 0, 0, 0))
        return {f"block/{bid}": im}
    if shape == "glass":
        im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        r, g, b, _ = tone(col, 1)
        for i in range(16):
            for p in ((i, 0), (i, 15), (0, i), (15, i)):
                im.putpixel(p, (r, g, b, 255))
        for i in range(3, 7):
            im.putpixel((i, i - 1), (255, 255, 255, 200))
        return {f"block/{bid}": im}
    if shape == "portal":
        frames = Image.new("RGBA", (16, 16 * 8))
        for f in range(8):
            for y in range(16):
                for x in range(16):
                    import math
                    a = math.atan2(y - 7.5, x - 7.5) + f * 0.785 + math.hypot(x - 7.5, y - 7.5) * 0.45
                    k = 0.75 + 0.35 * math.sin(a * 2)
                    r, g, b, _ = tone(col, k)
                    frames.putpixel((x, f * 16 + y), (r, g, b, 190))
        return {f"block/{bid}": (frames, {"animation": {"frametime": 2}})}
    if shape == "fluid":
        return {f"block/{bid}_still": solid(Image, bid, "#9a9a9a" if bid == "water" else col, alpha=180 if bid == "water" else 255),
                f"block/{bid}_flow": solid(Image, bid + "f", "#9a9a9a" if bid == "water" else col, 32, 32, alpha=180 if bid == "water" else 255)}
    if shape in ("cross", "torch"):
        im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        if shape == "torch":
            for y in range(6, 16):
                for x in (7, 8):
                    im.putpixel((x, y), tone("#6b5130", 1))
            for y in range(4, 6):
                for x in (7, 8):
                    im.putpixel((x, y), tone(col, 1.1))
        elif bid in ("fire", "soul_fire"):
            for y in range(16):
                for x in range(16):
                    if noise(bid, x, y) < 0.25 + y / 24:
                        im.putpixel((x, y), tone(col, 0.8 + 0.4 * noise(bid + "c", x, y)))
        else:
            for y in range(5, 16):
                im.putpixel((7 + (y % 3 == 0), y), tone("#3f7a2a", 1))
            for y in range(2, 6):
                for x in range(5, 11):
                    if abs(x - 7.5) + abs(y - 3.5) < 3.5:
                        im.putpixel((x, y), tone(col, 0.9 + 0.2 * noise(bid, x, y)))
            if bid == "short_grass":
                im = solid(Image, bid, "#9a9a9a")
                for y in range(16):
                    for x in range(16):
                        if noise(bid + "g", x, 0) * 16 < 16 - y - 2 or x % 3 == 1:
                            im.putpixel((x, y), (0, 0, 0, 0))
        return {f"block/{bid}": im}
    return {f"block/{bid}": solid(Image, bid, col)}


def block_jsons(bid: str, shape: str) -> tuple[dict, dict[str, dict]]:
    """(blockstate, {model key: model json})"""
    m = f"minecraft:block/{bid}"
    if shape == "grass":
        return ({"variants": {"snowy=false": {"model": m}, "snowy=true": {"model": m}}},
                {f"block/{bid}": {"parent": "block/ph_grass", "textures": {"top": f"block/{bid}_top", "side": f"block/{bid}_side",
                                                                           "overlay": f"block/{bid}_side_overlay", "bottom": "block/dirt"}}})
    if shape == "column":
        return ({"variants": {f"axis={a}": {"model": m, **r} for a, r in (("y", {}), ("x", {"x": 90, "y": 90}), ("z", {"x": 90}))}},
                {f"block/{bid}": {"parent": "block/cube_column", "textures": {"end": f"block/{bid}_top", "side": f"block/{bid}"}}})
    if shape in ("leaves",):
        return ({"variants": {"": {"model": m}}}, {f"block/{bid}": {"parent": "block/ph_tinted_all", "textures": {"all": f"block/{bid}"}}})
    if shape == "cross":
        parent = "block/tinted_cross" if bid == "short_grass" else "block/cross"
        return ({"variants": {"": {"model": m}}}, {f"block/{bid}": {"parent": parent, "textures": {"cross": f"block/{bid}"}}})
    if shape == "torch":
        if bid == "wall_torch":
            ys = {"north": 0, "east": 90, "south": 180, "west": 270}
            return ({"variants": {f"facing={k}": {"model": m, "y": v} for k, v in ys.items()}},
                    {f"block/{bid}": {"parent": "block/ph_wall_torch", "textures": {"torch": "block/torch"}}})
        return ({"variants": {"": {"model": m}}}, {f"block/{bid}": {"parent": "block/ph_torch", "textures": {"torch": f"block/{bid}"}}})
    if shape == "stairs":
        variants = {}
        ys = {"east": 0, "south": 90, "west": 180, "north": 270}
        for fc, y in ys.items():
            for half in ("bottom", "top"):
                for sh in ("straight", "inner_left", "inner_right", "outer_left", "outer_right"):
                    v = {"model": m, "uvlock": True}
                    if y: v["y"] = y
                    if half == "top": v["x"] = 180
                    variants[f"facing={fc},half={half},shape={sh}"] = v
        base = bid.replace("_stairs", "").replace("brick", "bricks")
        tex = f"block/{base}" if base in BLOCKS else f"block/{bid}"
        return ({"variants": variants}, {f"block/{bid}": {"parent": "block/ph_stairs", "textures": {"all": tex}}})
    if shape == "slab":
        return ({"variants": {"type=bottom": {"model": m}, "type=top": {"model": m, "x": 180}, "type=double": {"model": m}}},
                {f"block/{bid}": {"parent": "block/ph_slab", "textures": {"all": f"block/{bid}"}}})
    if shape == "portal":
        return ({"variants": {"axis=x": {"model": m}, "axis=z": {"model": m, "y": 90}}},
                {f"block/{bid}": {"parent": "block/ph_portal", "textures": {"portal": f"block/{bid}"}}})
    if shape == "fluid":
        return ({"variants": {f"level={i}": {"model": m} for i in range(16)}},
                {f"block/{bid}": {"textures": {"particle": f"block/{bid}_still"}}})
    return ({"variants": {"": {"model": m}}}, {f"block/{bid}": {"parent": "block/cube_all", "textures": {"all": f"block/{bid}"}}})


def face(tex: str, **kw) -> dict:
    return {"texture": tex, **kw}


def box(fr, to, tex: str, cull=False, **kw) -> dict:
    fs = {}
    for d in ("down", "up", "north", "south", "west", "east"):
        fs[d] = face(tex, **({"cullface": d} if cull else {}), **kw)
    return {"from": fr, "to": to, "faces": fs}


# parent models written here (geometry only)
PARENTS = {
    "block/block": {"textures": {}},
    "block/cube_all": {"parent": "block/block", "textures": {"particle": "#all"}, "elements": [box([0, 0, 0], [16, 16, 16], "#all", cull=True)]},
    "block/ph_tinted_all": {"textures": {"particle": "#all"}, "elements": [box([0, 0, 0], [16, 16, 16], "#all", cull=True, tintindex=0)]},
    "block/cube_column": {"textures": {"particle": "#side"}, "elements": [{"from": [0, 0, 0], "to": [16, 16, 16], "faces": {
        "down": face("#end", cullface="down"), "up": face("#end", cullface="up"), "north": face("#side", cullface="north"),
        "south": face("#side", cullface="south"), "west": face("#side", cullface="west"), "east": face("#side", cullface="east")}}]},
    "block/ph_grass": {"textures": {"particle": "#bottom"}, "elements": [
        {"from": [0, 0, 0], "to": [16, 16, 16], "faces": {
            "down": face("#bottom", cullface="down"), "up": face("#top", cullface="up", tintindex=0),
            **{d: face("#side", cullface=d) for d in ("north", "south", "west", "east")}}},
        {"from": [0, 0, 0], "to": [16, 16, 16], "faces": {d: face("#overlay", cullface=d, tintindex=0) for d in ("north", "south", "west", "east")}}]},
    "block/cross": {"textures": {"particle": "#cross"}, "elements": [
        {"from": [0.8, 0, 8], "to": [15.2, 16, 8], "rotation": {"origin": [8, 8, 8], "axis": "y", "angle": 45, "rescale": True},
         "faces": {"north": face("#cross"), "south": face("#cross")}},
        {"from": [8, 0, 0.8], "to": [8, 16, 15.2], "rotation": {"origin": [8, 8, 8], "axis": "y", "angle": 45, "rescale": True},
         "faces": {"west": face("#cross"), "east": face("#cross")}}]},
    "block/ph_torch": {"textures": {"particle": "#torch"}, "elements": [box([7, 0, 7], [9, 10, 9], "#torch")]},
    "block/ph_wall_torch": {"textures": {"particle": "#torch"}, "elements": [
        {**box([-1, 3.5, 7], [1, 13.5, 9], "#torch"), "rotation": {"origin": [0, 3.5, 8], "axis": "z", "angle": -22.5}}]},
    "block/ph_stairs": {"textures": {"particle": "#all"}, "elements": [box([0, 0, 0], [16, 8, 16], "#all", cull=False),
                                                                        box([8, 8, 0], [16, 16, 16], "#all", cull=False)]},
    "block/ph_slab": {"textures": {"particle": "#all"}, "elements": [box([0, 0, 0], [16, 8, 16], "#all")]},
    "block/ph_portal": {"textures": {"particle": "#portal"}, "elements": [
        {"from": [0, 0, 6], "to": [16, 16, 10], "faces": {"north": face("#portal"), "south": face("#portal")}}]},
    "item/generated": {"textures": {}},
    "item/handheld": {"parent": "item/generated"},
}
PARENTS["block/tinted_cross"] = {"textures": {"particle": "#cross"}, "elements": [
    {**e, "faces": {k: {**v, "tintindex": 0} for k, v in e["faces"].items()}} for e in PARENTS["block/cross"]["elements"]]}


def skin(Image, kind: str, size: tuple[int, int]):
    """a skin coloured by body part on the player / humanoid layout (64x64 or 64x32), scaled for bigger textures"""
    w, h = size
    c = SKIN_SETS[kind]
    # the dragon's texture is not the humanoid layout: fill it all (wing skins, tail, legs) so every face has colour
    im = Image.new("RGBA", size, tone(c["pants"], 1) if kind == "dragon" else (0, 0, 0, 0))
    sx, sy = w / 64, h / (64 if h >= 64 else 32)

    def rect(x0, y0, x1, y1, col, sp=0.12):
        for y in range(int(y0 * sy), int(y1 * sy)):
            for x in range(int(x0 * sx), int(x1 * sx)):
                if 0 <= x < w and 0 <= y < h:
                    im.putpixel((x, y), tone(col, 1 - sp / 2 + sp * noise(kind, x, y)))
    # head (0,0)-(32,16): hair on top + the top two rows all round, skin below
    rect(0, 0, 32, 16, c["skin"])
    rect(8, 0, 16, 8, c["hair"]); rect(0, 8, 32, 10, c["hair"])
    # face (front of the head = x 8..16, y 8..16): eyes on row 12 (white + pupil), mouth on row 14
    if w == 64:
        for x, col in ((9, "#ffffff"), (10, c["eye"]), (13, c["eye"]), (14, "#ffffff")):
            im.putpixel((x, 12), tone(col, 1))
        for x in range(11, 13):
            im.putpixel((x, 14), tone(c["skin"], 0.55))
    # body, arms, legs (16..32 rows)
    rect(16, 16, 40, 32, c["shirt"]); rect(40, 16, 56, 32, c["sleeve"]); rect(0, 16, 16, 32, c["pants"])
    rect(44, 28, 52, 32, c["skin"]) if c["sleeve"] == c["shirt"] else None
    rect(0, 28, 16, 32, c["shoe"])
    if h >= 64 and w == 64:  # player layout: left limbs at the bottom
        rect(16, 48, 32, 64, c["pants"]); rect(16, 60, 32, 64, c["shoe"]); rect(32, 48, 48, 64, c["sleeve"])
    return im


def armor_png(Image, tier: str, leggings: bool):
    """an armor layer on the humanoid armor layout: helmet with an open face, chestplate with shoulder pads, boots
    (outer layer), or the leggings' waist and legs (inner layer); the leather overlay is only a thin trim"""
    im = Image.new("RGBA", (64, 32), (0, 0, 0, 0))
    col = ARMOR[tier]
    if tier == "leather_overlay":
        return im

    def rect(x0, y0, x1, y1, k=1.0):
        for y in range(y0, y1):
            for x in range(x0, x1):
                if tier == "chainmail" and (x + y) % 3 == 0:
                    continue
                im.putpixel((x, y), tone(col, k * (0.88 + 0.24 * noise(tier, x, y))))
    # box layout (u, v, w, h, d): top face at (u+d, v), bottom face at (u+d+w, v), sides in the rows v+d .. v+d+h
    if leggings:
        rect(16, 20, 40, 24, 0.95); rect(16, 26, 40, 32)   # the body box's sides: the waist band, the hips
        rect(4, 16, 8, 20); rect(0, 20, 16, 30)            # the legs: top face, sides down to the boot tops
        return im
    rect(8, 0, 16, 8); rect(0, 8, 32, 16)                  # helmet: top face and sides (no bottom face)
    for y in range(10, 16):                                # an open face: only the brow band and the cheek edges
        for x in range(9, 15):
            im.putpixel((x, y), (0, 0, 0, 0))
    rect(20, 16, 28, 20); rect(16, 20, 40, 32)             # chestplate body: shoulders (top face) and sides
    rect(44, 16, 48, 20); rect(40, 20, 56, 25)             # shoulder pads: the arm box's top face and top rows
    rect(0, 27, 16, 32, 0.85); rect(8, 16, 12, 20, 0.85)   # boots: the leg box's bottom rows and its sole
    return im


def ghast_png(Image, shooting: bool):
    """the ghast's 16 px cube (64x32 layout): pale all round, a face on the front (texOffs 0,0: front at x 16..32,
    y 16..32): shut eyes and a closed mouth, or open red eyes and an open mouth (the shooting face)"""
    im = Image.new("RGBA", (64, 32), (0, 0, 0, 0))
    for y in range(32):
        for x in range(64):
            im.putpixel((x, y), tone("#e8e8e8", 0.93 + 0.1 * noise("ghast", x, y)))
    dark, red = tone("#303030", 1), tone("#c02020", 1)
    for x0 in (18, 26):
        for x in range(x0, x0 + 4):
            if shooting:
                for y in (19, 20, 21):
                    im.putpixel((x, y), red if y == 20 else dark)
            else:
                im.putpixel((x, 21), dark)
    for x in range(21, 27):
        for y in ((25, 26, 27, 28) if shooting else (26,)):
            im.putpixel((x, y), dark)
    return im


def dragon_eyes_png(Image):
    """the dragon's eyes layer (256x256, clear): two purple eyes on the upper head's front (texOffs 112,30, 16 px
    cube: front at x 128..144, y 46..62)"""
    im = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    for x0 in (130, 138):
        for x in range(x0, x0 + 4):
            for y in (50, 51):
                im.putpixel((x, y), tone("#e070ff", 1))
    return im


def shield_png(Image):
    """the shield's 64x64 skin: an oak plate with an iron rim (box 12x22x1 at uv 0,0) and a dark handle (uv 26,0)"""
    im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    for y in range(0, 24):
        for x in range(0, 26):
            rim = x in (0, 1, 12, 13, 14, 25) or y in (0, 1, 22, 23)
            im.putpixel((x, y), tone("#9a9aa0" if rim else "#a0783f", 0.9 + 0.2 * noise("shield", x, y)))
    for y in range(0, 12):
        for x in range(26, 42):
            im.putpixel((x, y), tone("#5a3f22", 0.9 + 0.2 * noise("handle", x, y)))
    return im


def item_sprite(Image, iid: str, kind: str, col: str):
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    hilt, dark = tone("#6b4a2a", 1), tone(col, 0.6)

    def p(x, y, c):
        if 0 <= x < 16 and 0 <= y < 16:
            im.putpixel((x, y), c)
    if kind == "sword":  # a diagonal blade from bottom-left to top-right
        for i in range(4, 15):
            p(i, 15 - i, tone(col, 1.1)); p(i + 1, 15 - i, dark); p(i, 16 - i, dark)
        for i in range(0, 4):
            p(i, 15 - i, hilt)
        for d in (-2, -1, 1, 2):
            p(3 + d, 12 + d, tone("#4a3a2a", 1))
    elif kind == "axe":
        for i in range(1, 13):
            p(i, 15 - i, hilt)
        for y in range(1, 7):
            for x in range(9, 15):
                if (x - 9) + (6 - y) < 8:
                    p(x, y, tone(col, 0.9 + 0.2 * noise(iid, x, y)))
    elif kind == "bow":
        import math
        for t in range(24):
            a = math.pi * (0.15 + 0.7 * t / 23)
            p(int(8 + 7 * math.cos(a - math.pi / 4)), int(8 - 7 * math.sin(a - math.pi / 4)), tone(col, 1))
        n = int(iid[-1]) + 1 if "pulling" in iid else 0
        if not n:
            for i in range(2, 14):
                p(i, 15 - i, tone("#e0e0e0", 1))
        else:  # the string drawn back to a nock point, an arrow on it
            mx, my = 7.5 - 1.3 * n, 7.5 + 1.3 * n
            for ex, ey in ((2, 13), (13, 2)):
                for t in range(12):
                    u = t / 11
                    p(round(ex + (mx - ex) * u), round(ey + (my - ey) * u), tone("#e0e0e0", 1))
            for i in range(10):
                p(round(mx) + i, round(my) - i, tone("#c0c0c0", 1))
    elif kind == "trident":
        for i in range(0, 13):
            p(i, 15 - i, tone(col, 1))
        for d in ((12, 0), (15, 3), (13, 1), (14, 2), (11, 1), (14, 4)):
            p(*d, tone(col, 1.2))
    elif kind == "stick":
        for i in range(2, 14):
            p(i, 15 - i, tone(col, 1))
    elif kind == "bucket":
        for y in range(5, 15):
            for x in range(3 + (y - 5) // 4, 13 - (y - 5) // 4):
                p(x, y, tone("#c0c0c0", 1) if y > 6 else tone(col, 1))
    else:  # ingot / gem / round / book
        for y in range(3, 13):
            for x in range(3, 13):
                if kind != "round" or (x - 7.5) ** 2 + (y - 7.5) ** 2 < 25:
                    p(x, y, tone(col, 0.85 + 0.3 * noise(iid, x, y)))
    return im


def font_png(Image):
    """16x16 cells of 8 px: each printable char is a 5x7 box with a gap, so text reads as blocks of the right width"""
    im = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    for code in range(33, 127):
        cx, cy = (code % 16) * 8, (code // 16) * 8
        wdt = 1 if chr(code) in "!.,:;'|i" else 3 if chr(code) in "lI[]()" else 5
        for y in range(7):
            for x in range(wdt):
                if y in (0, 6) or x in (0, wdt - 1) or (code + x + y) % 5 == 0:
                    im.putpixel((cx + x, cy + y), (255, 255, 255, 255))
    return im


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=Path(__file__).resolve().parents[1] / ".cache" / "placeholder-jar",
                    help="folder to write (default .cache/placeholder-jar, git-ignored); it is replaced")
    args = ap.parse_args()
    from PIL import Image  # optional package: imported after --help works

    root = args.out
    if root.exists():
        shutil.rmtree(root)
    A = root / NS

    def save_png(key: str, im, meta: dict | None = None):
        p = A / "textures" / (key + ".png")
        p.parent.mkdir(parents=True, exist_ok=True)
        im.save(p)
        if meta:
            (p.parent / (p.name + ".mcmeta")).write_text(json.dumps(meta), encoding="utf-8")

    def save_json(rel: str, obj: dict):
        p = A / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(obj, indent=1), encoding="utf-8")

    lang: dict[str, str] = {}
    for key, model in PARENTS.items():
        save_json(f"models/{key}.json", model)
    for bid, (shape, col) in BLOCKS.items():
        for key, im in block_textures(Image, bid, shape, col).items():
            if isinstance(im, tuple):
                save_png(key, *im)
            else:
                save_png(key, im)
        bs, models = block_jsons(bid, shape)
        save_json(f"blockstates/{bid}.json", bs)
        for key, mj in models.items():
            save_json(f"models/{key}.json", mj)
        lang[f"block.minecraft.{bid}"] = bid.replace("_", " ").title()
    for name, col in EXTRA_BLOCK_TEX.items():
        if not (A / "textures" / "block" / (name + ".png")).exists():
            save_png(f"block/{name}", solid(Image, name, col))
    save_json("blockstates/air.json", {"variants": {"": {"model": "minecraft:block/air"}}})
    save_json("models/block/air.json", {"textures": {}})
    lang["block.minecraft.air"] = "Air"

    for key, (kind, size) in ENTITIES.items():
        save_png(f"entity/{key}", skin(Image, kind, size))
    save_png("entity/shield/shield_base_nopattern", shield_png(Image))
    save_png("entity/ghast/ghast", ghast_png(Image, False))
    save_png("entity/ghast/ghast_shooting", ghast_png(Image, True))
    save_png("entity/enderdragon/dragon_eyes", dragon_eyes_png(Image))
    for layer in ("humanoid", "humanoid_leggings"):
        for tier in ARMOR:
            save_png(f"entity/equipment/{layer}/{tier}", armor_png(Image, tier, layer == "humanoid_leggings"))
    mob_ids = {"player", "zombie", "skeleton", "wither_skeleton", "piglin", "piglin_brute", "zombified_piglin", "villager",
               "zombie_villager", "pillager", "vindicator", "evoker", "witch", "creeper", "cow", "pig", "sheep", "chicken",
               "blaze", "ghast", "happy_ghast", "ender_dragon", "phantom", "ravager", "vex", "horse", "arrow", "minecart"}
    for m in sorted(mob_ids):
        lang[f"entity.minecraft.{m}"] = m.replace("_", " ").title()

    for iid, (kind, col) in ITEMS.items():
        save_png(f"item/{iid}", item_sprite(Image, iid, kind, col))
        parent = "minecraft:item/handheld" if kind in ("sword", "axe", "trident", "stick") else "minecraft:item/generated"
        save_json(f"models/item/{iid}.json", {"parent": parent, "textures": {"layer0": f"minecraft:item/{iid}"}})
        save_json(f"items/{iid}.json", {"model": {"type": "minecraft:model", "model": f"minecraft:item/{iid}"}})
        lang[f"item.minecraft.{iid}"] = iid.replace("_", " ").title()
    save_json("items/shield.json", {"model": {"type": "minecraft:special", "base": "minecraft:item/shield"}})
    lang["item.minecraft.shield"] = "Shield"

    for name in PARTICLES:
        save_png(f"particle/{name}", solid(Image, name, "#d0d0d0", 8, 8, spread=0.4))
    for name in SKY:
        save_png(f"environment/{name}", solid(Image, name, "#fff4c0" if name == "sun" else "#d0d0e0", 32, 32))
    save_png("colormap/grass", solid(Image, "cg", "#91bd59", 256, 256, spread=0.02))
    save_png("colormap/foliage", solid(Image, "cf", "#77ab2f", 256, 256, spread=0.02))
    save_png("font/ascii", font_png(Image))
    save_json("lang/en_us.json", lang)
    n = sum(1 for _ in A.rglob("*.png"))
    print(f"placeholder jar: {len(BLOCKS)} blocks, {len(ENTITIES)} entity skins, {len(ITEMS)} items, {n} png -> {root}")
    print(f"next: python -I tools/mc_extract.py --jar {root} --version placeholder")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
