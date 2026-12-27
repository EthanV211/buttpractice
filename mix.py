"""Generate only the Orbit Bloom touch cue. Leave both masters intact."""
import json
from pathlib import Path
import subprocess

import numpy as np

root = Path(__file__).resolve().parent
out = root / "peach/detail/assets"
track = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    'import {orbit} from "./peach/tracks.js"; console.log(JSON.stringify(orbit))'
], cwd=root))
sr = 44100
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
