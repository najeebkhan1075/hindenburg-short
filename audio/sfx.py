# Every sound effect + ambience bed of the Hindenburg short as a cue list timed to the
# narration (timeline.py / words.json), rendered into one stereo SFX stem.
# Levels follow the user's standard mix: each EVENT has a "naive" level (LU relative
# to the voice stem, measured as the event's max momentary loudness) and is placed
# SFX_DB = -6 dB under it; ambience BEDS (integrated loudness) are not reduced.
# All sound is original: synthesized in numpy/scipy by sfx_gen.py / instruments.py.
import math
import numpy as np
from dsp import (SR, ns, tt, rng, dbg, lp, hp, bp, peq, shelf, pan, st, place, fades, widen, make_ir, convolve_st,
                 momentary_max, integrated, colored, smooth_noise, modal)
import sfx_gen as G
import timeline as T

N = ns(T.DUR)
SFX_DB = -6.0


class Cue:
    def __init__(self, t, name, desc, gen, naive, kind="event", p=0.0, extra=0.0, lpf=None, send=0.12, group=None, cut=None):
        self.t, self.name, self.desc, self.gen, self.naive = t, name, desc, gen, naive
        self.kind, self.p, self.extra, self.lpf, self.send, self.cut = kind, p, extra, lpf, send, cut
        self.group = group or name
        self.applied = naive + (SFX_DB if kind == "event" else 0.0) + extra
        self.measured = None


def _cut(gen, dur, fin, fout):
    def g():
        x, a = gen()
        return fades(x, fin, fout), a
    return g


def _env(gen, dur, fin, fout):
    return _cut(gen, dur, fin, fout)


def _field(dur, r):
    n = ns(dur)
    x = G.breeze(dur, r, 0.9, 0.15, 850)
    x += pan(G.bird_chirps(dur, r, 0.4, "sparrow") * 0.07, 0.5)
    x += pan(G.bird_chirps(dur, r, 0.25, "sparrow") * 0.05, -0.6)
    x += pan(G.flag_flutter(dur, r) * 0.25, 0.3)
    return x


def _fire(dur, r):
    """hydrogen fire roar: low broadband roar that grows cell by cell + crackle pops."""
    n = ns(dur)
    t = np.arange(n) / SR
    roar = lp(colored(n, r, -0.4), 750, 1) * (0.7 + 0.3 * smooth_noise(n, r, 0.7))
    roar = st(roar) * 1.15
    crack = G.rattle(dur, r, density=45, heavy=True)
    crack = pan(crack, 0.0) if np.ndim(crack) == 1 else crack
    env = np.interp(t, [0, dur * 0.5, dur], [0.55, 0.9, 1.0])
    return roar * env[None, :] + crack * 0.5 * env[None, :]


def _inflate(dur, r):
    """balloon filling: rising air hiss."""
    n = ns(dur)
    t = np.arange(n) / SR
    hiss = bp(colored(n, r, 0.6), 2400, 6000, 1)
    env = np.interp(t, [0, dur * 0.7, dur], [0.25, 0.9, 0.4])
    return st(hiss) * env


def _drone(dur, r):
    """airship engines on approach: low modal hum + soft prop wash."""
    hum = modal(dur, [(55, 1.0, 0.35), (110, 0.55, 0.25), (165, 0.3, 0.15)], r) * 0.9
    wash = G.whoosh(dur, r, 0.18, 200, 900, 0.9, 0.3, 0.1)
    return st(hum) + wash


def _murmur(dur, r, voices, early=False):
    n = ns(dur)
    out = np.zeros((2, n))
    for v in range(voices):
        kind = r.uniform()
        base, scale = ((r.uniform(95, 140), r.uniform(0.95, 1.05)) if kind < 0.45 else
                       (r.uniform(175, 235), r.uniform(1.12, 1.2)) if kind < 0.85 else (r.uniform(260, 330), r.uniform(1.25, 1.35)))
        y = G.babble(dur, r, base, scale, r.uniform(3.6, 4.8), r.uniform(0.55, 0.8), fmax=3400)
        y = lp(y, r.uniform(2200, 3600), 1) * r.uniform(0.3, 1.0)
        out += pan(y, r.uniform(-0.85, 0.85))
    if early:
        for k in range(4):
            h = G.hurrah(r, r.uniform(110, 230), r.uniform(1.0, 1.18))
            place(out, pan(lp(h, 3000, 1) * 0.5, r.uniform(-0.8, 0.8)), r.uniform(0.2, 1.6))
    return fades(out, 0.25, 0.8)


def _cheer(dur, r):
    n = ns(dur)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    for v in range(26):
        kid = v % 6 == 5
        base = r.uniform(270, 340) if kid else (r.uniform(105, 160) if v % 2 else r.uniform(180, 250))
        scale = 1.3 if kid else (1.0 if v % 2 else 1.15)
        for rep in range(1 + int(r.uniform() < 0.4)):
            h = G.hurrah(r, base * r.uniform(0.97, 1.05), scale, kid)
            tm = r.uniform(0.25, 1.1) + rep * r.uniform(0.75, 1.0)
            place(out, pan(lp(h, 4000, 1) * r.uniform(0.35, 1.0), r.uniform(-0.9, 0.9)), tm)
    env = np.interp(t, [0, 0.4, 1.0, 1.9, 3.4], [0.0, 0.5, 1.0, 0.75, 0.0])
    out += G.applause(dur, r, 40, env) * 0.9
    return fades(out, 0.05, 0.5)


def _groans(r, parts):
    out = np.zeros((2, ns(0.9)))
    for tm, kd, g in parts:
        o = G.oof(r, kd, base=r.uniform(90, 125), scale=r.uniform(0.95, 1.05))
        place(out, pan(o * g, r.uniform(-0.6, 0.6)), tm)
    return out


def _pad(x, dur):
    """pad (or trim) a mono clip to exactly dur seconds so `+` never broadcasts wrong"""
    n = ns(dur)
    x = np.asarray(x, float)
    if len(x) >= n:
        return x[:n]
    return np.pad(x, (0, n - len(x)))


def _thud(r, big=1.0):
    """soft rope-catch thud: low modal thump + canvas rustle"""
    y = modal(0.35, [(95, 1.0, 0.09), (180, 0.6, 0.05), (320, 0.3, 0.03)], r) * big
    y += bp(r.standard_normal(ns(0.35)), 800, 3500, 1) * np.exp(-tt(0.35) / 0.05) * 0.25 * big
    return y


def _crash(r):
    """the bow crashes down: splintering crack + deep modal boom + dust whoosh"""
    y = G.wood_crack(r) * 1.0
    boom = modal(1.4, [(55, 1.0, 0.45), (110, 0.6, 0.3), (220, 0.3, 0.15)], r)
    y = np.pad(y, (0, max(0, ns(1.4) - len(y))))[: ns(1.4)] + boom
    y += G.whoosh(1.4, r, 0.5, 150, 900, 1.0, 0.4, 0.1)
    return y


def cues():
    C = []
    R = rng(1937)
    rr = lambda: rng(int(R.integers(1 << 30)))
    add = C.append

    # ------------------------------------------------ ambience beds (not reduced by the -6 dB event rule)
    add(Cue(0.0, "amb_field", "Lakehurst field day air: breeze, birds, flags (hook-setting-action)",
            _cut(lambda: (_field(T.FLAME, rng(1)), 0.0), T.FLAME, 0.4, 0.5), -30, "bed", send=0.0))
    add(Cue(T.FLAME, "amb_fire", "hydrogen fire roar bed, growing cell by cell (flame through deadpan)",
            _env(lambda: (_fire(T.RETURN - T.FLAME, rng(41)), 0.0), T.RETURN - T.FLAME, 0.2, 0.6),
            -19, "bed", send=0.0))
    add(Cue(T.RETURN, "amb_field2", "quiet field air returns: breeze, faint birds (deadpan-balloon-callback)",
            _cut(lambda: (_field(T.DUR - T.RETURN, rng(52)), 0.0), T.DUR - T.RETURN, 0.5, 0.05), -30, "bed", send=0.0))

    # ------------------------------------------------ crowd (setting)
    add(Cue(T.HOOK_END, "crowd_murmur", "Lakehurst onlookers on the field: murmur of ~22 voices, a few early hurrahs",
            lambda: (_murmur(8.5, rng(21), 22, early=True), 0.0), -10, lpf=3600, send=0.35))
    add(Cue(14.37, "crowd_cheer", "crowd cheers on 'seventeen times': hurrahs, kids, applause swell",
            lambda: (_cheer(2.8, rng(22)), 0.0), -6, lpf=5000, send=0.35))

    # ------------------------------------------------ landing (action)
    add(Cue(T.LANDING, "engine_drone", "airship engines on approach: low hum + prop wash as she comes in to land",
            lambda: (_drone(T.FLAME - T.LANDING, rng(15)), 0.0), -12, send=0.12))
    add(Cue(T.ROPES, "ropes_catch", "ground crew catches the ropes: canvas whoosh + rope thuds",
            lambda: (G.whoosh(0.9, rng(16), 0.3, 300, 1800, 0.8, 0.2, 0.15) + _pad(_thud(rng(17), 1.0), 0.9), 0.0),
            -8, send=0.12))

    # ------------------------------------------------ the fire: flame, race, tail drop, crash
    add(Cue(T.FLAME, "flame_ignition", "a small flame appears at the tail: sharp ignition whoosh + first crackle",
            lambda: (G.whoosh(1.6, rng(24), 0.5, 400, 2600, 1.0, 0.25, 0.15)
                     + G.rattle(1.6, rng(25), density=30, heavy=False) * 0.6, 0.0), -5, send=0.2))
    add(Cue(T.FIRE_RACE, "fire_race", "the fire races forward, cell by cell: roar swell + crackle burst",
            lambda: (G.whoosh(2.2, rng(26), 0.6, 250, 2000, 1.0, 0.2, 0.12)
                     + G.rattle(2.2, rng(27), density=55, heavy=True) * 0.7, 0.0), -6, send=0.2))
    add(Cue(T.TAIL_DROP, "tail_groan", "the tail drops: metal structure groans as the stern falls",
            lambda: (G.whoosh(2.0, rng(28), 0.4, 200, 1400, 1.0, 0.25, 0.12)
                     + st(G.creak(2.0, rng(29), 40, 90, G.CHAIN, [(0, 0), (0.5, 1), (1, 0.6)], 0.25, 0.05) * 0.9), 0.0),
            -7, send=0.15))
    add(Cue(T.NOSE + 1.3, "metal_tear", "the whole ship falls from the sky: structure tears + splintering crack",
            lambda: (np.pad(G.timber_tear(rng(30), 0.8) * 0.9, (0, ns(1.6) - ns(0.8))) + _pad(G.wood_crack(rng(31)) * 0.8, 1.6), 0.0),
            -5, send=0.15))
    add(Cue(T.CRASH, "crash_big", "BIG CRASH as the bow hits the field: crack + deep boom + dust",
            lambda: (_crash(rng(32)), 0.0), -2, send=0.15))

    # ------------------------------------------------ deadpan: survivors + "Oh, the humanity!"
    add(Cue(T.UNLUCKY + 0.2, "groans", "a few quiet groans from the field on 'Unluckily...'",
            lambda: (_groans(rng(33), [(0.0, "ugh", 1.0), (0.15, "ow", 0.6)]), 0.0), -14, lpf=5000, send=0.2, group="groans"))
    add(Cue(T.HUMANITY, "crowd_gasp", "the crowd gasps on 'Oh, the humanity!': a cried 'whoa' + held breath",
            lambda: (G.whoa(rng(34), 190, 0.9) * 0.7 + G.whoosh(0.9, rng(35), 0.15, 400, 1200, 0.8, 0.3, 0.1), 0.0),
            -9, send=0.2))

    # ------------------------------------------------ balloon analogy
    add(Cue(T.BALLOON, "balloon_inflate", "filling a balloon with stove gas: rising air hiss",
            lambda: (_inflate(2.9, rng(36)), 0.0), -11, send=0.1))
    add(Cue(T.POP, "balloon_pop", "one tiny spark: the balloon pops + a lick of flame",
            lambda: (G.bolt_snap(rng(37)) * 1.0 + _pad(G.whoosh(0.7, rng(38), 0.4, 500, 3000, 0.9, 0.2, 0.15), 1.6), 0.0),
            -6, send=0.1))
    add(Cue(T.STATIC, "static_crackle", "static electricity on the skin: faint crackle + tiny clinks",
            lambda: (G.rattle(1.8, rng(39), density=25, heavy=False) * 0.5
                     + _pad(G.clink(rng(40), 2400, 0.1) * 0.4, 1.8), 0.0), -12, send=0.1))

    # ------------------------------------------------ callback
    for k, tm in enumerate([T.FAMOUS + 0.3, T.FAMOUS + 1.1, T.FAMOUS + 1.9]):
        add(Cue(tm, "field_step", f"quiet footstep {k + 1}/3 on the field as visitors pass",
                (lambda r=rr(): (G.stroll_step(r, 0.4) * 0.8, 0.0)), -16, p=0.2 - 0.2 * k, send=0.2, group="field_step"))
    add(Cue(67.5, "final_chime", "soft triangle chime on the final chord",
            lambda: (G.clink(rng(63), 2600, 0.5) * 0.7, 0.0), -12, p=0.3, send=0.25))
    return C


# ================================================================ render
def render(v_ref, on_event=None):
    """v_ref = integrated loudness of the voice stem (stereo). Returns (stereo stem, cue list with measured levels)."""
    C = cues()
    out = np.zeros((2, N))
    send = np.zeros(N)
    for c in C:
        x, anchor = c.gen()
        x = np.asarray(x, float)
        x = pan(x, c.p) if x.ndim == 1 else x
        if c.cut is not None:
            k = ns(c.cut - (c.t - anchor))
            if 0 < k < x.shape[1]:
                x = fades(x[:, :k], 0.0, 0.02)
        tgt = v_ref + c.applied
        cur = momentary_max(x) if c.kind == "event" else integrated(x)
        if np.isfinite(cur):
            x = x * dbg(tgt - cur)
        if c.lpf:
            x = lp(x, c.lpf, 1)
        c.measured = momentary_max(x) - v_ref if c.kind == "event" else integrated(x) - v_ref
        t0 = c.t - anchor
        place(out, x, t0)
        if on_event:
            on_event(c, x, t0)
        if c.send > 0:
            G._place_mono(send, c.send * x.mean(0), t0)
    field = make_ir(1.1, 77, pre=0.01, hf=1.6, early=[(0.09, 0.45, -0.5), (0.14, 0.3, 0.6), (0.23, 0.2, -0.2)])
    out += 0.55 * convolve_st(send, field)
    out = hp(out, 25, 2)
    end = ns(T.DUR - 0.12)
    out[:, end:] *= np.linspace(1, 0, N - end)[None, :] ** 2
    return out, C
