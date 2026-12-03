import { disk, line, rect } from "./art.js";

const surface = 147;
const floor = surface - 9;
const ceiling = 13;
const dartDuration = 0.21;
const limit = (v, min, max) => Math.max(min, Math.min(max, v));

export function createLibellula() {
  const state = {
    x: 154, y: 87, vx: 0, vy: 0, headingX: 1, headingY: 0,
    facing: 1, dart: 0, dartX: 1, dartY: 0, rearm: 0,
    action: false, wake: [], wakeDelay: 0,
  };
  return {
    state,
    step(dt, { x = 0, y = 0, action = false } = {}) {
      dt = limit(dt, 0, 0.05);
      const magnitude = Math.hypot(x, y);
      const amount = limit((magnitude - 0.12) / 0.88, 0, 1);
      const moving = amount > 0;
      const ux = moving ? x / magnitude : 0;
      const uy = moving ? y / magnitude : 0;

      if (moving) {
        state.headingX = ux;
        state.headingY = uy;
      }
      const pressed = action && !state.action;
      state.action = action;
      state.rearm = Math.max(0, state.rearm - dt);
      if (pressed && state.rearm === 0) {
        state.dart = dartDuration;
        state.dartX = state.headingX;
        state.dartY = state.headingY;
        state.rearm = 0.33;
      }

      if (state.dart > 0) {
        const progress = 1 - state.dart / dartDuration;
        const speed = 83 + 170 * Math.sin(Math.PI * progress);
        state.vx = state.dartX * speed;
        state.vy = state.dartY * speed;
        state.dart = Math.max(0, state.dart - dt);
      } else {
        const blend = 1 - Math.exp(-(moving ? 11 : 19) * dt);
        state.vx += (ux * 61 * amount - state.vx) * blend;
        state.vy += (uy * 61 * amount - state.vy) * blend;
        if (!moving && Math.hypot(state.vx, state.vy) < 0.25)
          state.vx = state.vy = 0;
      }
      if (Math.abs(state.vx) > 4) state.facing = Math.sign(state.vx);

      const nx = state.x + state.vx * dt;
      const ny = state.y + state.vy * dt;
      state.x = limit(nx, 13, 307);
      state.y = limit(ny, ceiling, floor);
      if (state.x !== nx) state.vx = 0;
      if (state.y !== ny) state.vy = 0;
      if ((state.x !== nx || state.y !== ny) && Math.hypot(state.vx, state.vy) < 10)
        state.dart = 0;

      for (const ripple of state.wake) ripple.age += dt;
      state.wake = state.wake.filter((ripple) => ripple.age < 0.88);
      state.wakeDelay = Math.max(0, state.wakeDelay - dt);
      if (surface - state.y < 17 && !state.wakeDelay && Math.abs(state.vx) > 78) {
        state.wake.push({ x: state.x, age: 0, direction: Math.sign(state.vx) });
        state.wakeDelay = 0.085;
      }
    },
    draw(ctx, t) {
      drawBank(ctx, t, state);
    },
  };
}

function reeds(ctx, t, base, size, palette, count) {
  const [ink, green, light, tip] = palette;
  for (let i = 0; i < count; i++) {
    const x = base + i * 5 + (i % 3);
    const h = Math.round(size * (0.53 + ((i * 13 + 7) % 17) / 34));
    const bow = Math.round(Math.sin(t * 0.86 + base * 0.32 + i * 0.5) * 2.8);
    const stemX = x + bow + (i % 3) - 1;
    const foot = surface + 3 + i % 4;
    line(ctx, x, foot, stemX, foot - h, ink);
    if (i % 3 === 0) {
      rect(ctx, stemX - 1, foot - h, 3, 10 + i % 4, tip);
      rect(ctx, stemX, foot - h + 1, 1, 4, ink);
    }
    const cut = Math.floor(h * 0.34);
    const side = i % 2 ? 1 : -1;
    for (let j = 0; j < 3; j++) {
      const row = cut + j * 7;
      const length = h * 0.14 - j * 0.5;
      line(ctx, x, foot - row, x + side * (length + 4), foot - row - 9 + j, green);
      line(ctx, x, foot - row + 1, x + side * (length + 1), foot - row - 5 + j, ink);
    }
    if (i % 2 === 0) rect(ctx, stemX + side, foot - h + 17, 1, 4, light);
    line(ctx, x, surface + 7, x + Math.round(bow * 0.75), surface + 19 + i % 7, green);
  }
}

function dragonfly(ctx, t, state) {
  const speed = Math.hypot(state.vx, state.vy);
  const hover = speed < 10 ? Math.round(Math.sin(t * 4.8) * 0.8) : 0;
  const pitch = limit(state.vy * 0.0028, -0.5, 0.52);
  const sin = Math.sin(pitch), cos = Math.cos(pitch);
  const pos = (u, v) => [
    state.x + state.facing * (u * cos - v * sin),
    state.y + hover + u * sin + v * cos,
  ];
  const segment = (u, v, a, b, ink) => line(ctx, ...pos(u, v), ...pos(a, b), ink);
  const dot = (u, v, r, ink) => disk(ctx, ...pos(u, v), r, ink);
  const flutter = Math.round(Math.sin(t * 93) * 5);
  for (const far of [true, false]) {
    const wing = far ? "#a4bfad" : "#cbd8b7";
    const vein = far ? "#7f9d94" : "#9ab5a5";
    const flip = far ? -1 : 1;
    for (const [knee, tip, reach] of [[-13, -19, 10], [-9, -15, 15]]) {
      const slope = flip * (reach - 4 + flutter) - (state.dart > 0 ? 2 : 0);
      segment(1, 0, knee, slope, wing);
      segment(knee, slope, tip, slope - flip * 2, wing);
      segment(tip, slope - flip * 2, knee + 1, slope + flip * 2, vein);
      segment(knee + 1, slope + flip * 2, 0, 1, vein);
    }
  }

  segment(-18, 2, 4, 0, "#354740");
  segment(-17, 1, -3, -1, "#708e65");
  segment(-18, 3, -5, 1, "#54665a");
  for (let i = 0; i < 5; i++)
    rect(ctx, ...pos(-16 + i * 3, i > 2 ? 0 : 1), 1, 1, "#b2b47a");
  dot(-1, 0, 3, "#354740");
  segment(-3, -1, 2, -2, "#7ca485");
  dot(4, 0, 3, "#36433d");
  dot(5, -1, 2, "#516d65");
  rect(ctx, ...pos(6, -2), 1, 1, "#c8cd99");
  segment(-1, 2, 0, 4, "#37473c");
  segment(1, 2, 3, 4, "#37473c");
}

function drawBank(ctx, t, state) {
  rect(ctx, 0, 0, 320, 180, "#b8c5a1");
  rect(ctx, 0, 38, 320, 42, "#b0c1a0");
  rect(ctx, 0, 80, 320, 57, "#a2b79a");
  for (let i = 0; i < 10; i++) {
    const x = (19 + i * 43) % 317;
    const y = 22 + (i * 27) % 61;
    rect(ctx, x, y, 23 + i % 5 * 5, 1, "#c4ccae");
    rect(ctx, x + 7, y + 2, 19, 1, "#bdc8a9");
  }
  for (let x = 0; x < 320; x += 2) {
    const hill = Math.round(7 * Math.sin(x / 33) + 4 * Math.cos(x / 16));
    rect(ctx, x, 114 + hill, 2, 34 - hill, "#899e80");
    rect(ctx, x, 130 + Math.round(hill * 0.57), 2, 20, "#829777");
  }
  rect(ctx, 0, surface - 2, 320, 2, "#a2b89a");
  rect(ctx, 0, surface, 320, 33, "#668e86");
  rect(ctx, 0, surface + 13, 320, 20, "#64897f");
  for (let i = 0; i < 47; i++) {
    const x = ((i * 67) % 322) - 5 + Math.sin(t * (0.9 + i % 3 * 0.09) + i) * 4;
    const y = surface + 3 + (i * 19) % 31;
    rect(ctx, x, y, 3 + i % 13, 1, i % 4 === 0 ? "#a5bba0" : "#7ba395");
  }
  reeds(ctx, t, 82, 40, ["#7f9679", "#8da486", "#9eb198", "#86977c"], 8);
  reeds(ctx, t, 191, 55, ["#7e977c", "#8da486", "#9eb198", "#81967a"], 9);

  for (const { x, age, direction } of state.wake) {
    const radius = 3 + age * 23;
    const center = x - age * direction * 5;
    const col = age < 0.38 ? "#bdceb2" : "#8eb09e";
    line(ctx, center - radius, surface + 2, center - radius * 0.4, surface + 3, col);
    line(ctx, center + radius * 0.34, surface + 3, center + radius, surface + 2, col);
  }
  for (let i = 0; i < 3; i++) {
    const y = surface + 2 + i * 2;
    const length = 11 + i * 5 + (surface - state.y) / 10;
    rect(ctx, state.x - length / 2 + Math.sin(t * 5 + i) * 2, y, length, 1, "#60877c");
  }
  dragonfly(ctx, t, state);
  const colors = ["#4e684f", "#71875b", "#99a777", "#675a40"];
  reeds(ctx, t, 15, 74, colors, 9);
  reeds(ctx, t, 262, 65, colors, 10);

  rect(ctx, 0, 0, 320, 4, "#81997a");
  rect(ctx, 0, 176, 320, 4, "#5e7f70");
  rect(ctx, 0, 0, 4, 180, "#7c967b");
  rect(ctx, 316, 0, 4, 180, "#7c967b");
  for (const x of [3, 314]) {
    for (const y of [2, 175]) {
      rect(ctx, x, y, 3, 3, "#a7b48c");
      rect(ctx, x + 1, y + 1, 1, 1, "#c9cf9f");
    }
  }
}

const preview = createLibellula();
export function drawLibellulaPreview(ctx, t) {
  const state = preview.state;
  const phase = ((t % 4.4) + 4.4) % 4.4;
  const from = phase < 2.2 ? -1 : 1;
  const progress = limit((phase % 2.2 - 0.84) / 0.32, 0, 1);
  const ease = progress * progress * (3 - 2 * progress);
  state.x = 158 + 45 * from * (1 - 2 * ease);
  state.y = 96 + 13 * Math.sin(ease * Math.PI) + Math.sin(t * 2.2) * 2;
  state.facing = -from;
  state.vx = (progress > 0 && progress < 1 ? 180 : 0) * state.facing;
  state.vy = progress > 0 && progress < 1 ? 40 * Math.cos(ease * Math.PI) : 0;
  state.dart = Math.abs(state.vx) > 100 ? 0.1 : 0;
  preview.draw(ctx, t);
}
