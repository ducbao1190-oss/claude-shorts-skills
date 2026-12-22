"""Auto SFX cues from the keyed shots: every combat act, Nether act and fx event in direction.json becomes a row of a
`## Cues` table (the format cues.py reads), timed on the act's own frames (a slash combo: each strike; a knockback:
the hit and the landing; a jump slash: the chop and the thud). Slow-motion shots (`timeScale`) are handled by cues.py.

    python scripts/mcsound/autocues.py <slug> [--base short] [--out FILE] [--map FILE] [--all] [--print]

Writes projects/<slug>/audio/AUTO_CUES.md (or --out / --print). Then:
    python scripts/mcsound/cues.py <slug> --plan projects/<slug>/audio/SOUND_PLAN.md \\
        --plan projects/<slug>/audio/AUTO_CUES.md --check
Sounds are the recorded game sounds in audio/mc_sfx (tools/mc_extract.py --sounds from your own game, the path with
`/` -> `_`: sounds/entity/player/attack/sweep3.ogg = entity_player_attack_sweep3) or your own files in audio/sfx_raw.
Nothing is synthesized. A row whose sound family is not there is left out and listed (--all keeps it, so cues.py
--check fails on it). --map FILE: a JSON {kind: [rule, ...]} that replaces the default rules of those kinds (see RULES);
{"parry": []} turns a kind off. Re-running overwrites the file: put hand edits in SOUND_PLAN.md, not here.

A rule: {"at": "f" | "hits" | "land" | "end" | "release", "off": N (story frames), "sound": name or fam*,
"db": "-20" or "-22~-19", "opts": cues.py opts, "unparried": 1 (skip a strike a parry meets)}. `{mob}` in a
sound = the figure's hurt voice (VOICE below: zombie -> mob_zombie_hurt*, player -> damage_hit*); `{species}` = its
mob id (mob_{species}_angry*).
"""
import argparse, json, sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / "mcshort"))

KB_FLIGHT = 10                         # combat.ts: a knockback lands on its back 10 f after the hit

# act kind -> rules. Names are the game's sound files with `/` -> `_` (fam* = fam1..famN round robin).
RULES = {
    "swordDraw": [{"at": "f", "sound": "item_armor_equip_iron*", "db": "-30", "opts": "hit", "what": "blade out"}],
    "swordSlash": [{"at": "hits", "sound": "entity_player_attack_sweep*", "db": "-21~-19", "opts": "whoosh sp=.95~1.08",
                    "what": "slash"},
                   {"at": "hits", "sound": "entity_player_attack_strong*", "db": "-23", "opts": "hit", "unparried": 1,
                    "what": "slash lands"},
                   {"at": "hits", "sound": "{hit}", "db": "-24", "opts": "hit", "unparried": 1, "what": "the struck one's hurt voice"}],
    "swordBlock": [{"at": "f", "sound": "item_shield_block*", "db": "-26", "opts": "hit", "what": "guard"}],
    "parry": [{"at": "f", "sound": "item_shield_block*", "db": "-18", "opts": "hit", "what": "parry clank"},
              {"at": "f", "sound": "random_anvil_land", "db": "-28", "opts": "hit sp=1.35~1.5", "what": "metal ring"}],
    "jumpSlash": [{"at": "f", "off": -3, "sound": "entity_player_attack_sweep*", "db": "-20", "opts": "whoosh sp=.85",
                   "what": "chop"},
                  {"at": "f", "sound": "entity_player_attack_crit*", "db": "-17", "opts": "hit bus=boom dip",
                   "what": "chop lands"},
                  {"at": "f", "sound": "damage_fallbig", "db": "-24", "opts": "hit", "what": "landing thud"},
                  {"at": "f", "sound": "{hit}", "db": "-23", "opts": "hit", "unparried": 1, "what": "the struck one's hurt voice"}],
    "knockback": [{"at": "f", "sound": "entity_player_attack_knockback*", "db": "-20", "opts": "hit", "what": "hit"},
                  {"at": "f", "sound": "{mob}", "db": "-22", "opts": "hit", "what": "hurt voice"},
                  {"at": "land", "sound": "damage_fallsmall", "db": "-26", "opts": "hit", "what": "lands on its back"}],
    "hurt": [{"at": "f", "sound": "{mob}", "db": "-22", "opts": "hit", "what": "hurt voice"}],
    "dodgeRoll": [{"at": "f", "off": 3, "sound": "entity_player_attack_nodamage*", "db": "-28", "opts": "whoosh",
                   "what": "roll"},
                  {"at": "end", "sound": "step_stone*", "db": "-30", "opts": "hit", "what": "roll ends"}],
    "bowShoot": [{"at": "f", "off": -10, "sound": "item_crossbow_loading_middle", "db": "-34", "opts": "start",
                  "what": "draw"},
                 {"at": "release", "sound": "random_bow", "db": "-22", "opts": "hit", "what": "release"}],
    "charge": [{"at": "f", "sound": "mob_ghast_charge", "db": "-22", "opts": "start", "what": "ghast charges"},
               {"at": "end", "sound": "mob_ghast_fireball4", "db": "-20", "opts": "hit", "what": "fireball"}],
    "roar": [{"at": "f", "sound": "mob_enderdragon_growl*", "db": "-16", "opts": "start bus=boom dip", "what": "roar"}],
    "swordUp": [{"at": "f", "sound": "mob_{species}_angry*", "db": "-24", "opts": "start", "what": "battle cry"}],
    # fx events of the shot (lists in direction.json): the frame is the event's `f`
    "@booms": [{"at": "f", "sound": "random_explode*", "db": "-14", "opts": "hit bus=boom dip", "what": "boom"}],
    "@shocks": [{"at": "f", "sound": "random_explode*", "db": "-16", "opts": "hit bus=boom dip sp=.8", "what": "shockwave"}],
    "@bolts": [{"at": "f", "sound": "ambient_weather_thunder*", "db": "-17", "opts": "hit bus=boom dip fout=.5",
                "what": "bolt"}],
    "@portals": [{"at": "bed", "sound": "portal_portal", "db": "-36", "opts": "bed fin=.5 fout=.5", "what": "portal hum"}],
}
# a figure's hurt voice: the game's sound folder per mob (default mob_<mob>_hurt*)
VOICE = {"player": "damage_hit*", "ender_dragon": "mob_enderdragon_hit*", "ghast": "mob_ghast_scream*",
         "blaze": "mob_blaze_hit*", "piglin_brute": "mob_piglin_brute_hurt*", "zombified_piglin": "mob_zombified_piglin_hurt*",
         "wither_skeleton": "mob_wither_skeleton_hurt*", "vindicator": "mob_vindication_illager_hurt*",
         "evoker": "mob_evocation_illager_hurt*", "card": None}


def slash_hits(a):
    n = a.get("n") or len(a.get("slashes") or []) or 1
    return [i * (a.get("every") or 10) for i in range(n)]


def offsets(rule, a):
    """story-frame offsets from the act's f for one rule"""
    at, off = rule["at"], rule.get("off", 0)
    if at == "hits":
        return [o + off for o in slash_hits(a)]
    if at == "land":
        return [KB_FLIGHT + off] if a.get("down", True) else []
    if at == "end":
        return [(a.get("len") or {"dodgeRoll": 14, "charge": 20}.get(a["kind"], 0)) + off]
    if at == "release":
        return [off]
    return [off]


def species_of(meta):
    return {m["id"]: m["mob"] for m in meta.get("mobs", [])} | {c["id"]: "card" for c in meta.get("characters", [])}


def parried(acts_of, fig, f):
    return any(k != fig and b["kind"] in ("parry", "swordBlock") and abs(b["f"] - f) <= 3
               for k, acts in acts_of.items() for b in acts)


def rows_for(sid, d, sp, rules):
    out = []
    acts_of = d.get("acts") or {}
    for fig, acts in acts_of.items():
        for i, a in enumerate(acts):
            for r in rules.get(a.get("kind"), []):
                mob = sp.get(fig, "player")           # the voice is the act's own figure (the one thrown / hurt)
                snd = r["sound"].replace("{species}", mob)
                if snd == "{hit}":                    # a slash's `hit` mob cries out (a knockback there voices itself)
                    v = a.get("hit")
                    if not v:
                        continue
                    snd = VOICE.get(sp.get(v, "player"), f"mob_{sp.get(v, 'player')}_hurt*")
                    if not snd:
                        continue
                if snd == "{mob}":
                    snd = VOICE.get(mob, f"mob_{mob}_hurt*")
                    if not snd:
                        continue
                for o in offsets(r, a):
                    if r.get("unparried") and parried(acts_of, fig, a["f"] + o):
                        continue
                    if r["sound"] == "{hit}" and any(b["kind"] == "knockback" and 0 <= b["f"] - a["f"] - o <= 3
                                                     for b in acts_of.get(a.get("hit"), [])):
                        continue
                    at = f"{sid}:acts.{fig}[{i}]" + (f"{o:+d}" if o else "")
                    out.append((at, snd, r["db"], r["opts"], f"{sid} {fig} {a['kind']}: {r['what']}"))
    for field in [k[1:] for k in rules if k.startswith("@")]:
        ev = d.get(field)
        if not isinstance(ev, list):
            continue
        for i, e in enumerate(ev):
            for r in rules["@" + field]:
                if r["at"] == "bed":
                    if i == 0:
                        out.append((f"{sid}..{sid}:end", r["sound"], r["db"], r["opts"], f"{sid}: {r['what']}"))
                    continue
                if not isinstance(e.get("f"), (int, float)):
                    continue
                o = r.get("off", 0)
                out.append((f"{sid}:{field}[{i}]" + (f"{o:+d}" if o else ""), r["sound"], r["db"], r["opts"],
                            f"{sid} {field}[{i}]: {r['what']}"))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__.split("\n\n", 1)[1])
    ap.add_argument("slug")
    ap.add_argument("--base", default="short")
    ap.add_argument("--out", help="the table file (default projects/<slug>/audio/AUTO_CUES.md)")
    ap.add_argument("--map", help="JSON {kind: [rule, ...]} replacing the default rules of those kinds")
    ap.add_argument("--all", action="store_true", help="keep rows whose sound is not in audio/mc_sfx or audio/sfx_raw")
    ap.add_argument("--print", action="store_true", help="print the table, write nothing")
    a = ap.parse_args()
    import core
    import track as TR
    core.init(a.slug, a.base)
    dj = core.OUT / "direction.json"
    if not dj.exists():
        raise SystemExit(f"autocues: no {dj} (build the short first)")
    D = json.loads(dj.read_text(encoding="utf-8")).get("shots", {})
    rules = dict(RULES)
    if a.map:
        rules.update(json.loads(Path(a.map).read_text(encoding="utf-8")))
    pj = core.OUT / "plan.json"
    envs = {s["shotId"]: s.get("environmentId") for s in json.loads(pj.read_text(encoding="utf-8"))["shots"]} if pj.exists() else {}
    TR.configure(str(core.P / "audio" / "build" / "cache"), [str(core.P / "audio" / "mc_sfx"), str(core.P / "audio" / "sfx_raw")],
                 core.TOTAL / core.FPS, core.FPS)
    rows, missing = [], {}
    for sid in core.ORDER:
        d = D.get(sid)
        if not d:
            continue
        wp = core.STAGE / (envs.get(sid) or "") / "world.json"
        sp = species_of(json.loads(wp.read_text(encoding="utf-8"))) if envs.get(sid) and wp.exists() else {}
        for row in rows_for(sid, d, sp, rules):
            fam = row[1].rstrip("*")
            ok = TR.has(fam + "1") or TR.has(fam) if row[1].endswith("*") else TR.has(fam)
            if not ok:
                missing.setdefault(row[1], []).append(row[0])
            if ok or a.all:
                rows.append(row)
    lines = [f"# Auto cues ({date.today()}, scripts/mcsound/autocues.py {a.slug})",
             "", "Generated from direction.json; re-running overwrites this file. Hand edits go in SOUND_PLAN.md.", "",
             "## Cues", "", "| at | sound | dB | opts | what |", "|---|---|---|---|---|"]
    lines += [f"| {r[0]} | {r[1]} | {r[2]} | {r[3]} | {r[4]} |" for r in rows]
    if missing:
        lines += ["", "## Missing sources", ""]
        lines += [f"- {k} ({len(v)} cue{'s' * (len(v) > 1)}: {', '.join(v[:3])}{' ...' if len(v) > 3 else ''})"
                  for k, v in sorted(missing.items())]
    text = "\n".join(lines) + "\n"
    if a.print:
        print(text)
    else:
        out = Path(a.out) if a.out else core.P / "audio" / "AUTO_CUES.md"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text, encoding="utf-8", newline="\n")
        print(f"autocues: wrote {out}")
    print(f"autocues: {len(rows)} rows from {sum(1 for s in core.ORDER if s in D)} keyed shots; "
          f"{len(missing)} sound famil{'ies' if len(missing) != 1 else 'y'} missing"
          + (f" ({', '.join(sorted(missing)[:6])}{' ...' if len(missing) > 6 else ''})" if missing else ""))


if __name__ == "__main__":
    main()
