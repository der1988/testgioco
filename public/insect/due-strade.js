import { disk, line, rect } from "./art.js";

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const ribs = [[143, 9, 29, 48], [143, 67, 29, 51], [143, 128, 29, 44]];
const brace = { x: 208, y: 138 };
const spanMax = 39;
const liftMax = 38;
const input = (x = 0, y = 0) => {
  const magnitude = Math.hypot(x, y), scale = Math.max(1, magnitude);
  return { x: x / scale, y: y / scale, magnitude: Math.min(1, magnitude) };
};
const ringFor = ({ lift }) => ({ x: 230, y: 120 - lift * .39 });
const gateFor = ({ lift }) => [239, 8 - lift, 17, 162];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function fits(x, y, radius, state) {
  if (x < 9 + radius || y < 9 + radius || x > 311 - radius || y > 172 - radius) return false;
  return [...ribs, gateFor(state)].every(([rx, ry, w, h]) => {
    const dx = x - clamp(x, rx, rx + w), dy = y - clamp(y, ry, ry + h);
    return dx * dx + dy * dy >= radius * radius;
  });
}
function lineFits(a, b, state) {
  const n = Math.ceil(dist(a, b) / 2.4);
  for (let i = 0; i <= n; i++) {
    const f = n ? i / n : 0;
    if (!fits(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 5.4, state)) return false;
  }
  return true;
}
const end = (x, y) => ({ x, y, vx: 0, vy: 0, angle: 0, trace: [] });

export function createDueStrade() {
  const state = {
    ends: [end(62, 79), end(79, 97)], split: false, joinable: false, tension: 0,
    lift: 0, brace: -1, ring: -1, pulling: false, open: false, explored: false,
  };
  let actionHeld = false;
  function step(dt, { x = 0, y = 0, aim, action = false } = {}) {
    let todo = clamp(dt, 0, .1);
    if (!todo) return;
    if (action && !actionHeld) {
      if (!state.split) state.split = true;
      else if (dist(...state.ends) <= 23 && lineFits(...state.ends, state)) state.split = false;
    }
    actionHeld = Boolean(action);
    const moves = [input(x, y), input(aim?.x, aim?.y)];
    while (todo > 0) {
      const dt = Math.min(todo, 1 / 120);
      todo -= dt;
      const [a, b] = state.ends;
      const ring = ringFor(state);
      state.brace = state.ends.findIndex((e, i) => dist(e, brace) < 8 && moves[i].magnitude < .20);
      state.ring = state.ends.findIndex((e, i) => i !== state.brace && dist(e, ring) < 8);
      state.pulling = !state.split && !state.open && state.brace >= 0 && state.ring >= 0 && moves[state.ring].y < -.25;
      if (state.pulling) {
        const previous = state.lift;
        state.lift = clamp(state.lift + dt * 30 * -moves[state.ring].y, 0, liftMax);
        state.ends[state.ring].y -= (state.lift - previous) * .39;
        state.ends[state.ring].vx = 0;
        state.ends[state.ring].vy = 0;
        if (state.lift >= liftMax) state.open = true;
      }
      const rate = state.split ? 54 : 39;
      const r = state.split ? 3.2 : 5.4;
      for (let i = 0; i < 2; i++) {
        const own = state.ends[i], other = state.ends[1 - i], m = moves[i];
        if (state.pulling && (i === state.ring || i === state.brace)) continue;
        const drag = 1 - Math.exp(-19 * dt);
        own.vx += (m.x * rate - own.vx) * drag;
        own.vy += (m.y * rate - own.vy) * drag;
        if (m.magnitude < .09 && !state.split) own.vx = own.vy = 0;
        const previousX = own.x, previousY = own.y;
        for (const [axis, v] of [["x", "vx"], ["y", "vy"]]) {
          const value = own[axis] + own[v] * dt;
          const trial = { x: own.x, y: own.y, [axis]: value };
          if (fits(trial.x, trial.y, r, state) && (state.split || (dist(trial, other) <= spanMax + 0.001 && lineFits(trial, other, state)))) own[axis] = value;
          else own[v] = 0;
        }
        if (Math.hypot(own.x - previousX, own.y - previousY) > 0.035) {
          own.angle = Math.atan2(own.y - previousY, own.x - previousX);
          const last = own.trace.at(0);
          if (!last || dist(own, last) > 1.4) {
            own.trace.unshift({ x: previousX, y: previousY });
            if (own.trace.length > 9) own.trace.pop();
          }
        }
      }
      state.tension = state.split ? 0 : state.pulling ? 1 : clamp((dist(a, b) - 13) / (spanMax - 13), 0, 1);
      state.joinable = state.split && dist(a, b) <= 23 && lineFits(a, b, state);
      if (state.open && state.ends.every((e) => e.x > 266)) state.explored = true;
    }
  }
  return { state, step, draw: (ctx, t = 0) => draw(ctx, state, t) };
}

function draw(g, s, t) {
  rect(g, 0, 0, 320, 180, "#413c32");
  rect(g, 6, 8, 308, 165, "#a0956d");
  rect(g, 6, 9, 137, 163, "#ab966d");
  rect(g, 172, 9, 67, 163, "#9a906b");
  rect(g, 255, 9, 59, 163, "#a3a47b");
  rect(g, 98, 57, 91, 10, "#9e976b");
  rect(g, 98, 118, 91, 10, "#b2a57a");
  for (let i = 0; i < 190; i++) {
    const x = 8 + (i * 73 + (i >> 3) * 5) % 303;
    const y = 11 + (i * 37 + (i >> 4) * 3) % 158;
    rect(g, x, y, 1 + i % 4, 1, i % 7 === 0 ? "#b9ad84" : i % 2 ? "#a59971" : "#8e815c");
  }
  for (const [x, y, w, h] of ribs) {
    rect(g, x, y, w, h, "#625a45");
    rect(g, x + 1, y + 1, w - 3, h - 4, "#7b7257");
    rect(g, x + 2, y + 2, w - 6, 1, "#a09875");
    rect(g, x + w - 3, y + 5, 2, Math.max(1, h - 7), "#6e644e");
    for (let j = 0; j < 20; j++) {
      const xx = x + 3 + j * 13 % (w - 7), yy = y + 4 + j * 31 % (h - 8);
      rect(g, xx, yy, 2 + j % 3, 1, j % 3 ? "#8d8261" : "#655d49");
    }
  }
  for (const yy of [62, 123])
    for (let i = 0; i < 5; i++) rect(g, 146 + (i * 9 + Math.round(t * 3)) % 22, yy + (i % 3) - 1, 2, 1, "#bcc18b");
  const [gx, gy, gw, gh] = gateFor(s);
  rect(g, gx, Math.max(8, gy), gw, gy + gh - Math.max(8, gy), "#696a55");
  for (let j = 10; j < gh - 4; j += 13) {
    const y = Math.round(gy + j);
    if (y < 8) continue;
    rect(g, gx + 2, y, gw - 4, 3, j % 2 ? "#858269" : "#8b896d");
    rect(g, gx + 3, y, 6, 1, "#a29b79");
  }
  rect(g, gx, gy + gh - 3, gw, 3, "#545945");
  const ring = ringFor(s);
  line(g, ring.x, ring.y, gx + 2, ring.y, "#5b624d");
  line(g, ring.x, ring.y - 1, gx + 2, ring.y - 1, "#bab07b");
  disk(g, brace.x, brace.y + 1, 7, "#77684f");
  disk(g, brace.x, brace.y, 6, s.brace >= 0 ? "#b6a770" : "#514d40");
  disk(g, brace.x, brace.y, 3, "#6a5a46");
  disk(g, ring.x, ring.y, 6, s.ring >= 0 || s.pulling ? "#eee0a1" : "#cec28c");
  disk(g, ring.x, ring.y, 3, "#716d52");
  for (const [x, y] of [[270, 69], [291, 98], [277, 153], [302, 45]]) {
    for (let j = -2; j <= 2; j++) {
      const sway = Math.sin(t * .93 + j + y) * 1.7;
      line(g, x + j, y, x + j * 4 + sway, y - 7 - Math.abs(j * 3), "#738659");
      rect(g, x + j * 4 + sway - 1, y - 7 - Math.abs(j * 3), 3, 1, "#9da367");
    }
  }
  const [a, b] = s.ends;
  if (!s.split) {
    const dx = b.x - a.x, dy = b.y - a.y, span = Math.max(1, dist(a, b));
    for (let i = 0; i <= 24; i++) {
      const f = i / 24;
      const wave = Math.sin(f * Math.PI) * Math.sin(t * 3 + f * 4) * (1 - s.tension) * 3;
      const x = a.x + dx * f - dy / span * wave, y = a.y + dy * f + dx / span * wave;
      const thick = Math.round(3 - s.tension);
      disk(g, x, y + 1, thick + 1, "#6b5046");
      disk(g, x, y, thick, f > .55 ? "#b090a3" : "#c19a71");
      if (i % 4 === 1) rect(g, x, y - 1, 1, 1, s.pulling ? "#ebd795" : "#dcb68a");
    }
  }
  s.ends.forEach((e, i) => {
    const ink = i ? "#5d485a" : "#634d3c", skin = i ? "#b598ba" : "#d0ad78";
    if (s.split) {
      for (let j = e.trace.length - 1; j >= 0; j--) {
        const p = e.trace[j], r = j > 4 ? 1 : 2;
        disk(g, p.x, p.y + 1, r + 1, ink);
        disk(g, p.x, p.y, r, skin);
      }
    }
    disk(g, e.x, e.y + 1, s.split ? 3 : 4, ink);
    disk(g, e.x, e.y, s.split ? 2 : 3, skin);
    const a = e.angle;
    rect(g, e.x + Math.cos(a) + Math.sin(a), e.y + Math.sin(a) - Math.cos(a), 1, 1, ink);
    rect(g, e.x + Math.cos(a) - Math.sin(a), e.y + Math.sin(a) + Math.cos(a), 1, 1, ink);
    if (s.joinable) rect(g, e.x, e.y - 5, 1, 1, "#f2db99");
  });
  rect(g, 0, 0, 320, 5, "#4d4839"); rect(g, 0, 175, 320, 5, "#4d4839");
  rect(g, 0, 0, 5, 180, "#4d4839"); rect(g, 315, 0, 5, 180, "#4d4839");
}

export function drawDueStradePreview(ctx, t = 0) {
  const room = createDueStrade(), s = room.state;
  const x = 142 + Math.sin(t * 1.2) * 53, xx = 170 - Math.sin(t * .93) * 49;
  s.split = true;
  s.ends = [end(x, 62), end(xx, 123)];
  for (const e of s.ends)
    e.trace = Array.from({ length: 8 }, (_, j) => ({ x: e.x - j * 1.2, y: e.y }));
  room.draw(ctx, t);
}
