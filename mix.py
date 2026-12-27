"""Render the original 36-second dream arrangement and synchronized touch cues."""
import json
from pathlib import Path
import subprocess

import numpy as np

root = Path(__file__).resolve().parent
out = root / "peach/detail/assets"
holds = np.array(json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    'import {HOLDS} from "./peach/rhythm.js"; console.log(JSON.stringify(HOLDS))'
], cwd=root))) / 1000
sr = 44100
rng = np.random.default_rng(903)
song = np.zeros((36 * sr, 2))
cue = np.zeros(36 * sr)
tau = 2 * np.pi


def render(name, samples, bitrate):
    subprocess.run([
        "ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(sr),
        "-ac", str(1 if samples.ndim == 1 else 2), "-i", "-", "-b:a", bitrate,
        str(out / (name + ".mp3"))
    ], input=samples.astype("<f4").tobytes(), check=True)


def ramp(t, seconds):
    return np.sin(np.clip(t / seconds, 0, 1) * np.pi / 2) ** 2


def mix(start, wave, pan=0):
    i = round(start * sr)
    song[i:i+len(wave)] += wave[:, None] * np.sqrt([1-pan, 1+pan])


def note(start, duration, midi, voice, level, pan=0):
    assert 1 <= duration <= 3
    t = np.arange(round(duration * sr)) / sr
    phase = tau * 440 * 2 ** ((midi - 69) / 12) * t
    if voice == "pad":
        for side in (-1, 1):
            wave = np.sin(phase * (1 + side * .003)) + .15 * np.sin(2 * phase)
            mix(start, level * wave * ramp(t, .28) * ramp(duration-t, .39), side*.7)
        return
    if voice == "bass":
        wave = (np.sin(phase) + .24*np.sin(2*phase)) * ramp(t, .045)
    else:
        # Glassy attack over a soft electric piano sustain.
        wave = np.sin(phase + .42*np.sin(2*phase)*np.exp(-5*t))
        wave += .27*np.sin(2.003*phase)*np.exp(-2*t) + .1*np.sin(4.01*phase)*np.exp(-6*t)
        wave *= ramp(t, .012) * (.46 + .54*np.exp(-2*t))
    mix(start, level * wave * ramp(duration-t, .24), pan)


def drum(start, kind, level):
    t = np.arange(round(.34 * sr)) / sr
    noise = rng.normal(size=len(t))
    if kind == "kick":
        wave = np.sin(tau*(52*t + 2.35*(1-np.exp(-42*t)))) * np.exp(-14*t)
    elif kind == "brush":
        wave = (.34*noise + .46*np.sin(tau*183*t)) * np.exp(-22*t)
    else:
        wave = np.diff(noise, prepend=0) * np.exp(-48*t)
    mix(start, level * wave * ramp(t, .003) * ramp(.34-t, .04), .3 if kind == "hat" else 0)


# Bass, floating chord, held melody and answering phrase in D major.
bars = [
    (38, [57,61,64,66], 78, 76),
    (33, [56,59,61,64], 76, 73),
    (35, [54,57,61,62], 74, 78),
    (31, [55,59,62,66], 81, 79),
    (38, [57,61,64,66], 78, 81),
    (40, [55,59,62,66], 83, 79),
    (35, [54,57,61,62], 78, 74),
    (33, [55,59,62,64], 76, 73),
    (38, [57,61,64,66], 74, 69),
]
assert len(bars) == len(holds)
for i, ((bass, chord, lead, answer), hold) in enumerate(zip(bars, holds)):
    start = i * 4
    rest = 4 - hold
    note(start, hold, lead, "glass", .175, -.09)
    note(start + hold, rest, answer, "glass", .112, .24)
    for offset, duration in [(0, hold), (hold, rest)]:
        note(start+offset, duration, bass, "bass", .112)
        for key in chord:
            note(start+offset, duration, key, "pad", .027)
    if 1 <= i <= 7:
        note(start+1, 1.5, chord[1]+12, "glass", .051, -.58)
        note(start+2.5, 1.5, chord[2]+12, "glass", .046, .6)
    for beat in range(8):
        at = start + beat / 2
        if beat % 4 == 0 or (i in (2, 4, 6) and beat == 3):
            drum(at, "kick", .34 if beat == 0 else .24)
        if beat / 2 == hold or beat in (2, 6):
            drum(at, "brush", .19 if beat / 2 == hold else .095)
        if i < 8:
            drum(at + .25, "hat", .031 if beat % 2 else .019)
    # Split the touch swell at the same release point as the melody.
    t = np.arange(sr * 4) / sr
    lift = np.where(t < hold, ramp(t, hold), ramp(4-t, rest))
    cue[start*sr:(start+4)*sr] = .115 * lift * np.sin(tau*440*2**((chord[0]-69)/12)*t)

song[-sr:] *= ramp(np.arange(sr)[::-1]/sr, 1)[:, None]
song = np.tanh(song * 1.6)
render("dream", .88 * song / np.abs(song).max(), "160k")
render("cycle", cue, "64k")

# Short, soft endpoint cues. No click at either end of the envelope.
for name, hz in [('left', 392), ('right', 587.33)]:
    u = np.arange(int(.32 * sr)) / sr
    envelope = np.sin(np.minimum(1, u / .025) * np.pi / 2)**2 * np.exp(-13*u)
    envelope *= np.minimum(1, (.32-u)/.05)
    phase = 2*np.pi*hz*u
    ping = .24 * envelope * (np.sin(phase) + .14*np.sin(phase*2.01))
    # Mix a separate soft tap into each endpoint to avoid playback skew.
    # Keep the original bell and the continuous cycle cue unchanged.
    attack = np.sin(np.minimum(1, u / .007) * np.pi / 2)**2
    body = 2*np.pi*(hz*.75*u + .85*(1-np.exp(-95*u)))
    tap = np.sin(body)*np.exp(-34*u) + .42*np.sin(body*2.65)*np.exp(-53*u)
    ping += .25 * attack * tap
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-b:a','96k',str(out/(name+'.mp3'))], input=ping.astype('<f4').tobytes(), check=True)
