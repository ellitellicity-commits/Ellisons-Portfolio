"""The fanfare behind "Let's go!" on the loading screen's TV (owner, 2026-12-23, #125: "a pixelated sound ... you know that 1UP
pixelated sound? SOMETHING LIKE THAT"). An original tune in the voice of an old games console, two square waves and a triangle:
a quick run up as the button is pressed, two steps as the camera leaves the TV, and a bright chord as the room is there
(2 s: src/plain/tv.ts). It ends in D, the key of the music it follows. No game's melody is used.

    python3 scripts/synth-powerup.py      -> art/sounds/src/original-arcade/intro-powerup.wav
"""
import os
import re
import wave

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "art", "sounds", "src", "original-arcade")
LENGTH = 5.2
out = np.zeros(int(LENGTH * SR))


def hz(name):
    n, sharp, octave = re.match(r"([A-G])(#?)(\d)", name).groups()
    return 440 * 2 ** (("C D EF G A B".index(n) + bool(sharp) - 9) / 12 + int(octave) - 4)


def note(name, at, sec, loud, duty=0.25, ring=0.12, wobble=0.0, dry=False):
    """One key on the console: a pulse wave of that width, or (duty 0) a triangle; only the harmonics a speaker can carry."""
    n = int((sec + ring) * SR)
    t = np.arange(n) / SR
    f = hz(name) * (1 + wobble * np.sin(2 * np.pi * 6 * t) * np.clip((t - 0.25) / 0.4, 0, 1))
    phase = 2 * np.pi * np.cumsum(f) / SR
    x = np.zeros(n)
    k = 1
    while k * hz(name) < 9000:
        g = (2 / (np.pi * k)) * np.sin(np.pi * k * duty) if duty else ((-1) ** ((k - 1) // 2) * 0.81 / k**2 if k % 2 else 0)
        x += g * np.cos(k * phase) / (1 + (k * hz(name) / 5200) ** 2)  # (the edge taken off, it is played to ears)
        k += 1
    e = np.minimum(1, t / 0.003) * np.where(t < sec, 1 - 0.35 * t / sec, 0.65 * np.exp(-(t - sec) / (ring / 4)))
    for delay, g in ((0, 1.0),) if dry else ((0, 1.0), (0.155, 0.32), (0.31, 0.12)):  # its echo, as such games made it
        s = int((at + delay) * SR)
        y = (x * e * loud * g)[: len(out) - s]
        out[s : s + len(y)] += y


# the button: a run up, and a bounce on the top of it
for i, n in enumerate(["D5", "F#5", "A5", "D6", "B5", "E6"]):
    note(n, 0.066 * i, 0.058, 0.36)
note("A6", 0.40, 0.30, 0.36, wobble=0.006)
note("D3", 0, 0.12, 0.5, 0)
note("A3", 0.40, 0.22, 0.5, 0)
# out of the TV: two steps up
for at, bass, chord in ((0.95, "G3", ["G5", "B5", "D6", "G6"]), (1.45, "A3", ["A5", "C#6", "E6", "A6"])):
    note(bass, at, 0.36, 0.55, 0)
    for i in range(7):
        note(chord[[0, 1, 2, 3, 2, 1, 2][i]], at + 0.066 * i, 0.058, 0.32)
# the room: the chord broken up as fast as the console can, and a tune over it
land = 1.98
for bass, at, sec in (("D3", 0, 0.5), ("A3", 0.53, 0.24), ("D3", 0.8, 1.1)):
    note(bass, land + at, sec, 0.6, 0, ring=0.5)
for i in range(44):
    note(["D5", "F#5", "A5"][i % 3], land + i * 0.045, 0.04, 0.17 * (1 - i / 60), 0.5, ring=0.03, dry=True)
for n, at, sec in (("F#6", 0, 0.24), ("E6", 0.265, 0.11), ("F#6", 0.40, 0.11), ("A6", 0.53, 0.24)):
    note(n, land + at, sec, 0.34)
note("D7", land + 0.80, 0.95, 0.26, ring=0.9, wobble=0.006)
note("F#6", land + 0.80, 0.95, 0.2, ring=0.9, wobble=0.006)
# a last glitter
for i, n in enumerate(["A6", "D7", "F#7", "A7"]):
    note(n, land + 1.95 + 0.075 * i, 0.05, 0.13 - 0.015 * i, ring=0.25)
fade = int(0.8 * SR)
out[-fade:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, fade))
out *= 0.7 / np.abs(out).max()
os.makedirs(OUT, exist_ok=True)
with wave.open(os.path.join(OUT, "intro-powerup.wav"), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((out * 32767).astype("<i2").tobytes())
print("powerup:", LENGTH, "s")
