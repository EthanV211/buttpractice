export const orbit = {
  id: "orbit", name: "星轨脉冲", bpm: 133, period: 3600,
  // Each group lasts eight beats. Reserve at least four for release and approach.
  holds: [1800, 900, 1575, 1350, 1800, 900, 1800, 675, 1350, 1800],
  cue: "orbit-cue", record: "peach.orbit.best",
};
export const classic = {
  id: "breeze", name: "原版音乐", bpm: 120, period: 4000,
  holds: Array(9).fill(2000),
  cue: "cycle", record: "peach.holds4.best",
};
// Times in milliseconds from the start of each master, before the game's lead-in.
function song(id, name, bpm, starts, holds) {
  return { id, name, bpm, starts, holds, cue: id + "-cue", record: "peach." + id + ".best" };
}
// Allow 1.35s after short notes and at least 1.8s after sustained notes.
// Four beats of chimes before the guitar enters.
const windBeat = beats => Math.round(beats * 60000 / 145);
const wind = song("wind", "风铃归途", 145,
  [4, 13, 18, 23, 32, 37, 46, 51, 58, 67, 72, 77].map(windBeat),
  [4, 1.5, 1.5, 4.5, 1.5, 3, 1.5, 2.5, 4, 1.5, 1.5, 4.5].map(windBeat));
const candy = song("candy", "棉花糖天空", 110,
  [0, 4330, 6240, 10060, 12240, 16600, 18510, 20690, 24510, 26700, 30500, 32410],
  [2180, 545, 1640, 820, 2180, 545, 820, 1640, 820, 1640, 545, 1640]);
const rush = song("rush", "星光冲刺", 133,
  [0, 3560, 5370, 8980, 11010, 14620, 16650, 18450, 20480, 23860, 25670, 29280, 31090, 32890],
  [1350, 450, 1800, 675, 1800, 675, 450, 675, 1350, 450, 1800, 450, 450, 1125]);
export const tracks = [orbit, classic, wind, candy, rush].map(track => {
  track.starts ??= track.holds.map((_, i) => i * track.period);
  return track;
});
