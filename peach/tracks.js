// The master uses 450 ms beats. Keep the opening bar and alternate short runs with holds.
const orbitBeat = beats => beats * 450;
export const orbit = {
  id: "orbit", name: "星轨脉冲", bpm: 133,
  starts: [0, 8, 13, 20, 24, 32, 40, 44, 48, 56, 61, 68, 72].map(orbitBeat),
  holds: [4, 2, 3, 1, 3.5, 4, 1, 1, 4, 1.5, 3, 1, 4].map(orbitBeat),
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
// First downbeat at 178 ms, beat length 464.47 ms.
const wind = song("wind", "风铃归途", 129,
  [178, 3894, 5752, 7609, 11325, 13183, 16899, 18757, 22472, 26188, 28046, 29904],
  [1393, 464, 464, 1858, 464, 1161, 464, 1626, 1393, 464, 464, 1858]);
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
