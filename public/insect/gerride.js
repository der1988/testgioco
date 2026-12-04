import { disk, line, rect } from "./art.js";

const pond = { x: 160, y: 90, rx: 151, ry: 81 };
const rocks = [
  { x: 51, y: 106, r: 12 }, { x: 112, y: 125, r: 15 },
  { x: 227, y: 57, r: 13 }, { x: 254, y: 128, r: 17 },
  { x: 275, y: 71, r: 8 },
];
const tau = Math.PI * 2;

function removeInwardVelocity(state, nx, ny, restitution) {
  const projection = state.vx * nx + state.vy * ny;
  if (projection < 0) {
    state.vx -= projection * nx * (1 + restitution);
    state.vy -= projection * ny * (1 + restitution);
  }
}

function keepOnWater(state) {
  const rx = pond.rx - 10;
  const ry = pond.ry - 10;
  const dx = state.x - pond.x;
  const dy = state.y - pond.y;
  const rim = Math.hypot(dx / rx, dy / ry);
  if (rim > 1) {
    state.x = pond.x + dx / rim;
    state.y = pond.y + dy / rim;
    const nx = -dx / (rx * rx);
    const ny = -dy / (ry * ry);
    const n = Math.hypot(nx, ny);
    removeInwardVelocity(state, nx / n, ny / n, 0.1);
  }
  for (const { x, y, r } of rocks) {
    const dx = state.x - x;
    const dy = state.y - y;
    const distance = Math.hypot(dx, dy);
    const margin = r + 7;
    if (distance >= margin) continue;
    const nx = distance > 0 ? dx / distance : -Math.cos(state.angle);
    const ny = distance > 0 ? dy / distance : -Math.sin(state.angle);
    state.x = x + nx * margin;
    state.y = y + ny * margin;
    removeInwardVelocity(state, nx, ny, 0.16);
  }
}

function bodyPoint({ x, y, angle }, u, v) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return [x + cos * u - sin * v, y + sin * u + cos * v];
}

export function createGerride() {
  const state = {
    x: 152, y: 78, vx: 0, vy: 0, angle: -0.22,
    cooldown: 0, stroke: 0, action: false, rings: [], wake: [], wakeDelay: 0,
  };
  return {
    state,
    step(dt, { x = 0, y = 0, action = false } = {}) {
      dt = Math.max(0, Math.min(0.05, dt));
      const amount = Math.min(1, Math.hypot(x, y));
      const burst = action && !state.action;
      state.action = action;
      state.cooldown = Math.max(0, state.cooldown - dt);
      state.stroke = Math.max(0, state.stroke - dt);
      if (amount > 0.14 || burst) {
        const heading = amount > 0.14 ? Math.atan2(y, x) : state.angle;
        const turn = Math.atan2(Math.sin(heading - state.angle), Math.cos(heading - state.angle));
        state.angle += turn * (burst ? 1 : Math.min(1, 14 * dt));
        if (burst || !state.cooldown) {
          const force = burst ? 74 : 32 * amount;
          state.vx += Math.cos(state.angle) * force;
          state.vy += Math.sin(state.angle) * force;
          state.cooldown = 0.31;
          state.stroke = 0.22;
          for (const side of [-1, 1]) {
            const [px, py] = bodyPoint(state, 1, side * 12);
            state.rings.push({ x: px, y: py, age: 0, burst });
          }
          // Keep the visual wake bounded even when the action is pressed rapidly.
          if (state.rings.length > 32) state.rings.splice(0, state.rings.length - 32);
        }
      }
      const speed = Math.hypot(state.vx, state.vy);
      const drag = Math.exp(-1.85 * dt) * (speed > 110 ? 110 / speed : 1);
      state.vx *= drag;
      state.vy *= drag;
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      keepOnWater(state);
      state.wakeDelay -= dt;
      const glideSpeed = Math.hypot(state.vx,state.vy);
      if (glideSpeed > 12 && state.wakeDelay <= 0) {
        const heading = Math.atan2(state.vy,state.vx);
        const point = {x:state.x,y:state.y,angle:heading};
        for (const side of [-1,1]) {
          const [px,py] = bodyPoint(point,-8,side*7);
          state.wake.push({ x:px, y:py, heading, side, speed:glideSpeed, age:0 });
        }
        state.wakeDelay = .056;
      }
      for (const trace of state.wake) trace.age += dt;
      state.wake = state.wake.filter(({age})=>age<.52);
      for (const ring of state.rings) ring.age += dt;
      state.rings = state.rings.filter(({ age }) => age < 1.4);
    },
    draw(ctx, t) {
      drawPond(ctx, t, state);
    },
  };
}

function ellipse(ctx, x, y, rx, ry, ink) {
  for (let row = -ry; row <= ry; row++) {
    const span = Math.floor(rx * Math.sqrt(1 - (row / ry) ** 2));
    rect(ctx, x - span, y + row, 2 * span + 1, 1, ink);
  }
}

function drawPond(ctx, t, state) {
  rect(ctx, 0, 0, 320, 180, "#66765a");
  for (let i = 0; i < 145; i++) {
    rect(ctx, (i * 97) % 320, (i * 37) % 180, 2 + i % 4, 1,
      i % 3 === 0 ? "#a3a47a" : "#596b52");
  }
  ellipse(ctx, pond.x, pond.y, pond.rx + 6, pond.ry + 5, "#a29e74");
  ellipse(ctx, pond.x, pond.y, pond.rx + 3, pond.ry + 2, "#7f8e71");
  ellipse(ctx, pond.x, pond.y, pond.rx, pond.ry, "#739b90");
  ellipse(ctx, pond.x + 2, pond.y + 2, pond.rx - 9, pond.ry - 7, "#608f88");
  ellipse(ctx, pond.x + 4, pond.y + 5, pond.rx - 24, pond.ry - 17, "#56847e");

  for (let i = 0; i < 37; i++) {
    const x = 26 + (i * 59) % 269;
    const y = 21 + (i * 31) % 139;
    if (Math.hypot((x - pond.x) / 143, (y - pond.y) / 72) > 0.93) continue;
    const shimmer = Math.sin(t * (0.55 + i % 3 * 0.15) + i);
    const shift = Math.round(shimmer * 3);
    rect(ctx, x + shift, y, 3 + i % 11, 1, shimmer > 0.36 ? "#8faca0" : "#699a91");
    if (i % 5 === 0) rect(ctx, x + 5 - shift, y + 2, 4, 1, "#699a91");
  }

  // A low V left by the two legs sliding across the surface. The starting spots
  // stay in the water; only the wavelet travels away from its original trace.
  for (const trace of state.wake) {
    const {x,y,heading:angle,side,age,speed}=trace;
    const P=(u,v)=>bodyPoint({x,y,angle},u,side*v);
    const reach=2+age*(speed*.09+14);
    const ink=age<.16 ? "#a4bfab" : age<.34 ? "#83a99b" : "#6e978c";
    const p=P(-reach,reach*.88), q=P(-reach-2,reach*.88+2);
    if ([p,q].every(([x,y])=>Math.hypot((x-pond.x)/pond.rx,(y-pond.y)/pond.ry)<.96))
      line(ctx,...p,...q,ink);
  }

  for (const ring of state.rings) {
    const radius = 2 + ring.age * (ring.burst ? 24 : 17);
    const ink = ring.age < 0.37 ? "#c5d5aa" : ring.age < 0.79 ? "#9ab6a0" : "#7ba497";
    const count = Math.ceil(radius * 5);
    for (let i = 0; i < count; i++) {
      if ((i + Math.floor(ring.age * 4)) % 13 < (ring.age > 0.8 ? 7 : 3)) continue;
      const a = i / count * tau;
      const x = ring.x + Math.cos(a) * radius;
      const y = ring.y + Math.sin(a) * radius * 0.63;
      if (Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry) <= 1)
        rect(ctx, x, y, 1, 1, ink);
    }
  }

  for (const { x, y, r } of rocks) {
    ellipse(ctx, x + 1, y + 2, r + 4, Math.floor(r * 0.83), "#4e7567");
    ellipse(ctx, x, y, r, Math.floor(r * 0.76), "#545f55");
    ellipse(ctx, x - 1, y - 2, r - 2, Math.floor(r * 0.55), "#828878");
    line(ctx, x - r * 0.55, y - 3, x + r * 0.27, y - r * 0.49, "#a5a58b");
    rect(ctx, x + r * 0.31, y - 1, 3, 1, "#666c57");
    line(ctx, x - r * 0.5, y + r * 0.20, x + 1, y + r * 0.38, "#708453");
  }

  for (const [x, y, size] of [[37, 137, 8], [284, 108, 6], [69, 39, 5]]) {
    const sway = Math.sin(t * 0.85 + x) * 2;
    const px = x + sway;
    ellipse(ctx, px, y + 1, size, Math.ceil(size * 0.6), "#486a54");
    ellipse(ctx, px, y - 1, size - 1, Math.ceil(size * 0.4), "#8ca76f");
    line(ctx, px, y - 1, px + size, y - 3, "#68968a");
    rect(ctx, px - 2, y - 2, 2, 1, "#b2bc78");
  }
  for (const [ax, ay] of [[26, 62], [49, 146], [268, 38], [290, 130], [91, 24]]) {
    for (let i = 0; i < 6; i++) {
      const x = ax + i * 2;
      const h = 7 + (i * 11) % 15;
      const sway = Math.sin(t * 1.3 + i * 0.69 + ax) * 1.8;
      line(ctx, x, ay, x + sway + i - 2, ay - h, i % 2 ? "#526847" : "#879957");
      if (i % 3 === 1) rect(ctx, x + sway + i - 2, ay - h, 2, 4, "#6b583c");
    }
  }

  const ink = "#292f2b", edge = "#494638";
  const P = (u, v) => bodyPoint(state, u, v);
  const push = Math.sin((state.stroke / 0.22) * Math.PI) * 5;
  for (const s of [-1, 1]) {
    const limbs = [[3, 7, 9, 8, 8], [0, 2, 10, -1 - push, 15], [-3, -7, 8, -13, 12]];
    for (const [start, knee, spread, tip, reach] of limbs) {
      line(ctx, ...P(start, s), ...P(knee, s * spread), ink);
      line(ctx, ...P(knee, s * spread), ...P(tip, s * reach), edge);
      rect(ctx, ...P(tip, s * reach), 1, 1, "#bbc8a0");
    }
    line(ctx, ...P(5, s), ...P(9, s * 3), edge);
  }
  line(ctx, ...P(-7, 1), ...P(5, 1), ink);
  line(ctx, ...P(-8, 0), ...P(6, 0), ink);
  line(ctx, ...P(-6, -1), ...P(5, -1), "#6f634b");
  disk(ctx, ...P(5, 0), 2, ink);
  rect(ctx, ...P(6, -1), 1, 1, "#d5c695");
}

const preview = createGerride();
export function drawGerridePreview(ctx, t) {
  const state = preview.state;
  state.x = 159 + Math.sin(t * 0.75) * 31;
  state.y = 90 + Math.sin(t * 1.5) * 12;
  state.angle = Math.atan2(18 * Math.cos(t * 1.5), 23 * Math.cos(t * 0.75));
  state.rings = [0.27, 0.57, 0.9].map((bias, i) => ({
    x: state.x - Math.cos(state.angle) * (7 + i * 7),
    y: state.y - Math.sin(state.angle) * (7 + i * 7),
    age: bias + (t % 0.3),
    burst: false,
  }));
  preview.draw(ctx, t);
}
