import { disk, line, rect } from "./art.js";

const W = 320, H = 180;
const sand = "#b5a374", ink = "#453a33";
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

function draw(g, t, state, shells, preview = false) {
  rect(g, 0, 0, W, H, sand);
  // Bands with stair-stepped edges make the flooded channel readable even at menu size.
  for (let y = 7; y < H - 7; y += 3) {
    const x = 130 + Math.round(12 * Math.sin(y / 27) + 10 * Math.sin(y / 17));
    const n = Math.round(13 * Math.cos(y / 31));
    rect(g, x - 34 + n, y, 107 - n, 3, "#a9aa82");
    rect(g, x - 22 + n, y, 85 - n, 3, "#87a095");
    rect(g, x - 9, y, 64, 3, "#718d84");
  }
  for (let i = 0; i < 80; i++) {
    const x = 11 + ((i * 73) % 298), y = 10 + ((i * 37) % 157);
    if (x > 92 && x < 214) continue;
    rect(g, x, y, 1 + i % 4, 1, i % 3 === 0 ? "#ccbb8b" : "#a18d6a");
  }
  for (let i = 0; i < 21; i++) {
    const x = 117 + ((i * 17 + Math.floor(t * (14 + i % 3))) % 72);
    const y = 12 + i * 7;
    rect(g, x, y, 2 + i % 8, 1, i % 4 ? "#96afa0" : "#c2cfab");
  }
  for (const [x, y] of [[121, 127], [108, 48], [171, 148], [223, 148], [294, 72]]) {
    for (let j = -2; j <= 2; j++) {
      const sway = Math.round(Math.sin(t * 1.8 + x + j) * 2);
      line(g, x, y, x + j * 2 + sway, y - 5 - (2 - Math.abs(j)) * 3, j % 2 ? "#526759" : "#6f7e52");
    }
  }
  for (const {x, y, w, h} of rocks) {
    rect(g, x, y, w, h, "#68675d");
    rect(g, x + 2, y + 1, w - 4, h - 4, "#898477");
    rect(g, x + 2, y, w - 4, 2, "#a59a80");
    line(g, x + 4, y + h - 4, x + w - 4, y + h - 7, "#7b766a");
    rect(g, x + w - 6, y + 3, 5, 3, "#778158");
    rect(g, x + w - 9, y + 4, 4, 2, "#6b7851");
  }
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
    stride: t * 9, shell: "heavy", near: -1 }, [{ x: 126, y: 87, type: "light" }], true);
}
