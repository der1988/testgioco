import { disk, line, rect } from "./art.js";

const platforms = [[9, 73], [91, 145], [173, 224], [251, 311]];
const floor = 121, rest = 8, reach = 52, setback = 6;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export function createChiocciola() {
  const state = { x: 43, y: floor, face: 1, tip: 51, extend: rest, platform: 0,
    phase: "walk", grip: -1, stride: 0 };
  let held = false;
  function step(dt, { x = 0, action = false } = {}) {
    dt = clamp(dt, 0, 0.05);
    const pressed = action && !held;
    held = action;
    if (state.phase === "pull") {
      const remaining = state.tip - state.x;
      state.x += Math.sign(remaining) * Math.min(Math.max(0, Math.abs(remaining) - rest), dt * 48);
      state.extend = Math.abs(state.tip - state.x);
      if (state.extend <= rest + 0.01) {
        state.x = state.tip - state.face * rest;
        state.extend = rest;
        state.platform = state.grip;
        state.grip = -1;
        state.phase = "walk";
      }
      return;
    }
    if (state.phase === "retract") {
      state.extend = Math.max(rest, state.extend - dt * 70);
      state.tip = state.x + state.face * state.extend;
      if (state.extend === rest) state.phase = "walk";
      return;
    }
    if (pressed && state.phase === "walk") state.phase = "reach";
    if (state.phase === "reach") {
      if (!action) {
        state.phase = state.grip >= 0 ? "pull" : "retract";
        return;
      }
      if (state.extend === rest && Math.abs(x) > 0.15) state.face = Math.sign(x);
      const next = state.platform + state.face;
      const shelf = platforms[next];
      const contact = shelf ? (state.face > 0 ? shelf[0] : shelf[1]) + state.face * (rest + setback + 2) : Infinity;
      const distance = Math.abs(contact - state.x);
      state.extend = Math.min(reach, state.extend + dt * 45, distance);
      state.tip = state.x + state.face * state.extend;
      if (state.extend === distance) state.grip = next;
      return;
    }
    const [left, right] = platforms[state.platform];
    const before = state.x;
    if (Math.abs(x) > 0.15) state.face = Math.sign(x);
    state.x = clamp(state.x + clamp(x, -1, 1) * dt * 27, left + setback, right - setback);
    state.stride += Math.abs(state.x - before) * 0.15;
    state.tip = clamp(state.x + state.face * rest, left + 1, right - 1);
  }
  return { state, step, draw: (ctx, t = 0) => draw(ctx, t, state) };
}

function draw(g, t, s) {
  rect(g, 0, 0, 320, 180, "#283b39");
  for (let i = 1; i < 6; i++)
    rect(g, 6, 25 + i * 19, 308, 19, ["#2b403d", "#2f4440", "#344941", "#3b4e43", "#3f5043"][i - 1]);
  for (let i = 0; i < 36; i++) {
    const x = 11 + i * 53 % 289, y = 16 + i * 19 % 91;
    rect(g, x, y, 2 + i % 4, 1, i % 4 ? "#3d5348" : "#596754");
  }
  for (let i = 0; i < 7; i++) {
    const x = 23 + i * 45;
    line(g, x, 6, x - 6, 29 + i % 3 * 8, "#344b43");
    line(g, x - 4, 16, x + 3, 32, "#344b43");
    const drop = ((t * (8 + i % 3) + i * 29) % 106);
    if (drop < 72) rect(g, x + 6, 34 + drop, 1, 2, "#799586");
  }
  rect(g, 0, 146, 320, 34, "#202e31");
  for (let i = 0; i < 31; i++) {
    const x = 8 + (i * 43 + t * (i % 3 + 2)) % 297, y = 147 + i * 17 % 26;
    rect(g, x, y, 4 + i % 5, 1, i % 4 ? "#2b3c3b" : "#405048");
  }
  for (const [left, right] of platforms) {
    const w = right - left;
    for (let y = floor; y < 175; y++) {
      const offset = y < 127 ? 0 : (y - floor) % 6 < 3 ? 2 : 3;
      rect(g, left + offset, y, w - offset * 2, 1,
        y === floor ? "#a8a277" : y < 128 ? "#6e704e" : "#4e5143");
    }
    for (let i = 0; i < 48; i++) {
      const x = left + 4 + i * 13 % (w - 8), y = 130 + i * 17 % 43;
      rect(g, x, y, 1 + i % 3, 1, i % 3 ? "#5d5a48" : "#3e483d");
    }
    for (let i = 1; i < w - 3; i += 5) {
      const y = floor - 1 - (i * 3 % 4 === 0 ? 1 : 0);
      rect(g, left + i, y, 3, 1, i % 3 ? "#758350" : "#8e9860");
      if (i % 4 === 1) rect(g, left + i, y - 1, 1, 1, "#a3a975");
    }
  }
  const { x, tip, face, grip, stride } = s;
  const phase = Math.round(Math.sin(stride) * 1.4);
  const tail = x - face * 10, nose = tip + face;
  const a = Math.min(tail, nose), b = Math.max(tail, nose);
  const width = b - a;
  rect(g, a + 1, floor - 2, width, 2, "#655a44");
  rect(g, a + 1, floor - 5, width - 1, 3, "#a7ad78");
  rect(g, a + 3, floor - 4, width - 3, 1, "#c8c891");
  rect(g, tail, floor - 3, 2, 2, "#a7ad78");
  disk(g, tip, floor - 5, 2, grip >= 0 ? "#ded6a0" : "#b8bb82");
  for (let i = 0; i < 2; i++) {
    const d = 3 + i * 3, yy = floor - 10 - i * 2 + (grip < 0 ? phase : 0);
    line(g, tip - i * face, floor - 6, tip + face * d, yy, "#c8c891");
    rect(g, tip + face * d, yy, 1, 1, "#e2dca6");
  }
  const shellX = x - face * 2, shellY = floor - 11;
  disk(g, shellX, shellY, 8, "#493922");
  disk(g, shellX, shellY - 1, 7, "#967455");
  disk(g, shellX - 1, shellY - 2, 5, "#b18d61");
  line(g, shellX - 4, shellY - 3, shellX + 2, shellY - 4, "#604a35");
  line(g, shellX + 2, shellY - 4, shellX + 4, shellY - 1, "#604a35");
  line(g, shellX + 4, shellY - 1, shellX + 2, shellY + 2, "#604a35");
  line(g, shellX + 2, shellY + 2, shellX - 1, shellY, "#604a35");
  rect(g, shellX - 3, shellY - 6, 4, 1, "#d0b181");
  rect(g, 0, 0, 320, 5, "#222f2d"); rect(g, 0, 175, 320, 5, "#222f2d");
  rect(g, 0, 0, 5, 180, "#222f2d"); rect(g, 315, 0, 5, 180, "#222f2d");
  rect(g, 5, 5, 310, 1, "#576a51");
}

export function drawChiocciolaPreview(ctx, t) {
  draw(ctx, t, { x: 137 + Math.max(0, Math.sin(t * 1.5)) * 14, tip: 183, face: 1, grip: 2, stride: t });
}
