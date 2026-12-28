import { createPreview } from "../preview.js";
import { tracks, orbit, classic } from "../tracks.js";
import { draw, inside } from "../stage.js";
import {
  groupDuration,
  moveFill,
  round,
  edge,
  advance,
  DURATION,
  LEAD,
} from "../rhythm.js";
export function createScene() {
  const tones = {};
  let atlas, loaded = false, endedAt = 0;
  const clips = createPreview();
  let open = false, resumeAfterMenu = false;
  function closeMenu() {
    clips.stop();
    open = false;
    if (resumeAfterMenu && !r.held) {
      mode = "run";
      start = performance.now() - t;
      syncAudio();
    }
    resumeAfterMenu = false;
  }
  function menuTap(p) {
    if (!open) {
      const running = mode === "run";
      pause();
      resumeAfterMenu = running;
      open = true;
      return;
    }
    const i = areas.menu?.findIndex(row => inside(p, row)) ?? -1;
    if (i >= 0 && inside(p, areas.menu[i].listen)) {
      clips.listen(tracks[i]);
      return;
    }
    if (i >= 0 && track !== tracks[i]) {
      resumeAfterMenu = false;
      closeMenu();
      select(tracks[i]);
      begin();
    } else closeMenu();
  }
  let track = orbit, previewing = false, previewStart = 0;
  function stopPreview() {
    previewing = false;
    music?.pause();
  }
  function select(next) {
    stopPreview();
    cue?.pause();
    app.store.track = track = next;
    r = round(track);
    record = 0;
    try {
      record = Number(localStorage.getItem(track.record)) || 0;
    } catch {}
    music = new Audio("assets/" + track.id + ".mp3");
    music.volume = 0.68;
    cue = new Audio("detail/assets/" + track.cue + ".mp3");
    cue.volume = cueLevel;
  }
  function picker() {
    mode = "pick";
    t = 0;
    finger = null;
    cue.pause();
    miss.pause();
    stopTones();
    r = round(track);
  }
  function audition(next) {
    if (next === track && previewing) {
      stopPreview();
      return;
    }
    if (next !== track) select(next);
    previewStart = performance.now();
    previewing = true;
    blocked = false;
    try { music.currentTime = 0; } catch {}
    play(music);
  }
  function stopTones() {
    tones.left.pause();
    tones.right.pause();
  }
  let app,
    r,
    t,
    start,
    mode,
    finger,
    areas,
    music,
    cue,
    miss,
    cueAt = null,
    fadeAt = null,
    songStarted = false,
    record = 0,
    blocked = false;
  function play(a) {
    try {
      a.play()?.catch?.(() => {
        if (a === music && (mode !== "pick" || previewing)) blocked = true;
      });
    } catch {
      if (a === music && (mode !== "pick" || previewing)) blocked = true;
    }
  }
  function syncAudio() {
    if (t >= LEAD && !songStarted) {
      songStarted = true;
      try {
        music.currentTime = (t - LEAD) / 1000;
      } catch {}
      play(music);
    }
    if (cueAt === null) return;
    if (fadeAt !== null) {
      const fraction = Math.max(0, 1 - (t - fadeAt) / 160);
      cue.volume = fadeLevel * fraction * fraction;
      if (fraction === 0) {
        cue.pause();
        cueAt = null;
        fadeAt = null;
      }
      return;
    }
    const pos = t - cueAt;
    if (pos >= groupDuration(cueAt, track)) {
      cue.pause();
      cueAt = null;
      return;
    }
    if (pos >= 0 && (t - rampAt < 150 || !cueStarted || !atFullVolume)) {
      const ramp = Math.min(1, Math.max(0, (t - rampAt) / 140));
      cue.volume = cueLevel * ramp;
      atFullVolume = ramp === 1;
    }
    if (pos >= 0 && !cueStarted) {
      cueStarted = true;
      try {
        cue.currentTime = (track === classic ? pos : t - LEAD) / 1000;
      } catch {}
      play(cue);
    }
  }
  const cueLevel = 0.50;
  let cueStarted = false,
    fadeLevel = 0,
    rampAt = 0,
    atFullVolume = false;
  function begin() {
    stopPreview();
    r = round(track);
    fadeAt = null;
    t = 0;
    mode = "run";
    finger = null;
    blocked = false;
    try {
      music.currentTime = 0;
    } catch {}
    cueAt = null;
    songStarted = false;
    cueStarted = false;
    cue.pause();
    miss.pause();
    stopTones();
    start = performance.now();
  }
  function pause() {
    clips.stop();
    open = resumeAfterMenu = false;
    if (mode === "pick") return stopPreview();
    if (mode !== "run") return;
    mode = "pause";
    music.pause();
    cue.pause();
    miss.pause();
    stopTones();
    songStarted = false;
    cueStarted = false;
    finger = null;
  }
  function tick() {
    if (mode !== "run") return;
    t = performance.now() - start;
    const arrival = moveFill(r, t);
    if (arrival) {
      const ping = tones[arrival];
      try {
        ping.currentTime = 0;
      } catch {}
      play(ping);
    }
    syncAudio();
    const prev = r.next;
    advance(r, t);
    if (prev !== r.next && !r.feedback.value) {
      cue.pause();
      cueAt = null;
      try {
        miss.currentTime = 0;
      } catch {}
      play(miss);
    }
    if (t >= LEAD + DURATION) {
      mode = "end";
      endedAt = performance.now();
      finger = null;
      music.pause();
      record = Math.max(record, r.score);
      try {
        localStorage.setItem(track.record, String(record));
      } catch {}
    }
  }
  return {
    mount(a) {
      app = a;
      atlas = new Image();
      atlas.onload = () => { loaded = true; app.invalidate(); };
      atlas.src = "detail/assets/levels.png";
      tones.left = new Audio("detail/assets/left.mp3");
      tones.right = new Audio("detail/assets/right.mp3");
      tones.left.volume = tones.right.volume = 0.21;
      miss = new Audio("detail/assets/220.mp3");
      miss.volume = 0.22;
      select(app.store.track ?? orbit);
      begin();
    },
    unmount() {
      atlas.onload = null;
      pause();
      cue.pause();
      miss.pause();
      stopTones();
    },
    cancelPress: pause,
    update() {
      clips.update();
      if (open) return !!clips.track;
      if (mode === "pick" && previewing) {
        t = performance.now() - previewStart;
        if (blocked || t >= DURATION) stopPreview();
        return true;
      }
      tick();
      return mode === "run" || (mode === "end" && performance.now() - endedAt < 900);
    },
    render(c) {
      areas = draw(c, app, { t, r, mode, record, atlas: loaded ? atlas : null, resultAge: performance.now()-endedAt, previewing, blocked, open, listening: clips.track });
    },
    onPointer(type, p, e) {
      if (type !== "pointermove") app.invalidate();
      tick();
      const down = type === "pointerdown";
      if (down) {
        if (finger != null || !app.isPointInteractive(p)) return;
        if (mode === "pick") {
          const index = areas.rows.findIndex(row => inside(p, row));
          if (index >= 0) audition(tracks[index]);
          else if (inside(p, areas.button)) begin();
          return;
        }
        if (mode === "end") {
          if (inside(p, areas.music)) picker();
          else if (inside(p, areas.button)) begin();
          return;
        }
        if (open || inside(p, areas.music)) {
          menuTap(p);
          return;
        }
        if (mode !== "run") {
          if (
            !inside(p, areas.button) &&
            !(mode === "pause" && !r.held && inside(p, areas.pause))
          )
            return;
          mode = "run";
          start = performance.now() - t;
          syncAudio();
          if (r.held) finger = e.pointerId;
          return;
        }
        if (inside(p, areas.pause)) {
          pause();
          return;
        }
        if (blocked && t >= LEAD) {
          blocked = false;
          try {
            music.currentTime = Math.max(0, t - LEAD) / 1000;
          } catch {}
          play(music);
        }
        finger = e.pointerId;
      } else {
        if (e.pointerId !== finger || type === "pointermove") return;
        finger = null;
        if (type === "pointercancel") {
          pause();
          return;
        }
      }
      if (down) r.pressAt = t;
      if (edge(r, t, down)) {
        cue.pause();
        cueAt = r.next;
        fadeAt = null;
        rampAt = Math.max(t, cueAt);
        atFullVolume = false;
        cueStarted = false;
        syncAudio();
        app.vibrate();
      } else if (!down && r.pending === 3 && cueAt !== null) {
        fadeAt = t;
        fadeLevel = cue.volume;
      }
    },
  };
}
