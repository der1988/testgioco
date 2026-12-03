import { disk, line, rect } from "./art.js";

const TAU = Math.PI * 2;
const floor = 157;
const canopy = 15;
const beatGap = 0.19;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Rendering and physics read the same moving column of air.
function airAt(clock) {
  return {
    center: 200 + Math.sin(clock * 0.74) * 13,
    strength: 70 + 102 * ((1 + Math.sin(clock * 1.4 - 0.18)) * 0.5) ** 2,
  };
}

export function createFarfalla() {
  const state = {
    x: 91, y: 112, vx: 30, vy: 5, facing: 1, pitch: 0,
    grounded: false, clock: 0, pendingBeat: null, flap: 0, action: false,
  };

  function beat() {
    state.vy = Math.max(-100, Math.min(state.vy, 14) - 48);
    state.vx += state.facing * 12;
    state.flap = 0.16;
    state.grounded = false;
  }

  return {
    state,
    step(dt, { x = 0, y = 0, action = false } = {}) {
      dt = clamp(dt, 0, 0.05);
      x = clamp(x, -1, 1);
      y = clamp(y, -1, 1);
      state.clock += dt;
      state.flap = Math.max(0, state.flap - dt);
      if (Math.abs(x) > 0.15) state.facing = Math.sign(x);
      state.pitch += (y - state.pitch) * (1 - Math.exp(-7 * dt));

      const pressed = action && !state.action;
      state.action = action;
      if (state.pendingBeat !== null) {
        state.pendingBeat -= dt;
        if (state.pendingBeat <= 1e-8) {
          beat();
          state.pendingBeat = null;
        }
      } else if (pressed && state.flap <= 0.02) {
        beat();
        state.pendingBeat = beatGap;
      }

      const air = airAt(state.clock);
      const column = clamp(1 - Math.abs(state.x - air.center) / 34, 0, 1);
      // A low leaf is a perch; take off with two beats or with a strong gust.
      const gravity = 76 + state.pitch * 36;
      const lift = air.strength * column;
      if (state.grounded && lift > gravity + 8) state.grounded = false;
      if (!state.grounded) {
        const flightSpeed = state.pitch >= 0 ? 39 + state.pitch * 31 : 39 + state.pitch * 15;
        const throttle = 0.57 + Math.abs(x) * 0.43;
        const speed = state.facing * flightSpeed * throttle;
        state.vx += (speed - state.vx) * (1 - Math.exp(-3.2 * dt));
        state.vy += (gravity - lift - state.vy * 1.72) * dt;
        state.vy = clamp(state.vy, -108, 79);
        state.x += state.vx * dt;
        state.y += state.vy * dt;
      }

      if (state.x < 14 || state.x > 306) {
        state.x = clamp(state.x, 14, 306);
        state.facing *= -1;
        state.vx = 0;
      }
      if (state.y <= canopy) {
        state.y = canopy;
        state.vy = Math.max(0, state.vy);
      }
      if (state.y >= floor && state.vy >= 0) {
        state.y = floor;
        state.grounded = true;
        state.vx = state.vy = 0;
      }
    },
    draw(ctx, time) {
      drawBramble(ctx, state, time, airAt(state.clock));
    },
  };
}

function oval(ctx, x, y, rx, ry, ink) {
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.floor(rx * Math.sqrt(1 - (dy / ry) ** 2));
    rect(ctx, x - half, y + dy, half * 2 + 1, 1, ink);
  }
}

function leaf(ctx, x, y, side, size, sway, ink, light) {
  const to = x + side * size;
  const height = y - Math.round(size * 0.46) + sway;
  for (let i = 0; i <= size; i++) {
    const f = i / size;
    const thickness = Math.round(Math.sin(Math.PI * f) * size * 0.28);
    rect(ctx, x + side * i, y + (height - y) * f - thickness, 1, 2 * thickness + 1, ink);
  }
  line(ctx, x, y, to, height, light);
  for (let i = 1; i < 4; i++) {
    const f = i / 5;
    const bx = x + side * size * f;
    const by = y + (height - y) * f;
    line(ctx, bx, by, bx + side * 3, by - Math.round(size / 7), light);
  }
}

function branch(ctx, anchors, t, air, shade, bark, foliage, veins, detail) {
  for (let i = 1; i < anchors.length; i++) {
    const [x0, y0] = anchors[i - 1];
    const [x1, y1] = anchors[i];
    line(ctx, x0, y0, x1, y1, shade);
    line(ctx, x0, y0 - 1, x1, y1 - 1, bark);
    line(ctx, x0, y0 + 1, x1, y1 + 1, shade);
    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2;
    const gust = clamp(1 - Math.abs(midX - air.center) / 80, 0, 1) * air.strength / 250;
    const sway = Math.sin(t * (0.9 + gust) + i * 0.88) * (1 + gust * 3);
    const side = i % 2 === 0 ? -1 : 1;
    leaf(ctx, midX, midY, side, 12 + i % 3 * 3, sway, foliage, veins);
    if (i % 3 !== 2) leaf(ctx, x1, y1, -side, 8 + i % 4, sway, foliage, veins);
    if (detail) {
      const thorn = side * 4;
      line(ctx, midX - thorn / 2, midY, midX - thorn, midY - 5, bark);
      if (i % 3 === 1) {
        const fx = midX + side * 6;
        const fy = midY - 11 + sway;
        line(ctx, midX, midY, fx, fy, foliage);
        for (const [a, b] of [[-2, 0], [1, -2], [3, 0], [1, 2]])
          disk(ctx, fx + a, fy + b, 2, i % 2 ? "#e4c6bf" : "#dfd6ba");
        rect(ctx, fx, fy, 2, 2, "#c2a462");
      } else if (i % 3 === 2) {
        for (const [a, b] of [[1, 0], [3, 1], [1, 3], [4, 4], [2, 5]])
          disk(ctx, x1 + a, y1 + b + sway, 2, (a + b) % 2 ? "#624858" : "#4e4656");
      }
    }
  }
}

function butterfly(ctx, state) {
  const { x, y, facing, pitch, flap, grounded } = state;
  const tilt = pitch * 0.43, sin = Math.sin(tilt), cos = Math.cos(tilt);
  const local = (u, v) => [
    x + facing * (cos * u - sin * v),
    y + sin * u + cos * v,
  ];
  const edge = (u, v, a, b, ink) => line(ctx, ...local(u, v), ...local(a, b), ink);
  const dot = (u, v, r, ink) => disk(ctx, ...local(u, v), r, ink);
  const cycle = flap > 0 ? Math.sin((flap / 0.16) * TAU) : 0;
  const reach = grounded ? 6 : 12 + Math.round(cycle * 4);
  const rise = grounded ? 13 : 7 + Math.round(cycle * 4);
  const ink = "#45352d";
  // Thin outer silhouettes are dotted and irregular, not smooth vector ovals.
  for (const far of [true, false]) {
    const wing = far ? "#b18463" : "#d69259";
    const glow = far ? "#c39a75" : "#e6ac70";
    const flip = far ? 1 : -1;
    for (let row = 0; row <= rise; row++) {
      const r = row / rise;
      const run = Math.round(Math.sin(Math.PI * (0.12 + r * 0.8)) * reach);
      edge(-run, flip * row - 1, Math.round(run * 0.35), flip * row - 1, ink);
      if (run > 3 && row > 0 && row < rise)
        edge(-run + 1, flip * row - 1, Math.round(run * 0.35) - 1, flip * row - 1, wing);
    }
    for (let v = 2; v <= rise - 2; v += 2) {
      const width = Math.round(Math.sin(Math.PI * (0.12 + (v / rise) * 0.8)) * reach);
      if (width > 3) rect(ctx, ...local(-width + 2, flip * v - 1), 1, 1, glow);
    }
    edge(-1, -1, -reach + 3, flip * Math.round(rise * 0.57) - 1, far ? "#8d715a" : "#ae684d");
    dot(-reach * 0.54, flip * rise * 0.68 - 1, 1, ink);
  }
  edge(-6, 0, 4, 0, ink);
  edge(-4, 1, 1, 1, "#5b4836");
  dot(3, 0, 1, ink);
  edge(3, -1, 6, -4, ink);
  edge(4, 0, 8, -2, ink);
  rect(ctx, ...local(6, -4), 1, 1, "#8d6958");
}

function drawBramble(ctx, state, t, air) {
  rect(ctx, 0, 0, 320, 180, "#bcbd9a");
  for (const [start, height, c] of [[22, 38, "#b4b897"], [60, 35, "#adb393"], [95, 44, "#a2aa89"], [139, 41, "#899977"]]) {
    rect(ctx, 0, start, 320, height, c);
  }
  for (let i = 0; i < 43; i++) {
    const x = (19 + i * 101) % 320;
    const y = 14 + (i * 43) % 139;
    oval(ctx, x, y, 4 + i % 9, 2 + i % 4,
      y > 115 ? "#93a07e" : i % 3 === 1 ? "#c3c4a0" : "#b6bb98");
  }

  branch(ctx, [[0, 152], [32, 132], [61, 110], [80, 85], [95, 74], [119, 72], [142, 64]],
    t, air, "#849173", "#929e7e", "#959f7c", "#a4ad87", false);
  branch(ctx, [[321, 131], [297, 107], [278, 99], [255, 97], [228, 81], [215, 72], [194, 58]],
    t, air, "#829171", "#8d9c7d", "#949f7f", "#9faa87", false);

  // The wisps rise faster and extend farther as the thermals intensify.
  const wind = air.strength / 172;
  for (let i = 0; i < 17; i++) {
    const phase = ((state.clock * 32 + i * 57) % 117) / 117;
    const yy = 153 - phase * 126;
    const xx = air.center + ((i * 41) % 53 - 26) * (0.72 + phase * 0.35)
      + Math.sin(t * 1.3 + i) * 4;
    if (i / 19 < wind) {
      rect(ctx, xx, yy, 1, 1, wind > 0.7 ? "#ece4b7" : "#cbd2a7");
      if (i % 3 === 0) line(ctx, xx + 2, yy + 2, xx + 1, yy + 5, "#b9c499");
    }
  }

  for (let x = 4; x < 320; x += 2) {
    const top = 159 - (Math.round(Math.sin(x * 0.12) * 2) + (x % 3));
    rect(ctx, x, top, 2, 180 - top, "#748866");
    if (x % 4 === 0) rect(ctx, x, top, 2, 1, "#a2aa7f");
    if (x % 7 === 0) rect(ctx, x, 166 + x % 9, 5, 1, "#687e61");
  }
  branch(ctx, [[0, 155], [19, 129], [39, 114], [45, 98], [55, 81], [65, 69], [80, 61], [97, 60]],
    t, air, "#5a654d", "#746f54", "#627d55", "#8fa26a", true);
  branch(ctx, [[320, 153], [302, 130], [285, 116], [270, 93], [251, 85], [228, 83], [213, 74]],
    t, air, "#576650", "#746c53", "#637d58", "#90a075", true);
  branch(ctx, [[121, 177], [141, 166], [155, 159], [175, 159], [190, 160], [209, 157], [227, 151]],
    t, air, "#5e694f", "#746e53", "#758d5d", "#a1ae76", true);

  butterfly(ctx, state);

  rect(ctx, 0, 0, 320, 4, "#839272");
  rect(ctx, 0, 176, 320, 4, "#647859");
  rect(ctx, 0, 0, 4, 180, "#849273");
  rect(ctx, 316, 0, 4, 180, "#849273");
  for (const x of [3, 314]) {
    for (const y of [2, 175]) {
      rect(ctx, x, y, 3, 3, "#a5aa7d");
      rect(ctx, x + 1, y + 1, 1, 1, "#c6c89a");
    }
  }
}

export function drawFarfallaPreview(ctx, t) {
  const phase = (t + Math.sin(t) * 0.19) * 0.66;
  const x = 154 + Math.cos(phase) * 51;
  const y = 87 + Math.sin(phase * 2) * 18;
  const facing = Math.sin(phase) > 0 ? -1 : 1;
  const flap = Math.sin(t * 2.8) > 0.35 ? 0.16 * ((t * 6.3) % 1) : 0;
  drawBramble(ctx, { x, y, facing, pitch: Math.cos(phase * 2) * 0.6, flap, clock: t }, t, airAt(t));
}
