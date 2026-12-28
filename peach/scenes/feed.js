import { draw, inside } from "../stage.js";
import { orbit, tracks } from "../tracks.js";
import { applyResult, DURATION, LEAD, round } from "../rhythm.js";

const WINDOW = 300;
const LOOP = LEAD + DURATION;

export function createScene() {
  let app, press, areas, r, start, t, pausedAt, music, started, next;
  let attempt = 0;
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
    // Feed mounts on visibility. Skip the detail countdown on the shared chart clock.
    start = now - LEAD;
    t = LEAD;
    next = 0;
    r = { ...round(track), participating: false };
    play();
  }

  function play() {
    if (started) return;
    const id = ++attempt;
    const player = music;
    started = true;
    try {
      player.currentTime = (t - LEAD) / 1000;
      player.play()?.catch?.(() => {
        if (id === attempt) started = false;
      });
    } catch { started = false; }
  }

  function tick(now) {
    if (pausedAt != null) {
      start += now - pausedAt;
      pausedAt = null;
    }
    t = now - start;
    if (t >= LOOP) {
      if (press?.action === "tap") press = null;
      reset(r.track, now);
    }
    const starts = r.track.starts;
    const cutoff = press?.action === "tap" ? press.at : t;
    while (next < starts.length && cutoff > LEAD + starts[next] + WINDOW) {
      if (r.participating) applyResult(r, 3, t);
      next++;
    }
  }

  function target(p) {
    if (!app.isPointInteractive(p)) return null;
    if (inside(p, areas.music)) return "music";
    return "tap";
  }

  function tap(at) {
    play(); // A user gesture can unlock audio if autoplay was denied.
    r.pressAt = at;
    r.participating = true;
    const arrival = LEAD + r.track.starts[next];
    const delta = Math.abs(at - arrival);
    if (delta <= WINDOW) {
      r.sinkUntil = arrival + r.track.holds[next];
      next++;
      applyResult(r, delta <= 100 ? 0 : 1, t);
      app.vibrate();
    } else if (!r.feedback || t - r.feedback.at > 850) {
      applyResult(r, 3, t);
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
      // Preview contact immediately. Only a valid release commits the tap.
      const tapDownAt = press?.action === "tap" ? press.at : null;
      areas = draw(c, app, { mode: "feed", t, r, tapDownAt });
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
      if (action === "music") {
        reset(tracks[(tracks.indexOf(r.track) + 1) % tracks.length], now);
      } else tap(at);
    },
  };
}
