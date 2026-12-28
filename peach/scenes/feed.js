import { draw, inside } from "../stage.js";
import { orbit, tracks } from "../tracks.js";
import { DURATION, LEAD } from "../rhythm.js";

const WINDOW = 300;
const LOOP = LEAD + DURATION;

export function createScene() {
  let app, press, areas, r, start, t, pausedAt, music, started, next;
  const players = new Map();

  function reset(track, now) {
    music?.pause();
    app.store.track = track;
    if (!players.has(track)) {
      const audio = new Audio("assets/" + track.id + ".mp3");
      audio.volume = .68;
      players.set(track, audio);
    }
    music = players.get(track);
    started = false;
    start = now;
    t = 0;
    next = 0;
    r = { track, score: 0, feedback: null, participating: false, hits: 0 };
  }

  function play() {
    if (started || t < LEAD) return;
    const player = music;
    started = true;
    try {
      player.currentTime = (t - LEAD) / 1000;
      player.play()?.catch?.(() => {
        if (music === player) started = false;
      });
    } catch { started = false; }
  }

  function result(label, index, value) {
    r.score += value;
    if (value) r.hits++;
    r.feedback = { label, index, value, at: t };
  }

  function tick(now) {
    if (pausedAt != null) {
      start += now - pausedAt;
      pausedAt = null;
    }
    const old = t;
    t = now - start;
    if (t >= LOOP) {
      if (press?.action === "tap") press = null;
      reset(r.track, now);
    }
    if (old < LEAD && t >= LEAD) play();
    const starts = r.track.starts;
    const cutoff = press?.action === "tap" ? press.at : t;
    while (next < starts.length && cutoff > LEAD + starts[next] + WINDOW) {
      if (r.participating) result("MISS", 3, 0);
      next++;
    }
  }

  function target(p) {
    if (!app.isPointInteractive(p)) return null;
    if (inside(p, areas.music)) return "music";
    if (inside(p, areas.button)) return "detail";
    return "tap";
  }

  function tap(at) {
    play(); // A user gesture can unlock audio if autoplay was denied.
    r.participating = true;
    const arrival = LEAD + r.track.starts[next];
    const delta = Math.abs(at - arrival);
    if (delta <= WINDOW) {
      next++;
      if (delta <= 100) result("PERFECT", 0, 1000);
      else result("GREAT", 1, 800);
      app.vibrate();
    } else if (!r.feedback || t - r.feedback.at > 850) {
      result("MISS", 3, 0);
    }
  }

  function suspend() {
    press = null;
    pausedAt ??= performance.now();
    music?.pause();
    started = false;
  }

  return {
    mount(a) {
      app = a;
      reset(app.store.track ?? orbit, performance.now());
    },
    cancelPress: suspend,
    unmount: suspend,
    update() {
      const resume = pausedAt != null;
      // Wait for release before expiring a tap that landed inside the window.
      if (press && performance.now() - press.time >= 350) press = null;
      tick(performance.now());
      if (resume) play();
      return true;
    },
    render(c) {
      areas = draw(c, app, { mode: "feed", t, r });
    },
    onPointer(type, p, e) {
      if (!areas) return;
      const now = performance.now();
      if (type === "pointerdown") {
        if (press) { press = null; return; }
        tick(now);
        const action = target(p);
        if (action) press = { ...p, action, id: e.pointerId, time: now, at: t };
        return;
      }
      if (!press || press.id !== e.pointerId) return;
      const valid = now - press.time < 350 && target(p) === press.action &&
        Math.hypot(p.x - press.x, p.y - press.y) < 18;
      const { action, at } = press;
      if (!valid || type === "pointercancel") { press = null; return; }
      if (type !== "pointerup") return;
      tick(now);
      if (!press) return;
      press = null;
      if (action === "detail") return "enter-detail";
      if (action === "music") {
        reset(tracks[(tracks.indexOf(r.track) + 1) % tracks.length], now);
      } else tap(at);
    },
  };
}
