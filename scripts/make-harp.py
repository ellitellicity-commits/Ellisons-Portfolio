"""The harp that welcomes the visitor into the room (owner, 2026-12-23, #125: "more of a harp playing once it is done
loading, just that"). One flourish: a run up the strings of a C major pentatonic, quicker as it climbs, and a soft
rolled chord it lands on. Every note is a recorded one from VSCO 2 Community Edition's harp (CC0, credited on
/credits; docs/licenses/vsco-harp.txt), moved by at most two semitones to the strings it has no recording of.

  python3 -I scripts/make-harp.py art/sounds/src/vsco-harp/notes art/sounds/src/vsco-harp/harp-welcome.wav

The notes (Strings/Harp/KSHarp_*.wav) are at https://github.com/sgossner/VSCO-2-CE. Then: npx tsx scripts/build-sounds.ts
"""
import glob
import math
import os
import re
import sys
import wave

import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
RATE = 44100
NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
midi = lambda n: 12 * (int(n[1:]) + 1) + NAMES[n[0]]


def read(path):
    with wave.open(path) as w:
        assert (w.getframerate(), w.getsampwidth()) == (RATE, 2), path
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, w.getnchannels()).astype(np.float64) / 32768
    start = np.argmax(np.abs(a).max(1) > 0.02 * np.abs(a).max())  # the moment it is plucked
    a = a[max(0, start - 60):]
    return a / np.abs(a[: RATE // 2]).max()


notes = {midi(re.search(r"_([A-G]\d)_", f)[1]): read(f) for f in sorted(glob.glob(os.path.join(SRC, "KSHarp_*.wav")))}


def string(m):
    near = min(notes, key=lambda k: abs(k - m))
    assert abs(near - m) <= 2, m
    a, r = notes[near], 2 ** ((m - near) / 12)
    t = np.arange(0, len(a) - 1, r)
    i = t.astype(int)
    f = (t - i)[:, None]
    return a[i] * (1 - f) + a[i + 1] * f


LENGTH = 4.6
out = np.zeros((int(LENGTH * RATE), 2))


def pluck(m, at, loud, ring=9.0):
    a = string(m)
    s = int(at * RATE)
    a = a[: len(out) - s] * loud
    a = a * np.exp(-np.arange(len(a)) / RATE / ring)[:, None]
    pan = 0.5 + 0.22 * (m - 66) / 30  # the low strings a little to the left
    out[s:s + len(a)] += a * np.array([math.cos(pan * math.pi / 2), math.sin(pan * math.pi / 2)]) * 1.4


scale = [m for m in range(midi("C3"), midi("C6") + 1) if m % 12 in (0, 2, 4, 7, 9)]
n = len(scale)
at = 0.0
for i, m in enumerate(scale):
    x = i / (n - 1)
    pluck(m, at, 0.20 + 0.30 * x * x, ring=0.9 + 0.5 * x)  # the run's strings are left to ring only a little
    at += 0.105 - 0.045 * math.sin(math.pi * min(1, x * 1.05) * 0.8)
land = at + 0.10
for k, (m, loud) in enumerate(((midi("C3"), 0.42), (midi("G3"), 0.36), (midi("E4"), 0.40), (midi("C5"), 0.42), (midi("G5"), 0.38), (midi("E6"), 0.30))):
    pluck(m, land + 0.045 * k, loud)
# a small room round it: a few soft, late copies, each duller
rng = np.random.default_rng(7)
wet = np.zeros_like(out)
for d in np.linspace(0.021, 0.62, 34):
    s = int((d + rng.uniform(-0.004, 0.004)) * RATE)
    wet[s:] += out[:-s][:, ::(1 if rng.random() < 0.5 else -1)] * 0.085 * math.exp(-d / 0.26)
k = 24
wet = np.apply_along_axis(lambda c: np.convolve(c, np.ones(k) / k, "same"), 0, wet)
out += wet
fade = int(1.5 * RATE)
out[-fade:] *= (0.5 + 0.5 * np.cos(np.linspace(0, math.pi, fade)))[:, None]
out *= 0.6 / np.abs(out).max()
with wave.open(OUT, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(RATE)
    w.writeframes((out * 32767).astype(np.int16).tobytes())
print("HARP DONE", f"{LENGTH} s, lands at {land:.2f} s, {n} strings")
