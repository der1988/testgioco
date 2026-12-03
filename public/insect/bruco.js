import { disk, line, rect } from "./art.js";

const pivotX = 47, pivotY = 88;
const branch = { start: 220, y: 76, end: 302 };
const angles = [0.26, 0.168, 0.083, 0.01, -0.07];
const tipFor = (bites) => 245 - bites * 7;
const surface = (x, slope) => pivotY + (x - pivotX) * slope;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export function createBruco() {
  const state = {
    x: 87, y: surface(87, angles[0]), slope: angles[0], tip: tipFor(0), facing: 1,
    support: "leaf", bites: 0, stride: 0, crumbs: [], linked: false,
  };
  let held = false;
  function step(dt, { x = 0, action = false } = {}) {
    dt = clamp(dt, 0, 0.05);
    const press = action && !held;
    held = action;
    state.crumbs = state.crumbs.filter((c) => c.life > dt);
    for (const c of state.crumbs) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 70 * dt;
      c.life -= dt;
    }
    const before = state.x;
    const dx = clamp(x, -1, 1) * 32 * dt;
    if (Math.abs(x) > 0.15) state.facing = Math.sign(x);
    if (state.support === "leaf" && state.bites < angles.length - 1 &&
      press && state.tip - state.x <= 14) {
      const oldTip = state.tip;
      state.tip = tipFor(++state.bites);
      // The leading segment is carried back as the part under its mouth is eaten.
      state.x = Math.min(state.x, state.tip - 3);
      state.facing = 1;
      for (let i = 0; i < 7; i++) state.crumbs.push({
        x: oldTip - i, y: surface(oldTip - i, state.slope) + i % 4,
        vx: -1 + i * 2.8, vy: -22 + i * 3, life: 0.44 + i * 0.035,
      });
    }
    state.slope += (angles[state.bites] - state.slope) * (1 - Math.exp(-5.4 * dt));
    const gap = branch.start - state.tip;
    state.linked = gap >= 0 && gap <= 6 && Math.abs(surface(state.tip, state.slope) - branch.y) < 4.5;
    if (state.support === "leaf") {
      if (state.linked && dx > 0 && state.x + dx >= state.tip - 3) {
        state.support = "branch";
        state.x = branch.start + 2;
      } else {
        state.x = clamp(state.x + dx, pivotX + 5, state.tip - 3);
      }
    } else if (state.linked && dx < 0 && state.x + dx <= branch.start + 2) {
      state.support = "leaf";
      state.x = state.tip - 3;
    } else {
      state.x = clamp(state.x + dx, branch.start + 2, branch.end - 3);
    }
    state.y = state.support === "branch" ? branch.y : surface(state.x, state.slope);
    state.stride += Math.abs(state.x - before) * 0.23;
  }
  return { state, step, draw: (ctx, t = 0) => draw(ctx, t, state) };
}

function draw(g, t, s) {
  rect(g, 0, 0, 320, 180, "#263929");
  for (let y = 8; y < 175; y += 14)
    rect(g, 6, y, 308, 14, y < 68 ? "#354936" : y < 125 ? "#304531" : "#293d2d");
  for (let i = 0; i < 13; i++) {
    const x = 17 + (i * 41) % 288, y = 20 + i * 13 % 133;
    const ink = i % 3 ? "#344c35" : "#415539";
    line(g, x - 8, y + 23, x + 7, y, ink);
    line(g, x, y + 12, x - 8, y + 6, ink);
    line(g, x + 2, y + 8, x + 8, y + 10, ink);
  }
  for (let i = 0; i < 25; i++) {
    const x = 12 + i * 73 % 289 + Math.sin(t * 0.38 + i) * 2;
    const y = 10 + i * 37 % 155;
    rect(g, x, y, 1 + i % 3, 1, i % 6 ? "#3d5439" : "#76815b");
  }

  line(g, 309, 104, 267, 80, "#544736");
  line(g, 309, 105, 267, 82, "#7b6442");
  rect(g, branch.start, branch.y, branch.end - branch.start, 4, "#6e563c");
  rect(g, branch.start + 2, branch.y - 1, branch.end - branch.start - 4, 1, "#a38d5e");
  rect(g, branch.start, branch.y + 4, branch.end - branch.start, 2, "#493d30");
  line(g, 278, 75, 299, 64, "#776240");
  line(g, 279, 74, 287, 73, "#a38d5e");
  for (let i = 0; i < 12; i++)
    rect(g, branch.start + 3 + i * 6, branch.y + 1 + i % 3, 2 + i % 3, 1, "#8d7551");

  line(g, 13, 146, pivotX, pivotY + 1, "#5c6740");
  line(g, 15, 145, pivotX, pivotY, "#8f9456");
  line(g, 18, 139, 34, 154, "#596d40");
  const width = s.tip - pivotX;
  for (let x = pivotX; x <= s.tip; x++) {
    const f = (x - pivotX) / width;
    const top = Math.round(surface(x, s.slope));
    const depth = Math.max(1, Math.round(17 * Math.sin(Math.PI * f) + (s.bites ? 2 * f : 0)));
    rect(g, x, top, 1, depth, "#668d48");
    if (depth > 4) rect(g, x, top + depth - 3, 1, 3, "#4c6b38");
    rect(g, x, top, 1, 1, "#a1b66b");
    if (depth > 6 && x % 4 !== 0) rect(g, x, top + 4 + Math.round(f * 2), 1, 1, "#809a50");
  }
  for (let i = 1; i < 9; i++) {
    const x = pivotX + i * width / 10;
    line(g, x, surface(x, s.slope) + 5, x + 9, surface(x + 9, s.slope) + 10, "#77974c");
  }
  if (s.bites) rect(g, s.tip - 1, surface(s.tip, s.slope) + 1, 2, 1, "#d0cb82");

  for (const c of s.crumbs) rect(g, c.x, c.y, 1 + (c.vx > 8), 1, c.vx > 8 ? "#a5b468" : "#80994a");
  for (let i = 5; i >= 0; i--) {
    const pulse = (Math.sin(s.stride - i * 0.7) + 1) * 0.5;
    const x = s.x + s.facing * (5 - i * (2.35 + pulse / 3));
    const floor = s.support === "branch" ? branch.y : surface(Math.min(x, s.tip), s.slope);
    const y = floor - 3 - (i ? pulse * 1.8 : 1);
    line(g, x - 1, y + 2, x - 1, floor - 1, "#47562b");
    disk(g, x, y, i === 0 || i === 5 ? 2 : 3, "#314824");
    disk(g, x, y - 1, 2, i % 2 ? "#87a341" : "#9dad4a");
    if (i > 0) rect(g, x, y, 1, 1, "#c2c770");
    else {
      rect(g, x + s.facing, y - 2, 1, 1, "#253728");
      line(g, x + s.facing, y - 2, x + s.facing * 3, y - 4, "#8e9b55");
    }
  }
  rect(g, 0, 0, 320, 5, "#273327"); rect(g, 0, 175, 320, 5, "#273327");
  rect(g, 0, 0, 5, 180, "#273327"); rect(g, 315, 0, 5, 180, "#273327");
  rect(g, 5, 5, 310, 1, "#67764c");
}

export function drawBrucoPreview(ctx, t) {
  const slope = 0.083 + Math.sin(t * 1.2) * 0.024;
  draw(ctx, t, { x: 217 + Math.sin(t * 1.4) * 5, slope, tip: tipFor(2),
    bites: 2, facing: 1, stride: t * 5, support: "leaf", crumbs: [] });
}
