import { tracks, orbit } from "./tracks.js";
import { grade, cycleAt, LEAD, DURATION } from "./rhythm.js";
const apricot = "#f2a682",
  cyan = "#8ce8c7",
  gold = "#f0c86e",
  white = "#eff7f3",
  dim = "#a6beb6",
  ink = "#3e1e0d",
  PI = Math.PI;
export const inside = (p, b) =>
  b &&
  p.x >= b.x &&
  p.x <= b.x + b.width &&
  p.y >= b.y &&
  p.y <= b.y + b.height;
const feedSinkSpeed = .27;
const feedHeight = ms => 46 + ms * .047;
export const feedSinkDuration = ms => feedHeight(ms) / feedSinkSpeed;

// The Feed note continues behind the rail after landing. Clip its visible
// geometry directly because some hosts ignore Canvas clip().
export function feedNoteBounds(cycle) {
  if (!cycle.up && cycle.approach === null) return null;
  const a = cycle.up ? 1 : cycle.approach;
  const head = cycle.up ? 564 + cycle.position * feedSinkSpeed : 270 + 294 * a * (.6 + .4*a);
  const height = feedHeight(cycle.noteMs) * (.55 + .45*a);
  const tail = head - height;
  if (tail >= 564) return null;
  return { top: Math.max(258,tail), bottom: Math.min(564,head) };
}

const ease = u => (1 - Math.cos(PI * Math.min(1, Math.max(0, u)))) / 2;
const hex = n => Math.round(n).toString(16).padStart(2,"0");
function blend(from, to, amount) {
  if (amount <= 0) return from;
  if (amount >= 1) return to;
  let color = "#";
  for (let i=1; i<7; i+=2) {
    const a = parseInt(from.slice(i,i+2),16);
    color += hex(a + (parseInt(to.slice(i,i+2),16)-a)*amount);
  }
  return color;
}

// Only the artwork interpolates. Prompts and scoring stay on the chart clock.
export function breathMix(cycle) {
  if (cycle.lead) return 0;
  const transition = ease(cycle.position / Math.min(cycle.up ? 310 : 580, cycle.duration*.45));
  return cycle.up ? transition : 1-transition;
}

export function draw(c, app, s) {
  const { t, r, mode } = s,
    feed = mode === "feed",
    end = mode === "end",
    paused = mode === "pause";
  const track = r?.track ?? s.track ?? orbit, groups = track.holds.length;
  const cycle = cycleAt(t, false, track),
    { up, progress, tension } = cycle,
    f = progress,
    warmth = breathMix(cycle),
    col = blend(cyan,apricot,warmth);
  const held = r.held;
  const feedback = r.feedback,
    age = feedback ? (t - feedback.at) / 1000 : 2,
    burst = age < (feedback?.index === 0 ? .72 : .4),
    perfect = burst && feedback.index === 0;
  const safe = app.safe,
    k = Math.min(
      (safe.bottom - safe.top) / 720,
      (safe.right - safe.left) / 390,
    ),
    cx = (safe.left + safe.right) / 2,
    top = (safe.top + safe.bottom - 720 * k) / 2;
  const band = (a, b) =>
    Math.min(177, app.centeredBand(top + a * k, top + b * k).width / k / 2 - 6);
  const place = (y, w, h) =>
    app.placeCenteredHitbox({
      width: w * k,
      height: h * k,
      preferredY: top + y * k,
      hardMinWidth: 88,
    });
  const button = place(628, 338, 72);
  const pauseW = band(0, 58),
    ps = Math.max(48, 88 / k);
  const pause = {
    x: cx + (pauseW - ps) * k,
    y: top,
    width: ps * k,
    height: ps * k,
  };
  const areas = { button, pause };
  function gradient(y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((v, n) => g.addColorStop(n / (colors.length - 1), v));
    return g;
  }
  function path(fill, stroke, w = 1) {
    if (fill) {
      if (typeof fill !== "string") c.fillStyle = white;
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = w;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function oval(x, y, a, b, color, stroke, w) {
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, PI * 2);
    path(color, stroke, w);
  }
  function glow(x, y, a, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, a);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    oval(x, y, a, a, g);
  }
  function rect(x, y, w, h, r, bg, line) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    path(bg, line);
  }
  function poly(points, color, stroke, w) {
    c.beginPath();
    points.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    path(color, stroke, w);
  }
  function txt(
    v,
    x,
    y,
    size,
    color = white,
    align = "center",
    weight = 800,
    max = 380,
    highlight,
  ) {
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "middle";
    const font = (z) => weight + " " + z + "px Arial, " + app.font;
    c.font = font(size);
    const width = c.measureText(String(v)).width;
    if (width > max) c.font = font((size * max) / width);
    if (highlight && align === "center" && v.includes(highlight)) {
      const i = v.indexOf(highlight);
      const before = v.slice(0, i), after = v.slice(i + highlight.length);
      const left = x - c.measureText(v).width / 2;
      const start = left + c.measureText(before).width;
      c.textAlign = "left";
      c.fillText(before, left, y);
      c.fillStyle = "#ffdb58";
      c.fillText(highlight, start, y);
      c.fillStyle = color;
      if (after) c.fillText(after, start + c.measureText(highlight).width, y);
      c.textAlign = align;
      return;
    }
    c.fillText(String(v), x, y);
  }
  function star(x, y, a, color) {
    poly(
      [
        [x, y - a],
        [x + a * 0.22, y - a * 0.23],
        [x + a * 0.8, y],
        [x + a * 0.22, y + a * 0.23],
        [x, y + a],
        [x - a * 0.22, y + a * 0.23],
        [x - a * 0.8, y],
        [x - a * 0.22, y - a * 0.23],
      ],
      color,
    );
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = gradient(0, c.canvas.height, "#0e1919", "#152523", "#192f2b");
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  app.applyDesignTransform(c);
  c.save();
  c.translate(cx, top);
  c.scale(k, k);
  c.lineCap = "round";
  c.lineJoin = "round";
  glow(150, 25, 205, "#e8916b23");
  glow(0, 380, 264, col + hex(29+15*warmth));
  function peach(x, y, z) {
    const active = !end && mode !== "pick" && !cycle.lead;
    const effort = active ? warmth : 0, smile = 1-effort, ink = "#4a1530";
    const attack = Math.min(300, cycle.duration * .32);
    const rebound = Math.min(820, cycle.duration * .65);
    const pull = !active ? 0 : up
      ? ease((cycle.position - attack) / (cycle.duration - attack))
      : 1 - ease(cycle.position / rebound);
    const pop = !active ? 0 : up
      ? .085 * ease(cycle.position / attack) * (1 - pull)
      : .018 * Math.sin(PI * Math.min(1, cycle.position / rebound)) ** 2;
    const scale = z * 1.08 * (1 + pop - .11 * pull);
    c.save();
    c.translate(x, y + (end ? 0 : 5 - 7 * pull));
    c.scale(scale * (1 - .12 * pull), scale);
    // The two lobes share a continuous silhouette, with only a short crease at each end.
    const w = 59 - 4 * pull;
    if (smile) glow(0, 0, 74, "#ffc454"+hex(128*smile));
    c.beginPath();
    c.moveTo(0, -34);
    c.bezierCurveTo(-12,-48,-39,-47,-51,-26);
    c.bezierCurveTo(-w-3,-10,-w-1,14,-49,27);
    c.bezierCurveTo(-38,44,-14,47,0,37);
    c.bezierCurveTo(14,47,38,44,49,27);
    c.bezierCurveTo(w+1,14,w+3,-10,51,-26);
    c.bezierCurveTo(39,-47,12,-48,0,-34);
    c.closePath();
    path(gradient(-44,89,"#f7b0cc","#f999bb","#e5719c"),
      blend("#f6b3ce","#ffe579",smile), 1+.8*smile);
    c.save();
    for (const side of [-1,1]) {
      const shine = c.createRadialGradient(side*27,-23,0,side*27,-23,46);
      shine.addColorStop(0,"#fff5f8e0");
      shine.addColorStop(.36,"#ffe1ec88");
      shine.addColorStop(1,"#ffe1ec00");
      path(shine);
    }
    c.restore();
    c.beginPath();
    c.moveTo(0,-34);
    c.quadraticCurveTo(-5,-22,0,-9);
    path(null,"#af537a9c",2);
    c.beginPath();
    c.moveTo(0,37);
    c.quadraticCurveTo(-2,33,0,28);
    path(null,"#bb557b77",1.5);
    c.beginPath();
    c.moveTo(0,-35);
    c.quadraticCurveTo(0,-46,6,-51);
    path(null,"#775234",3.5);
    c.beginPath();
    c.moveTo(3,-46);
    c.bezierCurveTo(7,-58,23,-62,34,-57);
    c.bezierCurveTo(31,-46,14,-39,3,-46);
    path(gradient(-59,17,"#93edc2","#4bb38f"),"#a8e6cc",.8);
    c.beginPath();
    c.moveTo(3,-46);
    c.quadraticCurveTo(17,-50,32,-56);
    path(null,"#dbffe6",1.3);

    c.save();
    for (const d of [-1,1]) {
      c.save();
      c.scale(d,1);
      oval(37,2,15,8,"#9e365a56");
      if (effort) {
        c.globalAlpha = effort;
        c.beginPath();
        c.moveTo(17,-15);
        c.lineTo(39,-21);
        path(null,ink,3.5);
        c.globalAlpha = 1;
      }
      // Ease the two expression silhouettes through a brief blink.
      const blink = 1-.85*Math.sin(PI*effort)**2;
      c.translate(0,-5);
      c.scale(1,blink);
      c.translate(0,5);
      c.beginPath();
      if (smile >= .5) {
        c.moveTo(19,-1);
        c.bezierCurveTo(21,-12,33,-12,35,-1);
      } else {
        c.moveTo(35,-12);
        c.lineTo(18,-5);
        c.lineTo(33,1);
      }
      path(null,ink,(5-.6*smile)/Math.sqrt(blink));
      c.restore();
    }
    const open = ease((smile-.28)/.72);
    const wave = 1-ease(smile/.42);
    const lip = 11-4*open;
    c.beginPath();
    c.moveTo(-11,lip);
    c.bezierCurveTo(-3,lip-8*wave,-1,lip+7*wave,11,lip-wave);
    if (open) {
      c.bezierCurveTo(10,lip+17*open,-10,lip+17*open,-11,lip);
      path("#691c40",ink,2.5);
      c.globalAlpha = open;
      rect(-8.5,lip+open,17,3.6*open,open,"#fff8f2");
      oval(0,lip+10*open,5.8,2.5*open,"#ff90ad");
    } else path(null,ink,3);
    c.restore();
    if (effort) {
      c.globalAlpha = effort;
      c.beginPath();
      c.moveTo(-49,-43);
      c.bezierCurveTo(-62,-22,-37,-24,-49,-43);
      path("#b6efff","#edffff",1);
      for (const side of [-1,1]) {
        const ax = side*64, ay = -3 - 3*Math.sin(t*.01);
        c.beginPath();
        c.moveTo(ax,ay+21);
        c.lineTo(ax,ay);
        c.moveTo(ax-4,ay+6);
        c.lineTo(ax,ay);
        c.lineTo(ax+4,ay+6);
        path(null,"#99f7f7",2);
      }
    }
    if (smile) {
      c.globalAlpha = smile;
      star(-53,-35,9,"#ffe276");
      star(53,-38,7,"#ffed95");
      star(58,17,6,"#ffe276");
    }
    c.restore();
  }
  if (mode === "pick") {
    const w = Math.min(168, band(149, 565));
    const pulse = s.previewing ? Math.sin(t * Math.PI * 2 * track.bpm / 60000) : 0;
    peach(-100, 72, .68 + .035 * pulse);
    txt("选择音乐", 50, 58, 27);
    txt("点击试听，再次点击停止", 50, 94, 14, dim, "center", 600, 180);
    areas.rows = tracks.map((item, i) => {
      const y = 187 + i * 84;
      const selected = track === item, playing = selected && s.previewing;
      const color = selected ? cyan : dim;
      rect(-w, y-37, w*2, 74, 18, selected ? "#23483f" : "#192f2c", selected ? color : "#39504d");
      const x = -w + 36;
      oval(x, y, 21, 21, color + "20");
      if (playing) {
        for (const dx of [-7, 3]) rect(x+dx, y-9, 4, 18, 2, color);
      } else poly([[x-6,y-10],[x+10,y],[x-6,y+10]],color);
      txt(item.name, x+36, y-11, 19, white, "left", 800, 2*w-120);
      txt(item.bpm + " BPM  ·  " + item.holds.length + " 组  ·  36 秒",
          x+36, y+14, 13, dim, "left", 500, 2*w-120);
      oval(w-30, y, 10, 10, selected ? color : null, color, 1.5);
      if (selected) poly([[w-36,y],[w-31,y+5],[w-24,y-5],[w-31,y+1]], ink);
      if (playing) rect(-w+20,y+31,(2*w-40)*t/DURATION,3,1.5,color);
      return { x: cx-w*k, y: top+(y-37)*k, width: w*2*k, height: 74*k };
    });
    const bx = (button.cx-cx)/k, by = (button.cy-top)/k, bw = button.width/k;
    rect(bx-bw/2, by-34, bw, 68, 34, gradient(by-34,68,"#a9f5d6","#70d5ac"));
    txt("开始挑战  ›", bx, by, 23, "#103931");
    txt(s.blocked ? "试听未能播放，请再试一次" : "音符触线时按住  ·  消失后放松",0,688,14,dim);
    c.restore();
    return areas;
  }
  const margin = band(0, 58);
  const score = r.score;
  const overall = Math.min(1, cycle.elapsed / DURATION);
  const menuX = -margin, menuW = Math.min(164, margin * 1.03);
  {
    areas.music = {x: cx+menuX*k, y: top, width: menuW*k, height: 55*k};
    rect(menuX, 2, menuW, 49, 24, "#20453e", s.open ? cyan : "#488272");
    c.save();
    c.translate(menuX+25, 26);
    c.rotate(2*PI*t/3600);
    oval(0,0,20,20,"#081417","#558379",1);
    for (const radius of [10,13,16,18]) oval(0,0,radius,radius,null,"#35514e",.8);
    for (const angle of [0,PI]) {
      c.beginPath();
      c.arc(0,0,14,angle+.1,angle+.67);
      path(null,"#b1e7d34d",8);
    }
    oval(0,0,8,8,track === orbit ? cyan : apricot);
    oval(0,0,2.5,2.5,"#172a27");
    star(0,-14,3,white);
    c.restore();
    txt(track.name, menuX+51, feed ? 16 : 27, 17, white, "left", 800, menuW-76);
    if (feed) txt("点击换歌",menuX+51,36,12,cyan,"left",600,menuW-76);
    const x = menuX+menuW-15, dy = s.open ? -4 : 4;
    if (feed) poly([[x-5,20],[x+3,26],[x-5,32]],cyan);
    else poly([[x-5,26-dy/2],[x+5,26-dy/2],[x,26+dy]], cyan);
    const right = margin - (feed || end ? 0 : ps+6);
    const space = margin+right-menuW-8;
    txt("不如提肛", right, 16, 22, white, "right", 900, space);
    txt(track.bpm + " BPM  /  36 秒", right, 41, 12, dim, "right", 600, space);
  }
  if (!feed && !end) {
    const x = margin - ps / 2;
    oval(x, ps / 2, 18, 18, "#ffffff14", "#ffffff42");
    if (paused)
      poly(
        [
          [x - 5, ps / 2 - 7],
          [x + 7, ps / 2],
          [x - 5, ps / 2 + 7],
        ],
        white,
      );
    else for (let j of [-5, 2]) rect(x + j, ps / 2 - 7, 3, 14, 1.5, white);
  }
  rect(-margin, 58, 2 * margin, 3, 1.5, "#ffffff25");
  rect(-margin, 58, 2 * margin * overall, 3, 1.5, col);
  const a = band(65, 255);
  if (!end) {
    const scale = Math.min(1, a / 163);
    c.save();
    c.translate(0, 158);
    c.scale(scale, scale);
    const ring = blend(col, gold, perfect ? Math.sin(PI*age/.72)**2 : 0);
    glow(0, 0, 127, ring + "36");
    const previous = cycle.lead ? 0 : up ? 1-warmth : warmth;
    if (previous) oval(0,0,84,84,null,col+hex(previous*255),5);
    for (let j of [79, 84, 91])
      oval(0, 0, j, j, null, col + "35", j === 84 ? 2 : 1);
    c.beginPath();
    c.arc(0, 0, 84, -PI / 2, 2 * PI * progress - PI / 2);
    path(null, ring, 5);
    oval(
      Math.sin(2 * PI * progress) * 84,
      -Math.cos(2 * PI * progress) * 84,
      4,
      4,
      white,
    );
    for (let j of [-1, 1]) {
      star(j * 74, -48 * j, 7 + tension * 4, col);
      star(j * 86, -33 * j, 3, white);
    }
    peach(0, 1, 1);
    txt(up ? "呼气" : "吸气", -129, -8, 25, col);
    txt("呼 吸", -129, 19, 12, dim);
    txt(up ? "上提" : "放松", 129, -8, 25, col);

    c.restore();
    const m = band(270, 365);
    const cardWidth = Math.min(94, m - 77);
    if (cardWidth > 62)
      for (const side of [-1, 1]) {
        const left = side < 0 ? -m - 6 : m + 6 - cardWidth;
        rect(left, 284, cardWidth, 78, 16, "#1b2d29ec", "#b8d4cb2b");
      }
    const center = -m - 6 + cardWidth/2;
    const gain = feedback?.value || 0;
    const flash = gain && age < .85 ? 1-age/.85 : 0;
    const pulse = flash ? Math.sin(Math.min(1,age/.42)*PI) : 0;
    const shown = score - Math.round(gain * Math.max(0, 1-age/.32)**3);
    if (flash) {
      c.save();
      c.globalAlpha = flash;
      glow(center,323,69,"#ffbe498c");
      rect(center-cardWidth/2,284,cardWidth,78,16,null,gold);
      for (let j=0;j<8;j++) {
        const angle = j*PI/4;
        const radius = 30+20*(1-flash);
        star(center+Math.cos(angle)*radius,320+Math.sin(angle)*radius,4*flash,white);
      }
      if (feedback.index !== 0) txt("+"+gain,center,277-32*(1-flash),20,gold);
      c.restore();
    }
    txt("分数",center,299,14,dim);
    txt(String(shown),center,324,25+7*pulse,flash ? "#ffe59c" : gold,"center",900,cardWidth-8);
    txt("COMBO " + r.combo, center,348,13,flash ? gold : dim,"center",900,cardWidth-6);
    const right = -center;
    txt("提肛总进度",right,299,14,dim,"center",700,cardWidth-6);
    txt(Math.floor(overall*100)+"%",right,324,24,cyan);
    const width = cardWidth-24;
    rect(right-width/2,346,width,5,2.5,"#ffffff30");
    if (overall) rect(right-width/2,346,width*overall,5,2.5,cyan);
    const W = (y) => 36 + (y - 258) * 0.265;
    const quad = (y, b, d, bg, stroke, l) =>
      poly(
        [
          [-W(y) * d, y],
          [W(y) * d, y],
          [W(b) * d, b],
          [-W(b) * d, b],
        ],
        bg,
        stroke,
        l,
      );
    quad(
      258,
      564,
      1.12,
      gradient(258, 306, "#1c332e", "#152723", "#132722"),
      col + "44",
      2,
    );
    quad(258, 564, 1, "#0c1917c0", col + "78", 1.5);
    for (let j = 0; j < 6; j++) {
      let y = 260 + (((j + f) * 52) % 300);
      quad(y, y + 1, 1, "#ffffff24");
    }
    function note(y, b, color, label) {
      if (b <= 258 || b - y < 0.1) return;
      y = Math.max(258, y);
      const h = b - y;
      const light = "#fff2e3";
      quad(y, b, 0.65, gradient(y, h, "#fce3cc", color, "#bd7950"), light, 1);
      quad(y, b, 0.56, "#ffffff25");
      quad(y, Math.min(b, y + 5), 0.57, light);
      quad(Math.max(y, b - 5), b, 0.65, light);
      if (h > 34)
        txt(
          label,
          0,
          (y + b) / 2,
          16,
          ink,
          "center",
          900,
          W((y + b) / 2) * 1.1,
        );
    }
    const length = Math.max(60, 280 * cycle.noteMs / Math.max(...track.holds, 2800));
    if (feed) {
      const bounds = feedNoteBounds(cycle);
      if (bounds) note(bounds.top, bounds.bottom, "#e7ab80", "点一下");
    } else if (up) note(564 - length * (1 - f), 564, "#e7ab80", "夹住");
    else if (cycle.approach !== null) {
      const bottom = 270 + 294 * cycle.approach;
      note(bottom - length, bottom, "#e7ab80", "夹住");
    }
    // Light the whole contact bar while the apricot note is being consumed.
    if (up || warmth > 0) {
      const rail = up ? 1 : warmth;
      const phase = up ? f : 1 + cycle.position / 2000;
      const hit = Math.max(0, 1 - phase / 0.29) ** 2;
      const power = 0.72 + hit * 0.28 + 0.06 * Math.sin(phase * PI * 4);
      c.save();
      c.translate(0, 564);
      c.globalAlpha = power * rail;
      const height = 42 + hit * 34;
      const wash = gradient(
        -height,
        height + 27,
        "#e8916b00",
        "#e8916b1c",
        "#f2a68299",
        "#f7ccb3ef",
        "#e8916b00",
      );
      rect(-137, -height, 274, height + 27, 16, wash);
      for (const d of [-1, 1]) {
        glow(d * 121, 0, 42 + 18 * hit, "#e8916bd9");
        star(d * 121, 0, 13 + 12 * hit, white);
      }
      for (let j = 0; j < 23; j++) {
        const x = (j - 11) * 11;
        const q = (phase * 1.9 + j * 0.618) % 1;
        const h = (15 + q * 38) * (1 + hit);
        c.globalAlpha = (1 - q) * 0.85 * rail;
        poly(
          [
            [x - 2, 0],
            [x * 1.06, -h],
            [x + 2, 0],
          ],
          "#f7ccb3",
        );
        oval(x * 1.06, -h, 1.6, 2.5, "#fff2e3");
      }
      c.globalAlpha = rail;
      for (const [radius, color] of [
        [16, "#e8916b34"],
        [12, "#f2a68292"],
        [9, "#f2a682"],
        [6, "#fce3cc"],
        [4, "#ffffff"],
      ]) {
        const h = radius * (1 + 0.45 * hit);
        rect(-125 - h, -h, 250 + 2 * h, h * 2, h, color);
      }
      c.restore();
    }
    if (!up) {
      c.save();
      c.globalAlpha = 1-warmth;
      glow(0, 563, 133, cyan + "38");
      rect(-129, 559, 258, 11, 6, cyan);
      rect(-125, 561, 250, 4, 2, white);
      c.restore();
    }
    // Contact is the beginning of the hold, independent of the later score.
    if (up && f < 0.29) {
      const u = f / 0.29;
      const flash = Math.max(0, 1 - f / 0.19);
      const travel = 1 - (1 - u) ** 3;
      c.save();
      c.translate(0, 563);
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        if (flash > 0) {
          c.globalAlpha = Math.sqrt(flash);
          // Two beams run from the track edges into the contact point.
          const x = 116 * flash,
            y = -200 * flash;
          for (const [radius, color] of [
            [10, "#f2a68244"],
            [4, "#f7ccb3"],
            [1.7, "#fffef3"],
          ]) {
            poly(
              [
                [0, -radius],
                [x, y - radius * 0.35],
                [x, y + radius * 0.35],
                [0, radius],
              ],
              color,
            );
          }
        }
        for (let j = 0; j < 12; j++) {
          const q = Math.min(1, u * (1 + (j % 4) * 0.13));
          c.globalAlpha = 1 - q * q;
          const angle = 0.06 + ((7 * j) % 12) * 0.079;
          const dist = (69 + ((j * 47) % 90)) * travel;
          const x = dist * Math.cos(angle),
            y = -dist * Math.sin(angle) + q * q * 18;
          const len = (1 - q) * (14 + (j % 5) * 4);
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - len * Math.cos(angle), y + len * Math.sin(angle));
          path(null, j % 3 === 0 ? white : gold, 1.5 + (j % 3));
          if (j % 3 === 0) star(x, y, 5 * (1 - q), white);
        }
        c.restore();
      }
      c.globalAlpha = 1 - u;
      oval(0, 0, 16 + 121 * travel, 3 + 17 * travel, null, "#fce3cc", 2);
      glow(0, 0, 46 + 35 * flash, "#e8916bdb");
      poly(
        [
          [-144, 0],
          [0, -7],
          [144, 0],
          [0, 7],
        ],
        "#fff2e3",
      );
      star(0, 0, 16 + 34 * flash, white);
      oval(0, 0, 22, 5, white);
      c.restore();
    }
    if (perfect) {
      const u = age / .72;
      const spread = 1 - (1-u)**3;
      const width = Math.min(145, band(382, 566) - 8);
      c.save();
      c.globalAlpha = Math.min(1, (1-u)*3);
      for (const delay of [0, .16]) {
        if (u < delay) continue;
        const wave = (u-delay)/(1-delay);
        oval(0,554,42+(width-38)*Math.sqrt(wave),6+31*wave,null,
          delay ? "#fff7cc" : "#ffce60", 4-3*wave);
      }
      for (let n=0; n<36; n++) {
        const angle = PI*(n+.5)/36;
        const distance = (.55 + .45*((n*13)%17)/16)*spread;
        star(Math.cos(angle)*distance*(width+18),
          554 - Math.sin(angle)*distance*200 + 30*u*u,
          (4+n%6)*(1-.6*u), n%3 ? gold : white);
      }
      c.translate(0,490-52*spread);
      const pop = .94 + .12*Math.sin(PI*Math.min(1,age/.32));
      c.scale(pop,pop);
      txt("PERFECT",0,-10,51,"#96531a","center",900,width*2-24);
      txt("PERFECT",0,-13,51,"#ffe68d","center",900,width*2-24);
      for (const side of [-1,1]) star(side*width*.91,-42,10,gold);
      c.restore();
    } else if (burst) {
      const color = feedback.value ? gold : "#ff8aa5";
      c.save();
      c.globalAlpha = Math.min(1, (0.4 - age) * 8);
      for (let n = 0; n < 20; n++)
        star(
          Math.sin(n * 32) * age * 430,
          558 - (90 + n * 15) * age,
          3 + (n % 4),
          color,
        );
      oval(0, 562, 86 + age * 200, 5 + age * 60, null, color, 2);
      rect(-95, 453 - age * 64, 190, 69, 23, "#142522eb");
      txt(feedback.label, 0, 476 - age * 64, 35, color);
      if (feedback.value) txt("+" + feedback.value, 0, 505 - age * 64, 20);
      c.restore();
    }
    // The completion timestamp is the only clock for the COMBO burst.
    const count = r.combo;
    if (count >= 3 && feedback?.value && age < 1.25) {
      const elapsed = age;
      const power = Math.min(1,(count-3)/7);
      const hot = count >= 8;
      const pulse = Math.sin(PI * Math.min(1, elapsed / (.38 + .14*power)));
      const x = Math.min(144, band(400, 556) - 32);
      const y = 510 - (7 + 12*power)*pulse;
      const color = hot ? "#ff9666" : count >= 5 ? "#ffe486" : cyan;
      c.save();
      c.globalAlpha = Math.min(1, (1.25-age)*4);
      glow(x,y-6,32+14*power+10*pulse,color+"40");
      if (count >= 5) {
        // Draw the rings and sparks behind the number, toward the top of the lane.
        const u = Math.min(1,elapsed/(.65+.35*power));
        if (u < 1) {
          c.save();
          c.globalAlpha = 1-u;
          for (let i=0; i<(hot ? 2 : 1); i++) {
            const wave = u-i*.16;
            if (wave >= 0) oval(x,y-9,18+wave*24,18+wave*42,null,i ? white : color,2.5-2*wave);
          }
          for (let i=0; i<count+2; i++) {
            const speed = .6 + (i*7%11)/25;
            const dx = Math.sin(i*2.4)*(10+22*u);
            const dy = 14+speed*(42+49*power)*(1-(1-u)**2);
            star(x+dx,y-dy,(2+i%3)*(1+power),i%2 ? color : white);
          }
          c.restore();
        }
      }
      const size = 36 + 6*power + (8+12*power)*pulse;
      c.translate(x,y);
      c.rotate(-.12*power*Math.sin(2*PI*elapsed/.52)*pulse);
      txt(String(count),0,-6,size,hot ? "#ae3722" : "#11251e","center",900,56);
      txt(String(count),0,-9,size,hot ? "#fff09e" : color,"center",900,56);
      txt("COMBO",0,21,14+2*pulse,hot ? "#ffbb83" : white,"center",900,60);
      if (pulse > 0) {
        star(-23,-28,6*pulse,white);
        star(22,-34,8*pulse,color);
      }
      c.restore();
    }
  } else {
    const result = grade(r);
    const w = Math.min(a, band(70, 581));
    const panel = "#1a2d2a";
    rect(-w, 74, 2*w, 504, 23, panel, "#36534b");
    txt("本局成绩", 0, 99, 17, dim);
    const u = Math.min(1, (s.resultAge ?? 900)/850);
    const pop = 1 - .14*(1-u)**3 + .08*Math.sin(PI*2*u)*(1-u);
    c.save();
    c.translate(0, 193);
    c.scale(pop,pop);
    if (s.atlas) {
      // Source centers in the original two-row illustration sheet.
      const i = result.level-1;
      const sx = [224,609,991,1375,1764][i%5], sy = i<5 ? 208 : 583;
      c.drawImage(s.atlas, sx-180,sy-180,360,360, -75,-75,150,150);
      // Paint over the corners without relying on host clip support.
      c.beginPath();
      c.moveTo(-76,-76);
      c.lineTo(76,-76);
      c.lineTo(76,76);
      c.lineTo(-76,76);
      c.closePath();
      c.moveTo(75,0);
      c.arc(0,0,75,0,-2*PI,true);
      path(panel);
    } else peach(0,0,1);
    oval(0,0,75,75,null,cyan,3);
    const angle = -PI/2 - (1-u)**3*PI;
    oval(75*Math.cos(angle),75*Math.sin(angle),4.5,4.5,white);
    for (const side of [-1,1]) {
      star(87*side,side*38,6+5*Math.sin(u*PI),gold);
      star(94*side,-side*31,4,cyan);
    }
    c.restore();
    rect(-34,279,68,23,12,"#f0c86e0a","#f6d9a5",1.6);
    txt("LV."+result.level,0,291,16,"#ffe3b5");
    txt(result.title,0,329,36,white,"center",900,2*w-30);
    txt(result.headline,0,366,21,cyan,"center",800,2*w-24,result.item);
    txt(result.line,0,393,15,"#ccdbd6","center",600,2*w-24);
    const cardW = w-21;
    [
      ["本局得分", score, gold],
      ["准确率", result.accuracy, cyan],
      ["PERFECT", r.counts[0], white],
      ["MAX COMBO", r.best, white],
    ].forEach(([label,value,color],j)=>{
      const x = (j%2 ? 1 : -1)*(cardW+9)/2, y = 440+66*Math.floor(j/2);
      rect(x-cardW/2,y-29,cardW,58,14,"#102522","#365c52");
      txt(label,x,y-14,13,dim,"center",700,cardW-10);
      txt(value,x,y+10,26,color,"center",900,cardW-10);
    });
    txt(result.hint,0,555,14,result.level===10 ? gold : white,"center",700,2*w-20,result.nextItem);
  }
  const playing = !feed && !end && !paused;
  const touching = feed && s.tapDownAt != null;
  const since = playing || feed
      ? t - (touching ? s.tapDownAt : r.pressAt ?? -1000)
      : 1000;
  // A successful single tap stays visibly pressed until this note clears the rail.
  const releasedFor = feed ? t - (r.sinkUntil ?? -1000) : 1000;
  const tapPressed = feed && (touching || since < 145 || releasedFor < 0);
  const rebound = !tapPressed && releasedFor < 150 ? Math.sin(PI * releasedFor / 150) : 0;
  const pushed = tapPressed || (playing && held);
  const wave = Math.min(1, Math.max(0, since / 470));
  const impact = (1 - wave) ** 2;
  const active = pushed || wave < 1;
  const bx = (button.cx - cx) / k,
    by = (button.cy - top) / k + (tapPressed ? 7 : pushed ? 5 : -2 * rebound);
  const bw = (button.width / k) * (tapPressed ? .92 : pushed ? 0.975 - 0.03 * impact : 1 + .018 * rebound);
  const warm = pushed;
  const fill = playing ? r.fill : 0;
  const base = warm ? "#8a4226" : "#2b594f";
  const surface = tapPressed
    ? ["#ffda94", "#ffab61", "#ec7540"]
    : ["#5da38d", "#468673", "#306b58"];
  const label = feed
    ? "轻点夹住"
    : end
      ? "再夹一次"
      : paused
        ? held
          ? "按住继续"
          : "点击继续"
        : cycle.lead
          ? "准备按住"
          : up
            ? held
              ? "上提稳住"
              : "按住收紧"
            : held
              ? "松开手指"
              : "彻底放松";
  // Finger feedback is independent of the automatic note landing.
  const light = warm || perfect ? "#ffcc90" : "#8effd7";
  if (active) {
    c.save();
    const power = pushed ? 0.72 + 0.18 * Math.cos(since * 0.008) : 1 - wave;
    for (const spread of [15, 10, 6, 3]) {
      c.globalAlpha = power * (spread === 3 ? 0.56 : 0.12);
      rect(
        bx - bw / 2 - spread,
        by - 34 - spread,
        bw + 2 * spread,
        68 + 2 * spread,
        34 + spread,
        light,
      );
    }
    if (!touching && wave < 1) {
      const reach = 4 + 20 * (1 - impact);
      c.globalAlpha = 1 - wave;
      rect(
        bx - bw / 2 - reach,
        by - 34 - reach * 0.65,
        bw + 2 * reach,
        68 + reach * 1.3,
        34 + reach * 0.65,
        null,
        white,
      );
      for (const side of [-1, 1])
        for (let j = 0; j < 6; j++) {
          const x = bx + side * bw * (0.09 + j * 0.067 + 0.055 * wave);
          star(
            x,
            by - 30 - (18 + ((j * 17) % 32)) * (1 - impact),
            3 + (j % 3) * 2,
            j % 2 ? light : white,
          );
        }
    }
    c.restore();
  }
  const left = bx - bw / 2;
  rect(left, by - 30, bw, pushed ? 65 : 69, 35, base);
  rect(left, by - 34, bw, 68, 34, gradient(by - 34, 68, ...surface));
  // Draw the filled circular segments directly: some hosts ignore clip().
  if (fill > 0) {
    const radius = 34,
      x0 = left + radius,
      x1 = left + bw - radius,
      x = left + bw * fill;
    const heightAt = (px) =>
      Math.sqrt(Math.max(0, radius ** 2 - Math.max(0, x0 - px, px - x1) ** 2));
    c.beginPath();
    if (x < x0) {
      const angle = Math.acos(Math.min(1, (x0 - x) / radius));
      c.arc(x0, by, radius, PI - angle, PI + angle);
    } else {
      c.arc(x0, by, radius, PI / 2, (3 * PI) / 2);
      if (x <= x1) {
        c.lineTo(x, by - radius);
        c.lineTo(x, by + radius);
      } else {
        const angle = Math.acos(Math.min(1, (x - x1) / radius));
        c.lineTo(x1, by - radius);
        c.arc(x1, by, radius, -PI / 2, -angle);
        c.lineTo(x, by + heightAt(x));
        c.arc(x1, by, radius, angle, PI / 2);
      }
    }
    c.closePath();
    path(gradient(by - 34, 68, "#e1996a", "#bf7049", "#9e5033"));
    if (fill < 1) {
      const h = heightAt(x);
      const spread = Math.min(12, h * 0.35, x - left, left + bw - x);
      if (spread > 0.1) {
        const shine = c.createLinearGradient(x - spread, 0, x + spread, 0);
        shine.addColorStop(0, "#ffedc000");
        shine.addColorStop(0.5, "#ffedc080");
        shine.addColorStop(1, "#ffedc000");
        const sh = Math.min(heightAt(x - spread), heightAt(x + spread));
        rect(x - spread, by - sh, spread * 2, sh * 2, 0, shine);
        if (h > 2) rect(x - 1, by - h + 1, 2, 2 * h - 2, 1, "#fff6d796");
      }
    }
  }
  rect(
    left,
    by - 34,
    bw,
    68,
    34,
    null,
    perfect ? "#ffe9a8" : warm ? "#f7ccb3" : "#a3d7c6",
  );
  if (active) {
    c.save();
    c.globalAlpha = pushed ? 1 : 1 - wave;
    rect(bx - bw / 2 + 1, by - 33, bw - 2, 66, 33, null, white);
    rect(bx - bw / 2 + 4, by - 30, bw - 8, 60, 30, null, light);
    if (wave < 1) {
      c.globalAlpha = impact * 0.32;
      rect(bx - bw / 2, by - 34, bw, 68, 34, white);
    }
    if (pushed) {
      for (const side of [-1, 1]) {
        const x = bx + side * (bw / 2 - 19 - 3 * Math.sin(since * 0.009));
        poly(
          [
            [x, by - 6],
            [x - side * 6, by],
            [x, by + 6],
          ],
          white,
        );
      }
    }
    c.restore();
  }
  rect(bx - bw * 0.29, by - 29, bw * 0.58, 5, 2.5, "#ffffff38");
  const caption =
    label + (playing ? "  " + (Math.ceil(cycle.remaining * 10) / 10).toFixed(1) + " 秒" : feed || end ? "" : "  ›");
  const maxTextWidth = pushed ? bw - 62 : bw - 28;
  if (playing)
    txt(caption, bx, by + 1.5, 24, "#10251f80", "center", 900, maxTextWidth);
  txt(caption, bx, by, tapPressed ? 26 : 24, tapPressed ? ink : "#ffffff", "center", 900, maxTextWidth);
  const limit = band(670, 720) * 2;
  txt(
    end
      ? "截图晒出我的段位"
      : feed
        ? "音符触线时，轻点一次"
        : "呼气上提  ·  吸气放松  ·  别憋气",
    0,
    end ? 687 : 682,
    end ? 15 : 13,
    end ? cyan : white,
    "center",
    600,
    limit,
  );

  if (s.open) {
    const menuHeight = 46 + tracks.length * 56;
    const x = Math.max(menuX, -band(56, 57 + menuHeight));
    const width = Math.min(268, band(56, 57 + menuHeight)*2);
    const box = (left, y, w, h) => ({x:cx+left*k,y:top+y*k,width:w*k,height:h*k});
    rect(x, 57, width, menuHeight, 18, "#122c28", "#508878");
    txt("切换曲目将重新开始", x+16, 78, 14, dim, "left");
    areas.menu = tracks.map((item, i) => {
      const y = 96 + i*56, active = item === track, playing = s.listening === item;
      if (active) rect(x+6, y, width-12, 54, 12, "#255046");
      oval(x+23,y+27,8,8,null,active ? cyan : dim,1.5);
      if (active) oval(x+23,y+27,4,4,cyan);
      txt(item.name,x+41,y+18,17,active ? cyan : white,"left",800,width-119);
      txt(item.bpm+" BPM  ·  "+item.holds.length+" 组",x+41,y+39,12,dim,"left",500,width-119);
      rect(x+width-71,y+9,58,36,18,playing ? cyan : "#34594f");
      txt(playing ? "停止" : "试听",x+width-42,y+27,14,playing ? ink : white);
      return {...box(x,y,width,56),listen:box(x+width-78,y,78,56)};
    });
  }
  c.restore();
  return areas;
}
