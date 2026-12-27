// An initial rest gives the player one second to see the first gold note.
export const HOLDS = [2000, 1500, 2500, 1000, 3000, 1500, 2000, 1000, 2500];
export const PERIOD = 4000,
  LEAD = 1000,
  DURATION = 36000,
  GROUPS = HOLDS.length;

function holdAt(start) {
  const i = Math.floor((start - LEAD) / PERIOD);
  return HOLDS[Math.max(0, Math.min(GROUPS - 1, i))];
}
export function round() {
  return {
    next: LEAD,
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
  r.next += PERIOD;
  r.pending = null;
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
  while (r.next < LEAD + DURATION && t >= r.next + holdAt(r.next)) {
    judge(r, r.pending ?? 3, t);
  }
}
export function edge(r, t, down) {
  advance(r, t);
  if (r.held === down) return false;
  r.held = down;
  if (!down) {
    // Allow a small margin for lifting a finger near the end of a hold.
    if (r.pending !== null && t < r.next + holdAt(r.next) - 100) r.pending = 3;
    return false;
  }
  const d = Math.abs(t - r.next);
  if (r.next >= LEAD + DURATION || d > 300 || r.pending !== null) return false;
  r.pending = d <= 100 ? 0 : d <= 200 ? 1 : 2;
  return true;
}
export function grade(r) {
  const a = r.score / (GROUPS * 1000);
  return a >= 0.95
    ? ["S", "提肛宗师"]
    : a >= 0.85
      ? ["A", "律动达人"]
      : a >= 0.7
        ? ["B", "节奏萌新"]
        : ["C", "初来乍桃"];
}

export function cycleAt(ms, demo = false) {
  const lead = ms < LEAD;
  const elapsed = lead
    ? 0
    : demo
      ? (ms - LEAD) % DURATION
      : Math.min(DURATION, ms - LEAD);
  const phase = elapsed % PERIOD;
  const hold = holdAt(LEAD + elapsed);
  const up = !lead && elapsed < DURATION && phase < hold;
  const duration = lead ? LEAD : up ? hold : PERIOD - hold;
  const position = lead ? ms : elapsed === DURATION ? duration : up ? phase : phase - hold;
  const progress = position / duration;
  const upcoming = (Math.floor(elapsed / PERIOD) + (up || lead ? 0 : 1)) % GROUPS;
  return {
    elapsed, position, duration, up, progress,
    noteMs: HOLDS[upcoming],
    approach: lead || (!up && (demo || elapsed < DURATION - PERIOD)) ? progress : null,
    remaining: (duration - position) / 1000,
    tension: lead ? 0 : (1 - Math.cos(Math.PI * (up ? progress : 1 + progress))) / 2,
  };
}

// The copy refers only to timing and touch results.
export function challenge(r) {
  const p = r.counts[0];
  if (p === GROUPS)
    return ["这节拍，被我拿捏了", "9 次全是 PERFECT，你也能全中吗？"];
  if (r.groups === GROUPS)
    return ["一拍没落，稳稳收工", "我连中了 9 组，你能拿几个 PERFECT？"];
  if (r.groups === GROUPS - 1)
    return ["就差一颗桃！", "9 组拿下 8 组，最后一颗谁来摘？"];
  if (r.best >= 4)
    return ["我的桃子有点节奏感", "连续命中 " + r.best + " 组，换你能连几组？"];
  if (r.groups > 0)
    return [
      "工位上，悄悄练了一把",
      "36 秒命中 " + r.groups + " 组，你能比我多一组吗？",
    ];
  return ["桃子动了，我还没动", "这一局 0 命中，你中一组就赢我了。"];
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
    const hold = holdAt(r.held && Math.abs(start - r.next) <= 300 ? r.next : start);
    r.fillDuration = r.held ? hold : PERIOD - hold;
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
