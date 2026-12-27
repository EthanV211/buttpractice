import assert from "node:assert/strict";
import { round, advance, edge, grade } from "./peach/rhythm.js";
for (const [offset, value, rank] of [
  [0, 1000, "S"],
  [-100, 1000, "S"],
  [101, 800, "B"],
  [200, 800, "B"],
  [-300, 500, "C"],
  [301, 0, "C"],
]) {
  const r = round();
  for (let n = 1; n < 36; n += 4) {
    edge(r, n * 1000 + offset, true);
    advance(r, n * 1000 + 2000);
    assert.equal(r.score, ((n + 3) / 4) * value);
    edge(r, n * 1000 + 2100, false);
    assert.equal(r.score, ((n + 3) / 4) * value);
  }
  assert.equal(r.groups, value ? 9 : 0);
  assert.equal(grade(r)[0], rank);
  assert.equal(
    r.counts.reduce((a, b) => a + b),
    9,
  );
}
const r = round();
edge(r, 1000, true);
edge(r, 1250, false);
edge(r, 1260, true);
advance(r, 36000);
assert.equal(r.counts[3], 9);
const hold = round();
edge(hold, 1000, true);
advance(hold, 36000);
assert.equal(hold.score, 1000);
console.log("9 hold-only notes OK");
import { cycleAt } from "./peach/rhythm.js";
for (let i = 0; i < 9; i++) {
  const t = 1000 + i * 4000;
  for (const [off, up, remaining] of [
    [0, true, 2],
    [1000, true, 1],
    [1999, true, 0.001],
    [2000, false, 2],
    [3000, false, 1],
    [3999, false, 0.001],
  ]) {
    assert.equal(cycleAt(t + off).up, up);
    assert.equal(cycleAt(t + off).remaining, remaining);
  }
}
assert.equal(cycleAt(37000).remaining, 0);
assert.equal(cycleAt(35000).approach, null);
for (const [duration, score] of [
  [1000, 0],
  [1899, 0],
  [1900, 1000],
  [2000, 1000],
]) {
  const a = round();
  edge(a, 1000, true);
  edge(a, 1000 + duration, false);
  advance(a, 3001);
  assert.equal(a.score, score);
}
console.log("9 x (2 s hold + 2 s rest) OK");
import { challenge } from "./peach/rhythm.js";
for (const [groups, best, perfect, expected] of [
  [9, 9, 9, "全是"],
  [9, 9, 8, "连中"],
  [8, 8, 8, "8 组"],
  [6, 4, 3, "4 组"],
  [3, 2, 0, "3 组"],
  [0, 0, 0, "0 命中"],
]) {
  assert.ok(
    challenge({ groups, best, counts: [perfect] })[1].includes(expected),
  );
}
console.log("6 result messages OK");
import { moveFill } from "./peach/rhythm.js";
const meter = round();
for (const [time, held, position, sound] of [
  [1000, false, 0, null],
  [1500, true, 500, null],
  [1800, false, 200, null],
  [3600, true, 2000, "right"],
  [4100, true, 2000, null],
  [5100, false, 1000, null],
  [6100, false, 0, "left"],
  [6500, false, 0, null],
]) {
  meter.held = held;
  assert.equal(moveFill(meter, time), sound);
  assert.equal(meter.fillMs, position);
}
const all = round();
const pings = [];
for (let t = 0; t <= 37000; t += 10) {
  const ping = moveFill(all, t);
  if (ping) pings.push(ping);
  all.held = cycleAt(t).up;
}
assert.deepEqual(pings, Array(9).fill(["right", "left"]).flat());
console.log("Reversal, clamp and silent midpoint and 18 endpoint cues OK");
const partial = round();
partial.held = true;
assert.equal(moveFill(partial, 1100), null);
partial.held = false;
assert.equal(moveFill(partial, 1300), null);
assert.equal(moveFill(partial, 2199), null);
assert.equal(moveFill(partial, 2200), "left");
assert.equal(moveFill(partial, 3500), null);
console.log("Partial hold returns left without a right endpoint cue OK");
