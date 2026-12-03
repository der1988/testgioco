import { disk, line, rect } from "./art.js";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const W = 320, H = 180, worldW = 564, worldH = 258;
const floor = 239;
const roofProfile = [
  [14, 130], [76, 64], [145, 22], [210, 57], [266, 106],
  [325, 102], [393, 45], [450, 62], [550, 143],
];
const mosquitoHomes = [
  [200, 101], [116, 145], [255, 153], [265, 211],
  [333, 160], [390, 107], [435, 175], [493, 207],
];
const attic = [
  ...roofProfile.slice(1).map(([x, y], i) => [...roofProfile[i], x, y]),
  [14, 130, 14, floor], [550, 143, 550, floor], [14, floor, 550, floor],
  [75, 79, 75, floor], [80, 84, 146, 44], [144, 43, 214, 91],
  [119, 111, 240, 111], [228, 78, 228, floor], [75, 185, 218, 185],
  [99, 215, 99, 232], [99, 215, 135, 215], [135, 215, 135, 232],
  [143, 206, 143, 232], [143, 206, 177, 206], [177, 206, 177, 232],
  [251, 124, 347, 124], [345, 90, 345, floor], [344, 132, 376, 113],
  [344, 138, 279, 144], [380, 65, 451, 82], [448, 79, 523, 147],
  [450, 76, 450, floor], [377, 154, 507, 154], [380, 202, 447, 202],
  [482, 222, 532, 222], [482, 222, 482, 237], [532, 222, 532, 237],
  [516, 192, 530, 192], [523, 192, 523, 218],
];

function normal(x, y) {
  const size = Math.hypot(x, y);
  return size > 1e-8 ? { x: x / size, y: y / size } : { x: 1, y: 0 };
}

function roof(x) {
  for (let i = 1; i < roofProfile.length; i++) {
    const [a, u] = roofProfile[i - 1], [b, v] = roofProfile[i];
    if (x <= b) return u + (v - u) * clamp((x - a) / (b - a), 0, 1);
  }
  return roofProfile.at(-1)[1];
}

function pulse(state, power) {
  state.echoes.push({
    x: state.x, y: state.y, direction: { ...state.aim },
    age: 0, power, reach: 51 + power * 154,
    halfAngle: 0.72 - power * 0.4,
    hit: new Set(),
  });
  if (state.echoes.length > 5) state.echoes.shift();
}

function createMosquito(id) {
  const [x, y] = mosquitoHomes[id];
  return { id, x, y, homeX: x, homeY: y, revealed: 0, respawn: 0, returnCount: 0 };
}

function updateMosquitoes(state, dt) {
  for (const insect of state.mosquitoes) {
    if (insect.respawn > 0) {
      insect.respawn = Math.max(0, insect.respawn - dt);
      if (insect.respawn > 0) continue;
      insect.returnCount++;
      const sign = insect.returnCount % 2 ? 1 : -1;
      insect.homeX = clamp(mosquitoHomes[insect.id][0] + sign * (9 + insect.id % 3 * 6), 35, 523);
      insect.homeY = clamp(mosquitoHomes[insect.id][1] + sign * 11, roof(insect.homeX) + 22, floor - 13);
    }

    insect.revealed = Math.max(0, insect.revealed - dt);
    const phase = state.t * (0.99 + insect.id % 3 * 0.22) + insect.id * 2.71 + insect.returnCount;
    insect.x = clamp(insect.homeX + Math.sin(phase) * (8 + insect.id % 3 * 5) +
      Math.sin(phase * 2.37) * 3, 24, 540);
    insect.y = clamp(insect.homeY + Math.cos(phase * 1.27) * 8 +
      Math.sin(phase * 3.28) * 2.8, roof(insect.x) + 10, floor - 8);
    for (const echo of state.echoes) {
      if (!echo.hit.has(insect.id) && intensity(echo, insect.x, insect.y, 0.13) > 0.05) {
        echo.hit.add(insect.id);
        insect.revealed = Math.max(insect.revealed, 2.2 + echo.power * 0.65);
      }
    }

    if (insect.revealed > 0 && Math.hypot(insect.x - state.x, insect.y - state.y) < 7.5) {
      state.catches.push({ x: insect.x, y: insect.y, age: 0 });
      insect.revealed = 0;
      insect.respawn = 1.8 + insect.id % 3 * 0.39;
    }
  }
}

export function createPipistrello() {
  const state = {
    x: 143, y: 89, vx: 0, vy: 0, facing: 1, aim: { x: 1, y: 0 },
    down: false, hold: 0, peak: 0, echoes: [],
    mosquitoes: mosquitoHomes.map((_, id) => createMosquito(id)), catches: [],
    camera: { x: 0, y: 0 }, t: 0,
  };
  return {
    state,
    step(dt, { x = 0, y = 0, aim, action = false, pressure = 0 } = {}) {
      dt = clamp(dt, 0, 0.05);
      x = clamp(x, -1, 1);
      y = clamp(y, -1, 1);
      state.t += dt;
      if (aim && Math.hypot(aim.x, aim.y) > 0.18)
        state.aim = normal(aim.x, aim.y);
      for (const echo of state.echoes) echo.age += dt;
      state.echoes = state.echoes.filter((echo) => echo.age < 0.96);
      for (const catchEffect of state.catches) catchEffect.age += dt;
      state.catches = state.catches.filter((e) => e.age < 0.46);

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
      const speed = 83 / Math.max(1, length);
      state.vx += (x * speed - state.vx) * blend;
      state.vy += (y * speed * 0.82 - state.vy) * blend;
      if (Math.abs(state.vx) > 4) state.facing = Math.sign(state.vx);
      state.x = clamp(state.x + state.vx * dt, 22, 542);
      state.y = clamp(state.y + state.vy * dt, roof(state.x) + 6, floor - 7);
      updateMosquitoes(state, dt);

      const follow = 1 - Math.exp(-4.2 * dt);
      const wantedX = clamp(state.x - W * 0.5, 0, worldW - W);
      const wantedY = clamp(state.y - H * 0.5, 0, worldH - H);
      state.camera.x += (wantedX - state.camera.x) * follow;
      state.camera.y += (wantedY - state.camera.y) * follow;
    },
    draw(ctx, t) {
      drawAttic(ctx, state, t);
    },
  };
}

function intensity(echo, x, y, linger = 0.49) {
  const dx = x - echo.x, dy = y - echo.y;
  const distance = Math.hypot(dx, dy);
  const velocity = 275 + echo.power * 125;
  const front = Math.min(echo.reach, echo.age * velocity);
  const traceAge = echo.age - distance / velocity;
  if (distance > front + 1 || traceAge >= linger) return 0;
  if (distance > 4 && (dx * echo.direction.x + dy * echo.direction.y) < distance * Math.cos(echo.halfAngle)) return 0;
  return (1 - Math.max(0, traceAge) / linger) * (0.73 + echo.power * 0.27);
}

function drawEcho(ctx, echo) {
  const heading = Math.atan2(echo.direction.y, echo.direction.x);
  const travel = echo.age * (275 + echo.power * 125);
  const wave = Math.min(echo.reach, travel);
  const fade = clamp((travel - echo.reach) / 88, 0, 1);
  if (fade >= 1) return;
  const sample = Math.max(4, Math.ceil(wave * echo.halfAngle));
  for (let i = 0; i <= sample; i++) {
    if ((i + Math.floor(echo.age * 20)) % 5 > (fade > 0.38 ? 1 : 3)) continue;
    const a = heading + (i / sample * 2 - 1) * echo.halfAngle;
    const x = echo.x + Math.cos(a) * wave;
    const y = echo.y + Math.sin(a) * wave;
    if (x > 14 && x < 550 && y >= roof(x) - 2 && y < floor)
      rect(ctx, x, y, 1, 1, echo.power > 0.62 ? "#8883a0" : "#6b778a");
  }
}

function brightAt(state, x, y) {
  let brightest = 0;
  for (const echo of state.echoes) brightest = Math.max(brightest, intensity(echo, x, y));
  return brightest;
}

function litLine(ctx, state, x, y, endX, endY) {
  if (!state.echoes.length) return;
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
  const flap = Math.round(Math.sin(t * (14 + Math.hypot(state.vx, state.vy) * 0.13)) * 2);
  for (const side of [-1, 1]) {
    const edge = (u, v, a, b, ink) => line(ctx, x + u * side, y + v, x + a * side, y + b, ink);
    const tip = -1 + flap + (side !== facing ? 1 : 0);
    edge(1, 0, 3, tip - 1, "#9a89a0");
    edge(3, tip - 1, 5, tip, "#9a89a0");
    edge(5, tip, 4, 2, "#68617b");
    edge(4, 2, 3, 1, "#81738c");
    edge(3, 1, 2, 2, "#796c86");
    edge(2, 2, 1, 1, "#625a73");
  }
  disk(ctx, x, y, 1, "#b8a4b9");
  rect(ctx, x - 1, y - 2, 1, 1, "#b8a4b9");
  rect(ctx, x + 1, y - 2, 1, 1, "#b8a4b9");
  rect(ctx, x + facing, y - 1, 1, 1, "#e1cdaa");
}

function drawMosquito(ctx, insect, t) {
  if (insect.revealed <= 0 || insect.respawn > 0) return;
  const { x, y } = insect;
  if (insect.revealed < 0.28 && Math.floor(t * 19) % 2) return;
  const wing = Math.floor(t * 27 + insect.id) % 2 ? 1 : -1;
  rect(ctx, x - 1, y + wing, 1, 1, "#ccaeab");
  rect(ctx, x + 1, y - wing, 1, 1, "#ccaeab");
  rect(ctx, x, y, 1, 1, "#e6c6a9");
  // A brief, fragile reflection separates the insect from timber reflections.
  if (insect.revealed > 1.48) {
    const r = 3 + Math.sin(t * 6 + insect.id) * 0.7;
    rect(ctx, x - r, y, 1, 1, "#9b7880");
    rect(ctx, x + r, y, 1, 1, "#9b7880");
  }
}

function drawCatch(ctx, { x, y, age }) {
  const r = 2 + age * 22;
  const ink = age < 0.17 ? "#eed6ac" : age < 0.32 ? "#bd9b9b" : "#69586f";
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + age * 2;
    rect(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.78, 1, 1, ink);
  }
}

function drawAttic(ctx, state, t) {
  const cx = Math.round(state.camera.x), cy = Math.round(state.camera.y);
  rect(ctx, 0, 0, W, H, "#1a1923");
  const view = {
    set fillStyle(value) { this.ink = value; },
    fillRect(x, y, w, h) {
      x -= cx; y -= cy;
      if (x >= W || y >= H || x + w <= 0 || y + h <= 0) return;
      rect(ctx, x, y, w, h, this.ink);
    },
  };
  for (let x = 14; x < 550; x += 2) {
    const y = Math.floor(roof(x));
    const ink = x < 229 ? "#252431" : x < 348 ? "#22212d" : "#24232f";
    rect(view, x, y, 2, floor - y, ink);
  }

  for (let i = 0; i < 181; i++) {
    const x = 18 + (i * 73) % 530;
    const y = 17 + (i * 53) % 220;
    if (x < cx - 10 || x > cx + W || y < cy || y >= cy + H || y <= roof(x)) continue;
    const light = brightAt(state, x, y);
    const motes = i % 3 === 0;
    rect(view, x, y, motes ? 1 : 3 + i % 6, 1,
      light > 0.48 ? "#8b8196" : light > 0.22 ? "#5d566f" : (motes ? "#323041" : "#2b2938"));
    if (motes && state.echoes.some((echo) => echo.power < 0.55 && intensity(echo, x, y) > 0.34)) {
      rect(view, x + 1, y - 1, 1, 1, "#c2adb1");
      if (i % 6 === 0) rect(view, x - 2, y + 1, 1, 1, "#908595");
    }
  }

  for (const [x, y, u, v] of attic) {
    if (Math.max(x, u) < cx || Math.min(x, u) > cx + W ||
        Math.max(y, v) < cy - 3 || Math.min(y, v) > cy + H) continue;
    line(view, x, y + 1, u, v + 1, "#302d3c");
    line(view, x, y + 2, u, v + 2, "#211f2b");
    litLine(view, state, x, y, u, v);
  }

  for (const echo of state.echoes) drawEcho(view, echo);
  for (const insect of state.mosquitoes) drawMosquito(view, insect, t);
  for (const effect of state.catches) drawCatch(view, effect);
  drawBat(view, state, t);
  const { aim } = state;
  const ax = state.x + aim.x * 12, ay = state.y + aim.y * 12;
  const ink = state.down ? "#c2aebc" : "#7c7388";
  rect(view, ax, ay, 1, 1, ink);
  if (state.down) {
    const power = state.peak || clamp(0.13 + state.hold * 1.65, 0, 1);
    line(view, ax - aim.y * power * 5, ay + aim.x * power * 5,
      ax + aim.y * power * 5, ay - aim.x * power * 5, ink);
  }
}

export function drawPipistrelloPreview(ctx, t) {
  const angle = -0.5 + Math.sin(t * 0.69) * 0.7;
  const state = {
    x: 131 + Math.sin(t * 0.8) * 12, y: 100 + Math.sin(t * 1.6) * 7,
    vx: 20, vy: 0, facing: 1, aim: normal(Math.cos(angle), Math.sin(angle)),
    echoes: [], down: false, camera: { x: 0, y: 0 }, catches: [],
    mosquitoes: [
      { id: 0, x: 176 + Math.sin(t * 1.1) * 6, y: 78 + Math.cos(t * 2.3) * 3, revealed: 1.9 },
    ],
  };
  pulse(state, 0.76);
  state.echoes[0].age = t % 1;
  drawAttic(ctx, state, t);
}
