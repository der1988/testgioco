import { disk, line, rect } from "./art.js";

const surface = [[6, 149], [64, 149], [93, 132], [127, 125], [146, 127], [202, 157], [227, 155], [252, 143], [282, 151], [314, 151]];
const minX = 15, maxX = 305;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function terrain(x) {
  let i = 1;
  while (i < surface.length - 1 && x > surface[i][0]) i++;
  const [a, u] = surface[i - 1], [b, v] = surface[i];
  const slope = (v - u) / (b - a);
  return { y: u + (x - a) * slope, slope };
}

export function createOnisco() {
  const x = 119;
  const state = { x, y: terrain(x).y, vx: 0, facing: 1, curled: false, stride: 0, roll: 0 };

  function step(dt, { x: input = 0, action = false } = {}) {
    const direction = clamp(input, -1, 1);
    // Small integration slices keep the slope transition similar at different frame rates.
    let remaining = clamp(dt, 0, 0.1);
    if (!remaining) return;
    if (action && !state.curled && Math.abs(state.vx) < 14 && direction)
      state.vx += direction * 13;
    state.curled = Boolean(action);
    while (remaining > 0) {
      const h = Math.min(1 / 120, remaining);
      remaining -= h;
      const { slope } = terrain(state.x);
      if (state.curled) {
        const gravity = 162 * slope / (1 + slope * slope);
        // A tucked animal coasts; left/right shifts weight rather than setting speed.
        const nudge = direction * (Math.abs(state.vx) < 20 ? 40 : 14);
        state.vx = clamp((state.vx + (gravity + nudge) * h) * Math.exp(-0.88 * h), -96, 96);
      } else {
        const speed = 37 * (1 - 0.65 * Math.max(0, -slope * Math.sign(direction)));
        state.vx += (direction * speed - state.vx) * (1 - Math.exp(-14 * h));
      }
      const dx = state.vx * h;
      const oldX = state.x;
      state.x = clamp(oldX + dx, minX, maxX);
      if (state.x !== oldX + dx) state.vx = 0;
      const dy = terrain(state.x).y - state.y;
      const distance = Math.sign(dx) * Math.hypot(state.x - oldX, dy);
      state.y += dy;
      if (Math.abs(state.vx) > 2) state.facing = Math.sign(state.vx);
      if (state.curled) state.roll += distance / 6;
      else state.stride += Math.abs(distance) * 0.65;
    }
  }

  return { state, step, draw: (ctx, t = 0) => drawOnisco(ctx, state, t) };
}

const palette = {
  sky: "#96846e", shade: "#776758", earth: "#4e3e32", dirt: "#695141", soil: "#3d332b",
  bark: "#634936", grain: "#8f6c4a", rim: "#b77953", tile: "#97603f",
  moss: "#777b49", leaf: "#8e9358", dark: "#3d3836", shell: "#80776c", glint: "#aaa094",
};

function drawOnisco(g, state, t) {
  const p = palette;
  rect(g, 0, 0, 320, 180, p.sky);
  rect(g, 5, 107, 310, 63, "#8b775e");
  // Fallen terracotta shelter, with an open, shaded underside.
  for (let x = 24; x < 198; x++) {
    const arch = Math.round(30 * ((x - 110) / 88) ** 2);
    rect(g, x, 38 + arch, 1, terrain(x).y - 38 - arch, p.shade);
    rect(g, x, 38 + arch, 1, 11, p.tile);
    rect(g, x, 38 + arch, 1, 2, p.rim);
    rect(g, x, 48 + arch, 1, 2, "#655043");
  }
  for (let x = 32; x <= 187; x += 16) {
    const y = 41 + Math.round(30 * ((x - 110) / 88) ** 2);
    line(g, x, y, x + 7, y, "#ab6d47");
  }
  rect(g, 20, 66, 12, 72, p.tile);
  rect(g, 22, 68, 3, 69, p.rim);
  rect(g, 190, 62, 10, 29, p.tile);
  rect(g, 196, 63, 3, 26, p.rim);
  rect(g, 189, 87, 12, 4, "#6f4a35");

  for (let x = 5; x < 315; x++) {
    const y = Math.round(terrain(x).y);
    rect(g, x, y, 1, 174 - y, p.earth);
    const bark = x >= 66 && x < 201;
    rect(g, x, y, 1, 1, bark ? p.grain : p.dirt);
    if (bark) {
      rect(g, x, y + 1, 1, 6 + x % 4, p.bark);
      if (x % 8 < 6) rect(g, x, y + 4 + x % 3, 1, 1, p.grain);
    }
  }
  for (let i = 0; i < 62; i++) {
    const x = 8 + (i * 43) % 303;
    const top = Math.round(terrain(x).y);
    rect(g, x, top + 8 + (i * 31) % Math.max(1, 162 - top), 2 + i % 4, 1, i % 3 ? p.dirt : p.soil);
  }
  for (const patch of [48, 77, 97, 171, 209, 233, 254, 273, 292]) {
    const y = terrain(patch).y;
    rect(g, patch - 4, y - 2, 8, 2, p.moss);
    for (let j = -3; j < 5; j += 3) {
      const x = patch + j;
      line(g, x, terrain(x).y - 1, x + Math.sin(t * 0.9 + x) * 2, terrain(x).y - 3 - (patch + j) % 3, p.leaf);
    }
  }
  for (const x of [37, 214, 242, 285]) {
    const y = terrain(x).y;
    rect(g, x - 3, y - 2, 7, 2, "#645c50");
    rect(g, x - 2, y - 3, 4, 1, "#a19379");
  }
  for (const x of [227, 299]) {
    const y = terrain(x).y;
    line(g, x, y, x - 4, y - 10, p.moss);
    rect(g, x - 7, y - 10, 5, 2, p.leaf);
    rect(g, x - 4, y - 7, 5, 1, p.leaf);
  }

  const x = Math.round(state.x), ground = Math.round(state.y);
  if (state.curled) {
    const y = ground - 6;
    disk(g, x, y, 6, p.dark);
    disk(g, x, y, 5, p.shell);
    for (let i = 0; i < 5; i++) {
      const a = state.roll + i * (2 * Math.PI / 5);
      const c = Math.cos(a), s = Math.sin(a);
      line(g, x + c * 3, y + s * 3, x + c * 5, y + s * 5, i === 1 ? p.glint : p.dark);
    }
    rect(g, x - 2, y - 4, 3, 1, p.glint);
  } else {
    const f = state.facing;
    const head = x + 7 * f;
    for (let i = 0; i < 7; i++) {
      const a = x + (i - 3) * 2 * f;
      const foot = a + Math.round(Math.sin(state.stride + i * 0.85) * 2);
      line(g, a, terrain(a).y - 5, foot, terrain(foot).y - 1, p.dark);
    }
    for (let j = 0; j < 7; j++) {
      const a = x + (j - 3) * 2 * f;
      const y = Math.round(terrain(a).y);
      const rise = [5, 7, 8, 8, 8, 7, 6][j];
      rect(g, a - 1, y - rise, 3, rise - 2, p.dark);
      rect(g, a - 1, y - rise + 1, 2, rise - 4, p.shell);
      rect(g, a - 1, y - rise + 1, 2, 1, p.glint);
    }
    const hy = Math.round(terrain(head).y) - 5;
    rect(g, head, hy, 2, 2, p.dark);
    const feeler = Math.sin(t * 3) > 0 ? 1 : 0;
    line(g, head + f, hy, head + 4 * f, hy - 2 - feeler, p.dark);
    line(g, head + f, hy + 1, head + 4 * f, hy, p.dark);
  }
  rect(g, 0, 0, 320, 5, p.soil);
  rect(g, 0, 175, 320, 5, p.soil);
  rect(g, 0, 0, 5, 180, p.soil);
  rect(g, 315, 0, 5, 180, p.soil);
  for (const cornerX of [2, 316])
    for (const cornerY of [2, 176]) rect(g, cornerX, cornerY, 2, 2, p.grain);
}

export function drawOniscoPreview(ctx, t = 0) {
  const x = 104 + Math.sin(t * 0.9) * 32;
  drawOnisco(ctx, {
    x, y: terrain(x).y, facing: Math.cos(t * 0.9) >= 0 ? 1 : -1,
    curled: Math.sin(t * 0.9) > 0.57, stride: t * 9, roll: x / 6,
  }, t);
}
