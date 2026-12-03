import { disk, line, rect } from "./art.js";

const COLS = 26, ROWS = 13, TILE = 11, LEFT = 17, TOP = 19, LIMIT = 5;
const homes = [[3, 6], [22, 6]];
const dirs = [[1, 0], [0, -1], [0, 1], [-1, 0]];
const key = (x, y) => y * COLS + x;
const inside = (x, y) => x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1;
const snapDirection = (x, y) => Math.abs(x) >= Math.abs(y) ? [Math.sign(x) || 1, 0] : [0, Math.sign(y)];
const pixel = (x, y) => [LEFT + x * TILE + 5, TOP + y * TILE + 5];
function geology() {
  const tiles = Array(COLS * ROWS).fill(true);
  const hollow = (x, y) => tiles[key(x, y)] = false;
  for (let x = 3; x <= 22; x++) {
    hollow(x, 6);
    if (x >= 5 && x <= 20) { hollow(x, 3); hollow(x, 9); }
  }
  for (let y = 3; y <= 9; y++) { hollow(5, y); hollow(20, y); }
  for (const [x, y] of homes) for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) hollow(x + dx, y + dy);
  for (const [x, y] of [[5, 2], [6, 2], [5, 1], [20, 10], [21, 10], [21, 11], [10, 4], [16, 8]])
    hollow(x, y);
  tiles[key(12, 6)] = true;
  return tiles;
}

function route(tiles, x, y, finish) {
  const start = key(x, y), goal = key(...finish);
  const queue = [start];
  const parent = new Int16Array(tiles.length).fill(-1);
  parent[start] = start;
  for (let i = 0; i < queue.length; i++) {
    const next = queue[i], cx = next % COLS, cy = Math.floor(next / COLS);
    if (next === goal) {
      const path = [];
      let at = goal;
      while (at !== start) {
        path.push([at % COLS, Math.floor(at / COLS)]);
        at = parent[at];
      }
      return path.reverse();
    }
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy, id = key(nx, ny);
      if (!inside(nx, ny) || tiles[id] || parent[id] !== -1) continue;
      parent[id] = next;
      queue.push(id);
    }
  }
  return [];
}

export function createTermite() {
  const tiles = geology();
  const makeWorker = (x, y, dest, delay) => ({
    x, y, px: x, py: y, dest, delay, facing: [dest ? 1 : -1, 0], path: [],
  });
  const state = {
    x: 11, y: 6, px: 11, py: 6, dirt: 0, facing: [1, 0], target: [12, 6], tiles,
    workers: [makeWorker(8, 6, 1, 0.13), makeWorker(16, 6, 0, 0.21),
      makeWorker(5, 8, 1, 0.33), makeWorker(20, 4, 0, 0.48)],
    dust: [],
  };
  let moveTimer = 0, lastDig = false, lastFill = false;
  const clear = (x, y) => inside(x, y) && !tiles[key(x, y)];
  function step(dt, { x = 0, y = 0, action = false, pressure = 0, secondary = 0, aim } = {}) {
    dt = Math.max(0, Math.min(0.05, dt));
    const dig = action || pressure > 0.2, fill = secondary > 0.2;
    const active = Math.hypot(x, y) > 0.22, aiming = aim && Math.hypot(aim.x, aim.y) > 0.22;
    const forward = active ? snapDirection(x, y) : state.facing;
    state.px += (state.x - state.px) * (1 - Math.exp(-26 * dt));
    state.py += (state.y - state.py) * (1 - Math.exp(-26 * dt));
    moveTimer = Math.max(0, moveTimer - dt);
    if (active) {
      state.facing = forward;
      if (!moveTimer) {
        const xx = state.x + forward[0], yy = state.y + forward[1];
        if (clear(xx, yy)) { state.x = xx; state.y = yy; }
        moveTimer = 0.112;
      }
    }
    const [dx, dy] = aiming ? snapDirection(aim.x, aim.y) : state.facing;
    const tx = state.x + dx, ty = state.y + dy, id = key(tx, ty);
    state.target = [tx, ty];
    if (inside(tx, ty)) {
      const occupied = state.workers.some((w) => (w.x === tx && w.y === ty) ||
        (Math.abs(w.px - tx) + Math.abs(w.py - ty) < 0.58));
      const protectedNest = homes.some(([hx, hy]) => hx === tx && hy === ty);
      if (dig && !lastDig && tiles[id] && state.dirt < LIMIT) {
        tiles[id] = false;
        state.dirt++;
        state.dust.push({ x: tx, y: ty, remaining: 0.32 });
      } else if (fill && !lastFill && !tiles[id] && state.dirt && !occupied && !protectedNest) {
        tiles[id] = true;
        state.dirt--;
        state.dust.push({ x: tx, y: ty, remaining: 0.32 });
      }
    }
    lastDig = dig; lastFill = fill;
    for (const w of state.workers) {
      w.px += (w.x - w.px) * (1 - Math.exp(-18 * dt));
      w.py += (w.y - w.py) * (1 - Math.exp(-18 * dt));
      w.delay -= dt;
      if (w.delay > 0) continue;
      const goal = homes[w.dest];
      if (w.x === goal[0] && w.y === goal[1]) {
        w.dest ^= 1;
        w.delay = 0.38;
        continue;
      }
      w.path = route(tiles, w.x, w.y, goal);
      if (w.path.length) {
        const [nx, ny] = w.path[0];
        w.facing = [nx - w.x, ny - w.y];
        [w.x, w.y] = [nx, ny];
      }
      w.delay = 0.185;
    }
    for (const d of state.dust) d.remaining -= dt;
    state.dust = state.dust.filter((d) => d.remaining > 0);
  }
  return { state, step, draw: (ctx, t = 0) => draw(ctx, t, state) };
}

function insect(g, actor, t, own) {
  const [x, y] = pixel(actor.px, actor.py);
  const [dx, dy] = actor.facing;
  const vx = -dy, vy = dx;
  for (let i = -1; i <= 1; i++) {
    const phase = Math.round(Math.sin(t * (own ? 20 : 16) + i * 1.8));
    for (const side of [-1, 1])
      line(g, x + dx * i, y + dy * i, x + dx * (i * 2 + phase) + vx * side * 4,
        y + dy * (i * 2 + phase) + vy * side * 4, own ? "#e1c08e" : "#c0996d");
  }
  disk(g, x - dx * 3, y - dy * 3, 3, own ? "#dac298" : "#c19d76");
  disk(g, x + dx * 2, y + dy * 2, 2, own ? "#e7d2ab" : "#bd925e");
  for (const side of [-1, 1])
    rect(g, x + dx * 5 + vx * side, y + dy * 5 + vy * side, 1, 1, own ? "#eedab0" : "#9e774f");
  if (own && actor.dirt)
    rect(g, x + dx * 5, y + dy * 5, 2, 2, "#c28254");
}

function draw(g, t, s, preview = false) {
  rect(g, 0, 0, 320, 180, "#332721");
  rect(g, 9, 10, 302, 161, "#765039");
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const dx = LEFT + x * TILE, dy = TOP + y * TILE, i = key(x, y);
    const solid = s.tiles[i], hue = (i * 37 + x * 9) % 17;
    rect(g, dx, dy, TILE, TILE, solid ? (hue < 7 ? "#765039" : hue < 15 ? "#7e553c" : "#815c43") : "#352d27");
    if (solid) {
      rect(g, dx + 1 + hue % 5, dy + 3 + hue % 5, 2, 1, hue % 2 ? "#946747" : "#684934");
      rect(g, dx + 6, dy + 7, 1 + hue % 3, 1, "#926347");
    } else {
      if (s.tiles[key(x, y - 1)]) rect(g, dx, dy, TILE, 2, "#4e392b");
      if (s.tiles[key(x, y + 1)]) rect(g, dx, dy + TILE - 1, TILE, 1, "#9d704d");
      if (s.tiles[key(x - 1, y)]) rect(g, dx, dy, 1, TILE, "#573f31");
      rect(g, dx + hue % 8 + 1, dy + 7, 2, 1, "#44372b");
    }
  }
  line(g, 52, 18, 83, 35, "#947459"); line(g, 83, 35, 122, 34, "#947459");
  line(g, 81, 34, 102, 27, "#8c6950"); line(g, 280, 161, 297, 139, "#927358");
  line(g, 282, 157, 265, 150, "#86674e");
  for (const [hx, hy] of homes) {
    const [x, y] = pixel(hx, hy);
    for (let i = 0; i < 6; i++)
      rect(g, x - 5 + (i * 7) % 14, y - 9 + (i * 3) % 6, 2, 2, "#ad8861");
  }
  if (!preview) {
    const [tx, ty] = s.target, [xx, yy] = pixel(tx, ty);
    const ink = s.tiles[key(tx, ty)] ? "#f2cd88" : "#c5ab82";
    if (inside(tx, ty)) for (const dx of [-5, 5]) for (const dy of [-5, 5]) {
      rect(g, xx + dx - (dx > 0 ? 2 : 0), yy + dy, 3, 1, ink);
      rect(g, xx + dx, yy + dy - (dy > 0 ? 2 : 0), 1, 3, ink);
    }
  }
  for (const w of s.workers) insect(g, w, t, false);
  insect(g, s, t, true);
  for (const d of s.dust) {
    const [x, y] = pixel(d.x, d.y);
    for (let i = 0; i < 9; i++) {
      const r = (0.32 - d.remaining) * (23 + i % 4 * 3), q = i * 2.4;
      rect(g, x + r * Math.cos(q), y + r * Math.sin(q), 1 + i % 2, 1, "#c78f61");
    }
  }
  if (!preview) for (let i = 0; i < LIMIT; i++)
    rect(g, 17 + i * 7, 167, 4, 2, i < s.dirt ? "#e2ae74" : "#583e30");
  rect(g, 0, 0, 320, 5, "#4a3528"); rect(g, 0, 175, 320, 5, "#4a3528");
  rect(g, 0, 0, 5, 180, "#4a3528"); rect(g, 315, 0, 5, 180, "#4a3528");
  rect(g, 5, 5, 310, 1, "#75593f");
}

const previewTiles = geology();
previewTiles[key(12, 6)] = false;
export function drawTermitePreview(ctx, t) {
  const pos = (px, py, facing = [1, 0]) => ({ px, py, facing });
  draw(ctx, t, {
    ...pos(11, 6), workers: [pos(7 + t % 9, 6), pos(19 - t % 11, 6, [-1, 0]),
      pos(10 + t % 6, 3)], dirt: 1, tiles: previewTiles, dust: [],
  }, true);
}
