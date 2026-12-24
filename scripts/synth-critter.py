"""PomodoroCritter's critter, heard (owner, 2026-12-23, #125: "should also make a sound effect when screaming ... a cutesy
hold, and one for when it's back climbing back up"). Two sounds, synthesized here, so they are the site's own, and as long as
what they go with (src/house/critter.ts):

  wail.wav    a small held "waaaah" as it slides off its block, wobbling out while it dangles from the corner
  climb.wav   it pulls itself up ("hnng"), paw over paw ("hup, hup"), slips back ("eep!"), goes on, and is there ("ta-da!")

    python3 scripts/synth-critter.py      -> art/sounds/src/original-voice/critter-wail.wav, critter-climb.wav
"""
import os
import wave

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "art", "sounds", "src", "original-voice")
# vowels as three resonances, Hz: a mouth much smaller than the flasks'
A, E, I, O, U = (1150, 1900, 3600), (800, 2600, 3800), (520, 3100, 4200), (760, 1300, 3500), (520, 1100, 3300)


def curve(points, n):
    """A line through (0..1, value), eased from point to point."""
    x, y = zip(*points)
    t, out = np.linspace(0, 1, n), np.zeros(n)
    for a, b, p, q in zip(x, x[1:], y, y[1:]):
        m = (t >= a) & (t <= b)
        k = (t[m] - a) / (b - a)
        out[m] = p + (q - p) * k * k * (3 - 2 * k)
    return out


def sing(sec, pitch, mouth, loud, wobble=None):
    """`pitch`, `loud`: points; `mouth`: (0..1, vowel) points; `wobble`: (Hz, points of its depth in Hz)."""
    n = int(sec * SR)
    f0 = curve(pitch, n)
    if wobble:
        f0 = f0 + curve(wobble[1], n) * np.sin(2 * np.pi * wobble[0] * np.arange(n) / SR)
    phase = np.cumsum(f0) / SR
    res = [curve([(p, v[i]) for p, v in mouth], n) for i in range(3)]
    out = np.zeros(n)
    for k in range(1, 11):
        f = k * f0
        shape = sum(g / (1 + ((f - r) / w) ** 2) for r, w, g in zip(res, (330, 420, 600), (1.0, 0.5, 0.16)))
        out += np.where(f < 9000, (0.12 / k + shape) / k ** 0.7, 0) * np.sin(2 * np.pi * k * phase)
    return out * curve(loud, n)


def put(track, at, x, gain=1.0):
    s = int(at * SR)
    x = x[: len(track) - s]
    track[s : s + len(x)] += gain * x / np.abs(x).max()


def save(name, x):
    x = x / np.abs(x).max() * 0.7
    with wave.open(os.path.join(OUT, name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    print(name, f"{len(x) / SR:.2f} s")


os.makedirs(OUT, exist_ok=True)
# ---- the scream: up, held, and wobbling away as it swings by its paws
save("critter-wail.wav", sing(
    1.3,
    [(0, 560), (0.13, 1010), (0.3, 1080), (0.62, 1040), (1, 690)],
    [(0, U), (0.12, A), (0.65, A), (1, O)],
    [(0, 0), (0.05, 0.9), (0.2, 1), (0.6, 0.85), (1, 0)],
    (8.5, [(0, 0), (0.25, 14), (0.6, 45), (1, 60)]),
))
# ---- the climb: seconds after it starts to pull itself up (critter.ts: PULLS, UP, BACK, ON, THERE)
up = np.zeros(int(3.0 * SR))
hup = lambda p, sec=0.12: sing(sec, [(0, p * 0.82), (0.45, p * 1.1), (1, p)], [(0, U), (0.5, A), (1, U)], [(0, 0), (0.18, 1), (0.5, 0.75), (1, 0)])
put(up, 0, sing(0.26, [(0, 470), (0.7, 640), (1, 600)], [(0, I), (1, I)], [(0, 0), (0.2, 0.7), (0.8, 1), (1, 0)], (26, [(0, 16), (1, 24)])), 0.5)
for i in range(4):
    put(up, 0.27 + 0.1875 * i, hup(600 + 45 * i), 0.55)
put(up, 1.0, sing(0.27, [(0, 1180), (0.2, 1240), (1, 720)], [(0, I), (1, E)], [(0, 0), (0.08, 1), (0.6, 0.8), (1, 0)], (13, [(0, 0), (1, 40)])), 0.8)
for i in range(5):
    put(up, 1.27 + 0.19 * i, hup(640 + 55 * i), 0.6)
put(up, 2.22, sing(0.13, [(0, 760), (0.4, 800), (1, 790)], [(0, U), (0.4, A), (1, A)], [(0, 0), (0.15, 1), (0.7, 0.7), (1, 0)]), 0.8)
put(up, 2.37, sing(0.55, [(0, 1000), (0.15, 1070), (1, 1050)], [(0, E), (0.2, A), (1, A)], [(0, 0), (0.08, 1), (0.45, 0.7), (1, 0)], (7, [(0, 0), (0.4, 18), (1, 26)])), 1.0)
save("critter-climb.wav", up)
