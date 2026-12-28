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
const cloud = song("cloud", "云朵蹦蹦", 120,
  [960, 4700, 8700, 12700, 16700, 20700, 24700, 28700, 31950],
  [1740, 1250, 2000, 1000, 1500, 2000, 1250, 1000, 2000]);
const candy = song("candy", "棉花糖天空", 110,
  [0, 4330, 8690, 13050, 17410, 21770, 26140, 30500],
  [2140, 1090, 1640, 2180, 1090, 2180, 1640, 2190]);
const rush = song("rush", "星光冲刺", 133,
  [0, 3560, 7170, 10780, 14390, 18000, 21610, 25220, 28830, 32430],
  [1300, 1800, 910, 1350, 1800, 900, 1350, 1800, 900, 1350]);
export const tracks = [orbit, classic, cloud, candy, rush].map(track => {
  track.starts ??= track.holds.map((_, i) => i * track.period);
  return track;
});
