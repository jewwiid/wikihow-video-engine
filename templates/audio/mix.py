#!/usr/bin/env python3
"""Music + SFX + voice mix for a wikiHow reel, driven by timeline.json (no hard-coded times).

    python3 mix.py            (run from the reel folder; writes audio/mix.wav)

Everything is synthesised here (numpy/scipy): no samples, no paid audio. Ported from the Sag x Scorpio reel's audio.py.
SFX follow the timeline's events: a whoosh into every whip cut, a pop on every cue, and named sounds for
special cues / gags (see SPECIAL below). Music: playful pizzicato + glockenspiel in D major, a minor turn
for "deal_breaker" beats, strings under the verdict and CTA. The voice is ducked over the music.
"""
import json, numpy as np, soundfile as sf
from scipy import signal
SR = 44100
TL = json.load(open('timeline.json'))
DUR = TL['dur'] + .2
N = int(DUR * SR)
rng = np.random.default_rng(3)
def T(n): return np.arange(n) / SR
def env(n, a=.005, d=.2, curve=4):
    t = T(n); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) * curve / max(d, 1e-4))
def place(buf, x, at, g=1.0):
    i = int(at * SR); j = min(len(buf), i + len(x))
    if i < 0 or i >= len(buf): return
    buf[i:j] += x[:j - i] * g
def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), min(hi / (SR / 2), .99)], 'band'); return signal.lfilter(b, a, x)
def lp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), 'low'); return signal.lfilter(b, a, x)
def hp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), 'high'); return signal.lfilter(b, a, x)

# ---------------- SFX ----------------
def whoosh(dur=.35, up=True):
    n = int(dur * SR); x = rng.standard_normal(n); t = T(n)
    lo, hi = bp(x, 250, 1200), bp(x, 1500, 6000); k = np.linspace(0, 1, n) if up else np.linspace(1, 0, n)
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    return (lo * (1 - k) + hi * k) * e * 1.6
def thud(f0=70, dur=.35, g=1):
    n = int(dur * SR); t = T(n); f = f0 * (1 + 1.5 * np.exp(-t * 30))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 12)
    x += lp(rng.standard_normal(n), 900) * np.exp(-t * 40) * .6
    return x * g
def clang(f0=520, dur=1.0):
    n = int(dur * SR); t = T(n); x = np.zeros(n)
    for k, (r, a, d) in enumerate([(1, 1, 5), (2.76, .6, 7), (5.4, .4, 10), (8.9, .25, 14), (1.5, .5, 6)]):
        x += a * np.sin(2 * np.pi * f0 * r * t + k) * np.exp(-t * d)
    x += hp(rng.standard_normal(n), 2000) * np.exp(-t * 60) * .8
    return x * .5 + thud(90, dur, .7)[:n]
def pluck(f, dur=.5, bright=.5):
    n = int(dur * SR); p = int(SR / f); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]; buf[i % p] = bright * buf[i % p] + (1 - bright) * .5 * (buf[i % p] + buf[(i + 1) % p]) * .996 if False else .5 * (buf[i % p] + buf[(i + 1) % p]) * .995
    return out
def chime(f=1760, dur=.8):
    n = int(dur * SR); t = T(n)
    return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.01 * t) + .3 * np.sin(2 * np.pi * f * 3 * t)) * np.exp(-t * 6) * np.minimum(1, t / .003) * .5
def sparkle_sfx():
    out = np.zeros(int(.7 * SR))
    for i, f in enumerate([2093, 2637, 3136, 4186]): place(out, chime(f, .5) * .5, i * .05)
    return out
def tick(): n = int(.04 * SR); t = T(n); return hp(rng.standard_normal(n), 3000) * np.exp(-t * 200) * .8 + np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 150) * .4
def pop(f=600):
    n = int(.12 * SR); t = T(n); fr = f * (1 + 2 * t * 10); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 40)
def boing(f=220, dur=.5):
    n = int(dur * SR); t = T(n); fr = f * (1 + .35 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 3)) * (1 + t)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 5) * .6
def tweet():
    out = np.zeros(int(1.2 * SR))
    for i in range(4):
        n = int(.1 * SR); t = T(n); fr = 3200 + 900 * np.sin(2 * np.pi * 30 * t)
        place(out, np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.sin(np.pi * t / .1) * .25, i * .25)
    return out
def scribble(dur=.18):
    n = int(dur * SR); t = T(n); return bp(rng.standard_normal(n), 1500, 6000) * (0.5 + .5 * np.sin(2 * np.pi * 30 * t)) * np.sin(np.pi * t / dur) * .5
def riser(dur=2.8):
    n = int(dur * SR); t = T(n); f = 200 * (2 ** (t / dur * 2.5))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * .3 + bp(rng.standard_normal(n), 800, 5000) * .3 * (t / dur)
    return x * (t / dur) ** 2
def waves(dur):
    n = int(dur * SR); t = T(n); x = lp(rng.standard_normal(n), 700, 2)
    return x * (0.5 + .5 * np.sin(2 * np.pi * t / 4.5) ** 2) * .5
def heartbeat():
    out = np.zeros(int(.8 * SR)); place(out, thud(55, .3, .8), 0); place(out, thud(50, .3, .6), .22); return out

BPM = 132  # dotted-quarter = beat; eighth = 60/BPM/... use eighth duration
E8 = 60 / BPM / 2 * 1.0  # eighth note seconds (6/8 feel)
def midi(m): return 440 * 2 ** ((m - 69) / 12)
def saw_pad(f, dur, g=.2):
    n = int(dur * SR); t = T(n); vib = 1 + .004 * np.sin(2 * np.pi * 5.5 * t)
    ph = np.cumsum(f * vib) / SR; x = 2 * (ph % 1) - 1 + .6 * (2 * ((ph * 1.005) % 1) - 1)
    x = lp(x, 1400); e = np.minimum(1, t / .06) * np.minimum(1, (dur - t) / .08)
    return x * e * g
plk_cache = {}

# ---------------- music bed: light pizzicato + glockenspiel, minor turn for the deal-breaker ----------------
# ---- whimsical comedic underscore (replaces jig) ----
BEAT = 60 / 104
def pizz(m, dur=.45, g=1.0):
    k = ('pz', m, round(dur, 2))
    if k not in plk_cache:
        x = pluck(midi(m), dur); n = len(x); t = T(n)
        x = bp(x, 180, 3500) * np.exp(-t * 7) + bp(rng.standard_normal(n), 1500, 5000) * np.exp(-t * 300) * .15
        plk_cache[k] = x / (np.max(np.abs(x)) + 1e-9)
    return plk_cache[k] * g
def glock(m, dur=1.2, g=1.0):
    n = int(dur * SR); t = T(n); f = midi(m)
    x = (np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6) + .15 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 12))
    return x * np.exp(-t * 3.5) * np.minimum(1, t / .002) * .5 * g
def reed(m, dur=.22, g=1.0):
    n = int(dur * SR); t = T(n); f = midi(m); ph = (f * t) % 1
    x = lp(np.sign(np.sin(2 * np.pi * ph)) * .6 + (2 * ph - 1) * .4, 900)
    return x * np.minimum(1, t / .015) * np.exp(-t * 6) * np.minimum(1, (dur - t) / .03) * .5 * g
def strings(ms, dur, g=1.0):
    n = int(dur * SR); t = T(n); x = np.zeros(n)
    for m in ms:
        for d in (-.004, 0, .005):
            ph = np.cumsum(midi(m) * (1 + d) * (1 + .003 * np.sin(2 * np.pi * 5 * t))) / SR; x += 2 * (ph % 1) - 1
    x = lp(x / (len(ms) * 3), 1100); e = np.minimum(1, t / .5) * np.minimum(1, (dur - t) / .5)
    return x * e * g
# progressions (root, chord tones) in midi
DM = [(38, (62, 65, 69)), (43, (62, 67, 71)), (38, (62, 65, 69)), (45, (61, 64, 67))]   # Dm G Dm A7
DMAJ = [(38, (62, 66, 69)), (43, (62, 67, 71)), (45, (61, 64, 69)), (38, (62, 66, 69))]  # D G A D
motif = [(0, 74), (.5, 77), (1, 81), (2, 79), (2.5, 77), (3, 76)]  # glock line over 1 bar
def playful(t0, t1, prog, g=1.0, glock_on=True, stabs=True):
    t = t0; bar = 0
    while t < t1 - .05:
        root, ch = prog[bar % 4]
        place(music, pizz(root, .5, .9), t, g); place(music, pizz(root + 7, .5, .7), t + 2 * BEAT, g)
        if stabs:
            for bt in (1, 3): 
                for m in ch: place(music, pizz(m - 12, .3, .28), t + bt * BEAT, g)
        if glock_on and bar % 2 == 0:
            for (bt, m) in motif:
                mm = m if prog is DM else m + (1 if m % 12 in (5,) else 0)
                if t + bt * BEAT < t1: place(music, glock(mm, 1.0, .35), t + bt * BEAT, g)
        t += 4 * BEAT; bar += 1
def sneak(t0, t1, g=1.0):
    steps = [38, 38, 41, 40, 39, 38, 36, 37]
    t = t0; i = 0
    while t < t1 - .05:
        place(music, reed(steps[i % 8] + 12, .2, .8), t, g); place(music, pizz(steps[i % 8], .35, .6), t, g)
        t += BEAT * (1 if i % 2 == 0 else 1); i += 1


# ---------------- SFX from the timeline ----------------
sfx = np.zeros(N)
def snap(): n = int(.15 * SR); return hp(rng.standard_normal(n), 1500) * np.exp(-T(n) * 30)
SPECIAL = {
    # cue names
    'heart': lambda t: place(sfx, sparkle_sfx(), t, .3),
    'step': lambda t: place(sfx, sparkle_sfx(), t, .25),
    'main': lambda t: place(sfx, thud(55, .5, 1), t, .7),
    'tug': lambda t: None,
    'run': lambda t: (place(sfx, snap(), t, .4), place(sfx, boing(240, .45), t + .02, .35), [place(sfx, thud(150, .07, .3), t + .12 + i * .11) for i in range(6)]),
    'jealous': lambda t: place(sfx, riser(1.0) * .5, t - .2, .3),
    'number': lambda t: ([place(sfx, tick(), t + .16 + i * .065, .3) for i in range(14)], place(sfx, chime(1046, 1.2), t + 1.08, .4)),
    'score': lambda t: (place(sfx, thud(70, .4, .8), t, .5), place(sfx, sparkle_sfx(), t + .02, .45)),
    'myth': lambda t: place(sfx, thud(60, .4, .8), t + .35, .5),
    'fact': lambda t: (place(sfx, thud(80, .4, .8), t + .35, .5), place(sfx, sparkle_sfx(), t + .4, .3)),
    # gags
    'gag:fall_heart': lambda t: (place(sfx, whoosh(.5, False), t, .35), place(sfx, thud(60, .45, 1), t + .55, .7), place(sfx, heartbeat(), t + .74, .45)),
    'gag:point_up': lambda t: place(sfx, chime(1320, 1.0), t, .25),
    'gag:crystal_ball': lambda t: place(sfx, sparkle_sfx(), t, .3),
    'gag:high_five': lambda t: place(sfx, clang(900, .4) * .4, t, .5),
    'gag:heart_sleeve': lambda t: place(sfx, boing(300, .35), t, .3),
    'gag:float_heart': lambda t: place(sfx, sparkle_sfx(), t, .3),
    'gag:jump': lambda t: place(sfx, boing(260, .4), t, .25),
}
done = set()
for i, B in enumerate(TL['beats']):
    if B['tr'] == 'whip' and i < len(TL['beats']) - 1: place(sfx, whoosh(.36), B['end'] - .22, .32)
    place(sfx, pop(520 + (i % 5) * 60), B['start'] + .06, .28)       # header / title pop
    for e in B['events']:
        key = ('gag:' + e['gag']) if 'gag' in e else e['cue']
        if (key, round(e['t'], 2)) in done: continue
        done.add((key, round(e['t'], 2)))
        if key in SPECIAL: SPECIAL[key](e['t'])
        elif 'gag' not in e: place(sfx, pop(520 + (int(e['t'] * 10) % 5) * 60), e['t'], .28)

# ---------------- music ----------------
music = np.zeros(N)
fin = next((B['start'] for B in TL['beats'] if B['type'] == 'verdict'), None)
def mood(B):
    if B['type'] == 'deal_breaker': return 'tense'
    if fin is not None and B['start'] >= fin: return 'finale'
    if B['type'] == 'poll': return 'stat'
    return 'main'
segs = []   # merge neighbouring beats of the same mood so the groove doesn't restart at every cut
for B in TL['beats']:
    m = mood(B)
    if segs and segs[-1][2] == m: segs[-1][1] = B['end']
    else: segs.append([B['start'], B['end'], m])
for s, e, m in segs:
    e = min(e, DUR - .3)
    if m == 'tense': playful(s, e, DM, .6, glock_on=False); place(music, strings((50, 57, 62), e - s, .3), s)
    elif m == 'finale':
        for k_, mm in enumerate([62, 66, 69, 74, 78, 81]): place(music, glock(mm, .9, .3), s + k_ * .09)
        playful(s, e, DMAJ, .95, glock_on=True)
    elif m == 'stat': playful(s, e, DMAJ, .75, glock_on=False)
    else: playful(s, e, DMAJ, .8, glock_on=True)
if fin is not None: place(music, strings((50, 57, 62, 66), DUR - fin, .35), fin)
music = lp(music, 6000)

# ---------------- VO + mix ----------------
vo, vsr = sf.read('audio/vo.wav')
if vo.ndim > 1: vo = vo.mean(1)
vo = signal.resample_poly(vo, SR, vsr); vo = hp(vo, 90)
envv = lp(np.abs(signal.hilbert(vo)), 20)
vo = vo * np.where(envv > .15, (.15 / np.maximum(envv, 1e-6)) ** .4, 1.0)
vo = vo / np.max(np.abs(vo)) * .9
VO = np.zeros(N); VO[:min(N, len(vo))] = vo[:N]
duck = 1 - .55 * np.clip(lp(np.abs(VO), 6) / .05, 0, 1)
mix = VO + music * .22 * duck + sfx * .7
out = np.stack([mix, mix], 1)
fl = int(.5 * SR); out[-fl:] *= np.linspace(1, 0, fl)[:, None]
out = out / np.max(np.abs(out)) * .89
sf.write('audio/mix.wav', out, SR)
print('mix done', round(len(out) / SR, 2), 's, rms dB', round(20 * np.log10(np.sqrt(np.mean(out ** 2))), 1))
