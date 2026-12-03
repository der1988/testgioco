import { disk, line, rect } from "./art.js";

const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const minSpan = 10, maxSpan = 49;
const palette = {
  soil: "#795844", deep: "#614536", clay: "#91664f",
  shade: "#392e28", flesh: "#af665b", light: "#dd9e87",
  left: "#f5c99d", right: "#d1dba0",
};
const dirt = Array.from({ length: 154 }, (_, i) => ({
  x: 8 + (i * 73 + i * i * 3) % 303,
  y: 8 + (i * 37 + i * i * 2) % 163,
  size: i % 4 === 0 ? 3 : 1,
}));

const endpoint = (x, y) => ({ x, y });
function move(point, x, y, dt) {
  const magnitude = Math.max(1, Math.hypot(x, y));
  return {
    x: clamp(point.x + x / magnitude * 45 * dt, 12, 308),
    y: clamp(point.y + y / magnitude * 45 * dt, 12, 168),
  };
}

function restrain(s, left, right, leftActive, rightActive) {
  const dx = right.x - left.x, dy = right.y - left.y;
  const length = Math.hypot(dx, dy);
  const oldX = s.right.x - s.left.x, oldY = s.right.y - s.left.y;
  const [nx, ny] = length > 0.001 ? [dx / length, dy / length]
    : [oldX / Math.hypot(oldX, oldY), oldY / Math.hypot(oldX, oldY)];
  const excess = length - clamp(length, minSpan, maxSpan);
  const weight = leftActive && rightActive ? 0.5 : leftActive ? 1 : 0;
  left.x += nx * excess * weight; left.y += ny * excess * weight;
  right.x -= nx * excess * (1 - weight); right.y -= ny * excess * (1 - weight);
  if (leftActive && rightActive) {
    // At the glass, slide both endpoints by the same correction without crushing the body.
    const bx = Math.min(left.x, right.x), Bx = Math.max(left.x, right.x);
    const by = Math.min(left.y, right.y), By = Math.max(left.y, right.y);
    const mx = bx < 12 ? 12 - bx : Bx > 308 ? 308 - Bx : 0;
    const my = by < 12 ? 12 - by : By > 168 ? 168 - By : 0;
    left.x += mx; right.x += mx;
    left.y += my; right.y += my;
  } else {
    const moved = leftActive ? left : right;
    if (moved.x < 12 || moved.x > 308 || moved.y < 12 || moved.y > 168) return;
  }
  s.left = left;
  s.right = right;
}

export function createLombrico() {
  const state = {
    left: endpoint(138, 91), right: endpoint(168, 91),
    bend: 3, crawl: 0, printDelay: 0, trail: [],
  };
  return {
    state,
    step(dt, { x = 0, y = 0, aim } = {}) {
      dt = clamp(dt, 0, .05);
      const rx = aim?.x ?? 0, ry = aim?.y ?? 0;
      const left = Math.hypot(x, y) > .14, right = Math.hypot(rx, ry) > .14;
      const prevX = (state.left.x + state.right.x) / 2;
      const prevY = (state.left.y + state.right.y) / 2;
      if (left || right)
        restrain(state, move(state.left, left ? x : 0, left ? y : 0, dt),
          move(state.right, right ? rx : 0, right ? ry : 0, dt), left, right);
      const cx = (state.left.x + state.right.x) / 2;
      const cy = (state.left.y + state.right.y) / 2;
      const speed = Math.hypot(cx - prevX, cy - prevY);
      const span = Math.hypot(state.right.x - state.left.x, state.right.y - state.left.y);
      state.crawl += dt * (left || right ? 8 : 2);
      const bend = 1.5 + (maxSpan - span) * .19 + Math.sin(state.crawl) * (left || right ? 1.2 : .24);
      state.bend += (bend - state.bend) * Math.min(1, dt * 13);
      state.printDelay = Math.max(0, state.printDelay - dt);
      state.trail = state.trail.filter(p => (p.age += dt) < 5);
      if (speed > .24 && !state.printDelay) {
        state.trail.push({ x: prevX, y: prevY + 2, age: 0 });
        state.printDelay = .12;
      }
    },
    draw(ctx, t) { drawEarth(ctx, t, state); },
  };
}

function root(ctx, x, y, points) {
  for (const [px, py, width] of points) {
    line(ctx, x, y, px, py, "#49372d");
    for (let j = 1; j <= width; j++) line(ctx, x + j, y, px + j / 2, py, j === width ? "#be9871" : "#8e7258");
    x = px; y = py;
  }
}

function drawEarth(g, t, s) {
  rect(g, 0, 0, 320, 180, palette.soil);
  for (let x = 6; x < 317; x += 2) {
    const a = 38 + 9 * Math.sin(x / 34) + 3 * Math.cos(x / 14);
    const b = 126 + 10 * Math.cos(x / 46) + 5 * Math.sin(x / 23);
    rect(g, x, 6, 2, a, palette.deep);
    rect(g, x, a + 15, 2, 4, "#855f47");
    rect(g, x, b, 2, 174 - b, palette.clay);
  }
  for (const { x, y, size } of dirt)
    rect(g, x, y, size, 1, (x + y) % 3 ? "#805d49" : "#a78062");
  root(g, 51, 4, [[65, 24, 4], [59, 40, 4], [72, 59, 3], [68, 80, 2], [81, 93, 1]]);
  root(g, 63, 24, [[82, 35, 2], [95, 55, 1], [110, 63, 1]]);
  root(g, 249, 4, [[241, 29, 4], [246, 40, 3], [227, 62, 2], [224, 82, 1]]);
  root(g, 243, 28, [[261, 44, 2], [270, 69, 1], [285, 78, 1]]);
  for (const [x, y, r] of [[53,130,6],[114,152,8],[255,146,7],[274,105,4],[214,114,4]]) {
    disk(g,x+1,y+2,r,"#513a30"); disk(g,x,y,r,"#99877a");
    line(g,x-r+2,y-2,x+r-2,y-3,"#b49d89");
  }
  for (const p of s.trail) rect(g, p.x - 1, p.y, 3, 1, p.age < 2 ? "#664937" : "#72513f");
  const dx = s.right.x - s.left.x, dy = s.right.y - s.left.y;
  const span = Math.hypot(dx, dy);
  const joints = Array.from({ length: 15 }, (_, i) => {
    const a = i / 14;
    const bend = Math.sin(Math.PI * a) * (s.bend + Math.sin(2 * Math.PI * a - s.crawl) * 1.15);
    return [s.left.x + dx * a - dy / span * bend, s.left.y + dy * a + dx / span * bend];
  });
  const girth = span < 22 ? 4 : 3;
  for (const [x, y] of joints) disk(g, x, y + 1, girth + 1, palette.shade);
  for (const [i,[x, y]] of joints.entries()) {
    disk(g, x, y, girth, i === 4 || i === 5 ? "#c9836f" : palette.flesh);
    if (!(i % 2)) rect(g, x, y - 2, 1, 2, palette.light);
  }
  rect(g, s.left.x - 1, s.left.y - 1, 2, 2, palette.left);
  rect(g, s.right.x - 1, s.right.y - 1, 2, 2, palette.right);
  rect(g, 0, 0, 320, 4, palette.shade); rect(g, 0, 176, 320, 4, palette.shade);
  rect(g, 0, 0, 4, 180, palette.shade); rect(g, 316, 0, 4, 180, palette.shade);
}

export function drawLombricoPreview(ctx, t) {
  const { state } = createLombrico();
  state.left.x -= Math.sin(t * 2) * 5;
  state.right.x += Math.cos(t * 2) * 5;
  state.crawl = t * 5;
  state.bend = 4;
  drawEarth(ctx, t, state);
}
