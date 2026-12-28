import assert from "node:assert/strict";
import { tracks, classic } from "./peach/tracks.js";
import { DURATION, round, advance, edge, grade } from "./peach/rhythm.js";
const {holds: HOLDS, period: PERIOD} = classic;
for (const [offset, value, rank] of [
  [0, 1000, 10],
  [-100, 1000, 10],
  [101, 800, 8],
  [200, 800, 8],
  [-300, 500, 5],
  [301, 0, 1],
]) {
  const r = round();
  for (let n = 1; n < 36; n += 4) {
    edge(r, n * 1000 + offset, true);
    advance(r, n * 1000 + HOLDS[(n-1)/4]);
    assert.equal(r.score, ((n + 3) / 4) * value);
    edge(r, n * 1000 + HOLDS[(n-1)/4] + 100, false);
    assert.equal(r.score, ((n + 3) / 4) * value);
  }
  assert.equal(r.groups, value ? 9 : 0);
  assert.equal(grade(r).level, rank);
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
assert.equal(HOLDS.length * PERIOD, DURATION);

for (const [i, hold] of HOLDS.entries()) {
  const t = 1000 + i * PERIOD;
  assert.equal(cycleAt(t - 1).noteMs, hold);
  for (const off of [0, hold - 1, hold, PERIOD - 1]) {
    assert.equal(cycleAt(t + off).up, off < hold);
    assert.equal(cycleAt(t + off).remaining, ((off < hold ? hold : PERIOD) - off) / 1000);
  }
  for (const early of [100, 101]) {
    const game = round();
    edge(game, t, true);
    edge(game, t + hold - early, false);
    advance(game, t + hold);
    assert.equal(game.score, early === 100 ? 1000 : 0);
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
console.log("Variable holds OK");
const tiers = [0,20,30,40,50,60,70,80,90,95];
for (const track of tracks) {
  const points = track.holds.length * 10;
  tiers.forEach((min,i)=>{
    const score = min*points;
    assert.equal(grade({track,score}).level,i+1);
    if (i) assert.equal(grade({track,score:score-1}).level,i);
  });
  assert.ok(grade({track,score:100*points}).hint.includes("全程完美"));
}
assert.equal(grade({track:tracks[0],score:12100}).hint,"再得 300 分，解锁榴莲");
console.log("10 levels and thresholds across 5 tracks OK");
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
  assert.ok(Math.abs(meter.fill - position / 2000) < 1e-9);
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

assert.deepEqual(tracks.map(t => t.id), ["orbit", "breeze", "wind", "candy", "rush"]);
for (const track of tracks.filter(t => !t.period)) {
  assert.ok(track.starts.slice(1).some((start, i) => start - track.starts[i] - track.holds[i] <= 1500));
  const short = track.holds.filter(ms => ms < 1000).length;
  assert.ok(short >= track.holds.length * .4 && short <= track.holds.length * .6);
  assert.ok(Math.min(...track.holds) >= 450 && Math.max(...track.holds) >= 1800);
  assert.ok(new Set(track.holds).size >= 4);
}
for (const track of tracks) {
  const game = round(track);
  assert.equal(track.holds.length, track.starts.length);
  for (const [i, duration] of track.holds.entries()) {
    const at = 1000 + track.starts[i];
    const period = (track.starts[i+1] ?? DURATION) - track.starts[i];
    assert.ok(duration > 0 && duration < period);
    const gap = period - duration;
    const minGap = !track.period && duration < 1000 ? 1350 : 1800;
    assert.ok(gap >= minGap, track.name + " #" + (i + 1) + " gap " + gap + "ms");
    // The incoming note must be visible throughout the reaction window.
    if (i + 1 < track.holds.length) {
      const next = at + period;
      const preview = cycleAt(next - minGap, false, track);
      assert.equal(preview.up, false);
      assert.notEqual(preview.approach, null);
      assert.equal(preview.noteMs, track.holds[i + 1]);
      assert.equal(preview.remaining, minGap / 1000);
    }
    assert.equal(cycleAt(at - 1, false, track).noteMs, duration);
    assert.equal(cycleAt(at, false, track).duration, duration);
    assert.equal(cycleAt(at + duration, false, track).duration, period-duration);
    moveFill(game, at);
    edge(game, at, true);
    assert.equal(moveFill(game, at + duration), "right");
    edge(game, at + duration, false);
    assert.equal(moveFill(game, at + period), "left");
    assert.equal(game.score, (i+1)*1000);
  }
  assert.equal(grade(game).level, 10);
  assert.equal(grade(game).item, "榴莲");
  console.log(track.name, game.score, "OK");
}

// Run the chooser and both rounds without changing a live simulator session.
import { createScene } from "./peach/scenes/detail.js";
import { existsSync } from "node:fs";
globalThis.Image = class {
  set src(path) {
    assert.ok(existsSync("peach/" + path));
    this.onload();
  }
};
const playing = new Set();
globalThis.Audio = class {
  constructor(path) {
    assert.ok(existsSync("peach/" + path), path);
    this.path = path;
  }
  play() { playing.add(this); }
  pause() { playing.delete(this); }
};
let clock = 0;
globalThis.performance = { now: () => clock };
const labels = [];
const highlighted = [];
let tapStyle;
const noop = () => {};
const gradient = () => ({ addColorStop: noop });
const ctx = new Proxy({
  canvas: { width: 390, height: 720 },
  measureText: () => ({ width: 30 }),
  createLinearGradient: gradient,
  createRadialGradient: gradient,
  fillText(text, x, y) {
    labels.push(text);
    if (text === "MISS" || text === "GREAT") assert.ok(x === 0 && this.textAlign === "center");
    if (this.fillStyle === "#ffdb58") highlighted.push(text);
    if (text === "轻点夹住") tapStyle = [y, this.fillStyle];
  },
}, { get: (obj, key) => obj[key] ?? noop });
import { createScene as createFeed } from "./peach/scenes/feed.js";
const app = {
  store: {},
  safe: { left: 0, right: 390, top: 0, bottom: 720 },
  centeredBand: () => ({ width: 390 }),
  placeCenteredHitbox: ({preferredY, width, height}) => ({
    x: 195-width/2, y: preferredY-height/2, cx: 195, cy: preferredY, width, height,
  }),
  isPointInteractive: () => true,
  applyDesignTransform: noop, invalidate: noop, vibrate: noop,
};
const feed = createFeed();
feed.mount(app);
onlyMusic("orbit");
assert.equal([...playing][0].currentTime, 0);
feed.render(ctx);
function pressFeed(x, y) {
  feed.onPointer("pointerdown", {x,y}, {pointerId:1});
  const action = feed.onPointer("pointerup", {x,y}, {pointerId:1});
  labels.length = 0;
  feed.render(ctx);
  return action;
}
function feedFrame(ms) {
  clock += ms;
  feed.update();
  labels.length = 0;
  feed.render(ctx);
}
function feedEvent(type, x=195, y=500) {
  return feed.onPointer(type, {x,y}, {pointerId:1});
}
assert.ok(labels.includes("点击换歌") && labels.includes("轻点夹住"));
const idleStyle = tapStyle;
for (const item of tracks) {
  assert.equal(app.store.track, item);
  feedFrame(item.starts[0]);
  onlyMusic(item.id);
  assert.ok(labels.includes("点一下"));
  feedEvent("pointerdown",195,628);
  feedFrame(0);
  assert.ok(tapStyle[0] > idleStyle[0] && tapStyle[1] !== idleStyle[1]);
  assert.ok(!labels.includes("PERFECT") && labels.includes("COMBO 0"));
  const pressedStyle = tapStyle;
  assert.equal(feedEvent("pointerup",195,628), undefined);
  feedFrame(50);
  assert.deepEqual(tapStyle, pressedStyle);
  assert.ok(labels.includes("PERFECT") && !labels.includes("点一下"));
  pressFeed(195,500);
  feedFrame(item.holds[0] - 51);
  assert.deepEqual(tapStyle,pressedStyle);
  feedFrame(2);
  assert.equal(tapStyle[1],idleStyle[1]);
  feedFrame(150);
  assert.deepEqual(tapStyle,idleStyle);
  assert.ok(labels.includes("1000") && labels.includes("COMBO 1"));
  assert.ok(!labels.some(s => s === "COMBO" || s.includes("按住")));
  pressFeed(75,27);
  assert.ok(!labels.includes("选择音乐"));
  onlyMusic(app.store.track.id);
}
assert.equal(app.store.track, tracks[0]);
feedEvent("pointerdown",75,27);
feedFrame(0);
assert.deepEqual(tapStyle,idleStyle);
feedFrame(500);
feedEvent("pointerup",75,27);
assert.equal(app.store.track, tracks[0]);
feedEvent("pointerdown",195,628);
feedEvent("pointermove",195,580);
feedFrame(0);
assert.deepEqual(tapStyle,idleStyle);
assert.equal(feedEvent("pointerup",195,628), undefined);
feedFrame(500);
feedEvent("pointerdown");
feedEvent("pointercancel");
feedFrame(500);
assert.ok(labels.includes("COMBO 0") && !labels.includes("MISS"));
feed.cancelPress();
onlyMusic();
feedFrame(5000);
onlyMusic("orbit");
assert.equal([...playing][0].currentTime, 1.5);
feedFrame(2350); // Second note +250ms, released after the window.
feedEvent("pointerdown");
feedFrame(100);
feedEvent("pointerup");
feedFrame(0);
assert.ok(labels.includes("GREAT"));
feedFrame(3600);
assert.ok(labels.includes("MISS") && labels.includes("800"));
feedFrame(35950-7550);
feedEvent("pointerdown");
feedFrame(50);
feedEvent("pointerup");
feedFrame(0);
assert.ok(!labels.includes("MISS"));
onlyMusic("orbit");
assert.equal([...playing][0].currentTime, 0);
assert.ok(labels.includes("COMBO 0") && labels.includes("0%"));
pressFeed(75,27);
assert.equal(app.store.track, classic);
feedFrame(classic.starts[0]);
assert.equal(pressFeed(195,628), undefined);
assert.ok(labels.includes("PERFECT") && labels.includes("COMBO 1"));
for (let n=2; n<=8; n++) {
  feedFrame(4000);
  assert.ok(!labels.includes("COMBO")); // Landing alone cannot replay the burst.
  pressFeed(195,628);
  assert.ok(labels.includes("COMBO "+n));
  assert.equal(labels.includes("COMBO"), n>=3);
  if (n === 8) {
    feedFrame(1300);
    assert.ok(!labels.includes("COMBO"));
    feedFrame(3000+1);
    assert.ok(labels.includes("MISS") && labels.includes("COMBO 0"));
  }
}
feed.unmount();

import { draw, noteBounds, breathMix } from "./peach/stage.js";
for (const track of tracks) {
  for (const start of track.starts) {
    const release = 1000+start+track.holds[track.starts.indexOf(start)];
    const colorAt = dt => breathMix(cycleAt(release+dt,false,track));
    assert.equal(colorAt(-1),1);
    assert.equal(colorAt(0),1);
    assert.ok(colorAt(150) > colorAt(290) && colorAt(290) > colorAt(430));
    assert.equal(colorAt(580),0);
    const bounds = dt => noteBounds(cycleAt(1000+start+dt,false,track),track);
    assert.ok(bounds(-1).bottom < 564);
    assert.ok(Math.abs(bounds(-1).top-bounds(0).top)<1);
    assert.equal(bounds(0).bottom,564);
    assert.equal(bounds(200).bottom,564);
    assert.ok(bounds(0).top < bounds(100).top && bounds(100).top < bounds(200).top);
    const clear = release - 1000 - start;
    assert.equal(bounds(clear/2).top, (bounds(0).top + 564)/2);
    assert.ok(bounds(clear-1).top > 563);
    assert.ok(!bounds(clear) || bounds(clear).bottom === 270);
  }
}
for (const min of tiers) {
  const result = round(tracks[0]);
  result.score = min * 100;
  const {item,nextItem} = grade(result);
  highlighted.length = 0;
  draw(ctx,app,{mode:"end",r:result,t:37000});
  assert.deepEqual(highlighted, nextItem ? [item,nextItem] : [item]);
}
const streak = round(classic);
function showStreak(t) {
  advance(streak,t);
  labels.length = 0;
  draw(ctx,app,{mode:"play",r:streak,t});
  return labels.includes("COMBO");
}
for (let n=0; n<8; n++) {
  const at = 1000 + 4000*n;
  edge(streak,at,true);
  assert.equal(showStreak(at), false);
  assert.equal(showStreak(at+200), false);
  assert.equal(showStreak(at+2000), n>=2);
  edge(streak,at+2000,false);
  assert.equal(showStreak(at+2200), n>=2);
  assert.equal(showStreak(at+3300), false);
}
assert.equal(showStreak(35000),false);
assert.equal(streak.best,8);
onlyMusic();
console.log("Feed single tap, input cancellation, scoring, loop, music and handoff OK");
const scene = createScene();
scene.mount(app);
function frame(ms = 0) {
  clock += ms;
  scene.update();
  labels.length = 0;
  scene.render(ctx);
}
function tap(y, x = 195) {
  for (const type of ["pointerdown", "pointerup"])
    scene.onPointer(type, {x, y}, {pointerId:1});
  frame();
}
function onlyMusic(id) {
  assert.deepEqual([...playing].map(a => a.path), id ? ["assets/"+id+".mp3"] : []);
}
frame(1000);
onlyMusic("breeze");
assert.ok(labels.includes("夹住") && labels.some(v => v.endsWith(" 2.0 秒")));
assert.ok(labels.includes("分数") && labels.includes("提肛总进度"));
assert.ok(!labels.some(v => /演示|已用时|医疗建议|放松进度|收紧进度/.test(v)));
scene.onPointer("pointerdown", {x:195,y:628}, {pointerId:1});
frame(1667);
assert.ok(labels.some(v => v.endsWith(" 0.4 秒")));
frame(333);
assert.ok(labels.includes("PERFECT") && !labels.includes("+1000"));
scene.onPointer("pointerup", {x:195,y:628}, {pointerId:1});
frame(500);
assert.ok(labels.includes("PERFECT"));
assert.ok(labels.includes("1000") && labels.includes("6%"));
tap(27,75);
assert.ok(labels.includes("切换曲目将重新开始"));
tap(123,244);
assert.equal([...playing][0].path,"assets/orbit-preview.mp3");
frame(4000);
assert.ok(labels.includes("6%"));
tap(27,75);
assert.ok(labels.includes("1000") && labels.includes("6%"));
assert.ok([...playing].some(a => a.path.endsWith("breeze.mp3")));
tap(27,75);
tap(123,90);
assert.equal(app.store.track, tracks[0]);
assert.ok(labels.includes("0%") && labels.includes("0"));
frame(1000);
onlyMusic("orbit");
frame(36000);
assert.ok(labels.includes("肛肛拿下") && labels.includes("再夹一次"));
tap(628);
assert.ok(labels.includes("COMBO 0") && !labels.includes("本局成绩"));
frame(37000);
tap(27,75);
assert.ok(labels.includes("星轨脉冲") && labels.includes("原版音乐"));
tap(187);
onlyMusic("orbit");
tap(271);
onlyMusic("breeze");
tap(271);
onlyMusic();
for (const [i, track] of tracks.entries()) {
  tap(187 + i * 84);
  onlyMusic(track.id);
  tap(628);
  onlyMusic();
  frame(1000);
  onlyMusic(track.id);
  frame(track.starts[0]);
  scene.onPointer("pointerdown", {x:195,y:628}, {pointerId:1});
  const cue = [...playing].find(a => a.path.endsWith("/"+track.cue+".mp3"));
  assert.equal(cue.currentTime, track.starts[0]/1000);
  frame(track.holds[0]);
  scene.onPointer("pointerup", {x:195,y:628}, {pointerId:1});
  frame(36000-track.starts[0]-track.holds[0]);
  assert.ok(labels.includes("再夹一次"));
  tap(27,75);
  onlyMusic();
  assert.ok(labels.includes("选择音乐"));
}
scene.unmount();
console.log("Preview, switch, stop, start and return to chooser OK");
