import { antColony, ecology } from "./ecology.js";
import { specimens } from "./specimens.js";
import { habitat, bug, pigments, line, disk, rect, isSideView } from "./art.js";
import { spiderWorld, chamber, WIDTH, HEIGHT } from "./web.js";
import { aimHit } from "./spider-vs-fly/spider.js";
const $ = (id) => document.getElementById(id),
  grid = $("grid"),
  stage = $("stage"),
  c = $("screen"),
  g = c.getContext("2d"),
  keys = new Set();
let id = -1,
  s,
  prev = false,
  last = 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  rnd = (a, b) => a + Math.random() * (b - a),
  platforms = [
    [45, 120, 65],
    [125, 75, 65],
    [225, 115, 55],
  ];
const previews = specimens.map((v, k) => {
  const button = document.createElement("button"),
    preview = document.createElement("canvas");
  preview.width = 120;
  preview.height = 66;
  preview.setAttribute("aria-hidden", "true");
  button.append(preview, String(k + 1).padStart(2, "0") + " " + v[0]);
  button.onclick = () => open(k);
  grid.append(button);
  return preview.getContext("2d");
});
let web, environment;
const touchKeys = new Set();
for (const button of document.querySelectorAll("[data-key]")) {
  const code = button.dataset.key;
  button.onpointerdown = (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touchKeys.add(code);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    button.addEventListener(type, () => touchKeys.delete(code));
}
const held = (code) => keys.has(code) || touchKeys.has(code);
function reset() {
  web = id === 0 ? spiderWorld() : undefined;
  environment = ecology(id);
  s = {
    x: 40,
    y: 150,
    vx: 0,
    vy: 0,
    a: 0,
    facing: 1,
    charge: 0,
    ground: true,
    trail: [],
    particles: [],
    followers:
      id === 3
        ? antColony()
        : Array.from({ length: 7 }, () => ({
            x: rnd(20, 300),
            y: rnd(20, 155),
            i: 0,
          })),
    ball: { x: 75, y: 130, vx: 0, vy: 0, r: 8 },
    bits: Array.from({ length: 35 }, () => ({
      x: rnd(20, 300),
      y: rnd(25, 155),
    })),
    light: 0,
  };
  prev = false;
}
function open(k) {
  id = k;
  $("jump").hidden = k !== 0;
  $("action").textContent = k === 0 ? "FILO" : "AZIONE";
  reset();
  grid.hidden = true;
  stage.hidden = false;
  $("name").textContent = specimens[k][0];
  $("view").textContent = isSideView(k) ? "Vista laterale" : "Vista dall’alto";
  $("controls").textContent = specimens[k][3];
  $("bio").textContent = "BIOLOGIA — " + specimens[k][1];
  $("mechanic").textContent = "ESPERIMENTO — " + specimens[k][2];
}
function back() {
  id = -1;
  grid.hidden = false;
  stage.hidden = true;
  keys.clear();
  touchKeys.clear();
}
$("back").onclick = back;
$("reset").onclick = reset;
window.onkeydown = (e) => {
  if (
    [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "KeyX",
      "KeyZ",
      "Escape",
    ].includes(e.code) || (id === 0 && /^Key[WASD]$/.test(e.code))
  ) {
    e.preventDefault();
    keys.add(e.code);
    if (e.code === "Escape") back();
  }
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => {
  keys.clear();
  touchKeys.clear();
};
function loop(ms) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.033, (ms - last) / 1000 || 0.016);
  last = ms;
  let pad;
  try {
    pad = Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected);
  } catch {}
  let x =
      +held("ArrowRight") -
      +held("ArrowLeft") +
      (Math.abs(pad?.axes[0] || 0) > 0.15 ? pad.axes[0] : 0),
    y =
      +held("ArrowDown") -
      +held("ArrowUp") +
      (Math.abs(pad?.axes[1] || 0) > 0.15 ? pad.axes[1] : 0);
  x = clamp(x, -1, 1);
  y = clamp(y, -1, 1);
  let r = Math.max(+held("KeyX"), pad?.buttons[7]?.value || 0),
    a = held("KeyZ") || pad?.buttons[0]?.pressed,
    fire = r > 0.12;
  if (id < 0) {
    if (Math.floor(ms / 90) !== Math.floor((ms - dt * 1000) / 90))
      previews.forEach((ctx, k) => {
        habitat(ctx, 120, 66, k, ms / 1000);
        if (k === 0) line(ctx, 29, 11, 70, 53, pigments[k][2]);
        bug(ctx, 60 + Math.sin(ms / 790 + k) * 17, 34, k, ms / 1000);
      });
    return;
  }
  if (pad?.buttons[1]?.pressed) {
    back();
    return;
  }
  let t = ms / 1000,
    k = id;
  habitat(g, 320, 180, k, t);
  if (k === 0) {
    const padAim = { x: pad?.axes[2] || 0, y: pad?.axes[3] || 0 };
    const keyAim = {
      x: +held("KeyD") - +held("KeyA"),
      y: +held("KeyS") - +held("KeyW"),
    };
    const touchAim = touchKeys.has("KeyX") && (x || y) ? { x, y } : undefined;
    const aim = Math.hypot(padAim.x, padAim.y) >= .22
      ? padAim
      : keyAim.x || keyAim.y ? keyAim : touchAim;
    web.step(dt, {
      x, y, aim,
      action: held("KeyX") || pad?.buttons[5]?.pressed,
      jump: held("KeyZ") || pad?.buttons[4]?.pressed,
    });

    const { hunt, spider, aim: direction } = web.run;
    const p = pigments[0];
    const sx = (x) => x * 320 / WIDTH;
    const sy = (y) => y * 180 / HEIGHT;
    for (const { x, y, w, h } of chamber) {
      rect(g, sx(x), sy(y), sx(w), sy(h), p[1]);
      rect(g, sx(x), sy(y), sx(w), 1, p[2]);
    }
    const drawLine = (a, b, color) => line(g, sx(a.x), sy(a.y), sx(b.x), sy(b.y), color);
    for (const strand of hunt.strands) {
      const remaining = (strand.expiresAt ?? Infinity) - hunt.clock;
      if (remaining > 2 || Math.floor(remaining * 10) % 2 === 0)
        drawLine(strand.from, strand.to, strand.shakeUntil > hunt.clock ? p[3] : p[2]);
    }
    if (spider.firstAnchor) drawLine(spider.firstAnchor, spider, p[2]);
    if (spider.rope) {
      drawLine(spider.rope, spider, p[3]);
      disk(g, sx(spider.rope.x), sy(spider.rope.y), 2, p[3]);
    }
    const fly = hunt.fly.p;
    const fx = sx(fly.x), fy = sy(fly.y);
    const wing = 1 + Math.abs(Math.sin(t * 55)) * 3;
    disk(g, fx, fy, 2, hunt.phase === "caught" ? p[3] : "#c5dba4");
    line(g, fx, fy, fx - 2, fy - wing, "#849c9d");
    line(g, fx, fy, fx + 2, fy - wing, "#849c9d");

    const angle = { floor: 0, ceiling: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 }[spider.support]
      ?? (spider.rope ? Math.atan2(spider.y - spider.rope.y, spider.x - spider.rope.x) - Math.PI / 2 : 0);
    bug(g, sx(spider.x), sy(spider.y), 0, t, angle, true, spider.facing);
    g.fillStyle = p[3];
    g.font = "7px monospace";
    g.fillText("TEMPO " + Math.ceil(hunt.time), 14, 17);
    g.fillText("PREDE " + hunt.score, 254, 17);
    if (hunt.phase !== "over") {
      const target = { x: spider.x + direction.x * 70, y: spider.y + direction.y * 70 };
      const anchor = aimHit(spider, chamber, target);
      if (anchor) disk(g, sx(anchor.x), sy(anchor.y), 1, p[3]);
      disk(g, sx(spider.x + direction.x * 14), sy(spider.y + direction.y * 14), 1, p[2]);
    } else {
      rect(g, 78, 71, 164, 34, p[0]);
      g.fillStyle = p[3];
      g.textAlign = "center";
      g.fillText("TEMPO SCADUTO", 160, 85);
      g.fillText("RESET PER RIPROVARE", 160, 97);
      g.textAlign = "start";
    }
    return;
  }
  const old = { x: s.x, y: s.y };
  if ((x || y) && (k === 4 || k === 9)) s.a = Math.atan2(y, x);
  if (k === 1) {
    if (x) s.facing = Math.sign(x);
    const oy = s.y;
    if (s.ground) {
      if (fire) s.charge = clamp(s.charge + dt * r, 0, 1);
      else if (prev) {
        let dx = x,
          dy = y || -1;
        if (s.y < 20) dy = 1;
        if (s.x < 20) dx = 1;
        if (s.x > 300) dx = -1;
        let l = Math.hypot(dx, dy) || 1;
        s.vx = (dx / l) * (65 + 200 * s.charge);
        s.vy = (dy / l) * (65 + 200 * s.charge);
        s.ground = false;
        s.charge = 0;
      } else {
        s.x += x * 55 * dt;
        s.y += y * 55 * dt;
      }
    } else {
      s.a += x * 5 * dt;
      s.vy += 170 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    rect(g, 12, 12, Math.round(s.charge * 70), 3, "#a9d477");
    for (let p of platforms) {
      rect(g, p[0], p[1], p[2], 4, "#526b59");
      if (
        !s.ground &&
        s.x >= p[0] &&
        s.x <= p[0] + p[2] &&
        ((oy <= p[1] - 5 && s.y >= p[1] - 5) ||
          (oy >= p[1] + 9 && s.y <= p[1] + 9))
      ) {
        s.y = oy < p[1] ? p[1] - 5 : p[1] + 9;
        s.ground = true;
        s.vx = s.vy = 0;
      }
    }
    if (s.x < 12 || s.x > 308 || s.y < 12 || s.y > 164) {
      s.ground = true;
      s.vx = s.vy = 0;
    }
    s.x = clamp(s.x, 12, 308);
    s.y = clamp(s.y, 12, 164);
    if (
      s.ground &&
      s.x > 13 &&
      s.x < 307 &&
      s.y > 13 &&
      s.y < 163 &&
      !platforms.some(
        (p) =>
          s.x >= p[0] &&
          s.x <= p[0] + p[2] &&
          Math.min(Math.abs(s.y - p[1] + 5), Math.abs(s.y - p[1] - 9)) < 2,
      )
    )
      s.ground = false;
  } else if (k === 4 || k === 9) {
    let drag = k === 4 && fire ? 8 : k === 9 ? 0.7 : 2;
    s.vx += (x * 180 - s.vx * drag) * dt;
    s.vy += (y * 180 - s.vy * drag) * dt;
    if (k === 9 && fire && !prev) {
      s.vx += x * 100;
      s.vy += y * 100;
      s.particles.push({ x: s.x, y: s.y, l: 1 });
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (k === 4) {
      let b = s.ball,
        dx = b.x - s.x,
        dy = b.y - s.y,
        l = Math.hypot(dx, dy) || 1;
      if (l < b.r + 10) {
        b.vx += (dx / l) * (1200 / b.r) * dt;
        b.vy += (dy / l) * (1200 / b.r) * dt;
      }
      b.x = clamp(b.x + b.vx * dt, 12 + b.r, 308 - b.r);
      b.y = clamp(b.y + b.vy * dt, 12 + b.r, 164 - b.r);
      b.vx *= Math.exp(-dt * (fire ? 5 : 1));
      b.vy *= Math.exp(-dt * (fire ? 5 : 1));
      s.bits = s.bits.filter((q) => {
        if (Math.hypot(q.x - b.x, q.y - b.y) < b.r + 3) {
          b.r = Math.min(25, b.r + 0.5);
          return false;
        }
        disk(g, q.x, q.y, 2, "#8d7855");
        return true;
      });
      disk(g, b.x, b.y, b.r, "#8d7855");
    } else {
      for (let j = 0; j < 12; j++)
        line(g, 10, 15 + j * 13, 310, 15 + j * 13, "#294a50");
      for (let p of s.particles) {
        p.l -= dt;
        g.strokeStyle = "#78a8a6";
        g.beginPath();
        g.arc(p.x, p.y, (1 - p.l) * 40 + 2, 0, 7);
        g.stroke();
      }
      s.particles = s.particles.filter((p) => p.l > 0);
    }
  } else {
    s.x += x * 85 * dt;
    s.y += y * 85 * dt;
    if (x || y) s.a = Math.atan2(y, x);
    if (k === 2) {
      s.light += ((fire ? r : 0) - s.light) * dt * 6;
      rect(g, 6, 6, 308, 168, "#05090b");
      let gr = g.createRadialGradient(
        s.x,
        s.y,
        1,
        s.x,
        s.y,
        15 + s.light * environment.energy * 85,
      );
      gr.addColorStop(0, "#b4aa55");
      gr.addColorStop(1, "#05090b");
      g.fillStyle = gr;
      g.fillRect(6, 6, 308, 168);
    }
    if (k === 3 || k === 7) {
      if (
        fire &&
        (!s.trail.length ||
          Math.hypot(s.x - s.trail.at(-1).x, s.y - s.trail.at(-1).y) > 5)
      ) {
        s.trail.push({ x: s.x, y: s.y, l: 24 });
        if (s.trail.length > 180) s.trail.shift();
      }
      for (let q of s.trail) {
        if (k === 3) q.l -= dt;
        disk(g, q.x, q.y, 1, "#6f9c68");
      }
      s.trail = s.trail.filter((q) => q.l > 0);
    }
    if (k === 5) {
      if (fire) s.a += dt * 2;
      for (let j = 0; j < 5; j++)
        line(g, 25, 25 + j * 29, 295, 50 + j * 29, "#788565");
      if (
        Math.abs(Math.sin(s.a - 0.09)) < 0.2 &&
        Math.abs((s.y - 25 - ((s.x - 25) * 25) / 270 + 290) % 29) < 5
      )
        g.globalAlpha = 0.3;
    }
    if (k === 6) {
      if (fire) s.charge = clamp(s.charge + dt, 0, environment.energy);
      if (!fire && prev) {
        for (let j = 0; j < 25; j++)
          s.particles.push({
            x: s.x,
            y: s.y,
            vx: -Math.cos(s.a) * 150 * s.charge + rnd(-30, 30),
            vy: -Math.sin(s.a) * 150 * s.charge + rnd(-30, 30),
            l: 1,
          });
        s.charge = 0;
      }
      for (let p of s.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.l -= dt;
        disk(g, p.x, p.y, 2, "#e5a264");
      }
      s.particles = s.particles.filter((p) => p.l > 0);
      rect(g, 12, 12, s.charge * 60, 3, "#e5a264");
    }
  }
  environment.step(g, s, { x, y, fire }, t, dt, prev, old);
  s.x = clamp(s.x, 12, 308);
  s.y = clamp(s.y, 12, 164);
  bug(g, s.x, s.y, k, t, s.a, true, s.facing);
  if (k === 3) {
    const marker = s.trail.length ? pigments[3][3] : "#ffe0aa";
    rect(g, s.x - 1, s.y - 9, 3, 1, marker);
  }
  g.globalAlpha = 1;
  prev = fire;
}
requestAnimationFrame(loop);
