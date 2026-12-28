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
// Short pairs followed by sustained notes. Leave at least 1.8s after release.
const cloud = song("cloud", "云朵蹦蹦", 120,
  [960, 4700, 7200, 10200, 14700, 18700, 21200, 24700, 28700, 31950],
  [1500, 500, 750, 2000, 1250, 500, 1500, 2000, 750, 2000]);
const candy = song("candy", "棉花糖天空", 110,
  [0, 4330, 7060, 10870, 15230, 19590, 22860, 26140, 30500],
  [2180, 545, 1090, 820, 2180, 545, 820, 1640, 2180]);
const rush = song("rush", "星光冲刺", 133,
  [0, 3560, 6270, 10780, 13490, 18000, 20710, 23420, 26130, 29740, 32430],
  [1350, 450, 1800, 675, 1800, 675, 450, 675, 1350, 450, 1350]);
export const tracks = [orbit, classic, cloud, candy, rush].map(track => {
  track.starts ??= track.holds.map((_, i) => i * track.period);
  return track;
});
