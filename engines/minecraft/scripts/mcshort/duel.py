"""Duel choreography: turn a list of exchanges between two fighters into the plain combat acts and paths of one shot.

    from duel import duel
    d = duel({"ren": (-1.0, 0.5), "gorrak": (1.0, 0.5)}, [
        "ren slash3 gorrak parry",       # a three-hit combo, every hit parried
        "gorrak overhead ren dodge",     # an overhead chop, Ren rolls back
        "ren jump gorrak knock",         # Ren leaps in, the landing chop throws Gorrak down
    ], f0=10)
    shot = {"hitstop": True, "acts": d["acts"], "mobs": d["mobs"], ...}
    # d["end"] = the last story frame used; d["freeze"] = the frames the default hit-stop adds: cut the shot at
    # d["end"] + d["freeze"] to see it all

Each exchange is "<attacker> <move> <defender> <reaction>":
  moves      slash | slash2 | slash3 (a combo of 1-3 hits) | overhead (one downward chop) | jump (a jump slash)
  reactions  parry (every hit) | block (a guard over the whole move) | dodge (a roll back before the first hit) |
             hit (every hit lands: a flinch, red flash, pain face) | knock (the last hit throws it down, the ones
             before land) | stagger (the last hit shoves it back on its feet) | miss (nothing)
A fighter too far away for its move first runs in (a path walk with gait run); the two always face each other.
The moves that shift a body (roll, jump, knockback) are tracked the way the engine applies them (combat.ts
combatMove: the shift stays on the body, the path keys do not carry it), so the next exchange aims at the right
spot. Put "hitstop": true on the shot for the freeze on every contact. Sounds come from autocues.py, from these acts.
"""
import argparse
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mccheck"))
from check.motion import hitstop_hits  # noqa: E402  (direction.ts hitstopHits)

REACH = 1.6          # the gap (blocks) a sword exchange happens at
JUMP_LAND = 1.3      # a jump slash lands this far from the defender
RUN = 5.6 / 30       # blocks per frame when closing in (a sprint)
MOVES = {"slash": 1, "slash2": 2, "slash3": 3, "overhead": 1, "jump": 1}
REACTIONS = {"parry", "block", "dodge", "hit", "knock", "stagger", "miss"}


def yaw(dx, dz):
    """Minecraft yaw (deg) that looks along (dx, dz): 0 = +z, -90 = +x"""
    return round(math.degrees(math.atan2(-dx, dz)), 1)


def fwd(facing):
    """combat.ts combatMove: the forward unit vector [x, z] of a facing (deg)"""
    y = math.radians(-facing)
    return math.sin(y), math.cos(y)


class Fighter:
    def __init__(self, fid, at):
        self.id, self.path, self.off = fid, [float(at[0]), float(at[1])], [0.0, 0.0]
        self.keys, self.acts = [], []

    @property
    def seen(self):
        """where the body is drawn: the path point plus the combat shifts so far"""
        return [self.path[0] + self.off[0], self.path[1] + self.off[1]]


def duel(fighters, seq, f0=10, every=10, rest=6, y=0.0):
    """fighters: {id: (x, z)} (two of them); seq: exchange strings; returns {"acts", "mobs", "end"}"""
    if len(fighters) != 2:
        raise ValueError("a duel has two fighters")
    F = {k: Fighter(k, v) for k, v in fighters.items()}
    t = f0

    def face_all(f):
        a, b = F.values()
        for p, q in ((a, b), (b, a)):
            s, o = p.seen, q.seen
            k = {"f": f, "at": [round(p.path[0], 3), y, round(p.path[1], 3)], "facing": yaw(o[0] - s[0], o[1] - s[1])}
            if p.keys and p.keys[-1]["f"] == f:
                p.keys[-1].update(facing=k["facing"])      # a run ending here keeps its key (and gait)
            else:
                p.keys.append(k)

    face_all(0)
    for line in seq:
        w = line.split()
        if len(w) != 4 or w[0] not in F or w[2] not in F or w[0] == w[2] or w[1] not in MOVES or w[3] not in REACTIONS:
            raise ValueError(f"bad exchange {line!r}: '<attacker> <{'|'.join(MOVES)}> <defender> <{'|'.join(sorted(REACTIONS))}>'")
        A, mv, D, re = F[w[0]], w[1], F[w[2]], w[3]
        sa, sd = A.seen, D.seen
        gap = math.hypot(sd[0] - sa[0], sd[1] - sa[1])
        # close in: run until the gap is the reach (a jump slash covers up to 3 blocks itself)
        want = 3.0 if mv == "jump" else REACH
        if gap > want + 0.15:
            ux, uz = (sd[0] - sa[0]) / gap, (sd[1] - sa[1]) / gap
            d = gap - REACH if mv != "jump" else gap - want
            n = max(6, round(d / RUN))
            fy = yaw(ux, uz)
            A.keys.append({"f": t, "at": [round(A.path[0], 3), y, round(A.path[1], 3)], "facing": fy})
            A.path = [A.path[0] + ux * d, A.path[1] + uz * d]
            A.keys.append({"f": t + n, "at": [round(A.path[0], 3), y, round(A.path[1], 3)], "facing": fy, "gait": "run"})
            t += n
            sa = A.seen
            gap = math.hypot(sd[0] - sa[0], sd[1] - sa[1])
        face_all(t)
        fa = A.keys[-1]["facing"]
        chest = [round(sd[0], 3), y + 1.35, round(sd[1], 3)]
        n = MOVES[mv]
        first = t + 10                                        # the first contact, after the wind-up from guard
        hits = [first + i * every for i in range(n)]
        if mv == "jump":
            dist = max(0.0, gap - JUMP_LAND)
            first = t + 14 + 4                                 # crouch + air before the landing chop
            hits = [first]
            A.acts.append({"f": first, "kind": "jumpSlash", "len": 14, "height": 1.0, "dist": round(dist, 3),
                           **({"hit": D.id} if re not in ("dodge", "miss") else {})})
            fx, fz = fwd(fa)
            A.off = [A.off[0] + fx * dist, A.off[1] + fz * dist]
        else:
            act = {"f": first, "kind": "swordSlash", "n": n, "every": every, "target": chest}
            if mv == "overhead":
                act["slashes"] = ["down"]
            if re not in ("dodge", "miss"):
                act["hit"] = D.id
            A.acts.append(act)
        sa = A.seen
        if re == "parry":
            D.acts += [{"f": h, "kind": "parry", "len": 6} for h in hits]
        elif re == "block":
            D.acts.append({"f": hits[0] - 4, "kind": "swordBlock", "len": hits[-1] - hits[0] + 8})
        elif re == "dodge":
            dd = 1.5
            D.acts.append({"f": hits[0] - 6, "kind": "dodgeRoll", "way": "back", "dist": dd, "len": 12})
            dfa = D.keys[-1]["facing"]
            bx, bz = fwd(dfa)
            D.off = [D.off[0] - bx * dd, D.off[1] - bz * dd]
        elif re in ("knock", "stagger"):
            dist = 1.4 if re == "knock" else 0.6
            D.acts.append({"f": hits[-1], "kind": "knockback", "target": [round(sa[0], 3), y, round(sa[1], 3)], "dist": dist,
                           **({} if re == "knock" else {"down": False})})
            ex, ez = sd[0] - sa[0], sd[1] - sa[1]
            L = math.hypot(ex, ez) or 1.0
            D.off = [D.off[0] + ex / L * dist, D.off[1] + ez / L * dist]
        end = hits[-1] + rest + (44 if re == "knock" else 6 if re in ("stagger", "dodge") else 0)
        t = end
    face_all(t)
    acts = {k: v.acts for k, v in F.items()}
    freeze = sum(L for _, L in hitstop_hits({"hitstop": True, "acts": acts}))
    return {"acts": acts, "mobs": {k: v.keys for k, v in F.items()}, "end": t, "freeze": freeze}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], epilog=__doc__.split("\n\n", 1)[1],
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("exchanges", nargs="*", help='exchanges, e.g. "a slash3 b parry" "b jump a knock" (default: a demo)')
    ap.add_argument("--at", default="a:-1,0.5;b:1,0.5", help="fighters and their (x, z): 'a:-1,0.5;b:1,0.5'")
    ap.add_argument("--f0", type=int, default=10)
    a = ap.parse_args()
    fighters = {p.split(":")[0]: tuple(float(v) for v in p.split(":")[1].split(",")) for p in a.at.split(";")}
    seq = a.exchanges or ["a slash3 b parry", "b overhead a dodge", "a jump b knock"]
    print(json.dumps(duel(fighters, seq, a.f0), indent=1))


if __name__ == "__main__":
    main()
