import { disk, line, rect } from "./art.js";

const TAU = Math.PI * 2;
const surface = 34;
const leaf = { x: 218, y: 93, width: 66 };
const maximumBell = 1.8;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

export function createRagnoPalombaro() {
  const state = {
    x: 93, y: 105, vx: 0, vy: 0, facing: 1, air: 0,
    bell: { x: leaf.x, y: leaf.y + 2, air: 0 },
    t: 0, bubbles: [], bubbleBudget: 0, pulse: 0,
  };

  function separateBubble(nest) {
    const sequence = state.t * 37 + state.bubbles.length;
    state.bubbles.push({
      x: state.x + Math.sin(sequence * 1.1) * 3,
      y: state.y - 5, age: 0, baseX: state.x,
      radius: 1 + Math.floor(Math.abs(Math.cos(sequence)) * 2.98),
      nest,
    });
    if (state.bubbles.length > 30) state.bubbles.shift();
  }

  return {
    state,
    step(dt, { x = 0, y = 0, pressure, action = false } = {}) {
      dt = clamp(dt, 0, 0.05);
      x = clamp(x, -1, 1);
      y = clamp(y, -1, 1);
      state.t += dt;
      state.pulse = Math.max(0, state.pulse - dt * 1.8);
      const blend = 1 - Math.exp(-5.4 * dt);
      const directionSize = Math.max(1, Math.hypot(x, y));
      const targetX = x / directionSize * (55 - state.air * 10);
      // The more air on the abdomen, the stronger the passive upward drift.
      // Pressing down can still overcome a full bubble on the way to the leaf.
      const targetY = y / directionSize * 72 + 9 - state.air * 41;
      state.vx += (targetX - state.vx) * blend;
      state.vy += (targetY - state.vy) * blend;
      if (Math.abs(state.vx) > 3) state.facing = Math.sign(state.vx);
      state.x = clamp(state.x + state.vx * dt, 18, 302);
      const prevY = state.y;
      state.y = clamp(state.y + state.vy * dt, surface + 8, 151);
      if (state.y === surface + 8 && state.vy < 0) state.vy = 0;
      if (state.y === 151 && state.vy > 0) state.vy = 0;

      const valve = typeof pressure === "number" ? clamp(pressure, 0, 1) : Number(action);
      const atSurface = state.y <= surface + 14;
      if (atSurface && valve < 0.05) {
        const previous = state.air;
        state.air = Math.min(1, state.air + 1.07 * dt);
        if (previous < 0.98 && state.air >= 0.98 || prevY > surface + 14)
          state.pulse = 1;
      }

      const atLeaf = Math.abs(state.x - leaf.x) <= 23 &&
        state.y >= leaf.y + 8 && state.y <= leaf.y + 34;
      if (valve > 0.05 && state.air > 0) {
        const requested = Math.min(state.air, (0.25 * valve + 0.91 * valve ** 2) * dt);
        const amount = atLeaf ? Math.min(requested, (maximumBell - state.bell.air) / 0.96) : requested;
        state.air = Math.max(0, state.air - amount);
        if (atLeaf) state.bell.air = Math.min(maximumBell, state.bell.air + amount * 0.96);
        state.bubbleBudget += amount * 14;
        while (state.bubbleBudget >= 1) {
          state.bubbleBudget--;
          separateBubble(atLeaf);
          if (atLeaf) state.pulse = Math.max(state.pulse, 0.4);
        }
      }

      for (const bubble of state.bubbles) {
        bubble.age += dt;
        bubble.y -= (20 + bubble.radius * 5 + bubble.age * 8) * dt;
        if (bubble.nest) bubble.baseX += (leaf.x - bubble.baseX) * Math.min(1, 2 * dt);
        bubble.x = bubble.baseX + Math.sin(state.t * 4 + bubble.radius) * (1.3 + bubble.age);
      }
      state.bubbles = state.bubbles.filter((bubble) =>
        bubble.age < 2.8 && bubble.y > (bubble.nest ? leaf.y + 4 : surface));
    },
    draw(ctx, t) {
      drawPond(ctx, state, t);
    },
  };
}

function oval(ctx, x, y, rx, ry, ink) {
  for (let dy = -ry; dy <= ry; dy++) {
    const width = Math.floor(rx * Math.sqrt(1 - (dy / ry) ** 2));
    rect(ctx, x - width, y + dy, 2 * width + 1, 1, ink);
  }
}

function bubbleOutline(ctx, x, y, rx, ry, pale, shine) {
  const steps = Math.ceil(Math.max(rx, ry) * 6);
  for (let i = 0; i < steps; i++) {
    const theta = i / steps * TAU;
    const px = x + Math.cos(theta) * rx;
    const py = y + Math.sin(theta) * ry;
    if (i % 7 === 0 && Math.max(rx, ry) > 6 && i < steps * 0.43) continue;
    rect(ctx, px, py, 1, 1, i > steps * 0.55 && i < steps * 0.79 ? shine : pale);
  }
}

function waterPlant(ctx, root, height, detail, t) {
  const bend = Math.sin(t * 0.94 + root * 0.09) * (detail ? 4 : 2);
  const x = root + bend;
  const y = 162 - height;
  const ink = detail ? "#426b58" : "#597f6b";
  line(ctx, root, 166, root + bend * 0.4, 159 - height * 0.38, ink);
  line(ctx, root + bend * 0.4, 159 - height * 0.38, x, y, ink);
  for (let i = 1; i < 6; i++) {
    const f = i / 6;
    const tip = root + bend * f;
    const h = 162 - f * height;
    const direction = i % 2 ? -1 : 1;
    const span = 5 + i % 3 * 2;
    line(ctx, tip, h, tip + direction * span, h - span * 0.5, ink);
    if (detail) rect(ctx, tip + direction * (span + 1), h - span * 0.5, 2, 1, "#7e9a6d");
  }
}

function drawSpider(ctx, state, t) {
  const { x, y, facing, air } = state;
  const pace = Math.min(1, 0.13 + Math.hypot(state.vx, state.vy) / 50);
  const ink = "#2b3935";
  for (const side of [-1, 1]) {
    const tint = side === -1 ? "#41584d" : "#343e36";
    for (let j = 0; j < 4; j++) {
      const wiggle = Math.sin(t * (6 + pace * 6) + j * 2.12 + side) * (1.2 + pace * 2);
      const hip = (j * 2.5 - 4.5) * facing;
      const knee = hip * 1.35 - facing;
      const end = knee + (j < 2 ? -3 : 2) * facing + wiggle * facing;
      line(ctx, x + hip, y + side, x + knee, y + side * (4 + j % 2), tint);
      line(ctx, x + knee, y + side * (4 + j % 2), x + end, y + side * (6 + j % 2), ink);
    }
  }
  oval(ctx, x - facing * 3, y, 4, 3, "#465648");
  rect(ctx, x - facing * 5, y - 2, 3, 1, "#69775b");
  disk(ctx, x + facing * 3, y, 2, "#33463e");
  rect(ctx, x + facing * 4, y - 1, 1, 1, "#c2b992");
  if (air >= 0.035) {
    const r = 2 + air * 4.6;
    const bx = x - facing * (4 + air * 2), by = y - r * 0.65;
    oval(ctx, bx, by, Math.max(1, Math.round(r - 2)), Math.max(1, Math.round(r - 2)), "#69988b");
    bubbleOutline(ctx, bx, by, r, r * 0.86, "#a9c5ad", "#dce1bb");
    if (air > 0.38) rect(ctx, bx - r * 0.46, by - r * 0.45, 2, 1, "#e2dfb6");
  }
}

function silkBell(ctx, state) {
  const br = state.bell.air / maximumBell;
  const x = leaf.x, y = leaf.y + 2;
  for (const [dx, width] of [[-21, 14], [-15, 8], [15, 8], [21, 14]]) {
    line(ctx, x + dx, y, x + dx - Math.sign(dx) * width, y + 15, "#789c93");
  }
  line(ctx, x - 11, y + 11, x + 12, y + 11, "#8da798");
  if (br < 0.012) return;
  const rx = 3 + 25 * Math.sqrt(br), ry = 2 + 17 * br;
  const by = y + ry - 2;
  oval(ctx, x, by, Math.max(1, Math.round(rx - 1)), Math.max(1, Math.round(ry - 1)), "#82a696");
  bubbleOutline(ctx, x, by, rx, ry, "#abc6ab", "#e0e0b7");
  line(ctx, x - rx * 0.68, by + ry * 0.35, x + rx * 0.52, by + ry * 0.35,
    state.pulse > 0.1 ? "#d6d5aa" : "#b8c5a1");
  if (br > 0.36) {
    for (let j = 0; j < 4; j++) {
      const radius = 1 + j % 2;
      bubbleOutline(ctx, x - 9 + j * 5, by - ry * 0.45 + j % 2 * 3, radius, radius,
        "#96b6a1", "#c1cbaa");
    }
  }
}

function drawPond(ctx, state, t) {
  rect(ctx, 0, 0, 320, 180, "#b2bc98");
  rect(ctx, 0, 16, 320, 18, "#a0b192");
  rect(ctx, 0, surface, 320, 42, "#77a491");
  rect(ctx, 0, 76, 320, 31, "#6a9887");
  rect(ctx, 0, 107, 320, 53, "#668d7e");
  rect(ctx, 0, 160, 320, 20, "#627768");
  for (let i = 0; i < 96; i++) {
    const x = 8 + (i * 43) % 303;
    const y = 9 + (i * 41) % 156;
    const drift = Math.round(Math.sin(t * 0.81 + i) * 3);
    const tint = y < surface ? "#b9bd9e" : y < 72 ? "#8ab19a" : y < 114 ? "#77a190" : "#729384";
    rect(ctx, x + drift, y, 2 + i % 9, 1, tint);
  }
  for (let x = 5; x < 315; x++) {
    const wave = Math.sin(t * 2.05 + x * 0.12) * 0.9 + Math.cos(x * 0.054 - t) * 0.8;
    rect(ctx, x, surface + wave, 1, 1, x % 14 < 9 ? "#ced3aa" : "#a5c1a0");
    if (x % 18 <= 6) rect(ctx, x, surface + 3 + wave, 1, 1, "#8fb9a4");
  }
  for (let i = 0; i < 10; i++) waterPlant(ctx, 9 + i * 32, 23 + i * 7 % 33, false, t);

  for (const [x, y, rx, ry] of [[49, 157, 17, 7], [74, 164, 23, 8], [139, 158, 18, 7], [177, 163, 19, 8], [283, 160, 24, 9]]) {
    oval(ctx, x, y + 3, rx, ry, "#566d60");
    oval(ctx, x, y, rx - 1, ry - 1, "#7c8971");
    line(ctx, x - rx * 0.57, y - 2, x + rx * 0.34, y - ry + 2, "#929a7a");
    line(ctx, x + 2, y + 2, x + rx * 0.7, y, "#668275");
  }
  for (let i = 0; i < 49; i++) {
    const x = 5 + i * 83 % 310;
    const y = 163 + i * 31 % 14;
    rect(ctx, x, y, 2 + i % 4, 1, i % 3 === 0 ? "#889376" : "#566e61");
  }
  for (const [x, h] of [[28, 63], [102, 29], [252, 37], [300, 58]]) waterPlant(ctx, x, h, true, t);

  // The leaf and silk are stable world anchors for the deposit area.
  line(ctx, 274, 166, 266, 134, "#416b57");
  line(ctx, 266, 134, leaf.x + 23, leaf.y + 1, "#416b57");
  line(ctx, 275, 165, 267, 134, "#769368");
  line(ctx, 267, 134, leaf.x + 24, leaf.y + 1, "#769368");
  silkBell(ctx, state);
  const half = leaf.width / 2;
  for (let dx = -half; dx < half; dx++) {
    const arch = Math.sin((dx + half) / leaf.width * Math.PI);
    const depth = 1 + Math.round(arch * 5);
    rect(ctx, leaf.x + dx, leaf.y - depth, 1, depth + 1, "#567f5d");
    if (dx % 7 < 2)
      rect(ctx, leaf.x + dx, leaf.y - depth, 1, 1, "#8ca474");
  }
  line(ctx, leaf.x - half + 2, leaf.y, leaf.x + half - 2, leaf.y, "#416851");
  rect(ctx, leaf.x - 11, leaf.y - 2, 27, 1, "#6c9467");

  for (const bubble of state.bubbles) {
    bubbleOutline(ctx, bubble.x, bubble.y, bubble.radius, bubble.radius,
      "#a7bdab", "#d6dcb1");
  }
  if (state.pulse > 0.05 && state.y < surface + 16) {
    const spread = 4 + (1 - state.pulse) * 14;
    line(ctx, state.x - spread, surface + 1, state.x - spread * 0.54, surface + 1, "#e4deb2");
    line(ctx, state.x + spread * 0.54, surface + 1, state.x + spread, surface + 1, "#e4deb2");
  }
  drawSpider(ctx, state, t);

  rect(ctx, 0, 0, 320, 4, "#6c8974");
  rect(ctx, 0, 176, 320, 4, "#526d61");
  rect(ctx, 0, 0, 4, 180, "#608171");
  rect(ctx, 316, 0, 4, 180, "#608171");
}

export function drawRagnoPalombaroPreview(ctx, t) {
  const phase = t * 1.24;
  drawPond(ctx, {
    x: 177 + Math.cos(phase) * 42,
    y: 69 + Math.cos(phase * 2) * 14 + Math.cos(phase) * 18,
    vx: -37 * Math.sin(phase),
    vy: -17 * Math.sin(phase * 2),
    air: 0.72,
    bell: { ...leaf, air: 1.24 },
    pulse: 0,
    bubbles: [0, 1, 2].map((i) => ({
      x: 217 + i * 5 + Math.sin(t + i) * 2,
      y: 110 + (i * 4) - (t * 13 + i * 5) % 13,
      radius: i % 2 + 1,
    })),
    facing: Math.sin(phase) < 0 ? 1 : -1,
  }, t);
}
