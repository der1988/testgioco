import { disk, line, rect } from "./art.js";

const W = 320, H = 180, ceiling = 9;
const gravity = 238;
const terrain = [
  [8, 156], [45, 154], [74, 158], [105, 158], [116, 153],
  [126, 132], [137, 108], [153, 100], [180, 103],
  [192, 119], [207, 151], [230, 156], [262, 155], [312, 158],
];

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const faces = terrain.slice(1).map(([bx, by], i) => {
  const [ax, ay] = terrain[i];
  const length = Math.hypot(bx - ax, by - ay);
  const tx = (bx - ax) / length, ty = (by - ay) / length;
  return { ax, ay, bx, by, tx, ty, nx: ty, ny: -tx, length };
});

function sit(state, index, walk) {
  const face = faces[index];
  state.contact = index;
  state.stepAlong = walk;
  state.x = face.ax + face.tx * walk;
  state.y = face.ay + face.ty * walk;
  state.vx = state.vy = 0;
  state.angle = Math.atan2(face.ty, face.tx);
}

function crawl(state, dt, x) {
  const travel = x * 42 * dt * (1 - 0.53 * state.charge);
  state.stride += Math.abs(travel) * 0.36;
  let index = state.contact;
  let along = state.stepAlong + travel;
  while (along < 0 && index > 0) along += faces[--index].length;
  while (along > faces[index].length && index < faces.length - 1) along -= faces[index++].length;
  sit(state, index, clamp(along, 0, faces[index].length));
}

function hop(state, power, x) {
  const f = faces[state.contact];
  const bias = x * 0.33;
  const speed = 61 + power * 177;
  state.vx = (f.nx + f.tx * bias) * speed;
  state.vy = (f.ny + f.ty * bias) * speed;
  state.angle = Math.atan2(f.ty, f.tx);
  state.x += f.nx * 0.06;
  state.y += f.ny * 0.06;
  state.contact = null;
  state.spring = 0.19;
  state.launches.push({ x: state.x, y: state.y, tx: f.tx, ty: f.ty, age: 0, power });
  if (state.launches.length > 4) state.launches.shift();
}

function findFace(x, y, nx, ny) {
  let nearest = null;
  for (const [i, f] of faces.entries()) {
    const start = (x - f.ax) * f.nx + (y - f.ay) * f.ny;
    const end = (nx - f.ax) * f.nx + (ny - f.ay) * f.ny;
    if (start < -0.003 || end > 0 || end >= start - 1e-8) continue;
    const at = clamp(start / (start - end), 0, 1);
    const along = (x + (nx - x) * at - f.ax) * f.tx + (y + (ny - y) * at - f.ay) * f.ty;
    if (along < -0.005 || along > f.length + 0.005) continue;
    if (!nearest || at < nearest.at) nearest = { at, i, along: clamp(along, 0, f.length) };
  }
  return nearest;
}

function fly(state, dt, x) {
  state.vx += (x * 46 - state.vx * 0.48) * dt;
  state.vy += gravity * dt;
  let nx = state.x + state.vx * dt, ny = state.y + state.vy * dt;
  if (nx < 9 || nx > 311) {
    nx = clamp(nx, 9, 311);
    state.vx *= -0.21;
  }
  if (ny < ceiling) {
    ny = ceiling;
    state.vy = Math.abs(state.vy) * 0.2;
  }
  const impact = findFace(state.x, state.y, nx, ny);
  if (impact) {
    sit(state, impact.i, impact.along);
    return;
  }
  state.x = nx;
  state.y = ny;
  const swing = clamp(state.vy / 100, -1, 1) * 0.74 * state.facing;
  state.angle += (swing - state.angle) * (1 - Math.exp(-5 * dt));
}

export function createCollembolo() {
  const state = {
    x: 0, y: 0, vx: 0, vy: 0, angle: 0, contact: 0, stepAlong: 0,
    facing: 1, charge: 0, hold: 0, held: false, spring: 0,
    launches: [], stride: 0,
  };
  sit(state, 1, 15);
  return {
    state,
    step(dt, { x = 0, pressure = 0, action = false } = {}) {
      dt = clamp(dt, 0, 0.06);
      x = clamp(x, -1, 1);
      if (Math.abs(x) > 0.13) state.facing = Math.sign(x);
      else x = 0;
      const held = action || pressure > 0.06;
      if (held) {
        state.hold += dt;
        state.charge = Math.max(state.charge,
          pressure > 0.06 ? clamp(pressure, 0, 1) : clamp(0.13 + state.hold * 1.55, 0.13, 1));
      } else if (state.held) {
        if (state.contact !== null) hop(state, state.charge, x);
        state.charge = state.hold = 0;
      }
      state.held = held;
      state.spring = Math.max(0, state.spring - dt);
      for (const jump of state.launches) jump.age += dt;
      state.launches = state.launches.filter((jump) => jump.age < 0.62);
      const n = Math.max(1, Math.ceil(dt * 120));
      for (let i = 0; i < n; i++) {
        if (state.contact !== null) crawl(state, dt / n, x);
        else fly(state, dt / n, x);
      }
    },
    draw(ctx, t) {
      drawClod(ctx, state, t);
    },
  };
}

function groundY(x) {
  const face = faces.find((face) => x <= face.bx) ?? faces.at(-1);
  const t = clamp((x - face.ax) / (face.bx - face.ax), 0, 1);
  return face.ay + (face.by - face.ay) * t;
}

function oval(ctx, x, y, rx, ry, ink) {
  for (let dy = -ry; dy <= ry; dy++) {
    const span = Math.floor(rx * Math.sqrt(1 - (dy / ry) ** 2));
    rect(ctx, x - span, y + dy, 2 * span + 1, 1, ink);
  }
}

function dew(ctx, x, y, r, t) {
  const shadow = "#78996f", translucent = "#9db99a", highlight = "#dcdcb0";
  oval(ctx, x, y + 1, r + 1, Math.max(2, Math.floor(r * 0.64)), shadow);
  disk(ctx, x, y, r, translucent);
  oval(ctx, x + 1, y + 1, Math.max(2, r - 2), Math.max(1, r - 3), "#a5c3a3");
  const shine = Math.floor(t * 0.8 + x) % 4;
  line(ctx, x - r * 0.51, y - r * 0.52, x - r * 0.1, y - r * 0.72, highlight);
  rect(ctx, x + shine - 2, y + r * 0.34, Math.max(1, r - 4), 1, "#bacda6");
}

function blade(ctx, x, y, height, tilt, ink, light) {
  const kx = x + tilt * 0.4, ky = y - height * 0.52;
  line(ctx, x, y, kx, ky, ink);
  line(ctx, kx, ky, x + tilt, y - height, ink);
  if (height > 18) line(ctx, x + 1, y - 2, kx + 1, ky, light);
}

function drawSpringtail(ctx, state, t) {
  const { x, y, angle, facing, charge, stride, spring } = state;
  const cos = Math.cos(angle), sin = Math.sin(angle), lift = Math.round(charge * 2);
  const point = (u, v) => [x + cos * u * facing - sin * v, y + sin * u * facing + cos * v];
  const stroke = (u, v, a, b, ink) => line(ctx, ...point(u, v), ...point(a, b), ink);
  const ink = "#433d38", skin = "#99745f", sheen = "#c5a27e";
  for (const a of [-2, 0, 2]) {
    const shift = Math.sin(stride + a * 1.57) * 1.25;
    stroke(a, -2 + lift, a - 1 + shift, -0.7, "#615244");
  }
  stroke(-4, -2 + lift, 2, -2 + lift, ink);
  stroke(-3, -3 + lift, 1, -3 + lift, skin);
  stroke(-3, -4 + lift, 0, -4 + lift, sheen);
  rect(ctx, ...point(2, -3 + lift), 1, 1, skin);
  rect(ctx, ...point(3, -3 + lift), 1, 1, "#584341");
  const swish = Math.round(Math.sin(t * 5 + x * 0.12) * 0.9);
  stroke(3, -3 + lift, 5, -4 + swish + lift, "#645744");
  if (spring > 0 || charge > 0.2) {
    const kick = spring > 0 ? 2 : 1;
    stroke(-3, -1.5, -4 - kick, -0.4, charge > 0.58 ? "#dcc898" : "#b3946f");
    rect(ctx, ...point(-4 - kick, -1.4), 1, 1, "#cab98c");
  }
}

function drawClod(ctx, state, t) {
  rect(ctx, 0, 0, W, H, "#b8c194");
  for (const [start, height, ink] of [
    [24, 35, "#b0bd8e"], [59, 39, "#a8b789"], [98, 36, "#9fae80"], [134, 46, "#94a478"],
  ]) rect(ctx, 0, start, W, height, ink);
  for (let i = 0; i < 49; i++) {
    const x = 10 + i * 71 % 299, y = 12 + i * 43 % 126;
    const ink = y < 68 ? "#b9c196" : y < 105 ? "#aebb8c" : "#a8b586";
    rect(ctx, x, y, 4 + i % 11, 1, ink);
    if (i % 3 === 0) rect(ctx, x + 4, y - 1, 2 + i % 6, 1, ink);
  }

  for (let i = 0; i < 31; i++) {
    const x = 9 + i * 41 % 304, y = 150 + i % 5;
    const h = 21 + i * 11 % 82;
    const sway = Math.sin(t * 1.15 + i) * 4;
    blade(ctx, x, y, h, (i % 2 ? -1 : 1) * (9 + i % 13) + sway,
      i % 3 ? "#91a176" : "#9cae7d", "#a4b082");
  }
  for (const [x, y, r] of [[35, 136, 8], [48, 142, 5], [72, 143, 4], [240, 139, 6], [253, 144, 9], [266, 146, 4], [286, 143, 6]]) {
    dew(ctx, x, y + Math.sin(t * 1.24 + x) * 0.65, r, t);
  }
  for (const [x, y, h, lean] of [[14, 155, 34, 13], [23, 155, 39, 3], [27, 154, 26, -10], [291, 155, 29, -7], [297, 156, 42, -12], [303, 156, 47, 2]]) {
    blade(ctx, x, y, h, lean + Math.sin(t * 1.1 + x) * 2, "#81966b", "#9baa78");
  }

  for (let x = 8; x < 312; x++) {
    const y = Math.round(groundY(x));
    const rock = x >= 106 && x <= 208;
    const wet = x < 78 || x > 236;
    rect(ctx, x, y, 1, H - y, rock ? "#777c69" : wet ? "#817a57" : "#877b5c");
    rect(ctx, x, y, 1, 1, rock ? "#a0a388" : wet ? "#a0aa78" : "#a8a176");
    if (rock) {
      const stain = y + 13 + Math.round(4 * Math.cos(x * 0.14));
      rect(ctx, x, stain, 1, 6 + x % 4, "#6e7667");
      if (x % 11 < 8) rect(ctx, x, stain - 2, 1, 1, "#92957e");
      if (x >= 135 && x <= 186 && (x - 3) % 9 < 6)
        rect(ctx, x, y + 3 + x % 2, 1, 1, "#87996e");
    } else {
      const h = 2 + x % 4;
      if (x % 13 < 7) rect(ctx, x, y + 2, 1, h, wet ? "#8f945f" : "#8a8663");
      if (x % 5 === 0) rect(ctx, x, y + 8 + x % 7, 1, 2, "#706e54");
    }
  }

  for (let i = 0; i < 66; i++) {
    const x = 12 + i * 103 % 297, ground = Math.round(groundY(x));
    const yy = ground + 4 + i * 31 % Math.min(20, 167 - ground);
    const rock = x >= 109 && x <= 208;
    rect(ctx, x, yy, 1 + i % 4, 1, rock ? i % 3 ? "#828875" : "#a3a18a" : i % 3 ? "#948660" : "#a29670");
    if (rock && i % 13 === 2) line(ctx, x, yy, x + 3, yy - 3, "#6f7566");
  }

  for (const event of state.launches) {
    const extent = 2.5 + event.age * (8 + 10 * event.power);
    const c = event.age < 0.22 ? "#dfcda0" : "#b7ad80";
    rect(ctx, event.x - event.tx * extent, event.y - 1 - event.ty * extent, 1, 1, c);
    rect(ctx, event.x + event.tx * extent, event.y - 1 + event.ty * extent, 1, 1, c);
  }
  drawSpringtail(ctx, state, t);

  rect(ctx, 0, 0, W, 4, "#899b72");
  rect(ctx, 0, 176, W, 4, "#747758");
  rect(ctx, 0, 0, 4, H, "#899a71");
  rect(ctx, 316, 0, 4, H, "#899a71");
}

export function drawCollemboloPreview(ctx, t) {
  const phase = ((t % 2.4) + 2.4) % 2.4;
  const x = 151 - Math.sin(Math.PI * phase / 2.4) * 35;
  const y = groundY(x) - (phase < 0.62 ? 0 : Math.sin((phase - 0.62) / 1.78 * Math.PI) * 46);
  drawClod(ctx, {
    x, y, facing: -1, angle: 0, charge: phase < 0.62 ? phase / 0.62 : 0,
    stride: phase * 7, spring: phase > 0.62 && phase < 0.8 ? 0.8 - phase : 0,
    launches: [],
  }, t);
}
