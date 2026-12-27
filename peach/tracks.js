export const orbit = {
  id: "orbit", name: "星轨脉冲", bpm: 133, period: 3600,
  holds: [1800, 900, 2250, 1350, 3150, 900, 1800, 675, 1350, 2250],
  cue: "orbit-cue", record: "peach.orbit.best",
};
export const classic = {
  id: "breeze", name: "原版音乐", bpm: 120, period: 4000,
  holds: Array(9).fill(2000),
  cue: "cycle", record: "peach.holds4.best",
};
export const tracks = [orbit, classic];
