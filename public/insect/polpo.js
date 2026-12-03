import { disk, line, rect } from "./art.js";

const W = 320, H = 180;
const slit = { left: 147, right: 176, top: 83, bottom: 97 };
const middle = (slit.top + slit.bottom) / 2;
const reach = 25;
const relaxedRadius = 9;
const tightRadius = 4;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const rocks = [
  { x: 69, y: 58, r: 12 }, { x: 113, y: 130, r: 10 },
  { x: 221, y: 114, r: 17 }, { x: 253, y: 62, r: 12 },
  { x: 273, y: 139, r: 11 },
];

function fits(x, y, radius) {
  if (x < 7 + radius || x > W - 7 - radius || y < 7 + radius || y > H - 7 - radius)
    return false;
  if (x + radius > slit.left && x - radius < slit.right &&
      (y - radius < slit.top || y + radius > slit.bottom)) return false;
  return !rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + radius);
}

export function createPolpo() {
  const state = {
    x: 78, y: middle, facing: 1, stride: 0,
    phase: "swim", progress: 0, tight: false, arm: undefined,
  };
  let through = 0, extension = 0;

  function step(dt, { x = 0, y = 0, action = false } = {}) {
    dt = clamp(dt, 0, 0.05);
    if (!dt) return;
    const oldX = state.x, oldY = state.y;
    const magnitude = Math.max(1, Math.hypot(x, y));
    let dx = x / magnitude, dy = y / magnitude;
    const entrySide = oldX <= slit.left && slit.left - oldX < reach ? 1 :
      oldX >= slit.right && oldX - slit.right < reach ? -1 : 0;
    const throat = oldX + relaxedRadius > slit.left && oldX - relaxedRadius < slit.right;
    const heading = Math.abs(dx) > 0.2 ? Math.sign(dx) : state.facing;
    const canProbe = entrySide && heading === entrySide && Math.abs(oldY - middle) <= 11;
    const connected = throat || (entrySide === through);
    const squeeze = action && (canProbe || (through && connected && Math.abs(oldY - middle) <= 11));
    if (squeeze) {
      through ||= entrySide;
      extension = Math.min(1, extension + dt * 2.55);
      if (extension < 1) {
        dx = 0;
        dy = clamp((middle - oldY) * 0.12, -0.5, 0.5);
      } else {
        dx = through;
        dy = clamp((middle - oldY) * 0.36, -0.9, 0.9);
      }
    } else {
      extension = Math.max(0, extension - dt * 6);
      if (!throat) through = 0;
    }

    state.tight = (squeeze && extension >= 1) || (state.tight && throat);
    const radius = state.tight ? tightRadius : relaxedRadius;
    const speed = state.tight ? 30 : 53;
    const nextY = oldY + dy * speed * dt;
    if (fits(oldX, nextY, radius)) state.y = nextY;
    const nextX = oldX + dx * speed * dt;
    if (fits(nextX, state.y, radius)) state.x = nextX;
    if (squeeze && through) state.facing = through;
    else if (Math.abs(dx) > 0.12) state.facing = Math.sign(dx);
    state.stride += Math.hypot(state.x - oldX, state.y - oldY) * 0.22;
    const inside = state.x + relaxedRadius > slit.left && state.x - relaxedRadius < slit.right;
    if (!inside && throat) {
      state.tight = false;
      extension = 0;
      through = 0;
    }
    state.progress = extension;
    state.phase = state.tight ? "squeeze" : extension > 0 ? "reach" : "swim";
    const anchorX = through > 0 ? slit.left + 14 : slit.right - 14;
    const armLength = clamp((anchorX - state.x) * through, 5, 28);
    state.arm = state.progress > 0 && through ? {
      x: state.x + through * armLength * state.progress, y: middle,
    } : undefined;
  }

  return { state, step, draw: (ctx, t = 0) => drawSea(ctx, t, state) };
}

const ink = "#453243", armLight = "#d38d83", armSkin = "#9c5e70";
const light = "#9caba0", rock = "#577075", rockFace = "#435a64";
function ellipse(ctx, x, y, rx, ry, color) {
  for (let j = -ry; j <= ry; j++) {
    const span = Math.floor(rx * Math.sqrt(1 - (j / ry) ** 2));
    rect(ctx, x - span, y + j, 2 * span + 1, 1, color);
  }
}
function kelp(ctx, x, y, h, phase, t) {
  for (let branch = -1; branch <= 1; branch++) {
    let a = x + branch * 3, b = y;
    for (let i = 1; i <= 6; i++) {
      const sway = Math.sin(t * 1.15 + phase + i * 0.52) * i * 0.85;
      const X = x + branch * (3 + i * 1.4) + sway;
      const Y = y - Math.round(i * (h - Math.abs(branch) * 6) / 6);
      line(ctx, a, b, X, Y, branch === 0 ? "#7a9c77" : "#507e72");
      if (i % 2 === 0) rect(ctx, X - 1, Y, 3, 1, "#9ca88a");
      a = X; b = Y;
    }
  }
}

function walls(ctx) {
  for (let y = 5; y < 175; y++) {
    if (y >= slit.top && y <= slit.bottom) continue;
    const edge = Math.min(1, Math.min(Math.abs(y - slit.top), Math.abs(y - slit.bottom)) / 9);
    const left = slit.left - edge * (4 + Math.sin(y / 8) * 3 + Math.sin(y / 16) * 2);
    const right = slit.right + edge * (4 + Math.sin(y / 7) * 2 - Math.sin(y / 16) * 4);
    rect(ctx, left - 2, y + 1, right - left + 9, 1, "#304a56");
    rect(ctx, left, y, right - left, 1, rock);
    rect(ctx, right - 7, y, 7, 1, rockFace);
    if (y % 6 < 4) rect(ctx, left + 1, y, 2, 1, "#819185");
  }
  for (let i = 0; i < 33; i++) {
    const y = 9 + (i * 43) % 161;
    if (y >= 80 && y <= 102) continue;
    const x = 150 + (i * 23) % 19;
    line(ctx, x, y, x + (i % 5), y + (i % 2), i % 2 ? rockFace : "#758886");
  }
  line(ctx, 148, 83, 171, 83, "#93a48c");
  line(ctx, 149, 98, 171, 98, "#627d77");
}

function drawPolpo(ctx, t, state) {
  const { x, y, facing, stride, tight, arm, progress } = state;
  const pulse = Math.sin(t * 2.7 + stride) * 0.8;
  ellipse(ctx, x + 1, y + 5, 10, tight ? 2 : 4, "#3b5960");
  if (arm) {
    const midX = x + (arm.x - x) * 0.58;
    const midY = y + (arm.y - y) * 0.52 + Math.sin(progress * Math.PI) * 3;
    line(ctx, x, y + 1, midX, midY + 1, ink);
    line(ctx, midX, midY + 1, arm.x, arm.y + 1, ink);
    line(ctx, x, y, midX, midY, armLight);
    line(ctx, midX, midY, arm.x, arm.y, armLight);
    rect(ctx, arm.x, arm.y, 1, 1, "#ffd3a4");
  }
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const leg = i >> 1;
    const wave = Math.sin(stride * 2.1 + t * 1.7 + i * 1.4);
    const baseX = x + facing * (1 - leg);
    const baseY = y + side * (tight ? 1 : 3);
    const elbowX = baseX + facing * (leg * -1.5 + 2 + wave * 2);
    const elbowY = baseY + side * (tight ? 1 : 4);
    const footX = elbowX + facing * (tight ? -5 : 6 - leg * 4 + wave * 3);
    const footY = baseY + side * (tight ? 2 : 7 + (leg % 2) * 2);
    line(ctx, baseX, baseY + 1, elbowX, elbowY + 1, ink);
    line(ctx, elbowX, elbowY + 1, footX, footY + 1, ink);
    line(ctx, baseX, baseY, elbowX, elbowY, armSkin);
    line(ctx, elbowX, elbowY, footX, footY, i % 3 ? armLight : armSkin);
    rect(ctx, footX, footY, 1, 1, "#e4ae92");
  }
  const headX = x - facing * 3;
  const rx = tight ? 7 : 6 + pulse * 0.8;
  const ry = tight ? 3 : 6;
  ellipse(ctx, headX, y - (tight ? 0 : 2), rx + 1, ry + 1, ink);
  ellipse(ctx, headX, y - (tight ? 0 : 2), rx, ry, armSkin);
  ellipse(ctx, headX - 1, y - (tight ? 1 : 3), rx - 1, ry - 1, armLight);
  rect(ctx, headX + 3 * facing, y - 2, 2, 2, "#f6d2a3");
  rect(ctx, headX + 4 * facing, y - 2, 1, 2, ink);
  rect(ctx, headX - 3, y - ry, 2, 1, "#ebae93");
}

function drawSea(ctx, t, state) {
  rect(ctx, 0, 0, W, H, "#365b63");
  rect(ctx, 5, 5, 310, 170, "#658982");
  for (let i = 0; i < 15; i++) {
    const y = 8 + i * 11;
    rect(ctx, 6, y, 308, 11, i < 5 ? "#607f7e" : i < 10 ? "#6d9088" : "#73988d");
  }
  for (let i = 0; i < 110; i++) {
    const x = 8 + (i * 47) % 303;
    const y = 8 + (i * 29) % 163;
    rect(ctx, x, y, 1 + (i % 4), 1, i % 3 === 0 ? "#7b9b8c" : "#5c817b");
    if (i % 8 === 1) {
      rect(ctx, x, y, 2, 1, light);
      rect(ctx, x - 1, y + 1, 4, 1, "#9ca58f");
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = 12 + (i * 39 + Math.sin(t * 0.66 + i) * 8 + 300) % 292;
    const y = 10 + (i * 49) % 153;
    rect(ctx, x, y, 3 + (i % 6), 1, "#83a197");
    if (i % 4 === 1) rect(ctx, x + 2, y + 1, 3, 1, "#94ada0");
  }
  for (const {x, y, r} of rocks) {
    ellipse(ctx, x + 2, y + 4, r + 1, r, "#486c70");
    disk(ctx, x, y, r, rockFace);
    disk(ctx, x - 1, y - 2, r - 2, rock);
    line(ctx, x - r * 0.6, y, x - 1, y - r * 0.62, "#82918b");
    line(ctx, x - 1, y - r * 0.62, x + r * 0.46, y - r * 0.7, "#819986");
    rect(ctx, x - 2, y + 2, 8, 1, "#48646a");
  }
  kelp(ctx, 23, 147, 32, 0.2, t);
  kelp(ctx, 123, 42, 27, 1.2, t);
  kelp(ctx, 278, 112, 31, 2.8, t);
  kelp(ctx, 304, 156, 23, 3.3, t);
  walls(ctx);
  drawPolpo(ctx, t, state);
  for (const x of [3, 314]) for (const y of [2, 175]) {
    rect(ctx, x, y, 3, 3, "#314b54");
    rect(ctx, x + 1, y + 1, 1, 1, "#8ca79b");
  }
}

export function drawPolpoPreview(ctx, t = 0) {
  const cycle = (t / 3.2) % 1;
  const inside = cycle > 0.4 && cycle < 0.84;
  const x = 126 + 59 * cycle;
  drawSea(ctx, t, {
    x, y: middle, facing: 1, stride: t * 3, tight: inside,
    progress: 1, arm: { x: x + 15, y: middle },
  });
}
