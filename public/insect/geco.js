import { disk, line, rect } from "./art.js";

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const feetOrder = [0, 3, 1, 2];
const feet = [[4, -1], [4, 1], [-7, -1], [-7, 1]];
const damp = [
  { x: 148, y: 82, rx: 55, ry: 51 },
  { x: 238, y: 129, rx: 33, ry: 33 },
];
const mist = (x, y) => Math.max(0, ...damp.map(p =>
  1 - ((x - p.x) / p.rx) ** 2 - ((y - p.y) / p.ry) ** 2));

const point = (s, u, v) => ({
  x: s.x + u * Math.cos(s.angle) - v * Math.sin(s.angle),
  y: s.y + u * Math.sin(s.angle) + v * Math.cos(s.angle),
});
function footTarget(s, index, stride = 0, planted = false) {
  const [offset, sign] = feet[index];
  return point(s, offset + stride, sign * (planted ? 11 : 9));
}
function makeState(x = 75, y = 81) {
  const s = {
    x, y, angle: -0.5, vx: 0, vy: 0, grip: 1, slipping: false,
    clinging: false, nextFoot: 0, wet: mist(x, y), tail: 0, stride: 0,
  };
  s.feet = feet.map((_, i) => ({ ...footTarget(s, i), lift: 0 }));
  return s;
}
function updateFeet(s, dt, speed) {
  for (const [i, foot] of s.feet.entries()) {
    if (foot.phase === undefined) continue;
    foot.phase = Math.min(1, foot.phase + dt * 13);
    const p = foot.phase * foot.phase * (3 - 2 * foot.phase);
    foot.x = foot.from.x + (foot.to.x - foot.from.x) * p;
    foot.y = foot.from.y + (foot.to.y - foot.from.y) * p;
    foot.lift = Math.sin(Math.PI * foot.phase);
    if (foot.phase >= 1) delete foot.phase;
  }
  if (s.feet.some(f => f.phase !== undefined)) return;
  for (let j = 0; j < feetOrder.length; j++) {
    const k = (s.nextFoot + j) % feetOrder.length;
    const i = feetOrder[k];
    const foot = s.feet[i], base = footTarget(s, i, 0, s.clinging);
    if (Math.hypot(base.x - foot.x, base.y - foot.y) < (s.clinging ? 1.4 : 4.2)) continue;
    foot.from = { x: foot.x, y: foot.y };
    foot.to = footTarget(s, i, s.clinging ? 0 : Math.min(5, speed * 0.095), s.clinging);
    foot.phase = 0;
    s.nextFoot = (k + 1) % feetOrder.length;
    break;
  }
}

export function createGeco() {
  const state = makeState();
  const s = state;
  function step(dt, { x = 0, y = 0, action = false } = {}) {
    dt = clamp(dt, 0, 0.05);
    const input = Math.hypot(x, y);
    const speed = Math.min(1, input);
    const wet = s.wet = mist(s.x, s.y);
    s.clinging = Boolean(action);
    if (s.clinging) {
      s.grip = Math.min(1, s.grip + dt * 2.4);
      s.slipping = false;
    } else if (wet > 0.12 && speed > 0.52) {
      s.grip = Math.max(0, s.grip - dt * (0.32 + wet * 1.52) * speed);
      if (s.grip < 0.21) s.slipping = true;
    } else {
      s.grip = Math.min(1, s.grip + dt * (wet > 0.12 ? 0.38 : 1.35));
      if (s.grip > 0.57) s.slipping = false;
    }
    let targetX = 0, targetY = 0;
    if (!s.clinging && input > 0.03) {
      const rate = (s.slipping ? 15 : 45 - 7 * wet) * speed;
      targetX = x / input * rate;
      targetY = y / input * rate;
      const desired = Math.atan2(y, x);
      const turn = Math.atan2(Math.sin(desired - s.angle), Math.cos(desired - s.angle));
      s.angle += turn * (1 - Math.exp(-13 * dt));
      s.tail += (clamp(-turn * 5, -12, 12) - s.tail) * (1 - Math.exp(-8 * dt));
    } else s.tail *= Math.exp(-8 * dt);
    if (s.slipping) targetY += 45;
    const mix = 1 - Math.exp(-(s.clinging ? 36 : 17) * dt);
    s.vx += (targetX - s.vx) * mix;
    s.vy += (targetY - s.vy) * mix;
    s.x = clamp(s.x + s.vx * dt, 24, 296);
    s.y = clamp(s.y + s.vy * dt, 26, 151);
    const travel = Math.hypot(s.vx, s.vy);
    s.stride += travel * dt / 6;
    updateFeet(s, dt, travel);
  }
  return { state, step, draw: (ctx, t = 0) => drawPane(ctx, t, s) };
}

function oval(g, x, y, rx, ry, ink) {
  for (let i = -ry; i <= ry; i++) {
    const span = Math.floor(rx * Math.sqrt(1 - (i / ry) ** 2));
    rect(g, x - span, y + i, span * 2 + 1, 1, ink);
  }
}
function mark(g, p, color, size = 1) {
  rect(g, p.x, p.y, size, size, color);
}
function connect(g, a, b, ink) {
  line(g, a.x, a.y, b.x, b.y, ink);
}

function drawGecko(g, s, t) {
  const ink = "#2b3430", skin = "#ae9774", gold = "#d5b78a", shade = "#745c51";
  for (let i = 0; i < s.feet.length; i++) {
    const foot = s.feet[i], [u, sign] = feet[i];
    const shoulder = point(s, u, sign * 2), elbow = point(s, u - 3, sign * 6);
    const tip = { x: foot.x, y: foot.y - foot.lift * 2 };
    connect(g, shoulder, elbow, ink);
    connect(g, elbow, tip, foot.lift > 0.3 ? shade : skin);
    mark(g, elbow, gold);
    if (foot.lift > 0.3) continue;
    const a = Math.atan2(tip.y - elbow.y, tip.x - elbow.x);
    for (const [j, angle] of [-0.85, -0.4, 0, 0.4, 0.85].entries()) {
      const reach = 2.1 + (2 - Math.abs(j - 2)) * 0.5 + (s.clinging ? 0.7 : 0);
      const pad = { x: tip.x + Math.cos(a + angle) * reach, y: tip.y + Math.sin(a + angle) * reach };
      connect(g, tip, pad, skin);
      mark(g, pad, j % 2 ? skin : gold);
    }
  }
  for (let i = 17; i >= 0; i--) {
    const curl = (s.tail + Math.sin(t * 3 + s.stride + i / 5) * 3) * (i / 17) ** 1.3;
    const p = point(s, -7 - i, curl), r = Math.max(0, Math.round(2.5 * (1 - i / 18)));
    if (r) disk(g, p.x, p.y, r, i % 6 < 3 ? shade : skin);
    else mark(g, p, i % 6 < 3 ? shade : skin);
  }
  for (let u = -8; u <= 11; u += 1) {
    const p = point(s, u, 0);
    const r = u > 5 ? (u < 10 ? 3 : 2) : u < -4 ? 2 : 3;
    disk(g, p.x, p.y, r, ink);
  }
  for (let u = -8; u <= 11; u += 1) {
    const p = point(s, u, 0);
    const r = u > 5 ? (u < 10 ? 2 : 1) : u < -4 ? 1 : 2;
    disk(g, p.x, p.y, r, u % 5 === 0 && u < 5 ? shade : skin);
  }
  for (let u = -5; u < 10; u += 4) mark(g, point(s, u, -1), gold);
  for (const sign of [-1, 1]) {
    const eye = point(s, 7, sign * 2.7);
    mark(g, eye, "#e4c487");
    mark(g, point(s, 7.7, sign * 3), "#2c1f23");
  }
  mark(g, point(s, 11, -1), gold);
}

function drawPane(g, t, s) {
  rect(g, 0, 0, 320, 180, "#263739");
  rect(g, 6, 6, 308, 168, "#4e6460");
  rect(g, 8, 8, 304, 164, "#425c59");
  oval(g, 251, 44, 44, 25, "#506961");
  oval(g, 251, 44, 31, 19, "#5b726a");
  oval(g, 251, 44, 11, 10, "#9fa785");
  for (const p of damp) {
    oval(g, p.x, p.y, p.rx, p.ry, "#56736d");
    oval(g, p.x - 4, p.y - 7, p.rx - 10, p.ry - 11, "#5b7871");
  }
  for (let j = 0; j < 104; j++) {
    const x = 16 + (j * 179 % 288), y = 13 + (j * 87 + j * j * 13) % 147;
    if (mist(x, y) < 0.09) continue;
    const f = j % 9 === 0 ? Math.sin(t * 0.5 + j) * 2 : 0;
    rect(g, x, y + f, 1 + (j % 7 === 0), 2 + (j % 4 === 0), "#476660");
    rect(g, x, y + f, 1, 1, "#78948a");
  }
  for (const [a, b] of [[15, 25], [48, 12], [270, 69]]) {
    line(g, a, b, a + 19, b + 15, "#667a71");
    line(g, a + 3, b + 7, a + 14, b + 15, "#60766e");
  }
  for (let j = 0; j < 17; j++) {
    const x = 8 + (j * 29 % 303), h = 17 + (j * 17 % 36);
    const sway = Math.sin(t * 0.6 + j) * 3;
    line(g, x, 170, x + sway - 4, 169 - h, "#394d45");
    line(g, x - 1, 157, x + 5 + sway, 148, "#354b43");
    rect(g, x + sway - 7, 170 - h, 5, 2, "#506352");
  }
  rect(g, 6, 165, 308, 6, "#323e37");
  rect(g, 6, 171, 308, 3, "#566056");
  for (let x = 10; x < 309; x += 13) rect(g, x, 176, 6, 1, "#526961");
  drawGecko(g, s, t);
}

export function drawGecoPreview(ctx, t = 0) {
  const s = makeState(150 + Math.sin(t * 0.7) * 14, 94);
  s.angle = -0.72;
  s.clinging = true;
  s.feet = feet.map((_, i) => ({ ...footTarget(s, i, 0, true), lift: 0 }));
  drawPane(ctx, t, s);
}
