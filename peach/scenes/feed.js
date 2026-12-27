import { draw, inside } from "../stage.js";
export function createScene() {
  let app, start, press, button;
  return {
    mount(a) {
      app = a;
      start = performance.now();
    },
    cancelPress() {
      press = null;
    },
    unmount() {
      press = null;
    },
    update() {
      return true;
    },
    render(c) {
      button = draw(c, app, {
        demo: true,
        t: performance.now() - start,
        pressed: !!press,
        pressAge: press ? performance.now() - press.at : undefined,
      }).button;
    },
    onPointer(type, p, e) {
      if (type === "pointerdown" && !press && inside(p, button))
        press = { ...p, id: e.pointerId, at: performance.now() };
      else if (press && press.id === e.pointerId) {
        const ok =
          inside(p, button) &&
          Math.hypot(p.x - press.x, p.y - press.y) < 22 &&
          performance.now() - press.at < 750;
        if (!ok || type !== "pointermove") press = null;
        if (ok && type === "pointerup") return "enter-detail";
      }
    },
  };
}
