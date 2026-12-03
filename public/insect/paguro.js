import { disk, line, rect } from "./art.js";

const W = 320, H = 180;
const ink = "#453a33";
const shellTypes = {
  light: { r: 5, speed: 59, slip: 1, outer: "#f0c797", inner: "#b78765", gloss: "#ffe2b1" },
  heavy: { r: 9, speed: 43, slip: 0.19, outer: "#a78887", inner: "#6d5261", gloss: "#d7b4a1" },
};
const rocks = [
  { x: 202, y: 58, w: 17, h: 25 }, { x: 202, y: 98, w: 17, h: 25 },
  { x: 61, y: 28, w: 24, h: 12 }, { x: 56, y: 135, w: 28, h: 13 },
  { x: 270, y: 32, w: 20, h: 15 }, { x: 260, y: 142, w: 31, h: 17 },
];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const close = (x, y, item, r) => Math.hypot(x - item.x, y - item.y) <= r;
const channel = (x, y) => x > 99 && x < 198 && y > 48 && y < 127;
function fits(x, y, r) {
  return x >= 7 + r && x <= W - 7 - r && y >= 7 + r && y <= H - 7 - r &&
    !rocks.some((b) => Math.hypot(x - clamp(x, b.x, b.x + b.w), y - clamp(y, b.y, b.y + b.h)) < r);
}

export function createPaguro() {
  const state = { x: 52, y: 88, shell: "light", facing: 1, stride: 0, near: -1 };
  const shells = [
    { x: 82, y: 97, type: "heavy" },
    { x: 237, y: 122, type: "light" },
    { x: 245, y: 61, type: "heavy" },
  ];
  let clock = 0, held = false;
  function step(dt, { x = 0, y = 0, action = false } = {}) {
    dt = clamp(dt, 0, 0.05);
    clock += dt;
    const model = shellTypes[state.shell];
    const raw = Math.max(1, Math.hypot(x, y));
    const dx = x / raw, dy = y / raw;
    const flow = channel(state.x, state.y) ? (27 + 8 * Math.sin(clock * 1.15)) * model.slip : 0;
    const [oldX, oldY] = [state.x, state.y];
    const nextX = state.x + (dx * model.speed + flow) * dt;
    const nextY = state.y + dy * model.speed * dt;
    if (fits(nextX, state.y, model.r)) state.x = nextX;
    if (fits(state.x, nextY, model.r)) state.y = nextY;
    if (Math.abs(dx) > 0.15) state.facing = dx < 0 ? -1 : 1;
    state.stride += Math.hypot(state.x - oldX, state.y - oldY) * 0.65;
    let nearest = -1, distance = 15;
    for (let i = 0; i < shells.length; i++) {
      const item = shells[i];
      if (state.shell === item.type || !close(state.x, state.y, item, distance) ||
          !fits(state.x, state.y, shellTypes[item.type].r)) continue;
      distance = Math.hypot(state.x - item.x, state.y - item.y);
      nearest = i;
    }
    state.near = nearest;
    if (action && !held && nearest >= 0) {
      const spare = shells[nearest];
      [state.shell, spare.type] = [spare.type, state.shell];
      state.near = nearest;
    }
    held = action;
  }
  return { state, shells, step, draw: (ctx, t = clock) => draw(ctx, t, state, shells) };
}

function shell(g, x, y, type) {
  const s = shellTypes[type], r = s.r;
  disk(g, x + 1, y + 2, r, "#86785b");
  disk(g, x, y, r, ink);
  disk(g, x - 1, y - 1, r - 2, s.outer);
  const a = r > 6 ? 4 : 2;
  line(g, x + a, y + a - 1, x + a, y - a, s.inner);
  line(g, x + a, y - a, x - a - 1, y - a, s.inner);
  line(g, x - a - 1, y - a, x - a - 1, y + 1, s.inner);
  line(g, x - a - 1, y + 1, x, y + 1, s.inner);
  rect(g, x, y, 1, 2, s.inner);
  rect(g, x - 2, y - r + 1, r - 2, 1, s.gloss);
}

const wrap = (n, size) => ((n % size) + size) % size;

function ellipse(g, x, y, rx, ry, color) {
  for (let row = -Math.floor(ry); row <= Math.floor(ry); row++) {
    const span = Math.floor(rx * Math.sqrt(1 - (row / ry) ** 2));
    rect(g, x - span, y + row, span * 2 + 1, 1, color);
  }
}

// The shoal is visibly shallow where the central rightward current acts.
// The tide only laps a few pixels up the sand and does not change collisions.
function shoreline(y, t) {
  return Math.round(97 + 24 * Math.cos((y - 91) / 42) +
    13 * Math.sin((y + 23) / 16) - 27 * Math.exp(-(((y - 88) / 31) ** 2)) +
    2 * Math.sin(t * 0.6 + y / 22));
}

function lowerShelf(x) {
  return 148 - 16 * Math.exp(-(((x - 269) / 42) ** 2)) +
    5 * Math.sin(x / 14) + 2 * Math.sin(x / 6);
}

function exposed(x, y, t) {
  return x < shoreline(y, t) || (x > 166 && y > lowerShelf(x));
}

function beach(g, t) {
  rect(g, 0, 0, W, H, "#ab9270");
  for (let y = 6; y < 175; y++) {
    const shore = shoreline(y, t);
    const slope = Math.round(2 * Math.sin(y / 5));
    rect(g, 5, y, 56 + slope + Math.max(0, (shore - 97) * 0.5), 1, "#b8a17d");
    rect(g, shore - 21, y, 27, 1, "#b09975");
    rect(g, shore - 9, y, 14, 1, "#948d72");
    rect(g, shore - 4, y, 13, 1, "#9b9e83");
    rect(g, shore, y, W - shore - 5, 1, y < 46 ? "#56877f" : "#61918a");
    const deep = 247 + Math.round(22 * Math.sin(y / 25) - 6 * Math.sin(y / 8));
    rect(g, deep, y, W - deep - 5, 1, "#527d79");
    if (y > 52 && y < 125) {
      const current = Math.max(shore + 4, 101 + Math.round(7 * Math.cos(y / 13)));
      const width = Math.max(4, 96 - (current - 99) + Math.round(8 * Math.sin(y / 22)));
      rect(g, current, y, width, 1, y < 63 || y > 114 ? "#6d9a8d" : "#78a393");
      if (y > 84 && y < 99)
        rect(g, Math.max(current, 188), y, 45, 1, "#6a988d");
    }
  }

  for (let x = 167; x < W - 5; x++) {
    const y = Math.round(lowerShelf(x));
    rect(g, x, y - 6, 1, H - y + 1, "#739385");
    rect(g, x, y - 2, 1, H - y - 3, "#98977a");
    rect(g, x, y + 2, 1, H - y - 7, "#b39b74");
    rect(g, x, y + 7, 1, H - y - 12, "#beaa83");
  }

  // Broken wrack lines, pebbles, and a few thin pools left on the sand.
  for (let i = 0; i < 145; i++) {
    const x = 9 + i * 73 % 300, y = 9 + i * 37 % 158;
    if (!exposed(x, y, t)) continue;
    rect(g, x, y, 1 + i % 4, 1, i % 5 < 3 ? "#c5ae85" : "#9c876b");
    if (i % 5 === 0) rect(g, x + 1, y + 1, 2, 1, "#ad9371");
  }
  for (const [x, y, r] of [[29, 68, 10], [72, 152, 8], [228, 163, 9], [35, 122, 7], [113, 149, 6]]) {
    ellipse(g, x + 2, y + 1, r + 2, 3, "#a89575");
    ellipse(g, x, y, r, 2, "#8c9782");
    rect(g, x - r * 0.6, y - 1, r - 2, 1, "#a6aa8e");
  }

  // Two visible rhythms: incoming short tidelets at the margin; a slower
  // persistent drift along the navigable channel from left to right.
  for (let y = 11; y < 169; y += 2) {
    const shift = Math.round(3 * Math.sin(t * 1.24 + y / 11));
    const shore = shoreline(y, t);
    if ((y + Math.floor(t * 4)) % 13 < 7)
      rect(g, shore + 2 + shift, y, 1 + y % 3, 1, "#b7c8a9");
    if (shift > 1 && y % 7 < 2)
      rect(g, shore + 5, y + 1, 2, 1, "#d5d8b3");
  }
  for (let i = 0; i < 24; i++) {
    const x = 103 + wrap(i * 19 + t * (11 + i % 4 * 3), 91);
    const y = 54 + i * 11 % 67 + Math.sin(t * 0.8 + i) * 2;
    if (x < shoreline(y, t) + 5) continue;
    rect(g, x, y, 2 + i % 7, 1, i % 4 === 0 ? "#aac2a9" : "#88ada0");
  }
  for (let i = 0; i < 37; i++) {
    const x = 109 + i * 31 % 195, y = 9 + i * 37 % 137;
    const wave = Math.sin(t * (0.65 + i % 4 * 0.2) + i * 0.9);
    if (exposed(x, y, t) || (x > 100 && x < 198 && y > 48 && y < 127)) continue;
    const px = x + wave * 4;
    rect(g, px, y, 3 + i % 8, 1, wave > 0.47 ? "#8faca0" : "#6f9c91");
    if (i % 4 === 0) rect(g, px + 6, y + 1, 3, 1, "#72998f");
  }
  for (let i = 0; i < 17; i++) {
    const x = 178 + i * 23 % 130;
    const y = lowerShelf(x) - 3 + Math.sin(t * 1.5 + i) * 2;
    if (Math.sin(t * 1.38 + i * 0.91) > -0.08)
      rect(g, x, y, 2 + i % 7, 1, "#a6bda3");
  }
}

function weeds(g, t, x, y, h, underwater) {
  const under = underwater ? "#4f7563" : "#777c55";
  const tip = underwater ? "#749770" : "#9c9b65";
  ellipse(g, x, y + 1, 8, 2, underwater ? "#558078" : "#9b8d6b");
  for (let i = -2; i < 3; i++) {
    const height = h - Math.abs(i) * 2;
    let px = x + i, py = y;
    for (let j = 1; j <= 4; j++) {
      const q = j / 4;
      const bend = Math.sin(t * 1.4 + i * 0.73 + x * 0.1 - q * 1.5) * 5 * q * q;
      const xx = x + i + i * 4 * q + bend;
      const yy = y - height * q;
      line(g, px, py, xx, yy, j < 3 ? under : tip);
      if (underwater && height > 14 && j > 1)
        line(g, xx, yy, xx + (i % 2 ? 3 : -3), yy - 3, under);
      px = xx; py = yy;
    }
  }
}

function rock(g, t, { x, y, w, h }) {
  // The actual collision rectangles stay legible in the narrow passage.
  rect(g, x + 1, y + 2, w, h, "#526b62");
  rect(g, x, y + 1, w, h - 1, "#555d56");
  rect(g, x + 1, y, w - 2, h - 2, "#777e70");
  rect(g, x + 2, y + 1, w - 5, 3, "#929786");
  rect(g, x + 4, y + 2, w - 9, 2, "#a4a28c");
  line(g, x + 2, y + h * 0.61, x + w - 4, y + h * 0.43, "#8b8b77");
  line(g, x + 2, y + h - 4, x + w - 1, y + h - 6, "#656e62");
  line(g, x + w - 6, y + 3, x + w - 4, y + h - 7, "#646d61");
  for (let i = 0; i < Math.floor(w * 0.45); i++) {
    const bx = x + 3 + i * 13 % (w - 6), by = y + 4 + i * 7 % (h - 7);
    if (i % 4 === 0) {
      rect(g, bx, by, 2, 2, "#b9ad90");
      rect(g, bx, by - 1, 2, 1, "#c8bea3");
    } else rect(g, bx, by, 2 + i % 3, 1, i % 5 === 0 ? "#7d8d62" : "#777e69");
  }
  if (!exposed(x, y, t)) {
    const flicker = Math.sin(t * 1.35 + x) * 3;
    rect(g, x + 2 + flicker, y + h + 1, w * 0.33, 1, "#9cbaaa");
    rect(g, x + w * 0.52 + flicker, y + h + 2, w * 0.28, 1, "#7ca497");
  }
}

function draw(g, t, state, shells, preview = false) {
  beach(g, t);
  for (const [x, y, h, submerged] of [
    [23, 35, 10, false], [39, 140, 11, false], [106, 55, 16, true],
    [114, 132, 13, true], [164, 25, 16, true], [220, 30, 20, true],
    [263, 57, 14, true], [287, 107, 17, true], [302, 151, 14, true],
    [251, 151, 9, false], [204, 155, 11, false],
  ]) weeds(g, t, x, y, h, submerged);
  for (const terrain of rocks) rock(g, t, terrain);
  shells.forEach((s, i) => {
    shell(g, s.x, s.y, s.type);
    if (!preview && state.near === i)
      rect(g, s.x - 3, s.y + shellTypes[s.type].r + 4, 7, 1, "#f7e8ba");
  });
  const { x, y, facing: f, stride, shell: type } = state;
  const r = shellTypes[type].r, face = x + (r - 2) * f;
  rect(g, x - r - 1, y + 3, r * 2 + 5, 3, "#77684f");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const lx = face - (i * 3 + 1) * f;
      line(g, lx, y + side, lx + Math.round(Math.sin(stride + side * 0.8 + i * 1.7) * 2), y + side * (4 + i % 2), "#763d30");
    }
    line(g, face, y + side, face + 5 * f, y + side * 3, "#a35440");
    rect(g, face + 4 * f - 1, y + side * 3, side > 0 ? 4 : 3, side > 0 ? 2 : 1, "#c37750");
  }
  rect(g, face, y - 2, 3, 5, "#a35440");
  shell(g, x - 2 * f, y, type);
  rect(g, face + 2 * f, y - 2, 1, 1, ink);
  rect(g, face + 2 * f, y + 1, 1, 1, ink);
  const trim = "#7a7860", highlight = "#c5ba88";
  rect(g, 0, 0, W, 5, trim);
  rect(g, 0, H - 6, W, 6, trim);
  rect(g, 0, 0, 5, H, trim);
  rect(g, W - 5, 0, 5, H, trim);
  rect(g, 5, 5, W - 10, 1, highlight);
  rect(g, 5, H - 7, W - 10, 1, highlight);
  for (let i = 11; i < W - 9; i += 13) rect(g, i, 2, 4, 1, highlight);
  if (!preview && state.near !== -1) {
    rect(g, 10, H - 20, 84, 11, "#5d583f");
    g.fillStyle = "#f3deb1";
    g.font = "7px monospace";
    g.fillText("CAMBIA CONCHIGLIA", 13, H - 12);
  }
}

export function drawPaguroPreview(ctx, t) {
  draw(ctx, t, { x: 154 + 24 * Math.sin(t * 0.72), y: 94, facing: Math.cos(t * 0.72) >= 0 ? 1 : -1,
    stride: t * 9, shell: "heavy", near: -1 },
    [{ x: 82, y: 97, type: "heavy" }, { x: 237, y: 122, type: "light" }, { x: 245, y: 61, type: "heavy" }], true);
}
