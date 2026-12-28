"""Render synchronized cues without altering the music masters."""
import json
from pathlib import Path
import subprocess

import numpy as np

root = Path(__file__).resolve().parent
out = root / "peach/detail/assets"
tracks = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    'import {tracks} from "./peach/tracks.js"; console.log(JSON.stringify(tracks))'
], cwd=root))
sr = 44100
track = tracks[0]
period = track["period"] / 1000
tau = 2 * np.pi
cue = np.zeros(36 * sr)


def render(name, samples, bitrate):
    subprocess.run([
        "ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(sr),
        "-ac", str(1 if samples.ndim == 1 else 2), "-i", "-", "-b:a", bitrate,
        str(out / (name + ".mp3"))
    ], input=samples.astype("<f4").tobytes(), check=True)


def ramp(t, seconds):
    return np.sin(np.clip(t / seconds, 0, 1) * np.pi / 2) ** 2


# Follow the root changes every four beats with a short crossfade.
for i, ms in enumerate(track["holds"]):
    hold = ms / 1000
    t = np.arange(round(period * sr)) / sr
    lift = np.where(t < hold, ramp(t, hold), ramp(period-t, period-hold))
    fade = ramp(t - period / 2 + .06, .12)
    keys = (55, 51) if i % 2 == 0 else (58, 55 if i == 9 else 53)
    tone = sum(w * np.sin(tau * 440 * 2**((key-69)/12) * t)
               for w, key in zip((1-fade, fade), keys))
    start = i * len(t)
    cue[start:start+len(t)] = .14 * lift * tone

render(track["cue"], cue, "64k")

# A soft filtered breath follows the score without adding another melody.
for track in tracks:
    if track["id"] in ("breeze", "orbit"):
        continue
    cue = np.zeros(36 * sr)
    rng = np.random.default_rng(36)
    kernel = np.hanning(112)
    kernel /= np.linalg.norm(kernel)
    for start, stop, ms in zip(track["starts"], track["starts"][1:]+[36000], track["holds"]):
        a, b = round(start * sr / 1000), round(stop * sr / 1000)
        t = np.arange(b-a) / sr
        hold = ms / 1000
        period = (stop - start) / 1000
        lift = np.where(t < hold, ramp(t, hold), ramp(period-t, period-hold))
        air = np.convolve(rng.normal(size=len(t)), kernel, "same")
        cue[a:b] = .095 * lift * air
    render(track["cue"], cue, "48k")
