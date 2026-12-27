import { draw, inside } from "../stage.js";
import { orbit, tracks } from "../tracks.js";

export function createScene() {
  let app, start, press, areas, preview, previewAt;
  let open = false;
  function stop() {
    preview?.audio.pause();
    preview = null;
  }
  function close() {
    stop();
    open = false;
    press = null;
  }
  function listen(track) {
    const same = preview?.track === track;
    stop();
    if (same) return;
    const audio = new Audio("assets/" + track.id + "-preview.mp3");
    audio.volume = 0.68;
    preview = { audio, track };
    previewAt = performance.now();
    try {
      audio.play()?.catch?.(() => {
        if (preview?.audio === audio) stop();
      });
    } catch { stop(); }
  }
  function target(p) {
    if (inside(p, areas.music)) return "toggle";
    if (!open) return inside(p, areas.button) ? "start" : null;
    for (const [i, row] of areas.menu.entries()) {
      if (inside(p, row.listen)) return "listen" + i;
      if (inside(p, row)) return "select" + i;
    }
    return "dismiss";
  }
  return {
    mount(a) {
      app = a;
      app.store.track ??= orbit;
      start = performance.now();
    },
    cancelPress: close,
    unmount: close,
    update() {
      if (preview && performance.now() - previewAt >= 8000) stop();
      return true;
    },
    render(c) {
      const pressed = press?.target === "start";
      areas = draw(c, app, {
        demo: true, track: app.store.track, open, listening: preview?.track,
        t: performance.now() - start,
        pressed,
        pressAge: pressed ? performance.now() - press.at : undefined,
      });
    },
    onPointer(type, p, e) {
      if (!areas) return;
      if (type === "pointerdown" && !press) {
        const action = target(p);
        if (action) press = { ...p, target: action, id: e.pointerId, at: performance.now() };
      } else if (press && press.id === e.pointerId) {
        const action = press.target;
        const ok = target(p) === action &&
          Math.hypot(p.x - press.x, p.y - press.y) < 22 &&
          performance.now() - press.at < 750;
        if (!ok || type !== "pointermove") press = null;
        if (!ok || type !== "pointerup") return;
        if (action === "start") return "enter-detail";
        if (action === "toggle" && !open) open = true;
        else if (action.startsWith("listen")) listen(tracks[Number(action.slice(6))]);
        else {
          if (action.startsWith("select")) {
            app.store.track = tracks[Number(action.slice(6))];
            start = performance.now();
          }
          close();
        }
      }
    },
  };
}
