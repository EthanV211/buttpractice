import { classic } from "./tracks.js";

export const LEAD = 1000, DURATION = 36000;

function groupAt(elapsed, track) {
  let i = track.starts.length - 1;
  while (i > 0 && elapsed < track.starts[i]) i--;
  return i;
}
export function groupDuration(start, track) {
  const i = groupAt(start - LEAD, track);
  return (track.starts[i+1] ?? DURATION) - track.starts[i];
}
function holdAt(start, track) {
  return track.holds[groupAt(start - LEAD, track)];
}
export function round(track = classic) {
  return {
    track,
    next: LEAD + track.starts[0],
    pending: null,
    score: 0,
    combo: 0,
    best: 0,
    counts: [0, 0, 0, 0],
    feedback: null,
    held: false,
    fill: 0,
    fillTime: 0,
    groups: 0,
  };
}
function judge(r, index, t) {
  r.next += groupDuration(r.next, r.track);
  r.pending = null;
  applyResult(r, index, t);
}

// Count successful chart notes, never tap frequency or gaps between taps.
export function applyResult(r, index, t) {
  r.counts[index]++;
  r.combo = index === 3 ? 0 : r.combo + 1;
  r.best = Math.max(r.best, r.combo);
  const value = [1000, 800, 500, 0][index];
  r.score += value;
  if (value > 0) r.groups++;
  r.feedback = {
    at: t,
    label: ["PERFECT", "GREAT", "GOOD", "MISS"][index],
    value,
    index,
  };
}
export function advance(r, t) {
  // Only gold holds are judged. The next breath never needs a release tap.
  while (r.next < LEAD + DURATION && t >= r.next + holdAt(r.next, r.track)) {
    judge(r, r.pending ?? 3, t);
  }
}
export function edge(r, t, down) {
  advance(r, t);
  if (r.held === down) return false;
  r.held = down;
  if (!down) {
    // Allow a small margin for lifting a finger near the end of a hold.
    if (r.pending !== null && t < r.next + holdAt(r.next, r.track) - 100) r.pending = 3;
    return false;
  }
  const d = Math.abs(t - r.next);
  if (r.next >= LEAD + DURATION || d > 300 || r.pending !== null) return false;
  r.pending = d <= 100 ? 0 : d <= 200 ? 1 : 2;
  return true;
}
// Minimum accuracy (%), title, item, punchline. Order matches levels.png.
const levels = [
  [0, "肛肛拿下", "樱桃", "新手礼包，轻轻一夹就到手。"],
  [20, "一切肛好", "核桃", "这份工作，还是交给核桃夹吧。"],
  [30, "肛正不阿", "鸡蛋", "差一点，早餐就变成煎蛋了。"],
  [40, "以柔克肛", "猕猴桃", "一身短毛，居然还会打滑。"],
  [50, "肛柔并济", "梨", "刚说稳了，它就想不告而别。"],
  [60, "血气方肛", "香蕉", "它有自己的方向，我有自己的坚持。"],
  [70, "无欲则肛", "火龙果", "夹住很帅，爆汁很狼狈。"],
  [80, "提肛挈领", "铅球", "地心引力，今天算你遇到对手了。"],
  [90, "百炼成肛", "菠萝", "夹住是勇气，坐稳是意志。"],
  [95, "烈火金肛", "榴莲", "这叫跟生活正面谈判。"],
];

export function grade(r) {
  const max = r.track.holds.length * 1000;
  let index = 0;
  while (index + 1 < levels.length && r.score * 100 >= levels[index+1][0] * max) index++;
  const [,title,item,line] = levels[index];
  const next = levels[index+1];
  const accuracy = Number((r.score * 100 / max).toFixed(1)) + "%";
  // All awards are multiples of 100. Round the target up, not the accuracy.
  const target = next ? Math.ceil(next[0] * max / 10000) * 100 : max;
  const hint = next ? "再得 " + (target-r.score) + " 分，解锁" + next[2]
    : r.score === max ? "全程完美，谁来挑战我的满分？" : "已达最高段位，下一站全程完美！";
  return { level:index+1, title, item, line, accuracy, hint, nextItem: next?.[2],
    headline: r.score ? "我能夹住" + item + "，你呢？" : "先送我一对樱桃热热身！" };
}

export function cycleAt(ms, demo = false, track = classic) {
  const { starts, holds } = track;
  const lead = ms < LEAD + starts[0];
  // Repeat the playable portion of the chart without a second intro on the feed.
  const elapsed = demo && !lead
    ? starts[0] + (ms - LEAD - starts[0]) % (DURATION - starts[0])
    : Math.max(0, Math.min(DURATION, ms - LEAD));
  const i = groupAt(elapsed, track);
  const phase = elapsed - starts[i];
  const hold = holds[i];
  const up = !lead && phase < hold;
  const duration = lead ? LEAD + starts[0] : up ? hold
    : (starts[i+1] ?? DURATION) - starts[i] - hold;
  const position = lead ? ms : up ? phase : phase - hold;
  const progress = position / duration;
  const upcoming = (i + (up || lead ? 0 : 1)) % holds.length;
  return {
    elapsed, position, duration, up, progress, lead,
    noteMs: holds[upcoming],
    approach: lead || (!up && (demo || i + 1 < holds.length)) ? progress : null,
    remaining: (duration - position) / 1000,
    tension: lead ? 0 : (1 - Math.cos(Math.PI * (up ? progress : 1 + progress))) / 2,
  };
}

// Integrate the previous finger state before applying a new pointer edge.
// Remain silent at rest, even when many frames land on the same endpoint.
export function moveFill(r, ms) {
  const time = Math.min(ms, LEAD + DURATION);
  if (time <= r.fillTime) return null;
  const dt = time - r.fillTime;
  r.fillTime = time;
  // Keep the speed of a gesture stable across group boundaries.
  if (r.fillHeld !== r.held) {
    r.fillHeld = r.held;
    const start = time - dt;
    const hold = holdAt(r.held && Math.abs(start - r.next) <= 300 ? r.next : start, r.track);
    r.fillDuration = r.held ? hold : groupDuration(start, r.track) - hold;
    r.fillOrigin = r.fill;
    r.fillStart = start;
  }
  const before = r.fill;
  const delta = (time - r.fillStart) / r.fillDuration;
  r.fill = Math.max(0, Math.min(1, r.fillOrigin + (r.held ? delta : -delta)));
  if (before === r.fill) return null;
  if (r.fill === 1) return "right";
  if (r.fill === 0) return "left";
  return null;
}
