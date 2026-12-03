import { disk, line, rect } from "./art.js";

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
// Stone fingers form a tiny channel and longer routes around their tips.
const ridges = [[147, 31, 24, 55], [147, 94, 24, 56], [87, 47, 21, 12],
  [90, 124, 26, 13], [220, 37, 26, 10], [218, 112, 31, 12], [254, 67, 24, 10],
  [48, 101, 15, 9], [180, 59, 12, 9], [185, 140, 22, 10]];
const wholeRadius = 5, halfRadius = 3, joinDistance = 15;

function fits(x, y, radius) {
  if (x < 15 + radius || y < 15 + radius || x > 305 - radius || y > 165 - radius) return false;
  return ridges.every(([rx, ry, w, h]) => {
    const dx = x - clamp(x, rx, rx + w), dy = y - clamp(y, ry, ry + h);
    return dx * dx + dy * dy >= radius * radius;
  });
}
function worm(x, y, heading = 0, tint = 0, length = 20) {
  return { x, y, heading, tint, vx: 0, vy: 0, tread: 0,
    tail: Array.from({ length }, (_, i) => ({ x: x - i * .65 * Math.cos(heading), y: y - i * .65 * Math.sin(heading) })) };
}

export function createPlanaria() {
  const state = { worms: [worm(74, 90)], split: false, joinable: false, glimmer: 0 };
  let actionHeld = false;

  function act() {
    const [a, b] = state.worms;
    if (!b) {
      const px = -Math.sin(a.heading), py = Math.cos(a.heading);
      const offsets = [5, 3, 0];
      const offset = offsets.find((d) => fits(a.x + px * d, a.y + py * d, halfRadius) && fits(a.x - px * d, a.y - py * d, halfRadius)) ?? 0;
      state.worms = [worm(a.x + px * offset, a.y + py * offset, a.heading, 0, 13),
        worm(a.x - px * offset, a.y - py * offset, a.heading, 1, 13)];
      state.split = true;
      state.glimmer = 0.26;
    } else {
      const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      if (Math.hypot(a.x - b.x, a.y - b.y) <= joinDistance && fits(x, y, wholeRadius)) {
        state.worms = [worm(x, y, a.heading)];
        state.split = false;
        state.glimmer = 0.26;
      }
    }
  }

  function step(dt, { x = 0, y = 0, aim, action = false } = {}) {
    let remaining = clamp(dt, 0, 0.1);
    if (!remaining) return;
    if (action && !actionHeld) act();
    actionHeld = Boolean(action);
    state.glimmer = Math.max(0, state.glimmer - remaining);
    while (remaining > 0) {
      const h = Math.min(1 / 120, remaining);
      remaining -= h;
      state.worms.forEach((body, i) => {
        const input = i === 0 ? [x, y] : [aim?.x ?? 0, aim?.y ?? 0];
        const press = Math.hypot(...input), norm = Math.max(1, press);
        const speed = state.split ? 46 : 36;
        const drag = 1 - Math.exp(-14 * h);
        body.vx += (input[0] * speed / norm - body.vx) * drag;
        body.vy += (input[1] * speed / norm - body.vy) * drag;
        const radius = state.split ? halfRadius : wholeRadius;
        const oldX = body.x, oldY = body.y;
        const nx = body.x + body.vx * h, ny = body.y + body.vy * h;
        if (fits(nx, body.y, radius)) body.x = nx;
        else body.vx = 0;
        if (fits(body.x, ny, radius)) body.y = ny;
        else body.vy = 0;
        const moved = Math.hypot(body.x - oldX, body.y - oldY);
        if (moved > 0.02) {
          const aimAngle = Math.atan2(body.y - oldY, body.x - oldX);
          const turn = Math.atan2(Math.sin(aimAngle - body.heading), Math.cos(aimAngle - body.heading));
          body.heading += turn * (1 - Math.exp(-16 * h));
        }
        // Keep the tail on the same route as the head, including through a slit.
        body.tread += moved;
        if (body.tread >= .89) {
          body.tail.unshift({ x: oldX, y: oldY });
          body.tail.pop();
          body.tread -= .89;
        }
      });
    }
    const [a, b] = state.worms;
    state.joinable = !!b && Math.hypot(a.x - b.x, a.y - b.y) <= joinDistance
      && fits((a.x + b.x) / 2, (a.y + b.y) / 2, wholeRadius);
  }

  return { state, step, draw: (ctx, t = 0) => drawPlanaria(ctx, state, t) };
}

function drawPlanaria(g, state, t) {
  rect(g, 0, 0, 320, 180, "#3b5952");
  rect(g, 5, 5, 310, 170, "#658477");
  rect(g, 171, 5, 144, 170, "#76927c");
  rect(g, 5, 5, 310, 18, "#557466");
  rect(g, 5, 151, 310, 24, "#58766a");
  for (let i = 0; i < 160; i++) {
    const x = 9 + (i * 73) % 303, y = 10 + (i * 37 + (i >> 4) * 3) % 160;
    const c = i % 7 === 0 ? "#a0a889" : i % 2 ? "#729081" : "#547669";
    rect(g, x, y, 1 + i % 4, 1, c);
  }
  for (let i = 0; i < 35; i++) {
    const x = 8 + ((i * 43 + t * (2 + i % 3)) % 301 + 301) % 301;
    const y = 11 + (i * 57) % 154;
    if (Math.sin(t * .81 + i) > -0.5) rect(g, x, y, 2 + i % 3, 1, "#80a295");
  }
  for (const [x, y, w, h] of ridges) {
    rect(g, x + 2, y + 2, w + 3, h + 3, "#4e6b62");
    rect(g, x, y, w, h, "#596d60");
    rect(g, x + 1, y + 1, w - 3, h - 4, "#7b8570");
    rect(g, x + 1, y + 1, w - 4, 1, "#9aa185");
    rect(g, x + w - 3, y + 5, 2, Math.max(1, h - 6), "#697762");
    for (let i = 0; i < Math.min(h, 15); i++) {
      const u = x + 2 + (i * 17 + y) % Math.max(1, w - 6), v = y + 2 + (i * 11) % Math.max(1, h - 6);
      rect(g, u, v, i % 3 + 1, 1, i % 2 ? "#8f987e" : "#727f6c");
    }
  }
  for (const [x, y] of [[34, 52], [56, 149], [199, 31], [282, 143], [270, 99]]) {
    for (let i = 0; i < 4; i++) {
      const tip = x + (i - 2) * 3 + Math.sin(t * 1.15 + i) * 2;
      line(g, x + i - 1, y, tip, y - 4 - i, "#426c59");
      rect(g, tip - 1, y - 4 - i, 2, 1, "#84a372");
    }
  }

  if (state.joinable) {
    const [a, b] = state.worms;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const r = 9 + Math.round(Math.sin(t * 4) * 2);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      rect(g, mx + Math.cos(a) * r, my + Math.sin(a) * r * .8, 1, 1, "#a9bc94");
    }
  }

  for (const body of state.worms) {
    const ink = body.tint ? "#524159" : "#504737";
    const skin = body.tint ? "#ac91af" : "#c2a676";
    const sheen = body.tint ? "#d1b3c2" : "#ddc392";
    const { x, y, heading } = body;
    for (let i = body.tail.length - 1; i >= 0; i--) {
      const f = 1 - i / body.tail.length;
      const { x: px, y: py } = body.tail[i];
      const width = Math.max(1, Math.round(f * (state.split ? 2 : 3)));
      disk(g, px, py + 1, width + 1, ink);
      disk(g, px, py, width, skin);
      if (i % 3 === 0 && f > 0.25) rect(g, px, py - 1, 1, 1, sheen);
    }
    const dx = Math.cos(heading), dy = Math.sin(heading);
    const head = state.split ? 2 : 3;
    disk(g, x, y + 1, head + 1, ink);
    disk(g, x, y, head, skin);
    for (const side of [-1, 1]) {
      const a = x + dx * 1.4 - dy * head * side, b = y + dy * 1.4 + dx * head * side;
      line(g, x + dx, y + dy, a, b, skin);
      rect(g, x + dx - dy * side * 1.2, y + dy + dx * side * 1.2, 1, 1, "#353733");
    }
    if (state.glimmer > 0)
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * .4 + t;
        const r = 4 + (0.26 - state.glimmer) * 25;
        rect(g, x + Math.cos(a) * r, y + Math.sin(a) * r, 1, 1, sheen);
      }
  }
  rect(g, 0, 0, 320, 5, "#3d5c51");
  rect(g, 0, 175, 320, 5, "#3d5c51");
  rect(g, 0, 0, 5, 180, "#3d5c51");
  rect(g, 315, 0, 5, 180, "#3d5c51");
}

export function drawPlanariaPreview(ctx, t = 0) {
  const x = 154 + Math.sin(t * 0.84) * 70;
  const heading = Math.cos(t * .84) > 0 ? 0 : Math.PI;
  const a = worm(x, 90, heading, 0, 13), b = worm(100 + Math.sin(t * .9) * 23, 106 + Math.cos(t * .9) * 13, -0.35, 1, 13);
  drawPlanaria(ctx, { worms: [a, b], split: true, joinable: false, glimmer: 0 }, t);
}
