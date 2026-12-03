import { disk, line, rect } from "./art.js";

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const range = [13, 118];
const anchors = [[107, 34], [130, 32], [154, 28], [177, 31], [201, 34]];
const nests = [[47, 105], [119, 124], [159, 119], [198, 129], [269, 111], [251, 76]];
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

function ellipse(g, x, y, rx, ry, ink) {
  for (let j = -ry; j <= ry; j++) {
    const w = Math.floor(rx * Math.sqrt(1 - (j / ry) ** 2));
    rect(g, x - w, y + j, 2 * w + 1, 1, ink);
  }
}
function lineAt(f, time, along = 1) {
  return {
    x: f.x + (Math.sin(time * 1.65 + f.i * .9) * 2.1 + f.tug) * along * along,
    y: f.y + f.length * along,
  };
}
function spawn([x, y], i) {
  return { i, x, y, homeX: x, homeY: y, vx: 0, vy: 0, caught: null, avoid: 0, angle: i };
}

export function createLarvaLuminosa() {
  const state = {
    filaments: anchors.map(([x, y], i) => ({ i, x, y, length: 16 + (i % 3) * 2, tug: 0, caught: null })),
    flies: nests.map(spawn), selected: 2, time: 0, motion: 0, droplets: [],
  };
  let moveHeld = 0, repeat = 0, fixHeld = false;

  function release(line) {
    if (line.caught === null) return;
    const fly = state.flies[line.caught];
    const tip = lineAt(line, state.time);
    fly.caught = null;
    line.caught = null;
    fly.x = tip.x;
    fly.y = tip.y + 3;
    fly.vx = fly.i % 2 ? 56 : -56;
    fly.vy = 23;
    fly.avoid = 2.7;
    line.tug = fly.vx * -.075;
    state.droplets.push({ x: tip.x, y: tip.y, vx: 0, vy: 7, life: .40 });
  }

  function step(dt, { x = 0, pressure = 0, secondary = 0, fix = false } = {}) {
    let todo = clamp(dt, 0, .1);
    if (!todo) return;
    const sign = Math.abs(x) > .42 ? Math.sign(x) : 0;
    if (sign !== moveHeld) {
      if (sign) state.selected = clamp(state.selected + sign, 0, anchors.length - 1);
      moveHeld = sign;
      repeat = .42;
    } else if (sign) {
      repeat -= todo;
      if (repeat <= 0) {
        state.selected = clamp(state.selected + sign, 0, anchors.length - 1);
        repeat = .23;
      }
    }
    const selected = state.filaments[state.selected];
    if (fix && !fixHeld) release(selected);
    fixHeld = Boolean(fix);
    const reel = clamp(pressure, 0, 1) - clamp(secondary, 0, 1);

    while (todo > 0) {
      const dt = Math.min(todo, 1 / 120);
      todo -= dt;
      state.time += dt;
      const speed = reel > 0 ? 53 : 63;
      selected.length = clamp(selected.length + reel * speed * dt, ...range);
      state.motion += (reel - state.motion) * ease(10, dt);
      for (const f of state.filaments) f.tug *= Math.exp(-4.3 * dt);
      const tips = state.filaments.map((f) => lineAt(f, state.time));
      for (const fly of state.flies) {
        if (fly.caught !== null) {
          const tip = tips[fly.caught];
          fly.x = tip.x + Math.sin(state.time * 17 + fly.i) * .85;
          fly.y = tip.y + 2;
          fly.angle += dt * 5;
          continue;
        }
        let vx, vy;
        const t = state.time * (0.79 + fly.i % 3 * .13) + fly.i * 2.2;
        const gx = fly.homeX + Math.sin(t) * (8 + fly.i % 3 * 6) + Math.sin(t * 2.37) * 7;
        const gy = fly.homeY + Math.cos(t * 1.11) * 14 + Math.cos(t * 2.84) * 5;
        let attractor = -1, strength = 0;
        if (fly.avoid > 0) {
          fly.avoid = Math.max(0, fly.avoid - dt);
          vx = fly.vx * .66 + (gx - fly.x) * .58;
          vy = fly.vy * .54 + (gy - fly.y) * .58;
        } else {
          for (let i = 0; i < tips.length; i++) {
            const tip = tips[i], f = state.filaments[i];
            if (f.caught !== null) continue;
            const distance = Math.hypot(fly.x - tip.x, fly.y - tip.y);
            const radius = 30 + f.length * .27;
            const glow = Math.max(0, 1 - distance / radius);
            if (glow > strength) { attractor = i; strength = glow; }
          }
          vx = clamp((gx - fly.x) * 1.65, -38, 38);
          vy = clamp((gy - fly.y) * 1.65, -32, 32);
          if (attractor >= 0) {
            const tip = tips[attractor];
            const dx = tip.x - fly.x, dy = tip.y - fly.y;
            const distance = Math.hypot(dx, dy), n = Math.max(1, distance);
            const blend = clamp(strength * 2.7, 0, 1);
            // The moving drop bends an existing flight path before it reaches the silk.
            const swirl = Math.sin(t * 4.1) * (1 - blend) * 8;
            vx = vx * (1 - blend) + (dx * 33 - dy * swirl) * blend / n;
            vy = vy * (1 - blend) + (dy * 33 + dx * swirl) * blend / n;
            if (distance < 3.8) {
              fly.caught = attractor;
              state.filaments[attractor].caught = fly.i;
              state.filaments[attractor].tug = fly.vx * .16;
              state.droplets.push({ x: tip.x, y: tip.y, vx: fly.vx * .24, vy: 9, life: .34 });
              continue;
            }
          }
        }
        fly.vx += (vx - fly.vx) * ease(7, dt);
        fly.vy += (vy - fly.vy) * ease(7, dt);
        fly.x = clamp(fly.x + fly.vx * dt, 19, 301);
        fly.y = clamp(fly.y + fly.vy * dt, 36, 155);
        if (Math.hypot(fly.vx, fly.vy) > 2) fly.angle = Math.atan2(fly.vy, fly.vx);
      }
      for (const p of state.droplets) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 19 * dt; p.life -= dt;
      }
      state.droplets = state.droplets.filter((p) => p.life > 0);
    }
  }

  return { state, step, draw: (ctx, t = 0) => draw(ctx, state, t) };
}

const ceiling = [[0, 67], [16, 51], [33, 40], [51, 35], [64, 42], [84, 36],
  [105, 30], [126, 28], [145, 22], [167, 24], [195, 28], [217, 34], [237, 36],
  [248, 48], [260, 42], [278, 51], [300, 58], [320, 73]];
function roof(x) {
  let i = 1;
  while (i < ceiling.length - 1 && x > ceiling[i][0]) i++;
  const [a, u] = ceiling[i - 1], [b, v] = ceiling[i];
  return u + (v - u) * (x - a) / (b - a);
}
function halo(g, x, y, bright) {
  g.save();
  g.globalAlpha = bright ? .13 : .055;
  ellipse(g, x, y, bright ? 22 : 13, bright ? 15 : 9, "#55a093");
  g.globalAlpha = bright ? .19 : .10;
  ellipse(g, x, y, bright ? 12 : 7, bright ? 8 : 5, "#62bdb0");
  g.globalAlpha = bright ? .28 : .13;
  ellipse(g, x, y, bright ? 7 : 5, bright ? 5 : 3, "#8de1c7");
  g.restore();
}

function draw(g, s, t) {
  rect(g, 0, 0, 320, 180, "#14272c");
  for (let y = 33; y < 175; y += 14)
    rect(g, 5, y, 310, 14, y < 76 ? "#23383a" : y < 132 ? "#1e3437" : "#1a3033");
  for (const [x, y, rx, ry] of [[35, 91, 42, 69], [289, 102, 39, 67], [114, 139, 24, 35], [224, 148, 29, 21]]) {
    ellipse(g, x, y, rx, ry, "#213337");
    ellipse(g, x, y + 3, rx - 8, ry - 6, "#25393b");
  }
  for (let i = 0; i < 145; i++) {
    const x = 8 + (i * 43 + (i >> 4) * 11) % 304;
    const y = 16 + (i * 31 + (i >> 3) * 7) % 152;
    if (y < roof(x) + 10) continue;
    rect(g, x, y, 1 + i % 5, 1, i % 7 ? "#2a3e41" : "#384d4b");
  }
  for (let i = 0; i < 21; i++) {
    const x = 17 + (i * 73 + Math.sin(t * .31 + i) * 6) % 286;
    const y = 42 + (i * 41 + t * (1 + i % 2)) % 118;
    if (Math.cos(t + i) < -.32 || y < roof(x) + 7) continue;
    rect(g, x, y, 1, 1, "#45605c");
  }
  for (const [x, y, w, h] of [[21, 174, 13, 30], [59, 174, 12, 19], [97, 174, 18, 12], [269, 173, 21, 17], [302, 171, 15, 28]]) {
    for (let j = 0; j < h; j++) {
      const row = Math.max(1, Math.floor(w * (1 - j / h) ** .64));
      rect(g, x - row, y - j, row * 2, 1, "#203033");
      if (j % 4 < 3) rect(g, x - row + 1, y - j, Math.min(row, 4), 1, "#304547");
    }
  }
  const time = s.time;
  for (const f of s.filaments) {
    const tip = lineAt(f, time);
    halo(g, tip.x, tip.y, f.i === s.selected);
    if (f.length > 49) {
      const middle = lineAt(f, time, .45);
      halo(g, middle.x, middle.y, false);
    }
  }
  halo(g, 152, 28, true);
  for (let x = 0; x < 320; x++) {
    const y = Math.round(roof(x)) + ((x * 19) % 5 === 0 ? 1 : 0);
    rect(g, x, 0, 1, y, "#192628");
    if (x % 5 !== 0) rect(g, x, y - 2, 1, 3, "#304747");
    if (x % 8 < 3) rect(g, x, y - 8 - x % 4, 1, 2, "#253a3a");
  }
  for (const [x, y, w, h] of [[26, 42, 8, 24], [60, 39, 8, 17], [227, 33, 9, 17], [275, 49, 12, 31]]) {
    for (let j = 0; j < h; j++) {
      const row = Math.max(1, Math.floor(w * (1 - j / h) ** .7));
      rect(g, x - row, y + j, row * 2, 1, "#223436");
      if (j % 4 < 3) rect(g, x - row + 1, y + j, Math.min(row, 4), 1, "#354b4a");
    }
  }

  for (const f of s.filaments) {
    let point = lineAt(f, time, 0);
    const lit = f.i === s.selected;
    for (let j = 1; j <= 10; j++) {
      const next = lineAt(f, time, j / 10);
      line(g, point.x, point.y, next.x, next.y, lit ? "#5d9c94" : "#3c6865");
      if (j % 2 === 0 && j < 10 && f.length > 23)
        rect(g, next.x, next.y, 1, 1, lit ? "#a2ddc7" : "#78b4a6");
      point = next;
    }
    disk(g, point.x, point.y, f.caught === null && !lit ? 1 : 2, lit ? "#a5ebd7" : "#7fb8a9");
    rect(g, point.x - 1, point.y - 1, 1, 1, lit ? "#e4f6d8" : "#acd6ba");
    rect(g, f.x - 2, f.y - 1, 5, 2, lit ? "#b1d5b9" : "#678d78");
  }

  // Put the larva on the ceiling; the fibers below remain the interactive focal point.
  const bodyX = 151 + Math.sin(t * .82) * 1.5;
  for (let i = 6; i >= 0; i--) {
    const x = bodyX + (i - 3) * 3.1, y = 25 + Math.sin(t * 1.6 + i * .42) * 1.3 + i * .35;
    disk(g, x, y, i === 6 ? 2 : 3, "#374f47");
    ellipse(g, x, y - 1, i === 6 ? 2 : 3, 2, i > 3 ? "#96c9aa" : "#80ae94");
    rect(g, x - 1, y - 2, 2, 1, i % 3 ? "#b5d9b8" : "#c2e0bd");
  }
  rect(g, bodyX - 10, 25, 1, 1, "#42634f");
  for (const fly of s.flies) {
    const flap = Math.round(Math.abs(Math.cos(t * 46 + fly.i * 2)) * 2);
    const { x, y, angle } = fly;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const body = fly.caught === null ? "#999b82" : "#d4c897";
    line(g, x - dx * 2, y - dy * 2, x + dx, y + dy, "#223033");
    rect(g, x, y, 2, 1, body);
    for (const side of [-1, 1]) {
      const spread = side * (1 + flap);
      line(g, x, y, x - dx - dy * spread, y - dy + dx * spread, fly.caught === null ? "#899e8e" : "#b1d2b8");
    }
    rect(g, x + dx, y + dy, 1, 1, "#bdbb94");
  }
  for (const p of s.droplets) rect(g, p.x, p.y, 1, 1, "#acdccc");
  rect(g, 0, 0, 320, 5, "#101e22"); rect(g, 0, 175, 320, 5, "#101e22");
  rect(g, 0, 0, 5, 180, "#101e22"); rect(g, 315, 0, 5, 180, "#101e22");
  for (const x of [2, 316])
    for (const y of [2, 176]) rect(g, x, y, 2, 2, "#435956");
}

export function drawLarvaLuminosaPreview(ctx, t = 0) {
  const { state, draw } = createLarvaLuminosa();
  state.time = t;
  const f = state.filaments[2];
  f.length = 52 + Math.sin(t * 1.37) * 26;
  const other = state.filaments[3];
  other.length = 38 + Math.sin(t * .9) * 13;
  state.flies.forEach((fly) => {
    const angle = t * 1.8 + fly.i * 2.2;
    fly.x += Math.sin(angle) * 8;
    fly.y += Math.cos(angle * 1.1) * 12;
    fly.angle = angle;
  });
  const tip = lineAt(f, t);
  state.flies[2].x = tip.x + Math.cos(t * 1.5) * 11;
  state.flies[2].y = tip.y + 10;
  draw(ctx, t);
}
