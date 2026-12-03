import { disk, line, rect } from "./art.js";

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const ellipse = (g, x, y, rx, ry, ink) => {
  for (let row = -ry; row <= ry; row++) {
    const w = Math.floor(rx * Math.sqrt(1 - (row / ry) ** 2));
    rect(g, x - w, y + row, 2 * w + 1, 1, ink);
  }
};
const padLayout = [[72, 96, 19, 9], [133, 63, 23, 12], [199, 101, 24, 12], [258, 69, 19, 10], [251, 141, 23, 11], [139, 140, 21, 10], [51, 135, 14, 7]];
const reedLayout = [[13, 53], [31, 82], [287, 60], [299, 112], [20, 148], [93, 159], [219, 164], [293, 153]];
const maxCharge = 0.8;

export function ranaPose(state) {
  return {
    shadow: { x: Math.round(state.x), y: Math.round(state.y) },
    body: { x: Math.round(state.x), y: Math.round(state.y - state.z) },
  };
}

export function createRana() {
  const pads = padLayout.map(([x, y, rx, ry]) => ({ x, y, rx, ry, tilt: 0, speed: 0 }));
  const state = {
    x: 72, y: 96, z: 0, vx: 0, vy: 0, vz: 0, dx: 1, dy: 0,
    airborne: false, charging: false, charge: 0, support: 0,
  };
  const ripples = [];
  let actionHeld = false;
  function padAt(x, y) {
    return pads.findIndex((pad) => ((x - pad.x) / pad.rx) ** 2 + ((y - pad.y) / pad.ry) ** 2 <= 1);
  }
  function splash(x, y, strong) {
    ripples.push({ x, y, age: 0, strong });
    if (ripples.length > 10) ripples.shift();
  }
  function step(dt, { x = 0, y = 0, action = false, aim } = {}) {
    let remaining = clamp(dt, 0, 0.1);
    if (!remaining) return;
    const length = Math.hypot(x, y);
    const aimLength = Math.hypot(aim?.x ?? 0, aim?.y ?? 0);
    if (length > 1) { x /= length; y /= length; }

    if (!state.airborne) {
      if (aimLength > 0.24 && (action || state.charging)) {
        state.dx = aim.x / aimLength;
        state.dy = aim.y / aimLength;
      } else if (length > 0.16) {
        state.dx = x / Math.hypot(x, y);
        state.dy = y / Math.hypot(x, y);
      }
      if (action && !actionHeld) {
        state.charging = true;
        state.charge = 0;
      }
      if (!action && state.charging) {
        const power = clamp(state.charge / maxCharge, 0, 1);
        const speed = 61 + 87 * power;
        state.vx = state.dx * speed;
        state.vy = state.dy * speed;
        state.vz = 84 + 51 * power;
        state.airborne = true;
        state.charging = false;
        if (state.support < 0) splash(state.x, state.y, false);
        else pads[state.support].speed -= (2 + 3 * power);
        state.support = -1;
        state.charge = 0;
      }
    }
    actionHeld = Boolean(action);
    while (remaining > 0) {
      const h = Math.min(1 / 120, remaining);
      remaining -= h;
      let landed = false;
      if (state.airborne) {
        state.z += state.vz * h - 115 * h * h;
        state.vz -= 230 * h;
        landed = state.z <= 0;
      } else {
        if (state.charging) state.charge = Math.min(maxCharge, state.charge + h);
        const speed = state.charging ? 0 : (state.support < 0 ? 31 : 43);
        const drag = 1 - Math.exp(-13 * h);
        state.vx += (x * speed - state.vx) * drag;
        state.vy += (y * speed - state.vy) * drag;
      }
      const xx = state.x + state.vx * h, yy = state.y + state.vy * h;
      state.x = clamp(xx, 17, 303);
      state.y = clamp(yy, 50, 158);
      if (state.x !== xx) state.vx = 0;
      if (state.y !== yy) state.vy = 0;
      if (landed) {
        state.airborne = false;
        state.z = 0;
        state.vx *= 0.17;
        state.vy *= 0.17;
        state.vz = 0;
      }
      if (!state.airborne) state.support = padAt(state.x, state.y);
      if (landed) {
        if (state.support < 0) splash(state.x, state.y, true);
        else {
          const pad = pads[state.support];
          pad.speed += 15 * (state.x >= pad.x ? 1 : -1);
          splash(state.x, state.y, false);
        }
      }
      pads.forEach((pad, i) => {
        const pressure = state.support === i ? clamp((state.x - pad.x) / pad.rx, -1, 1) : 0;
        pad.speed += (24 * (pressure * 2.7 - pad.tilt) - 5.2 * pad.speed) * h;
        pad.tilt += pad.speed * h;
      });
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].age += h;
        if (ripples[i].age >= 1.15) ripples.splice(i, 1);
      }
    }
  }

  return { state, pads, ripples, step, draw: (ctx, t = 0) => drawRana(ctx, state, pads, ripples, t) };
}

function drawPad(g, p, t) {
  const bob = Math.sin(t * 1.3 + p.x) * 0.6;
  for (let sx = -p.rx; sx <= p.rx; sx++) {
    const height = Math.round(p.ry * Math.sqrt(1 - (sx / p.rx) ** 2));
    const offset = bob + (sx / p.rx) * p.tilt;
    const top = Math.round(p.y - height + offset);
    const bottom = Math.round(p.y + height + offset);
    const split = sx > 6 ? Math.floor((sx - 6) / 2.3) : 0;
    rect(g, p.x + sx, top + 1, 1, bottom - top + 3, "#27483c");
    if (split) {
      rect(g, p.x + sx, top, 1, Math.max(1, height - split), "#739252");
      rect(g, p.x + sx, p.y + offset + split, 1, Math.max(1, height - split + 1), "#648948");
    } else {
      rect(g, p.x + sx, top, 1, bottom - top + 1, "#739252");
    }
    if (height > 2) rect(g, p.x + sx, top, 1, 1, "#a2ac66");
    if (height > 4 && sx < 6 && sx % 2 === 0)
      rect(g, p.x + sx, p.y + offset + Math.abs(sx) / 6, 1, 1, "#5c7e4c");
  }
}

function drawReed(g, x, y, time) {
  ellipse(g, x, y, 9, 2, "#305349");
  for (let i = -2; i <= 2; i++) {
    const height = 13 + ((x + 7 * i) % 17);
    const tip = x + i * 4 + Math.sin(time * 1.1 + i + y) * 2;
    line(g, x + i * 2, y, tip, y - height, i % 2 ? "#4c6e49" : "#80965b");
    if (i % 2) rect(g, tip - 1, y - height, 2, 5, "#63543d");
    line(g, x + i * 2, y - 5, tip + (i % 2 ? 3 : -3), y - 11, "#86a05e");
  }
}

function drawFrog(g, state, pose, t) {
  const { x, y } = pose.body;
  const { dx, dy } = state;
  function part(forward, side) {
    return [x + dx * forward - dy * side, y + dy * forward + dx * side];
  }
  const crouch = state.charging ? state.charge / maxCharge : 0;
  const glide = state.airborne ? clamp(state.z / 20, 0, 1) : 0;
  const paddle = !state.airborne && !state.charging && Math.hypot(state.vx, state.vy) > 5;
  for (const sign of [-1, 1]) {
    const cycle = paddle ? Math.sin(t * 16 + (sign + 1) * Math.PI / 2) * 2 : 0;
    const knee = part(-4 + 3 * crouch - 2 * glide, sign * (5 + crouch));
    const toe = part(-5 - 8 * glide + cycle, sign * (6 + 2 * glide));
    line(g, ...knee, ...toe, "#304732");
    ellipse(g, ...knee, 3, 2, "#64824b");
    ellipse(g, ...toe, 2, 1, "#779658");
    const shoulder = part(3, 3 * sign);
    const hand = part(5 + 2 * glide, 5 * sign);
    line(g, ...shoulder, ...hand, "#567443");
  }
  ellipse(g, x, y, 6, 4, "#304732");
  ellipse(g, x, y - 1, 5, 3, "#799354");
  ellipse(g, x - dx * 2, y - dy * 2 - 1, 3, 2, "#6a8548");
  const head = part(4, 0);
  ellipse(g, ...head, 4, 3, "#8fa75e");
  for (const sign of [-1, 1]) {
    const [ex, ey] = part(5, sign * 2.6);
    disk(g, ex, ey - 1, 1, "#bcc47b");
    rect(g, ex + dx, ey - 1 + dy, 1, 1, "#263e30");
  }
}

function drawRana(g, state, pads, ripples, t) {
  rect(g, 0, 0, 320, 180, "#426963");
  rect(g, 0, 30, 320, 132, "#4e7770");
  for (let i = 0; i < 46; i++) {
    const x = 8 + (i * 43) % 293 + Math.sin(t * 1.25 + i) * 2;
    const y = 14 + (i * 31) % 150;
    rect(g, x, y, 2 + i % 9, 1, i % 3 ? "#567d71" : "#5c8477");
  }
  for (const p of pads) drawPad(g, p, t);
  for (const wave of ripples) {
    const age = wave.age, width = 3 + age * (wave.strong ? 24 : 14);
    const color = age < 0.5 ? "#aac2a9" : "#7ba297";
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      rect(g, wave.x + Math.cos(a) * width, wave.y + Math.sin(a) * width * 0.48, 2, 1, color);
    }
    if (wave.strong && age < 0.34) {
      for (let i = -2; i <= 2; i++)
        rect(g, wave.x + i * age * 29, wave.y - (0.34 - age) * (18 + Math.abs(i * 5)), 1, 2, "#c2cfb3");
    }
  }
  const pose = ranaPose(state);
  const stack = reedLayout.map(([x, y]) => ({ y, draw: () => drawReed(g, x, y, t) }));
  stack.push({ y: state.y, draw() {
    // The overlap key stays on the ground even while the sprite rises on screen.
    const radius = Math.max(3, 7 - Math.round(state.z * 0.047));
    ellipse(g, pose.shadow.x, pose.shadow.y, radius, state.z > 15 ? 2 : 3, state.z > 20 ? "#3d6259" : "#32574b");
    drawFrog(g, state, pose, t);
  } });
  stack.sort((a, b) => a.y - b.y);
  for (const entry of stack) entry.draw();

  rect(g, 0, 0, 320, 5, "#2c4b42");
  rect(g, 0, 175, 320, 5, "#2c4b42");
  rect(g, 0, 0, 5, 180, "#2c4b42");
  rect(g, 315, 0, 5, 180, "#2c4b42");
  for (const x of [2, 316])
    for (const y of [2, 176]) rect(g, x, y, 2, 2, "#82915e");
}

export function drawRanaPreview(ctx, t = 0) {
  const cycle = ((t % 2.2) + 2.2) % 2.2;
  const travel = clamp((cycle - 0.55) / 0.95, 0, 1);
  const x = 72 + 61 * travel, y = 96 - 33 * travel;
  const z = 36 * 4 * travel * (1 - travel);
  drawRana(ctx, {
    x, y, z, dx: 0.88, dy: -0.47, vx: 0, vy: 0, airborne: z > 0,
    charging: cycle < 0.55, charge: cycle, support: -1,
  }, padLayout.map(([px, py, rx, ry], i) => ({
    x: px, y: py, rx, ry, tilt: i === 1 && cycle > 1.5 ? Math.sin(cycle * 20) * (2.2 - cycle) * 4 : 0,
  })), [], t);
}
