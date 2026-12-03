import { disk, line, rect } from "./art.js";

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const floor = 164, speed = 37, reach = 7;
const blueprint = [
  { rootX: 35, rootY: 94, end: 175, tipY: 141, ink: "#789447" },
  { rootX: 286, rootY: 145, end: 180, tipY: 148, ink: "#728543" },
  { rootX: 286, rootY: 74, end: 180, tipY: 108, ink: "#91a553" },
  { rootX: 35, rootY: 43, end: 175, tipY: 74, ink: "#839e54" },
];
const cells = 10;
const frameFor = (leaf, x) => clamp((x - leaf.rootX) / (leaf.end - leaf.rootX), 0, 1);
const surface = (leaf, x) => leaf.rootY + (leaf.tip - leaf.rootY) * frameFor(leaf, x) ** 1.24;
const direction = (leaf) => Math.sign(leaf.end - leaf.rootX);
const leafGap = (a, b) => Math.hypot(a.end - b.end, surface(a, a.end) - surface(b, b.end));
const tipLevel = (leaf) => surface(leaf, leaf.end);

function getLeaves() {
  return blueprint.map((p, index) => ({ ...p, index, tip: p.tipY, v: 0, broken: false, fall: 0, down: 0, damage: Array(cells).fill(0), strength: 1 }));
}

export function createBruco() {
  const leaves = getLeaves(), start = leaves[0];
  const state = {
    x: 82, y: surface(start, 82), facing: 1, stride: 0, support: "leaf", leaf: 0,
    trunk: 0, vy: 0, bites: 0, jaw: 0, crumbs: [], leaves, connections: [],
  };
  let held = false;

  function bite() {
    const leaf = leaves[state.leaf];
    if (state.support !== "leaf" || !leaf || leaf.broken) return;
    const mouth = clamp(state.x + state.facing * 4, Math.min(leaf.rootX, leaf.end), Math.max(leaf.rootX, leaf.end));
    const i = Math.min(cells - 1, Math.floor(frameFor(leaf, mouth) * cells));
    if (leaf.damage[i] >= 0.98) return;
    leaf.damage[i] = Math.min(1, leaf.damage[i] + 0.26);
    state.bites++;
    state.jaw = .25;
    for (let j = 0; j < 5; j++) state.crumbs.push({
      x: mouth, y: surface(leaf, mouth) + 1, vx: (j - 2) * 9 + state.facing * 5,
      vy: -26 + j * 2, life: .35 + j * .056, ink: j % 2 ? leaf.ink : "#bac680",
    });
  }

  function drop() {
    state.support = "air";
    state.leaf = -1;
    state.vy = 0;
  }

  function flex(dt) {
    for (const leaf of leaves) {
      if (leaf.broken) {
        leaf.down += 128 * dt;
        leaf.fall += leaf.down * dt;
        continue;
      }
      let lift = 0, weakness = 0, blade = 0;
      for (let i = 0; i < cells; i++) {
        const f = (i + .5) / cells;
        const eaten = leaf.damage[i];
        lift += eaten * f ** 1.85;
        if (i < 3) weakness += eaten * [.92, .57, .24][i];
        blade += eaten * (1 - f) * .03;
      }
      leaf.strength = clamp(1 - weakness - blade, 0, 1);
      const load = state.support === "leaf" && state.leaf === leaf.index ? frameFor(leaf, state.x) : 0;
      if (leaf.strength < .18 || (leaf.strength < .47 && load > .77)) {
        leaf.broken = true;
        leaf.down = 4;
        if (state.support === "leaf" && state.leaf === leaf.index) drop();
        const cutY = surface(leaf, leaf.rootX + 9 * direction(leaf));
        for (let i = 0; i < 10; i++) state.crumbs.push({ x: leaf.rootX + 10 * direction(leaf), y: cutY,
          vx: (i - 4.5) * 8, vy: -18 + i * 2, life: .42 + i * .023, ink: "#b9ad79" });
        continue;
      }
      const sag = 7.1 * load ** 1.5 / Math.max(.29, leaf.strength);
      const weakened = (1 - leaf.strength) ** 1.55 * 27;
      const goal = clamp(leaf.tipY - 43 * lift + weakened + sag, 34, floor - 5);
      leaf.v += ((goal - leaf.tip) * 34 - leaf.v * (4 + leaf.strength * 2.8)) * dt;
      leaf.tip += leaf.v * dt;
    }
  }

  function step(dt, { x = 0, y = 0, action = false } = {}) {
    let todo = clamp(dt, 0, .1);
    if (!todo) return;
    if (Math.abs(x) > .14) state.facing = Math.sign(x);
    if (action && !held) bite();
    held = action;
    while (todo > 0) {
      const dt = Math.min(todo, 1 / 120);
      todo -= dt;
      const before = state.x, beforeY = state.y;
      const dx = clamp(x, -1, 1) * speed * dt, dy = clamp(y, -1, 1) * speed * dt;
      flex(dt);
      state.connections = [];
      for (const a of leaves)
        for (const b of leaves)
          if (a.index < b.index && direction(a) !== direction(b) && !a.broken && !b.broken && leafGap(a, b) <= reach)
            state.connections.push([a.index, b.index]);
      if (state.support === "leaf") {
        const a = leaves[state.leaf], dir = direction(a);
        if (Math.abs(y) > .2 && Math.abs(state.x - a.rootX) < 7) {
          state.support = "trunk";
          state.trunk = a.rootX;
          state.leaf = -1;
          state.x = a.rootX;
          state.y = a.rootY + dy;
        } else {
          const trial = state.x + dx;
          const linked = dx * dir > 0 && (a.end - trial) * dir < .8
            ? state.connections.find(([i, j]) => i === a.index || j === a.index) : undefined;
          if (linked) {
            const b = leaves[linked[0] === a.index ? linked[1] : linked[0]];
            state.leaf = b.index;
            state.x = b.end + dx;
            state.y = surface(b, state.x);
          } else {
            state.x = clamp(trial, Math.min(a.rootX, a.end), Math.max(a.rootX, a.end));
            state.y = surface(a, state.x);
          }
        }
      } else if (state.support === "trunk") {
        state.y = clamp(state.y + dy, state.trunk < 100 ? 40 : 70, floor);
        const dir = state.trunk < 100 ? 1 : -1;
        const next = leaves.find((l) => !l.broken && l.rootX === state.trunk && Math.abs(l.rootY - state.y) < 5);
        if (dx * dir > 0 && next) {
          state.support = "leaf";
          state.leaf = next.index;
          state.x = next.rootX + dx;
          state.y = surface(next, state.x);
        } else if (dx && state.y >= floor) state.support = "floor";
      } else if (state.support === "floor") {
        state.x = clamp(state.x + dx, 15, 305);
        if (y < -.25) {
          const next = [35, 286].find((site) => Math.abs(site - state.x) < 8);
          if (next !== undefined) {
            state.support = "trunk";
            state.trunk = next;
            state.x = next;
          }
        }
      } else {
        state.x = clamp(state.x + dx * .35, 15, 305);
        state.vy += 152 * dt;
        const nextY = state.y + state.vy * dt;
        let hit;
        for (const a of leaves) {
          if (a.broken || frameFor(a, state.x) === 0 || frameFor(a, state.x) === 1) continue;
          const sy = surface(a, state.x);
          if (sy >= state.y - 1 && sy <= nextY && (!hit || sy < hit.y)) hit = { leaf: a.index, y: sy };
        }
        if (hit) {
          state.support = "leaf"; state.leaf = hit.leaf; state.y = hit.y; state.vy = 0;
        } else if (nextY >= floor) {
          state.support = "floor"; state.y = floor; state.vy = 0;
        } else state.y = nextY;
      }
      state.jaw = Math.max(0, state.jaw - dt);
      state.stride += Math.hypot(state.x - before, state.y - beforeY) * .23;
      for (const c of state.crumbs) {
        c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 70 * dt; c.life -= dt;
      }
      state.crumbs = state.crumbs.filter((c) => c.life > 0);
    }
  }

  return { state, step, draw: (ctx, t = 0) => drawBruco(ctx, t, state) };
}

function drawBlade(g, leaf) {
  const dir = direction(leaf), gone = leaf.broken ? leaf.fall : 0;
  if (gone > 145) return;
  for (let x = Math.min(leaf.rootX, leaf.end); x <= Math.max(leaf.rootX, leaf.end); x++) {
    const f = frameFor(leaf, x), cell = Math.min(cells - 1, Math.floor(f * cells));
    const eaten = leaf.damage[cell];
    const tooth = (x % 5 + 2) % 5;
    const top = Math.round(surface(leaf, x) + gone * (0.25 + 0.85 * f));
    const intact = Math.max(2, Math.round(15 * Math.sin(Math.PI * f) + 2));
    const depth = Math.max(2, intact - Math.round(eaten * Math.min(intact - 1, 11) * (.65 + tooth * .09)));
    const damaged = eaten > 0;
    rect(g, x, top, 1, depth, leaf.ink);
    rect(g, x, top, 1, 1, leaf.strength < .47 && f < .28 ? "#cfb48a" : "#b4bd75");
    if (depth > 4) rect(g, x, top + depth - 2, 1, 2, damaged ? "#bbac69" : "#556e3b");
    if (depth > 7 && x % 4 !== 0) rect(g, x, top + 4, 1, 1, leaf.strength < .55 ? "#b2a46d" : "#9ba95b");
    if (damaged && depth <= 4 && x % 4 === 1) rect(g, x + dir, top + depth - 1, 1, 1, "#d0bd7d");
  }
  for (let i = 1; i < 9; i++) {
    if (leaf.damage[i] > .55) continue;
    const x = leaf.rootX + (leaf.end - leaf.rootX) * i / 10;
    line(g, x, surface(leaf, x) + 3 + gone * (.25 + .085 * i),
      x + 5 * dir, surface(leaf, x + 5 * dir) + (i > 6 ? 7 : 10) + gone * (.25 + .085 * i), "#78914a");
  }
}

function drawBruco(g, t, state) {
  rect(g, 0, 0, 320, 180, "#263929");
  for (let y = 8; y < 175; y += 14)
    rect(g, 6, y, 308, 14, y < 68 ? "#354936" : y < 125 ? "#304531" : "#293d2d");
  for (let i = 0; i < 14; i++) {
    const x = 17 + (i * 41) % 288, y = 20 + i * 13 % 133;
    const ink = i % 3 ? "#344c35" : "#415539";
    line(g, x - 8, y + 23, x + 7, y, ink);
    line(g, x, y + 12, x - 8, y + 6, ink);
    line(g, x + 2, y + 8, x + 8, y + 10, ink);
  }
  for (let i = 0; i < 33; i++) {
    const x = 12 + i * 73 % 289 + Math.sin(t * .38 + i) * 2;
    const y = 10 + i * 37 % 155;
    rect(g, x, y, 1 + i % 3, 1, i % 6 ? "#3d5439" : "#76815b");
  }
  rect(g, 5, floor, 310, 11, "#584c36");
  rect(g, 5, floor, 310, 1, "#899762");
  for (let i = 0; i < 61; i++) {
    const x = 7 + i * 5, y = floor + 2 + i % 8;
    rect(g, x, y, 2 + i % 3, 1, i % 3 ? "#716449" : "#9b8960");
  }
  for (const [x, y] of [[35, 39], [286, 68]]) {
    rect(g, x - 3, y, 6, floor - y, "#55683d");
    rect(g, x - 2, y + 1, 2, floor - y, "#809654");
    line(g, x, floor - 15, x + (x < 100 ? -12 : 14), floor, "#738a4c");
  }
  for (const leaf of state.leaves) drawBlade(g, leaf);
  for (const [a, b] of state.connections) {
    const left = state.leaves[a], right = state.leaves[b];
    line(g, left.end, tipLevel(left), right.end, tipLevel(right), "#bfae72");
  }
  for (const c of state.crumbs) rect(g, c.x, c.y, 1 + (c.vx > 8), 1, c.ink);

  for (let i = 5; i >= 0; i--) {
    const pulse = (Math.sin(state.stride - i * .7) + 1) * .5;
    const vertical = state.support === "trunk";
    const bx = state.x + (vertical ? -3 - pulse : state.facing * (4 - i * (2.35 + pulse / 3)));
    const lf = state.leaves[state.leaf];
    const floorY = lf ? surface(lf, bx) : state.y;
    const by = vertical ? state.y - 3 + i * 2.4 : floorY - 3 - (i ? pulse * 1.8 : 1);
    if (!vertical) line(g, bx - 1, by + 2, bx - 1, floorY - 1, "#47562b");
    else line(g, bx + 2, by, state.x, by, "#909458");
    disk(g, bx, by, i === 0 || i === 5 ? 2 : 3, "#314824");
    disk(g, bx, by - 1, 2, i % 2 ? "#87a341" : "#9dad4a");
    if (i > 0) rect(g, bx, by, 1, 1, "#c2c770");
    else {
      rect(g, bx + state.facing, by - 2, 1, 1, "#253728");
      line(g, bx + state.facing, by - 2, bx + state.facing * 3, by - (state.jaw > .12 ? 2 : 4), "#a5b46e");
    }
  }
  rect(g, 0, 0, 320, 5, "#273327"); rect(g, 0, 175, 320, 5, "#273327");
  rect(g, 0, 0, 5, 180, "#273327"); rect(g, 315, 0, 5, 180, "#273327");
  rect(g, 5, 5, 310, 1, "#67764c");
}

export function drawBrucoPreview(ctx, t = 0) {
  const room = createBruco();
  const leaf = room.state.leaves[0];
  leaf.damage[8] = .52;
  leaf.damage[9] = .26;
  leaf.tip = 113 + Math.sin(t * 1.2) * 5;
  room.state.x = 147 + Math.sin(t * 1.4) * 9;
  room.state.y = surface(leaf, room.state.x);
  room.state.stride = t * 5;
  room.draw(ctx, t);
}
