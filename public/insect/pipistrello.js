import { disk, line, rect } from "./art.js";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const center = 159;
const attic = [
  [15, 128, 88, 52], [88, 52, 159, 15], [159, 15, 232, 52],
  [232, 52, 305, 128], [15, 128, 15, 167], [305, 128, 305, 167],
  [15, 167, 305, 167], [63, 109, 257, 109], [85, 76, 85, 161],
  [238, 76, 238, 161], [82, 110, 108, 91], [234, 91, 257, 110],
  [114, 139, 114, 164], [114, 139, 150, 139], [150, 139, 150, 164],
  [18, 146, 44, 146], [50, 144, 65, 144], [262, 140, 296, 140],
];
const normal = (x, y) => {
  const size = Math.hypot(x, y);
  return size > 1e-8 ? { x: x / size, y: y / size } : { x: 1, y: 0 };
};

function roof(x) {
  const dx = Math.abs(x - center);
  return dx <= 70 ? 24 + dx * (37 / 70) : 61 + (dx - 70) * (76 / 74);
}

function pulse(state, power) {
  state.echoes.push({
    x: state.x, y: state.y, direction: { ...state.aim },
    age: 0, power, reach: 47 + power * 154,
    halfAngle: 0.72 - power * 0.4,
  });
  if (state.echoes.length > 5) state.echoes.shift();
}

export function createPipistrello() {
  const state = {
    x: 143, y: 89, vx: 0, vy: 0, facing: 1, aim: { x: 1, y: 0 },
    down: false, hold: 0, peak: 0, echoes: [],
  };
  return {
    state,
    step(dt, { x = 0, y = 0, aim, action = false, pressure = 0 } = {}) {
      dt = clamp(dt, 0, 0.05);
      x = clamp(x, -1, 1);
      y = clamp(y, -1, 1);
      if (aim && Math.hypot(aim.x, aim.y) > 0.18)
        state.aim = normal(aim.x, aim.y);
      for (const echo of state.echoes) echo.age += dt;
      state.echoes = state.echoes.filter((echo) => echo.age < 0.96);

      const pressed = action || pressure > 0.06;
      if (pressed) {
        state.hold += dt;
        state.peak = Math.max(state.peak, clamp(pressure, 0, 1));
      } else if (state.down) {
        const power = state.peak > 0.06 ? state.peak : clamp(0.13 + state.hold * 1.65, 0.13, 1);
        pulse(state, power);
        state.hold = state.peak = 0;
      }
      state.down = pressed;

      const length = Math.hypot(x, y);
      const blend = 1 - Math.exp(-10 * dt);
      const speed = 80 / Math.max(1, length);
      state.vx += (x * speed - state.vx) * blend;
      state.vy += (y * speed * 0.75 - state.vy) * blend;
      if (Math.abs(state.vx) > 4) state.facing = Math.sign(state.vx);
      state.x = clamp(state.x + state.vx * dt, 22, 297);
      state.y = clamp(state.y + state.vy * dt, roof(state.x), 158);
    },
    draw(ctx, t) {
      drawAttic(ctx, state, t);
    },
  };
}

function intensity(echo, x, y) {
  const dx = x - echo.x, dy = y - echo.y;
  const distance = Math.hypot(dx, dy);
  const front = Math.min(echo.reach, echo.age * (275 + echo.power * 125));
  const traceAge = echo.age - distance / (275 + echo.power * 125);
  if (distance > front + 1 || traceAge >= 0.49) return 0;
  if (distance > 4 && (dx * echo.direction.x + dy * echo.direction.y) < distance * Math.cos(echo.halfAngle)) return 0;
  return (1 - Math.max(0, traceAge) / 0.49) * (0.73 + echo.power * 0.27);
}

function drawEcho(ctx, echo) {
  const heading = Math.atan2(echo.direction.y, echo.direction.x);
  const travel = echo.age * (275 + echo.power * 125);
  const wave = Math.min(echo.reach, travel);
  const fade = clamp((travel - echo.reach) / 88, 0, 1);
  if (fade < 1) {
    const sample = Math.max(4, Math.ceil(wave * echo.halfAngle));
    for (let i = 0; i <= sample; i++) {
      if ((i + Math.floor(echo.age * 20)) % 5 > (fade > 0.38 ? 1 : 3)) continue;
      const a = heading + (i / sample * 2 - 1) * echo.halfAngle;
      const x = echo.x + Math.cos(a) * wave;
      const y = echo.y + Math.sin(a) * wave;
      if (x > 12 && x < 309 && y >= roof(x) - 6 && y < 169)
        rect(ctx, x, y, 1, 1, echo.power > 0.62 ? "#8883a0" : "#6b778a");
    }
  }
}

function brightAt(state, x, y) {
  return Math.max(0, ...state.echoes.map((echo) => intensity(echo, x, y)));
}

function litLine(ctx, state, x, y, endX, endY) {
  const length = Math.ceil(Math.hypot(endX - x, endY - y));
  for (let i = 0; i <= length; i++) {
    const px = x + (endX - x) * i / length;
    const py = y + (endY - y) * i / length;
    const light = brightAt(state, px, py);
    if (light > 0) rect(ctx, px, py, 1, 1, light > 0.64 ? "#a99cb3" : light > 0.27 ? "#77718c" : "#49465d");
  }
}

function drawBat(ctx, state, t) {
  const { x, y, facing } = state;
  const flap = Math.round(Math.sin(t * (14 + Math.hypot(state.vx, state.vy) * 0.18)) * 4);
  for (const side of [-1, 1]) {
    const edge = (u, v, a, b, ink) => line(ctx, x + u * side, y + v, x + a * side, y + b, ink);
    const slope = -5 + flap + (side !== facing ? 2 : 0);
    edge(2, 0, 7, slope, "#797086");
    edge(7, slope, 13, slope + 1, "#797086");
    edge(13, slope + 1, 10, 4, "#534d65");
    edge(10, 4, 7, 2, "#5e576f");
    edge(7, 2, 4, 5, "#635970");
    edge(4, 5, 1, 1, "#685f76");
    for (let i = 1; i < 9; i++)
      edge(i, Math.round(i / 7 * slope), i - 1, Math.min(3, i), i % 3 ? "#544d63" : "#655a73");
  }
  disk(ctx, x, y + 1, 3, "#a297aa");
  rect(ctx, x - 2, y - 4, 1, 3, "#b0a3b2");
  rect(ctx, x + 2, y - 4, 1, 3, "#b0a3b2");
  rect(ctx, x + facing, y - 1, 1, 1, "#dcd0ba");
}

function drawAttic(ctx, state, t) {
  rect(ctx, 0, 0, 320, 180, "#1c1c26");
  for (let x = 14; x < 305; x += 2) {
    const y = Math.floor(roof(x) - 8);
    rect(ctx, x, y, 2, 167 - y, "#252432");
  }
  for (let i = 0; i < 91; i++) {
    const x = 18 + (i * 73) % 281;
    const y = 25 + (i * 53) % 141;
    if (y <= roof(x)) continue;
    const light = brightAt(state, x, y);
    const motes = i % 3 === 0;
    rect(ctx, x, y, motes ? 1 : 3 + i % 6, 1,
      light > 0.48 ? "#8b8196" : light > 0.22 ? "#5d566f" : (motes ? "#323041" : "#2b2938"));
    const fine = motes && state.echoes.some((echo) =>
      echo.power < 0.55 && intensity(echo, x, y) > 0.34);
    if (fine) {
      rect(ctx, x + 1, y - 1, 1, 1, "#c2adb1");
      if (i % 6 === 0) rect(ctx, x - 2, y + 1, 1, 1, "#908595");
    }
  }
  for (const [x, y, u, v] of attic) {
    line(ctx, x, y + 1, u, v + 1, "#2d2a39");
    line(ctx, x, y + 2, u, v + 2, "#211f2b");
    litLine(ctx, state, x, y, u, v);
  }

  for (const echo of state.echoes) drawEcho(ctx, echo);
  drawBat(ctx, state, t);
  const { aim } = state;
  const ax = state.x + aim.x * 17, ay = state.y + aim.y * 17;
  const ink = state.down ? "#c2aebc" : "#7c7388";
  rect(ctx, ax, ay, 1, 1, ink);
  if (state.down) {
    const power = state.peak || clamp(0.13 + state.hold * 1.65, 0, 1);
    line(ctx, ax - aim.y * power * 5, ay + aim.x * power * 5,
      ax + aim.y * power * 5, ay - aim.x * power * 5, ink);
  }
  rect(ctx, 0, 0, 320, 4, "#302d3b");
  rect(ctx, 0, 176, 320, 4, "#272532");
  rect(ctx, 0, 0, 4, 180, "#2c2938");
  rect(ctx, 316, 0, 4, 180, "#2c2938");
}

export function drawPipistrelloPreview(ctx, t) {
  const angle = -0.5 + Math.sin(t * 0.69) * 0.7;
  const state = {
    x: 131 + Math.sin(t * 0.8) * 12, y: 100 + Math.sin(t * 1.6) * 7,
    vx: 20, vy: 0, facing: 1, aim: normal(Math.cos(angle), Math.sin(angle)),
    echoes: [], down: false,
  };
  pulse(state, 0.76);
  state.echoes[0].age = t % 1;
  drawAttic(ctx, state, t);
}
