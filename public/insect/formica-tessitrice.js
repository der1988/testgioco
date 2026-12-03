import { disk, line, rect } from "./art.js";

const W = 320, H = 180, center = 160;
const rows = [48, 90, 132];
const edgeX = [[134, 140, 132], [187, 179, 187]];
const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const stitchTime = 0.64;

function grip() {
  return { row: 1, pull: 0 };
}
function gripRow(y) {
  return y < -0.29 ? 0 : y > 0.29 ? 2 : 1;
}
function edgeAt(s, side, row) {
  if (s.seams[row]) return center;
  const hand = side ? s.right : s.left;
  const rest = edgeX[side][row];
  const nearby = Math.abs(hand.row - row) === 1 ? 0.24 : 0;
  let amount = hand.pull * (hand.row === row ? 1 : nearby);
  for (let i = 0; i < 3; i++)
    if (s.seams[i] && Math.abs(i - row) === 1) amount += 0.12;
  return rest + (center - rest) * Math.min(1, amount);
}

export function createFormicaTessitrice() {
  const state = {
    left: grip(), right: grip(), seams: [false, false, false],
    ready: -1, thread: 0, pulses: [0, 0, 0], stitchCount: 0,
  };
  let lastFix = false, clock = 0;
  function step(dt, { x = 0, y = 0, aim, fix = false } = {}, sound) {
    dt = clamp(dt, 0, 0.05);
    if (!dt) return;
    clock += dt;
    const commands = [{ x, y }, aim ?? { x: 0, y: 0 }];
    for (const [i, hand] of [state.left, state.right].entries()) {
      const row = gripRow(commands[i].y);
      if (row !== hand.row) {
        hand.row = row;
        hand.pull *= 0.48;
      }
      const toward = commands[i].x * (i ? -1 : 1);
      const target = clamp((toward - 0.1) / 0.56);
      hand.pull += (target - hand.pull) * (1 - Math.exp(-dt * (target ? 9 : 12)));
    }
    const row = state.left.row;
    const aligned = row === state.right.row && !state.seams[row] &&
      state.left.pull >= 0.89 && state.right.pull >= 0.89 &&
      commands[0].x > 0.55 && commands[1].x < -0.55;
    if (aligned) {
      if (state.ready !== row) state.thread = 0;
      state.ready = row;
      state.thread = Math.min(stitchTime, state.thread + dt);
      if (state.thread >= stitchTime || (fix && !lastFix)) {
        state.seams[row] = true;
        state.pulses[row] = 0.6;
        state.stitchCount++;
        state.ready = -1;
        state.thread = 0;
        sound?.("fix");
      }
    } else {
      state.ready = -1;
      state.thread = 0;
    }
    for (let i = 0; i < 3; i++) state.pulses[i] = Math.max(0, state.pulses[i] - dt);
    lastFix = fix;
  }
  return { state, step, draw: (ctx, t = clock) => draw(ctx, t, state) };
}

function ellipse(g, x, y, rx, ry, ink) {
  for (let dy = -Math.floor(ry); dy <= Math.floor(ry); dy++) {
    const span = Math.floor(rx * Math.sqrt(1 - (dy / ry) ** 2));
    rect(g, x - span, y + dy, 2 * span + 1, 1, ink);
  }
}

function forest(g, t) {
  rect(g, 0, 0, W, H, "#23352c");
  ellipse(g, 164, 83, 149, 83, "#2c4030");
  ellipse(g, 154, 75, 106, 66, "#334733");
  for (const [x, y, n, h, color] of [
    [16, 20, 38, 17, "#3a4b33"], [70, 18, 30, 11, "#3d5137"],
    [297, 32, 46, 26, "#354834"], [278, 150, 42, 24, "#302f28"],
    [30, 149, 43, 26, "#2d4633"], [178, 166, 35, 18, "#334536"],
  ]) {
    const sway = Math.sin(t * 0.47 + x) * 2;
    ellipse(g, x + sway, y, n, h, color);
    line(g, x - n + 4, y - h * 0.3, x + n - 5, y + h * 0.28, "#465339");
    for (let i = -2; i <= 2; i++) {
      const q = x + i * n * 0.27;
      line(g, q, y, q - 8 + sway, y - (6 - Math.abs(i)), color);
    }
  }
  for (let i = 0; i < 48; i++) {
    const x = 8 + i * 73 % 305 + Math.sin(t * 0.5 + i) * 1.7;
    const y = 9 + i * 53 % 164;
    rect(g, x, y, 1 + i % 4, 1, i % 7 ? "#3d523b" : "#6f734a");
  }
  line(g, 5, 151, 56, 90, "#554934");
  line(g, 5, 152, 55, 93, "#756640");
  line(g, 308, 156, 266, 91, "#625436");
  line(g, 306, 156, 269, 94, "#87734a");
}

function bladeSpan(s, side, y) {
  const index = clamp(Math.floor((y - rows[0]) / (rows[1] - rows[0])), 0, 1);
  const a = rows[index], b = rows[index + 1];
  const q = clamp((y - a) / (b - a));
  const eased = q * q * (3 - 2 * q);
  let edge = edgeAt(s, side, index) * (1 - eased) + edgeAt(s, side, index + 1) * eased;
  const length = Math.sqrt(Math.max(0, 1 - ((y - 90) / 70) ** 2));
  if (y < 43 || y > 137) {
    const taper = Math.min(1, Math.abs(y - (y < 43 ? 43 : 137)) / 22);
    const endpoint = side ? 252 : 66;
    edge += (endpoint - edge) * taper ** 1.6;
  }
  const outer = side ? 252 + 41 * length : 64 - 39 * length;
  return [outer, edge];
}

function leaf(g, t, s, side) {
  const colors = side ?
    { rim: "#5c7846", face: "#6d8849", turn: "#899e5b", lit: "#a6aa69", shade: "#536e40", veins: "#a9ad75" } :
    { rim: "#75854a", face: "#82994f", turn: "#99a85f", lit: "#b3b76d", shade: "#5a7743", veins: "#b8b878" };
  for (let y = 21; y <= 159; y++) {
    const [outer, edge] = bladeSpan(s, side, y);
    const from = Math.min(outer, edge), to = Math.max(outer, edge);
    if (to - from < 1) continue;
    rect(g, from + 1, y + 3, to - from, 1, "#25382d");
    rect(g, from, y, to - from, 1, colors.rim);
    const setback = 3 + (y % 7 === 0);
    rect(g, from + setback, y, Math.max(1, to - from - setback * 2), 1, colors.face);
    const d = Math.abs(y - 90) < 38 ? 7 : 6;
    rect(g, side ? edge + 1 : edge - d, y, d, 1, colors.turn);
    if (Math.sin(y * 0.16 + side * 0.7) > -0.84) rect(g, side ? edge : edge - 1, y, 1, 1, colors.lit);
  }
  for (let i = 0; i < 50; i++) {
    const y = 31 + i * 17 % 120, [outside, edge] = bladeSpan(s, side, y);
    const f = 0.13 + i * 13 % 76 / 100, x = outside + (edge - outside) * f;
    if (i % 7 === 0) rect(g, x - 1, y - 1, 3, 1, colors.turn);
    rect(g, x, y, i % 4 === 0 ? 2 : 1, 1, i % 3 ? colors.shade : colors.turn);
  }
  const outer = side ? 279 : 40;
  const root = side ? 296 : 23;
  const midEdge = edgeAt(s, side, 1);
  line(g, root, 91, outer, 86, colors.shade);
  line(g, outer, 86, (midEdge + outer) * 0.52, 89, colors.shade);
  line(g, (midEdge + outer) * 0.52, 89, midEdge + (side ? 4 : -4), 90, colors.shade);
  line(g, outer, 85, midEdge + (side ? 4 : -4), 89, colors.veins);
  for (const y of [42, 61, 118, 137]) {
    const end = bladeSpan(s, side, y)[1], f = side ? -1 : 1;
    const x = outer + f * (y < 90 ? 22 : 15), bend = (x + end) / 2;
    line(g, x, 89, bend, (y + 90) * 0.5, colors.turn);
    line(g, bend, (y + 90) * 0.5, end - f * 5, y, colors.turn);
    line(g, bend, (y + 90) * 0.5, bend - f * 7, y + (y < 90 ? 1 : -1), colors.turn);
  }
  const glint = Math.sin(t * 0.7 + side);
  if (glint > 0.17) {
    const x = outer + (side ? -1 : 1) * (10 + glint * 5);
    rect(g, x, 69 + glint * 3, 2, 1, "#bbc191");
  }
}

function ant(g, x, y, f, t, team, clutch = false) {
  const ink = "#493429", chest = team ? "#ae754d" : "#c08752";
  ellipse(g, x, y + 2, 7, 4, "#526139");
  for (let leg = -1; leg <= 1; leg++) for (const side of [-1, 1]) {
    const phase = clutch ? 0 : Math.round(Math.sin(t * 11 + leg * 2 + side));
    line(g, x + leg * f, y, x + (leg * 2 + phase) * f, y + side * 5, ink);
    rect(g, x + (leg * 2 + phase - 1) * f, y + side * 5, 2, 1, "#715239");
  }
  disk(g, x - f * 5, y, 3, ink);
  disk(g, x - f * 5, y - 1, 2, "#87593f");
  rect(g, x - f * 3, y, 5, 2, ink);
  disk(g, x + f * 3, y, 2, chest);
  rect(g, x + f * 4, y, 1, 1, ink);
  for (const d of [-1, 1]) line(g, x + f * 4, y, x + f * (clutch ? 7 : 6), y + d * 2, "#926347");
}

function silk(g, s, t) {
  for (let i = 0; i < 3; i++) if (s.seams[i]) {
    const y = rows[i];
    for (let a = -4; a <= 4; a += 2) {
      line(g, center - 7, y + a - 1, center + 7, y + a + 1, "#b4ab70");
      rect(g, center - 4, y + a, 8, 1, s.pulses[i] > 0.15 ? "#f5e6ae" : "#ddd1a0");
    }
    rect(g, center - 1, y - 5, 3, 11, "#e4d7a8");
    if (s.pulses[i] > 0.1)
      rect(g, center - 6 - (0.6 - s.pulses[i]) * 14, y, 2, 1, "#fcf0ba");
  }
  if (s.ready < 0) return;
  const y = rows[s.ready], q = s.thread / stitchTime;
  const lx = edgeAt(s, 0, s.ready), rx = edgeAt(s, 1, s.ready);
  line(g, lx - 3, y, rx + 3, y, "#eadbb0");
  const x = lx - 9 + (rx - lx + 13) * q;
  for (let i = -2; i <= 2; i++)
    disk(g, x + i * 1.6, y + Math.sin(t * 9 + i) * 0.5, 2, i % 2 ? "#cbbd8c" : "#e6d7ab");
}

function draw(g, t, s) {
  forest(g, t);
  const built = s.seams.map((done, i) => done ? rows[i] : null).filter(v => v !== null);
  if (built.length) {
    const height = 13 + (built.at(-1) - built[0]) / 2;
    ellipse(g, center, (built[0] + built.at(-1)) / 2 + 5, 32, height, "#29352a");
  }
  leaf(g, t, s, 0);
  leaf(g, t, s, 1);
  const y0 = rows[s.left.row], y1 = rows[s.right.row];
  const x0 = edgeAt(s, 0, s.left.row), x1 = edgeAt(s, 1, s.right.row);
  for (const [i, y] of rows.entries()) {
    if (s.seams[i]) continue;
    rect(g, edgeAt(s, 0, i) - 5, y, 4, 2, i === s.left.row ? "#e5d892" : "#b2b87b");
    rect(g, edgeAt(s, 1, i) + 2, y, 4, 2, i === s.right.row ? "#e5d892" : "#a6af73");
  }
  ant(g, x0 - 8, y0, 1, t + 0.4, 0, s.left.pull > 0.5);
  ant(g, x1 + 8, y1, -1, t, 1, s.right.pull > 0.5);
  ant(g, x0 - 24 - 1.5 * Math.sin(t * 1.5), y0 + 5, 1, t + 0.2, 0, s.left.pull > 0.5);
  ant(g, x1 + 24 + 1.5 * Math.sin(t * 1.7), y1 + 5, -1, t + 0.5, 1, s.right.pull > 0.5);
  silk(g, s, t);
  const frame = "#344537";
  rect(g, 0, 0, W, 5, frame); rect(g, 0, H - 5, W, 5, frame);
  rect(g, 0, 0, 5, H, frame); rect(g, W - 5, 0, 5, H, frame);
  rect(g, 5, 5, W - 10, 1, "#697653");
  rect(g, 5, H - 6, W - 10, 1, "#4e6448");
}

export function drawFormicaTessitricePreview(ctx, t = 0) {
  const pull = 0.85 + Math.sin(t * 1.7) * 0.1;
  draw(ctx, t, {
    left: { row: 2, pull }, right: { row: 2, pull }, seams: [true, false, false],
    ready: 2, thread: (t * 0.35) % stitchTime, pulses: [0, 0, 0],
  });
}
