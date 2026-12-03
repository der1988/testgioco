import { disk, line, rect } from "./art.js";

const W = 320, H = 180, floor = 157;
const roofPoints = [[11, 64], [76, 24], [155, 12], [235, 27], [309, 65]];
const shelf = { x: 219, y: 121, w: 57, h: 5 };
const rafters = [
  ...roofPoints.slice(1).map(([x, y], i) => [...roofPoints[i], x, y]),
  [11, 64, 11, floor], [309, 65, 309, floor], [11, floor, 309, floor],
  [48, 47, 48, floor], [85, 32, 132, 62], [156, 17, 156, 84],
  [156, 50, 201, 27], [45, 93, 137, 93], [239, 34, 239, 117],
  [84, 134, 84, 154], [84, 134, 122, 134], [122, 134, 122, 154],
  [259, 133, 282, 133], [259, 133, 259, 154], [282, 133, 282, 154],
];
const limit = (v, min, max) => Math.min(max, Math.max(min, v));

function roof(x) {
  for (let i = 1; i < roofPoints.length; i++) {
    const [a, u] = roofPoints[i - 1], [b, v] = roofPoints[i];
    if (x <= b) return u + (v - u) * limit((x - a) / (b - a), 0, 1);
  }
  return roofPoints.at(-1)[1];
}

function unit(x, y) {
  const size = Math.hypot(x, y);
  return size > 1e-8 ? { x: x / size, y: y / size } : { x: 1, y: 0 };
}

function move(actor, dt, x, y, speed, wings = true) {
  const length = Math.max(1, Math.hypot(x, y));
  const blend = 1 - Math.exp(-10 * dt);
  actor.vx += ((x / length) * speed * (wings ? 1 : 0.47) - actor.vx) * blend;
  if (wings) actor.vy += ((y / length) * speed * 0.87 - actor.vy) * blend;
  else actor.vy = Math.min(115, actor.vy + 189 * dt);
  if (Math.abs(actor.vx) > 3) actor.facing = Math.sign(actor.vx);

  const previousX = actor.x;
  actor.x = limit(actor.x + actor.vx * dt, 18, 302);
  if (actor.y > shelf.y - 3 && actor.y < shelf.y + shelf.h + 3) {
    const near = shelf.x - 1, far = shelf.x + shelf.w + 1;
    if (previousX < near && actor.x >= near) actor.x = near - 0.01;
    if (previousX > far && actor.x <= far) actor.x = far + 0.01;
  }
  let rail = roof(actor.x) + 6, ground = floor - 5;
  if (actor.x >= shelf.x - 1 && actor.x <= shelf.x + shelf.w + 1) {
    if (actor.y <= shelf.y - 3) ground = shelf.y - 3;
    else if (actor.y >= shelf.y + shelf.h + 3) rail = shelf.y + shelf.h + 3;
  }
  actor.y = limit(actor.y + actor.vy * dt, rail, ground);
  actor.perched = actor.y === ground;
  if ((actor.y === ground && actor.vy > 0) || (actor.y === rail && actor.vy < 0))
    actor.vy = 0;
}

function emit(state, by, aim, power) {
  state.echoes.push({
    x: by.x, y: by.y, aim: { ...aim }, age: 0, power, hit: false,
    reach: 48 + power * 131, angle: 0.75 - power * 0.44,
  });
  if (state.echoes.length > 4) state.echoes.shift();
}

function strengthAt(echo, x, y, linger = 0.52) {
  const dx = x - echo.x, dy = y - echo.y;
  const distance = Math.hypot(dx, dy), velocity = 242 + echo.power * 136;
  const lag = echo.age - distance / velocity;
  if (distance > echo.reach + 1 || lag < -0.003 || lag > linger) return 0;
  if (distance > 4 && dx * echo.aim.x + dy * echo.aim.y < distance * Math.cos(echo.angle)) return 0;
  return (1 - lag / linger) * (0.73 + echo.power * 0.27);
}

function lightAt(state, x, y) {
  let light = 0;
  for (const echo of state.echoes) light = Math.max(light, strengthAt(echo, x, y));
  return light;
}

function transition(state, to) {
  const { bat, fly } = state;
  state.effect = { x: fly.x, y: fly.y, age: 0 };
  state.role = to;
  state.handover = 1.35;
  state.echoes = [];
  fly.revealed = 0;
  state.hold = state.peak = 0;
  state.down = false;
  fly.wings = true;
  fly.vx = fly.vy = 0;
  if (to === "fly") {
    // The fly slips out of the first pass; keep the same animal and geometry.
    fly.x = limit(fly.x + bat.facing * 20, 23, 297);
    fly.y = limit(fly.y + 13, roof(fly.x) + 8, floor - 8);
    bat.aiTimer = 1.15;
    bat.guessX = fly.x;
    bat.guessY = fly.y;
  } else {
    fly.x = limit(fly.x + (fly.x > W / 2 ? -1 : 1) * 55, 33, 287);
    fly.y = limit(fly.y - 24, roof(fly.x) + 9, floor - 10);
    fly.homeX = fly.x;
    fly.homeY = fly.y;
    bat.vx = bat.vy = 0;
  }
}

export function createStanzaBuio() {
  const state = {
    role: "bat", t: 0, handover: 0, effect: null, echoes: [],
    aim: { x: 1, y: 0 }, hold: 0, peak: 0, down: false, fixHeld: false,
    bat: { x: 111, y: 83, vx: 0, vy: 0, facing: 1, aiTimer: 1, aiAim: { x: 1, y: 0 }, guessX: 178, guessY: 87 },
    fly: { x: 178, y: 87, vx: 0, vy: 0, facing: 1, wings: true, revealed: 0, perched: false, homeX: 178, homeY: 87 },
  };
  return {
    state,
    step(dt, { x = 0, y = 0, aim, action = false, pressure = 0, fix = false } = {}) {
      dt = limit(dt, 0, 0.05);
      x = limit(x, -1, 1); y = limit(y, -1, 1);
      const { bat, fly } = state;
      state.t += dt;
      state.handover = Math.max(0, state.handover - dt);
      if (state.effect) {
        state.effect.age += dt;
        if (state.effect.age >= 0.62) state.effect = null;
      }
      for (const echo of state.echoes) echo.age += dt;
      state.echoes = state.echoes.filter((echo) => echo.age < 0.99);
      fly.revealed = Math.max(0, fly.revealed - dt);
      const toggle = fix && !state.fixHeld;
      state.fixHeld = fix;

      if (state.role === "bat") {
        if (aim && Math.hypot(aim.x, aim.y) > 0.15) state.aim = unit(aim.x, aim.y);
        const pressed = action || pressure > 0.06;
        if (pressed) {
          state.hold += dt;
          state.peak = Math.max(state.peak, limit(pressure, 0, 1));
        } else if (state.down) {
          emit(state, bat, state.aim, state.peak || limit(0.13 + state.hold * 1.58, 0.13, 1));
          state.hold = state.peak = 0;
        }
        state.down = pressed;
        move(bat, dt, x, y, 81);
        const tx = fly.homeX + Math.sin(state.t * 1.16) * 31 + Math.sin(state.t * 2.45) * 5;
        const ty = fly.homeY + Math.cos(state.t * 1.53) * 13 + Math.cos(state.t * 3.2) * 4;
        move(fly, dt, limit((tx - fly.x) / 18, -1, 1), limit((ty - fly.y) / 13, -1, 1), 47);
      } else {
        if (toggle) {
          fly.wings = !fly.wings;
          if (!fly.wings) fly.revealed = 0;
          else if (fly.perched) {
            fly.y -= 2;
            fly.vy = -39;
          }
        }
        move(fly, dt, x, y, 73, fly.wings);
        bat.aiTimer -= dt;
        if (fly.revealed > 0 && fly.wings) {
          bat.guessX = fly.x;
          bat.guessY = fly.y;
        }
        const drift = fly.revealed > 0 ? 0 : 1;
        const tx = limit(bat.guessX + Math.sin(state.t * 1.81) * 42 * drift, 25, 295);
        const ty = limit(bat.guessY + Math.cos(state.t * 1.34) * 22 * drift, roof(tx) + 12, floor - 22);
        const forward = unit(tx - bat.x, ty - bat.y);
        const throttle = limit(Math.hypot(tx - bat.x, ty - bat.y) / 20, 0, 1);
        move(bat, dt, forward.x * throttle, forward.y * throttle, fly.revealed > 0 ? 76 : 49);
        if (bat.aiTimer <= 0.25) {
          // An unseen fly is not tracked live. The cone sweeps the last known
          // area, a little farther out on each breath.
          const sweep = drift * Math.sin(state.t * 0.9) * 0.65;
          const angle = Math.atan2(bat.guessY - bat.y, bat.guessX - bat.x) + sweep;
          bat.aiAim = { x: Math.cos(angle), y: Math.sin(angle) };
        }
        if (bat.aiTimer <= 0) {
          emit(state, bat, bat.aiAim, 0.61);
          bat.aiTimer = 1.82;
        }
      }

      if (fly.wings) {
        for (const echo of state.echoes) {
          if (!echo.hit && strengthAt(echo, fly.x, fly.y, 0.14) > 0.06) {
            echo.hit = true;
            fly.revealed = Math.max(fly.revealed, 2.1 + echo.power * 0.57);
            bat.guessX = fly.x;
            bat.guessY = fly.y;
          }
        }
      }
      if (fly.revealed > 0 && Math.hypot(fly.x - bat.x, fly.y - bat.y) < 7)
        transition(state, state.role === "bat" ? "fly" : "bat");
    },
    draw(ctx, t) {
      drawRoom(ctx, state, t);
    },
  };
}

function drawEcho(ctx, echo, flyView) {
  const heading = Math.atan2(echo.aim.y, echo.aim.x);
  const trail = echo.age * (242 + echo.power * 136);
  const radius = Math.min(echo.reach, trail);
  if (trail - radius > 62) return;
  const points = Math.max(5, Math.ceil(radius * echo.angle));
  for (let i = 0; i <= points; i++) {
    if (i % 5 > 3 || (trail - radius > 25 && i % 2)) continue;
    const a = heading + (i / points * 2 - 1) * echo.angle;
    const x = echo.x + radius * Math.cos(a), y = echo.y + radius * Math.sin(a);
    if (x > 12 && x < 309 && y > roof(x) && y < floor)
      rect(ctx, x, y, 1, 1, flyView ? "#a69181" : "#877b9b");
  }
}

function ornament(ctx, x, y, u, v, state, flyView) {
  const samples = Math.ceil(Math.hypot(u - x, v - y)) || 1;
  for (let i = 0; i <= samples; i++) {
    const px = x + (u - x) * i / samples, py = y + (v - y) * i / samples;
    const light = lightAt(state, px, py);
    if (light > 0.08) rect(ctx, px, py, 1, 1, flyView ? "#a79576" : light > 0.46 ? "#a197aa" : "#5c536d");
  }
}

function drawFly(ctx, fly, t, player) {
  if (!player && fly.revealed <= 0) return;
  if (!player && fly.revealed < 0.23 && Math.floor(t * 20) % 2) return;
  const { x, y, facing } = fly;
  const wing = fly.wings ? Math.floor(t * 31) % 2 * 2 - 1 : 0;
  const ink = player ? "#554b41" : "#ecc8aa";
  const tint = player ? "#e1c99b" : "#b998ac";
  rect(ctx, x - 1, y, 3, 1, ink);
  rect(ctx, x + facing, y - 1, 1, 1, player ? "#a55f59" : ink);
  if (fly.wings) {
    rect(ctx, x - facing, y - (1 + wing), 2, 1, tint);
    rect(ctx, x - facing, y + wing, 2, 1, tint);
  } else rect(ctx, x - facing, y - 1, 2, 1, tint);
  if (fly.revealed > 0.7) {
    const radius = 4 + Math.sin(t * 7) * 0.7;
    rect(ctx, x - radius, y, 1, 1, player ? "#9a615d" : "#a78596");
    rect(ctx, x + radius, y, 1, 1, player ? "#9a615d" : "#a78596");
  }
}

function drawBat(ctx, bat, t, player) {
  const { x, y, facing } = bat;
  const flap = Math.round(Math.sin(t * (14 + Math.hypot(bat.vx, bat.vy) * 0.13)) * 2);
  const light = player ? "#a794ac" : "#6e615b";
  const dark = player ? "#716783" : "#574d4c";
  for (const side of [-1, 1]) {
    const edge = (u, v, a, b, ink) => line(ctx, x + u * side, y + v, x + a * side, y + b, ink);
    const tip = -1 + flap + (side !== facing ? 1 : 0);
    edge(1, 0, 4, tip - 1, light);
    edge(4, tip - 1, 6, tip, light);
    edge(6, tip, 4, 2, dark);
    edge(4, 2, 3, 1, light);
    edge(3, 1, 2, 2, dark);
    edge(2, 2, 1, 1, dark);
  }
  disk(ctx, x, y, 1, light);
  rect(ctx, x - 1, y - 2, 1, 1, light);
  rect(ctx, x + 1, y - 2, 1, 1, light);
  rect(ctx, x + facing, y - 1, 1, 1, player ? "#ead7ad" : "#ccb28d");
}

function drawRoom(ctx, state, t) {
  const flyView = state.role === "fly";
  rect(ctx, 0, 0, W, H, flyView ? "#6d6655" : "#1d1b25");
  for (let x = 11; x < 310; x += 2) {
    const y = Math.floor(roof(x));
    rect(ctx, x, y, 2, floor - y, flyView
      ? (x < 74 || x > 263 ? "#8f8067" : "#9c8b6e") : "#272432");
    if (flyView && x % 14 < 10)
      rect(ctx, x, y + 9, 1, floor - y - 13, x % 7 ? "#99886a" : "#908269");
  }

  for (let i = 0; i < 98; i++) {
    const x = 15 + i * 89 % 289 + Math.sin(t * 0.83 + i) * (i % 4 === 1 ? 2 : 0);
    const y = 18 + i * 44 % 137;
    if (y <= roof(x)) continue;
    const light = lightAt(state, x, y);
    const color = flyView ? (i % 5 === 1 ? "#b9a880" : "#a39374") :
      light > 0.5 ? "#9b8a9e" : light > 0.18 ? "#645870" : "#302c3c";
    rect(ctx, x, y, i % 4 === 1 ? 1 : 3 + i % 5, 1, color);
  }

  for (const [x, y, u, v] of rafters) {
    for (let i = 0; i < 3; i++)
      line(ctx, x, y + i, u, v + i, flyView ? i === 1 ? "#76684f" : "#887754" : i === 1 ? "#322c3b" : "#2a2734");
    if (state.echoes.length > 0)
      ornament(ctx, x, y, u, v, state, flyView);
  }
  const shade = flyView ? "#76654e" : "#383141";
  rect(ctx, shelf.x, shelf.y, shelf.w, shelf.h, shade);
  rect(ctx, shelf.x + 1, shelf.y, shelf.w - 2, 1, flyView ? "#b4a07b" : "#474054");
  for (let x = shelf.x + 4; x < shelf.x + shelf.w - 3; x += 7)
    rect(ctx, x, shelf.y + 2, 2, 1, flyView ? "#947d60" : "#41384b");

  for (const echo of state.echoes) drawEcho(ctx, echo, flyView);
  drawFly(ctx, state.fly, t, flyView);
  drawBat(ctx, state.bat, t, !flyView);
  if (state.effect) {
    const { x, y, age } = state.effect;
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + age * 3, r = 3 + age * 19;
      rect(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, 1, 1, age < 0.27 ? "#e7d4a9" : "#a89285");
    }
  }

  if (!flyView || state.bat.aiTimer < 0.25) {
    const direction = flyView ? state.bat.aiAim : state.aim;
    const x = state.bat.x + direction.x * 11, y = state.bat.y + direction.y * 11;
    const ink = flyView ? "#b3927a" : state.down ? "#cbb1b8" : "#83748b";
    rect(ctx, x, y, 1, 1, ink);
    if (!flyView && state.down) {
      const power = state.peak || limit(0.13 + state.hold * 1.58, 0, 1);
      line(ctx, x - direction.y * power * 4, y + direction.x * power * 4,
        x + direction.y * power * 4, y - direction.x * power * 4, ink);
    }
  }

  rect(ctx, 0, 160, W, 20, flyView ? "#6f604d" : "#272431");
  rect(ctx, 0, 160, W, 1, flyView ? "#9e8869" : "#40364a");
  if (typeof ctx.fillText === "function") {
    ctx.font = "8px monospace";
    ctx.fillStyle = flyView ? "#e1cda8" : "#d0bacb";
    const role = flyView ? "MOSCA" : "PIPISTRELLO";
    ctx.fillText(role, 8, 173);
    ctx.fillStyle = flyView ? "#e1cda8" : "#aa9bb0";
    ctx.fillText(flyView ? (state.fly.wings ? "R1/Z: PIEGA LE ALI" : "R1/Z: RIAPRI LE ALI") : "R2/X: LASCIA PER L’ECO", 180, 173);
    if (state.handover > 0.07) {
      ctx.fillStyle = flyView ? "#f0d7a8" : "#d0bacb";
      ctx.fillText(flyView ? "ADESSO SEI LA MOSCA" : "DI NUOVO AL BUIO", 108, 24);
    }
  }
}

export function drawStanzaBuioPreview(ctx, t) {
  const room = createStanzaBuio();
  const state = room.state;
  const phase = ((t % 4.8) + 4.8) % 4.8;
  state.role = phase < 2.4 ? "bat" : "fly";
  state.bat.x = 132 + Math.sin(t * 1.8) * 17;
  state.bat.y = 92 + Math.sin(t * 2) * 7;
  state.fly.x = 181 + Math.cos(t * 1.05) * 18;
  state.fly.y = 96 + Math.cos(t * 1.65) * 10;
  state.fly.wings = phase < 3.4 || phase > 3.8;
  state.fly.revealed = phase < 1.8 ? 1.4 : 0;
  emit(state, state.bat, unit(state.fly.x - state.bat.x, state.fly.y - state.bat.y), 0.61);
  state.echoes[0].age = t % 0.85;
  drawRoom(ctx, state, t);
}
