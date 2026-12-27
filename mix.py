"""Keep the original song unchanged. Render a separate four-second touch cue."""
import numpy as np,subprocess
from pathlib import Path
out=Path(__file__).resolve().parent/'peach/detail/assets'
master=Path(__file__).with_name('music-36s-5f7adc37e776.wav')
if master.is_file():
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(master),'-af','atrim=start=0.02,asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st=35.45:d=0.52,apad=whole_dur=36','-ar','44100','-b:a','128k',str(out/'breeze.mp3')],check=True)
sr=44100
t=np.arange(4*sr)/sr
# Soft, breath-like filtered noise with a warm, stable resonant layer.
# Keep the pitch steady and swell in brightness, without a sharp initial tick.
rng=np.random.default_rng(36)
def air(width):
    kernel=np.hanning(width)
    return np.convolve(rng.normal(size=t.size),kernel/np.linalg.norm(kernel),'same')
lift=np.sin(np.pi*t/4)**2
attack=np.sin(np.minimum(1,t/.22)*np.pi/2)**2
tail=np.sin(np.minimum(1,(4-t)/1.75)*np.pi/2)**2
env=attack*tail*(.38+.62*lift)
tone=np.sin(2*np.pi*261.63*t)+.24*lift*np.sin(2*np.pi*523.26*t)
breath=.036*air(96)+.012*lift*air(32)
sweep=env*(.097*tone+breath)
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-b:a','96k',str(out/'cycle.mp3')],input=sweep.astype('<f4').tobytes(),check=True)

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
