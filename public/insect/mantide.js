import { disk, line, rect } from "./art.js";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const branchY = (x) => 144 - x * 0.21 + Math.sin(x * 0.037) * 4;
const flyHomes = [108, 188, 264];
const gustAt = (t) => 0.15 + 0.85 * Math.max(0, Math.sin(t * 1.52 - 0.26)) ** 1.45;

export function createMantide() {
  const state = {
    x: 45, y: branchY(45), vx: 0, facing: 1, wind: gustAt(0),
    clock: 0, stride: 0, creeping: false,
    flies: flyHomes.map((home) => ({ x: home, y: branchY(home) - 13, home, alert: 0, flee: 0 })),
  };
  return {
    state,
    step(dt, { x = 0, action = false, secondary = 0 } = {}) {
      dt = clamp(dt, 0, 0.05);
      x = clamp(x, -1, 1);
      state.clock += dt;
      state.wind = gustAt(state.clock);
      const old = state.x;
      state.creeping = action || secondary > 0.26;
      const speed = state.creeping ? 22 : 52;
      if (Math.abs(x) > 0.13) state.facing = Math.sign(x);
      else x = 0;
      const glide = 1 - Math.exp(-(x === 0 ? 21 : 12) * dt);
      state.vx += (x * speed - state.vx) * glide;
      state.x = clamp(state.x + state.vx * dt, 18, 301);
      state.y = branchY(state.x);
      state.stride += Math.abs(state.x - old) * 0.3;

      const noise = Math.abs(state.x - old) / Math.max(dt, 0.001) * (state.creeping ? 0.88 : 1);
      const windMask = 7 + state.wind * 55;
      for (let i = 0; i < state.flies.length; i++) {
        const fly = state.flies[i];
        const distance = Math.abs(fly.x - state.x);
        if (fly.flee > 0) {
          fly.flee = Math.max(0, fly.flee - dt);
          const target = fly.escape ?? fly.home;
          const ease = 1 - Math.exp(-5 * dt);
          fly.x += (target - fly.x) * ease;
          fly.y += (branchY(target) - 37 - fly.flee * 13 - fly.y) * ease;
          continue;
        }

        const desiredX = fly.home + Math.sin(state.clock * 2 + i * 0.71) * 2;
        const desiredY = branchY(fly.home) - 13 + Math.cos(state.clock * 3.2 + i) * 1.6;
        const returnEase = 1 - Math.exp(-4 * dt);
        fly.x += (desiredX - fly.x) * returnEase;
        fly.y += (desiredY - fly.y) * returnEase;
        const proximity = clamp(1 - distance / 54, 0, 1);
        const excess = Math.max(0, noise - windMask);
        if (excess > 0 && proximity > 0)
          fly.alert = Math.min(1, fly.alert + dt * excess * proximity * 0.135);
        else fly.alert = Math.max(0, fly.alert - dt * 1.25);
        if (fly.alert >= 1) {
          const direction = Math.sign(fly.x - state.x) || state.facing;
          fly.flee = 1.45 + i * 0.1;
          fly.escape = clamp(fly.home + direction * 38, 21, 299);
          fly.alert = 0;
        }
      }
    },
    draw(ctx, t) {
      drawHedge(ctx, state, t);
    },
  };
}

function foliage(ctx, x, y, tipX, tipY, width, ink, light) {
  const count = 15;
  for (let i = 0; i <= count; i++) {
    const f = i / count;
    const px = x + (tipX - x) * f;
    const py = y + (tipY - y) * f;
    const span = Math.sin(f * Math.PI) * width;
    line(ctx, px - 1, py - span, px + 1, py + span, ink);
  }
  line(ctx, x, y, tipX, tipY, light);
}

function drawMantis(ctx, state) {
  const bob = Math.sin(state.stride * 2) * Math.min(1.3, Math.abs(state.vx) / 22);
  const x = state.x, y = state.y - (state.creeping ? 6 : 8) + bob;
  const dir = state.facing;
  const ink = "#394234", lime = "#9eac68", shaded = "#637d49";
  const edge = (u, v, a, b, color) => line(ctx, x + u * dir, y + v, x + a * dir, y + b, color);
  for (const [phase, tint] of [[-1, ink], [1, shaded]]) {
    for (const base of [-8, -4]) {
      const knee = base - 4 + phase * 2;
      const advance = Math.sin(state.stride + base * 0.7) * 4 * phase *
        Math.min(1, Math.abs(state.vx) / 20);
      const footX = x + dir * (knee + advance);
      const footY = branchY(footX);
      edge(base, 0, knee, 3 + phase, tint);
      edge(knee, 3 + phase, knee + advance, footY - y, tint);
    }
    const reach = 10 + (phase === 1 ? 2 : -1) + (state.creeping ? 3 : 0);
    edge(5, -2, reach, 2 + phase, tint);
    edge(reach, 2 + phase, reach + 3, -4 + phase, tint);
    edge(reach + 3, -4 + phase, reach, -6 + phase, tint);
  }
  for (let i = 0; i < 4; i++) {
    edge(-13 + (i % 3), i - 2, 0, i - 2, i === 0 ? lime : shaded);
  }
  edge(-14, 1, -6, 2, ink);
  edge(-10, -1, -3, -1, "#b0b575");
  edge(-1, -1, 6, -6, lime);
  edge(0, 1, 7, -4, shaded);
  const headY = state.creeping ? -5 : -8;
  edge(5, -5, 10, headY, shaded);
  disk(ctx, x + dir * 9, y + headY, 2, lime);
  rect(ctx, x + dir * 10, y + headY - 1, 1, 1, ink);
  edge(9, headY - 1, 13, headY - 7, ink);
  edge(10, headY - 1, 16, headY - 5, "#657c51");
}

function drawHedge(ctx, state, t) {
  rect(ctx, 0, 0, 320, 180, "#bac396");
  rect(ctx, 0, 33, 320, 44, "#b5bf92");
  rect(ctx, 0, 77, 320, 48, "#a8b78b");
  rect(ctx, 0, 123, 320, 57, "#9aab7f");
  for (let i = 0; i < 64; i++) {
    const x = (19 + i * 93) % 320;
    const y = 12 + (i * 37) % 160;
    const w = 3 + i % 12;
    const c = y < 72 ? "#bfc798" : y < 125 ? "#a3b389" : "#91a579";
    rect(ctx, x, y, w, 2, c);
    rect(ctx, x + 3, y - 2, w * 0.7, 2, c);
  }

  for (let i = 0; i < 15; i++) {
    const root = 15 + i * 21;
    const top = 74 + (i * 47) % 64;
    const bow = Math.round(Math.sin(t * 2.1 + i * 0.36) * 2 + state.wind * 8);
    const c = i % 3 ? "#91a374" : "#879a70";
    line(ctx, root, 176, root + bow, top, c);
    foliage(ctx, root + bow / 2, top + 24, root + bow + (i % 2 ? 18 : -11), top + 13, 3, c, "#a6b084");
  }

  for (let x = 0; x < 320; x++) {
    const y = branchY(x);
    rect(ctx, x, y, 1, 5, "#6e704c");
    rect(ctx, x, y, 1, 1, "#a0a16c");
    if (x % 9 === 0) rect(ctx, x, y + 3, 5, 1, "#7f7d54");
  }
  const thickBend = state.wind * 8;
  for (let i = 0; i < 13; i++) {
    const x = 16 + i * 24;
    const y = branchY(x) + 2;
    const side = i % 2 === 0 ? -1 : 1;
    const length = 11 + i % 4 * 3;
    const root = x + side * 4 + Math.sin(t * 2.9 + i * 0.7) * (1 + state.wind * 5);
    const height = y - length + (i % 3) * 3 - state.wind * 4;
    line(ctx, x, y, root + thickBend, height, "#6f7a4d");
    foliage(ctx, root + thickBend * 0.5, (y + height) / 2,
      root + side * 14 + thickBend, height - 5, 4,
      i % 3 ? "#829c62" : "#759058", "#afb977");
    if (i % 4 === 1) {
      const px = root + thickBend, py = height;
      for (const [a, b] of [[-2, 0], [1, -2], [3, 0], [1, 2]])
        rect(ctx, px + a, py + b, 2, 2, "#d8d1a2");
      rect(ctx, px + 1, py, 1, 1, "#b39d6f");
    }
  }

  for (let i = 0; i < 18; i++) {
    if (i / 18 > state.wind) continue;
    const x = ((i * 43 + t * (11 + state.wind * 14)) % 320);
    const y = 24 + i * 31 % 102;
    rect(ctx, x, y, 1 + (state.wind > 0.6 ? 2 : 0), 1, "#c7cea8");
  }

  for (const [i, fly] of state.flies.entries()) {
    const offset = (fly.flee > 0 ? Math.sin(t * 28 + i) : Math.sin(t * 15 + i)) * 1.5;
    const x = fly.x, y = fly.y;
    line(ctx, x - 1, y - 1, x - 3, y - 2 + offset, "#e1ddbb");
    line(ctx, x + 1, y - 1, x + 3, y - 2 - offset, "#dedaba");
    rect(ctx, x - 1, y, 3, 1, "#535844");
    rect(ctx, x, y - 1, 1, 2, fly.alert > 0.48 ? "#a16951" : "#655f50");
    if (fly.alert > 0.58) {
      const y1 = y - 5 - (fly.alert > 0.82 ? offset : 0);
      rect(ctx, x, y1, 1, 2, "#947450");
      if (fly.alert > 0.82) rect(ctx, x + 2, y1 + 1, 1, 1, "#947450");
    }
  }

  drawMantis(ctx, state);
  rect(ctx, 0, 0, 320, 4, "#81946a");
  rect(ctx, 0, 176, 320, 4, "#768a64");
  rect(ctx, 0, 0, 4, 180, "#809368");
  rect(ctx, 316, 0, 4, 180, "#809368");
}

export function drawMantidePreview(ctx, t) {
  const x = 158 + Math.sin(t * 0.8) * 35;
  const facing = Math.sign(Math.cos(t * 0.8)) || 1;
  const state = {
    x, y: branchY(x), vx: facing * 21, facing, stride: t * 9, creeping: true, wind: gustAt(t),
    flies: flyHomes.map((home, i) => ({ x: home, y: branchY(home) - 13, alert: i === 1 ? Math.max(0, Math.sin(t)) * 0.83 : 0, flee: 0 })),
  };
  drawHedge(ctx, state, t);
}
