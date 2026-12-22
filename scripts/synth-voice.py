"""The voice of the house's talking objects (owner, 2026-12-22, #100): "The Flasks actually TALK this time",
the mailbox "talks saying hi". Short made-up syllables, no real words and nobody's voice: a soft buzz shaped
by three resonances (as a mouth shapes one), synthesized here, so it is the site's own.

    python3 scripts/synth-voice.py      -> art/sounds/src/original-voice/syllable-1..8.wav

Each speaker plays them at its own pitch and pace (src/house/voice.ts); what is said is always written out.
Seeded, so the same files come out every time.
"""
import os
import wave

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "art", "sounds", "src", "original-voice")
rng = np.random.default_rng(2212)
# vowels as (first, second, third resonance, Hz), a little high: a small round character
A, E, I, O, U = (880, 1500, 2900), (600, 2100, 3000), (380, 2600, 3300), (560, 1000, 2800), (400, 900, 2700)
# (how it starts, the vowel it opens on, the vowel it ends on, seconds, pitch at the start and end, Hz)
SYLLABLES = [
    ("m", A, A, 0.120, 300, 318), ("b", O, O, 0.105, 292, 280), ("n", I, I, 0.110, 322, 338), ("w", U, A, 0.130, 288, 312),
    ("d", E, E, 0.100, 310, 300), ("y", I, O, 0.130, 326, 300), ("l", A, E, 0.120, 304, 322), ("p", O, U, 0.105, 312, 286),
]


def resonate(x, freqs, width):
    """A two-pole resonance whose frequency moves over the sound."""
    y = np.zeros_like(x)
    r = np.exp(-np.pi * width / SR)
    c = 2 * r * np.cos(2 * np.pi * freqs / SR)
    y1 = y2 = 0.0
    for i in range(len(x)):
        y0 = (1 - r) * x[i] + c[i] * y1 - r * r * y2
        y[i], y2, y1 = y0, y1, y0
    return y


def syllable(start, v0, v1, sec, p0, p1):
    n = int(sec * SR)
    t = np.linspace(0, 1, n)
    pitch = p0 + (p1 - p0) * t + 5 * np.sin(2 * np.pi * 6 * t * sec)
    phase = np.cumsum(pitch) / SR
    # a soft buzz: harmonics falling off quickly, so it is round, never harsh
    x = sum(np.sin(2 * np.pi * k * phase) / k ** 1.25 for k in range(1, 15))
    x += 0.03 * rng.standard_normal(n)
    closed = {"m": 0.24, "n": 0.22, "l": 0.18, "w": 0.3, "y": 0.28}.get(start, 0.08)
    opening = np.clip(t / closed, 0, 1) ** 1.5  # the lips or tongue letting go
    out = np.zeros(n)
    for (a, b), low, width, gain in zip(zip(v0, v1), (260, 900, 2300), (90, 130, 220), (1.0, 0.55, 0.22)):
        f = low + (a + (b - a) * t - low) * opening
        out += gain * resonate(x, f, width)
    if start in "bdp":  # a tiny pop
        k = int(0.006 * SR)
        out[:k] += 0.25 * np.abs(out).max() * rng.standard_normal(k) * np.linspace(1, 0, k) ** 2
    out *= (0.35 + 0.65 * opening) * np.minimum(1, t / 0.05) * np.minimum(1, (1 - t) / 0.35) ** 0.8
    return out / np.abs(out).max() * 0.7


os.makedirs(OUT, exist_ok=True)
for i, s in enumerate(SYLLABLES, 1):
    with wave.open(os.path.join(OUT, f"syllable-{i}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((syllable(*s) * 32767).astype("<i2").tobytes())
print("voice:", len(SYLLABLES), "syllables")
