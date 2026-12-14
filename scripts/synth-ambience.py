"""The island's ambience, synthesized for this site (owner, 2026-12-12): "When it's night it should
be owls, crickets and the typical night noises, for the day time, it should be birds, slight breeze,
and windchime sounds". No recording on the allowed CC0 sources fit (no CC0 owl at all), so both
loops are made here from sine waves and filtered noise: original, the owner's to license. The one
recording is the day's wind chime, which the owner chose (2026-12-14: "Let's use this windchime sound
instead"): "Wind chime small" by smand (Freesound), from Pixabay under the Pixabay Content License
(docs/licenses/pixabay-wind-chime.txt), mixed in here and never shipped on its own.

    python3 scripts/synth-ambience.py      -> art/sounds/src/original-ambience/ambience-{day,night}.wav
    (needs ffmpeg, and the chime at art/sounds/src/pixabay-wind-chime/wind-chime-small.mp3)

Each loop is 30 s and wraps seamlessly: the noise beds are filtered in the frequency domain over the
whole loop (so they are periodic), every slow swell has a whole number of cycles in the loop, and
every event (a chirp, a hoot, a chime) is written modulo the loop's length, so one that crosses the
end carries on at the start. Seeded, so the same file comes out every time.
"""
import os
import subprocess
import wave

import numpy as np

SR = 44100
SEC = 30.0
N = int(SR * SEC)
OUT = os.path.join(os.path.dirname(__file__), "..", "art", "sounds", "src", "original-ambience")
CHIME = os.path.join(os.path.dirname(__file__), "..", "art", "sounds", "src", "pixabay-wind-chime", "wind-chime-small.mp3")
rng = np.random.default_rng(1212)
t_all = np.arange(N) / SR


def db(x):
    return 10 ** (x / 20)


def add(buf, sig, at):
    """Write sig into buf starting at time `at` (s), wrapping round the loop's end."""
    i0 = int(at * SR) % N
    idx = (i0 + np.arange(len(sig))) % N
    np.add.at(buf, idx, sig)


def noise_band(lo, hi, tilt=-1.0):
    """Periodic noise between lo and hi Hz, with a spectral tilt (dB per octave / 3 = pink-ish)."""
    spec = np.fft.rfft(rng.standard_normal(N))
    f = np.fft.rfftfreq(N, 1 / SR)
    shape = np.zeros_like(f)
    band = (f >= lo) & (f <= hi)
    shape[band] = (np.maximum(f[band], 1) / lo) ** (tilt / 2)
    # soft edges, a sixth of an octave
    for edge, up in ((lo, True), (hi, False)):
        w = (f > edge / 1.12) & (f < edge * 1.12)
        ramp = np.clip((np.log2(np.maximum(f[w], 1) / (edge / 1.12)) / np.log2(1.12 ** 2)), 0, 1)
        shape[w] = np.maximum(shape[w], (ramp if up else 1 - ramp) * (edge / lo) ** (tilt / 2))
    x = np.fft.irfft(spec * shape, N)
    return x / np.max(np.abs(x))


def swell(cycles, depth, phase=0.0):
    """A slow periodic swell: 1 +- depth, a whole number of cycles in the loop."""
    return 1 + depth * np.sin(2 * np.pi * cycles * t_all / SEC + phase)


def env(n, attack, release):
    e = np.ones(n)
    a, r = max(1, int(attack * SR)), max(1, int(release * SR))
    e[:a] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a))
    e[-r:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, r))
    return e


def lowpass(x, cutoff):
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    spec *= 1 / np.sqrt(1 + (f / cutoff) ** 4)
    return np.fft.irfft(spec, len(x))


# ------------------------------------------------------------------ night
def cricket(buf, carrier, chirp_every, pulses, level, jitter=0.03, offset=0.0):
    """A field cricket: chirps of a few 12 ms pulses at ~30 Hz on a ~4.5 kHz carrier."""
    count = int(round(SEC / chirp_every))
    period = SEC / count
    pulse_n = int(0.014 * SR)
    for k in range(count):
        at = offset + k * period + rng.uniform(-jitter, jitter)
        for p in range(pulses):
            tt = np.arange(pulse_n) / SR
            f = carrier * (1 + rng.uniform(-0.004, 0.004))
            s = np.sin(2 * np.pi * f * tt) * np.sin(np.pi * tt / tt[-1]) ** 2
            add(buf, s * db(level) * (0.85 + 0.15 * rng.random()), at + p * 0.034)


def hoot(buf, at, dur, f0, level, dist=0.0):
    """One owl hoot: a soft, low, slightly falling tone with a breath of noise."""
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f = f0 * (1 + 0.04 * np.exp(-tt / 0.05)) * (1 - 0.06 * tt / dur)  # a little scoop, then a fall
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph)
    breath = lowpass(rng.standard_normal(n), f0 * 2.2) * 0.12
    s = (tone + breath) * env(n, 0.06, dur * 0.55)
    if dist:
        s = lowpass(s, 900 - 400 * dist)
    add(buf, s * db(level), at)


def owl_call(buf, at, f0, level, dist=0.0):
    """A great horned owl's rhythm: hoo, h'hoo-hoo, hoo, hoo."""
    for dt, dur, k in ((0.0, 0.42, 1.0), (0.75, 0.16, 0.95), (0.95, 0.34, 1.0), (1.55, 0.36, 0.98), (2.15, 0.5, 0.96)):
        hoot(buf, at + dt, dur, f0 * k, level, dist)


def night():
    buf = np.zeros(N)
    # a low, slow night wind under everything
    wind = lowpass(noise_band(60, 700, tilt=-2.0), 500) * swell(2, 0.45) * swell(5, 0.15, 1.3)
    buf += wind * db(-30)
    # crickets: three near ones at their own pitch and pace, a chorus further off
    cricket(buf, 4550, 0.62, 3, -24, offset=0.05)
    cricket(buf, 4300, 0.81, 4, -27, offset=0.31)
    cricket(buf, 4800, 0.47, 3, -30, offset=0.17)
    chorus = np.zeros(N)
    for i in range(7):
        cricket(chorus, rng.uniform(3900, 5200), rng.uniform(0.35, 0.9), int(rng.integers(2, 5)), -34, jitter=0.08, offset=rng.uniform(0, 1))
    buf += lowpass(chorus, 3800 * 2) * 0.9
    # two owls: one nearer, one answering from further away
    owl_call(buf, 4.2, 330, -16)
    owl_call(buf, 12.8, 300, -24, dist=0.6)
    owl_call(buf, 21.5, 335, -17)
    return buf


# ------------------------------------------------------------------ day
def syllable(kind, dur, f_hi, f_lo):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    x = tt / dur
    if kind == "down":
        f = f_hi + (f_lo - f_hi) * x ** 0.7
    elif kind == "up":
        f = f_lo + (f_hi - f_lo) * x ** 1.3
    elif kind == "warble":
        f = (f_hi + f_lo) / 2 + (f_hi - f_lo) / 2 * np.sin(2 * np.pi * 28 * tt)
    else:  # trill: a steady note, rapidly pulsed
        f = np.full(n, f_hi)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.12 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    e = np.sin(np.pi * x) ** 1.5
    if kind == "trill":
        e *= 0.5 + 0.5 * np.sin(2 * np.pi * 42 * tt) ** 2
    return s * e


def bird_song(buf, at, voice, level):
    """A short phrase of 3 to 7 syllables in one bird's own voice."""
    t = at
    for _ in range(int(rng.integers(3, 8))):
        kind = voice["kinds"][int(rng.integers(len(voice["kinds"])))]
        dur = rng.uniform(*voice["dur"])
        hi = voice["f"] * rng.uniform(1.0, 1.25)
        lo = voice["f"] * rng.uniform(0.55, 0.8)
        add(buf, syllable(kind, dur, hi, lo) * db(level) * rng.uniform(0.7, 1.0), t)
        t += dur + rng.uniform(*voice["gap"])


def recorded_chimes():
    """The owner's wind chime recording (26.8 s), ready to lay into the day loop: mono at the loop's
    rate; the wind and handling rumble under 500 Hz cut (the breeze here is the synthesized one);
    the sharpest strikes limited about 10 dB, so its peaks sit like the rest of the loop's; a short
    fade in and a 2 s fade out, so it rings down before the gap where the loop wraps."""
    af = "highpass=f=500:poles=2,highpass=f=500:poles=2,alimiter=limit=0.2:attack=3:release=80:level=0"
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", CHIME, "-af", af, "-ac", "1", "-ar", str(SR),
                          "-f", "s16le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.int16) / 32768
    return x * env(len(x), 0.3, 2.0)


def day():
    buf = np.zeros(N)
    # the breeze: airy noise that swells and settles, with now and then a stronger breath
    breeze_env = swell(3, 0.5) * swell(7, 0.2, 2.1)
    breeze = noise_band(180, 2400, tilt=-1.5) * breeze_env
    buf += lowpass(breeze, 1800) * db(-29)
    # wind chimes: the owner's recording, from 1 s to about 27.8 s; its 3 s rest falls in the breeze's
    # lull before the loop wraps. Level: about the synthesized chimes' it replaces, a shade over the
    # birds and breeze
    add(buf, recorded_chimes(), 1.0)
    # birds: a few voices, near and far, singing now and then
    voices = [
        {"f": 3400, "kinds": ["down", "up", "trill"], "dur": (0.05, 0.12), "gap": (0.03, 0.09)},
        {"f": 4600, "kinds": ["down", "warble"], "dur": (0.04, 0.09), "gap": (0.02, 0.06)},
        {"f": 2700, "kinds": ["up", "down", "down"], "dur": (0.08, 0.16), "gap": (0.06, 0.14)},
    ]
    near = np.zeros(N)
    far = np.zeros(N)
    t = 0.6
    while t < SEC:
        v = voices[int(rng.integers(len(voices)))]
        dist = rng.random() < 0.45
        bird_song(far if dist else near, t, v, -22 if not dist else -28)
        t += rng.uniform(1.4, 3.6)
    buf += near + lowpass(far, 5000)
    return buf


def write(name, x):
    x = x - np.mean(x)
    x *= db(-3) / np.max(np.abs(x))  # peaks at -3 dBFS (ASSETS.md); the page sets the level
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    print("wrote", name, f"{SEC:.0f} s")


write("ambience-night", night())
write("ambience-day", day())
