import { disk, line, rect } from "./art.js";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const silence = () => {};

// The original Reef cartridge simulation, independent of the arcade shell.
export function createReefAmbush({random = Math.random} = {}) {
  const home = { x: 35, y: 145 }, head = { ...home };
  const body = Array.from({ length: 5 }, (_, j) => ({ x: home.x + j * 3, y: home.y }));
  Object.assign(head, body.at(-1));
  const lengths = [0, 3, 3, 3, 3];
  let fixed = 0, steerX = 0, steerY = 0, clawAngle = 0, jaw = .85;
  const prey = Array.from({ length: 12 }, (_, j) => ({
    x: 85 + random() * 210, y: 45 + random() * 100,
    angle: random() * Math.PI * 2, crab: j % 4 === 0, fear: 0, cool: 0,
  }));
  let time = 0, phase = "stalk",
    target = -1, timer = 0, caught = 0, trigger = false, fixHeld = false, carry = false;
  const state = {
    home, body, head, prey, lengths,
    get phase() { return phase; },
    get fixed() { return fixed; },
    get carriesPrey() { return carry; },
    get catches() { return caught; },
    get clawAngle() { return clawAngle; },
    get jaw() { return jaw; },
  };
  function step(dt, {x = 0, aim, action = false, pressure = 0, fix = false} = {}, sound = silence) {
    dt = clamp(dt, 0, 0.05);
    if (!dt) return;
    time += dt; timer += dt;
    const pressed = Math.max(pressure, +action) > .3;
    const fixing = fix && !fixHeld;
    fixHeld = fix;
    if (pressed && !trigger && phase === "stalk") {
      target = -1;
      let nearest = 83;
      prey.forEach((v, j) => {
        const gap = Math.hypot(v.x - head.x, v.y - head.y);
        if (!v.cool && gap < nearest) { nearest = gap; target = j; }
      });
      phase = target >= 0 ? "strike" : "return"; timer = 0;
      sound("bounce");
    }
    trigger = pressed;
    const sx = aim?.x ?? 0, sy = aim?.y ?? 0;
    const steering = Math.hypot(sx, sy) > .12;
    const before = { ...head };
    if (phase === "stalk") {
      // Chain's movable base, fixed joints, tip curve and segment constraints.
      const baseX = clamp(home.x + x * 75 * dt, 25, 100);
      const dx = baseX - home.x;
      home.x = baseX;
      for (let j = 0; j <= fixed; j++) body[j].x += dx;
      if (fixing) {
        fixed = Math.max(0, body.length - 2);
        sound("power");
      }
      if (steering) {
        const blend = 1 - Math.exp(-dt * 12);
        steerX += (sx - steerX) * blend;
        steerY += (sy - steerY) * blend;
        if (lengths.at(-1) >= 5 && body.length < 70) {
          // A new joint starts coincident with the tip, with no position jump.
          body.push({ ...body.at(-1) });
          lengths.push(0);
        }
        const last = lengths.length - 1;
        lengths[last] = Math.min(5, lengths[last] + dt * (5 / .6) * Math.min(1, Math.hypot(sx, sy)));
      } else { steerX = 0; steerY = 0; }
      if (steering || dx !== 0) {
        const curve = (x) => Math.sign(x) * (.8 * Math.abs(x) + .4 * x * x);
        const end = body.at(-1);
        if (steering) { end.x += curve(steerX) * 190 * dt; end.y += curve(steerY) * 190 * dt; }
        for (let pass = 0; pass < 14; pass++) {
          Object.assign(body[0], home);
          for (let j = fixed + 1; j < body.length; j++) {
            const a = body[j - 1], b = body[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const len = Math.hypot(dx, dy) || 1, error = (len - lengths[j]) / len;
            if (j > fixed + 1) { a.x += dx * error * .5; a.y += dy * error * .5; }
            const weight = j === fixed + 1 ? 1 : .5;
            b.x = clamp(b.x - dx * error * weight, 12, 308);
            b.y = clamp(b.y - dy * error * weight, 30, 150);
          }
        }
      }
      Object.assign(head, body.at(-1));
    } else if (phase === "strike" || phase === "return") {
      const destination = phase === "strike" ? prey[target] : home;
      const dx = destination.x - head.x, dy = destination.y - head.y, gap = Math.hypot(dx, dy);
      const step = Math.min(gap, dt * (phase === "strike" ? 330 : 245));
      head.x += dx / (gap || 1) * step; head.y += dy / (gap || 1) * step;
      if (gap < 6) {
        if (phase === "strike") { prey[target].cool = 7; carry = true; phase = "return"; sound("power"); }
        else { if (carry) caught++; carry = false; phase = "rest"; timer = 0; fixed = 0; steerX = 0; steerY = 0; body.splice(5); lengths.splice(5); lengths.fill(0); body.forEach((v) => Object.assign(v, home)); Object.assign(head, home); }
      } else if (phase === "strike" && timer > .65) phase = "return";
    } else if (timer > 1.2) { phase = "stalk"; target = -1; }
    // Only the explicit attack/retreat may move the body without stick input.
    if (phase === "strike" || phase === "return") {
      for (let j = 0; j < body.length; j++) {
        const t = j / (body.length - 1);
        body[j].x = home.x + (head.x - home.x) * t;
        body[j].y = home.y + (head.y - home.y) * t;
      }
    }
    const neck = body.at(-2);
    if (Math.hypot(head.x - neck.x, head.y - neck.y) > .05)
      clawAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
    jaw += ((carry || phase === "return" ? .12 : .85) - jaw) * (1 - Math.exp(-dt * 18));
    const speed = Math.hypot(head.x - before.x, head.y - before.y) / Math.max(dt, .001);
    for (const v of prey) {
      if (v.cool > 0) { v.cool -= dt; if (v.cool <= 0) { v.x = 280; v.y = v.crab ? 148 : 50 + random() * 80; } continue; }
      const dx = head.x - v.x, dy = head.y - v.y, gap = Math.hypot(dx, dy);
      const sees = (dx * Math.cos(v.angle) + dy * Math.sin(v.angle)) / (gap || 1) > -.2;
      v.fear = Math.max(0, v.fear - dt);
      if (gap < 60 && (sees && speed > 8 || speed > 20 || phase === "strike")) { v.fear = 1.5; v.angle = Math.atan2(-dy, -dx); }
      else v.angle += Math.sin(time * .6 + v.y) * dt * .3;
      const rate = v.fear ? 65 : v.crab ? 3 : 9;
      v.x += Math.cos(v.angle) * rate * dt;
      v.y = v.crab ? 148 : v.y + Math.sin(v.angle) * rate * dt;
      if (v.x < 60 || v.x > 300) { v.x = clamp(v.x, 60, 300); v.angle = Math.PI - v.angle; }
      if (!v.crab && (v.y < 35 || v.y > 140)) { v.y = clamp(v.y, 35, 140); v.angle *= -1; }
    }
  }
  return {state, step, draw: (ctx, t = time) => drawReef(ctx, t, state)};
}

const rock = "#41676a", cliff = "#325256", rockLight = "#749184";
const shadow = "#243e49", deep = "#1c3541";
const limb = "#81a18e", bright = "#c8ca9d", hinge = "#607e77";
const rust = "#bd9376", fixedGold = "#b8a975";

function oval(g, x, y, rx, ry, c) {
  for (let j = -ry; j <= ry; j++) {
    const n = Math.floor(rx * Math.sqrt(1 - (j / ry) ** 2));
    rect(g, x - n, y + j, 2 * n + 1, 1, c);
  }
}

function boulder(g, x, y, r, h) {
  oval(g, x + 3, y + 3, r, h, cliff);
  oval(g, x, y, r, h, rock);
  oval(g, x - 1, y - 2, r - 2, Math.max(1, h - 2), "#587c75");
  line(g, x - r * 0.65, y - 1, x - r * 0.24, y - h + 1, rockLight);
  line(g, x - r * 0.24, y - h + 1, x + r * 0.37, y - h + 1, rockLight);
  rect(g, x + r * 0.32, y + 2, Math.max(1, r * 0.32), 1, cliff);
}

function kelp(g, x, y, height, t, phase) {
  for (let blade = -1; blade <= 1; blade++) {
    let a = x + blade * 2, b = y;
    for (let j = 1; j <= 6; j++) {
      const sway = Math.sin(t * 0.82 + phase + j * 0.52) * j * 0.64;
      const X = x + blade * (2 + j * 1.15) + sway;
      const Y = y - j * (height - Math.abs(blade) * 9) / 6;
      line(g, a - 1, b, X - 1, Y, "#3b635f");
      line(g, a, b, X, Y, blade ? "#517e6c" : "#6e8f74");
      if (j % 2 === 0) rect(g, X - 1, Y, 3, 1, "#789c81");
      a = X; b = Y;
    }
  }
}

function coral(g, x, y, r) {
  for (const side of [-1, 1]) {
    line(g, x, y, x + side * r * 0.25, y - r, "#796b65");
    line(g, x + side * r * 0.16, y - r * 0.53, x + side * r * 0.75, y - r * 0.75, "#a08272");
    line(g, x + side * r * 0.49, y - r * 0.65, x + side * r * 0.54, y - r * 0.95, "#a08272");
    rect(g, x + side * r * 0.75, y - r * 0.75, 1, 2, "#c29c81");
  }
}

function scenery(g, t) {
  rect(g, 0, 0, 320, 180, deep);
  for (let y = 5; y < 150; y += 14) {
    const color = y < 35 ? "#4c7b78" : y < 78 ? "#406d70" : y < 112 ? "#356067" : "#305960";
    rect(g, 5, y, 310, 14, color);
  }
  for (let i = 0; i < 53; i++) {
    const x = 7 + (i * 47) % 304 + Math.sin(t * 0.62 + i) * 2;
    const y = 7 + (i * 37) % 138;
    rect(g, x, y, 2 + i % 4, 1, i % 6 === 0 ? "#638781" : "#436f6e");
  }
  for (let j = 0; j < 5; j++) {
    const x = 25 + j * 55 + Math.sin(t * 0.65 + j) * 4;
    line(g, x, 6, x + 40 + j, 112 + j * 6, "#487473");
    line(g, x + 10, 6, x + 53 + j, 99 + j * 7, "#44706f");
    rect(g, x - 7, 7, 23 + j % 3, 1, "#729689");
  }
  for (let x = 5; x < 315; x++) {
    const y = 151 + Math.sin(x / 18) * 2.4 + Math.sin(x / 39) * 3;
    rect(g, x, y, 1, 175 - y, "#54796d");
    rect(g, x, y, 1, 1, "#779183");
    rect(g, x, y + 9, 1, 175 - y - 9, "#456b61");
  }
  for (let i = 0; i < 61; i++) {
    const x = 7 + (i * 49) % 305;
    const y = 153 + (i * 17) % 20;
    rect(g, x, y, 2 + i % 5, 1, i % 4 ? "#5d7e70" : "#849886");
  }
  boulder(g, 125, 155, 16, 8);
  boulder(g, 143, 158, 9, 5);
  boulder(g, 267, 155, 24, 11);
  boulder(g, 293, 159, 13, 6);
  boulder(g, 306, 163, 5, 3);
  kelp(g, 114, 152, 40, t, 5.3);
  kelp(g, 213, 159, 30, t, 0.8);
  kelp(g, 293, 158, 51, t, 1.9);
  coral(g, 232, 155, 16);
  coral(g, 245, 157, 11);
  for (let i = 0; i < 8; i++) {
    const x = 8 + (i * 37 + 17) % 300, y = 147 - (t * (4 + i % 4) + i * 19) % 132;
    rect(g, x, y, 1, 1, "#8baa9f");
    if (i % 3 === 1) rect(g, x - 1, y + 1, 1, 1, "#6f8f89");
  }
  for (const x of [3, 314]) for (const y of [2, 175]) {
    rect(g, x, y, 3, 3, "#446b65");
    rect(g, x + 1, y + 1, 1, 1, "#789688");
  }
}

function drawPrey(g, t, prey) {
  if (prey.cool > 0) return;
  const {x, y, angle, crab, fear} = prey;
  if (crab) {
    const wave = Math.sin(t * (fear ? 12 : 5) + x) * 1.1;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        line(g, x + s * 2, y + i % 2, x + s * (5 + i % 2), y + wave * (i % 2 ? 1 : -1) + i - 1, "#a68372");
      rect(g, x + s * 4, y - 2, 2, 1, "#d0a589");
    }
    oval(g, x, y, 4, 2, "#7d675f");
    rect(g, x - 2, y - 1, 5, 1, rust);
    return;
  }
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const local = (xx, yy) => [x + ca * xx - sa * yy, y + sa * xx + ca * yy];
  const tail = Math.sin(t * (fear ? 13 : 7) + y);
  line(g, ...local(-2, 0), ...local(-6, -2 + tail), "#607f7c");
  line(g, ...local(-2, 0), ...local(-6, 2 + tail), "#63837c");
  line(g, ...local(-3, 0), ...local(4, 0), "#afbb98");
  line(g, ...local(-1, -1), ...local(3, -1), "#c4ccaa");
  rect(g, ...local(3, 0), 1, 1, deep);
  if (fear) rect(g, ...local(-8, 0), 2, 1, "#78a091");
}

function cave(g, x, y, t) {
  boulder(g, x - 18, y + 1, 18, 12);
  boulder(g, x - 9, y - 8, 17, 12);
  boulder(g, x - 25, y + 8, 11, 6);
  oval(g, x - 6, y + 1, 13, 7, cliff);
  oval(g, x - 3, y + 1, 10, 5, shadow);
  oval(g, x - 2, y + 1, 7, 4, deep);
  line(g, x - 17, y - 12, x - 5, y - 15, "#789083");
  line(g, x - 4, y - 15, x + 4, y - 11, "#648579");
  kelp(g, x - 23, y + 3, 29, t, x * 0.2);
}

function drawReef(g, t, {home, body, head, prey, fixed, carriesPrey, clawAngle, jaw}) {
  scenery(g, t);
  for (const v of prey) drawPrey(g, t, v);
  cave(g, home.x, home.y, t);
  for (let j = 1; j < body.length; j++) {
    const from = body[j - 1], to = body[j];
    if (Math.hypot(to.x-from.x,to.y-from.y) < 0.18) continue;
    const color = j <= fixed ? fixedGold : limb;
    line(g, from.x, from.y + 2, to.x, to.y + 2, deep);
    line(g, from.x, from.y + 1, to.x, to.y + 1, shadow);
    line(g, from.x, from.y, to.x, to.y, color);
    rect(g, to.x, to.y, 1, 1, j <= fixed ? "#d0bf87" : hinge);
    if (j % 3 === 0) rect(g, to.x, to.y - 1, 1, 1, color);
  }
  disk(g, head.x, head.y, 2, shadow);
  disk(g, head.x, head.y, 1, bright);
  // Articulated fingers are part of the animal, following its last segment.
  for (const sign of [-1, 1]) {
    const angle = clawAngle + sign * jaw;
    const hingeX = head.x + Math.cos(angle) * 5;
    const hingeY = head.y + Math.sin(angle) * 5;
    const tip = angle - sign * (jaw + 0.65);
    const tipX = hingeX + Math.cos(tip) * 3.5;
    const tipY = hingeY + Math.sin(tip) * 3.5;
    line(g, head.x, head.y + 1, hingeX, hingeY + 1, shadow);
    line(g, hingeX, hingeY + 1, tipX, tipY + 1, shadow);
    line(g, head.x, head.y, hingeX, hingeY, rust);
    line(g, hingeX, hingeY, tipX, tipY, bright);
  }
  if (carriesPrey) {
    const x = head.x + Math.cos(clawAngle) * 4, y = head.y + Math.sin(clawAngle) * 4;
    disk(g, x, y, 2, "#b8ab82");
    rect(g, x, y, 1, 1, deep);
  }
  rect(g, home.x - 7, home.y + 5, 11, 1, "#6a8878");
  boulder(g, home.x - 13, home.y + 9, 9, 5);
}

export function drawReefAmbushPreview(g, t = 0) {
  const home = {x: 66, y: 145};
  const body = Array.from({length: 21}, (_, i) => ({
    x: home.x + i * 4.2,
    y: home.y - i * 2.7 + Math.sin(i * 0.33 + t * 1.2) * i * 0.18,
  }));
  const neck = body.at(-2), head = body.at(-1), jaw = 0.85;
  const fixed = 8, clawAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
  const prey = [
    {x: 177 + Math.sin(t) * 6, y: 83, angle: -0.10},
    {x: 224, y: 76 + Math.sin(t * 0.8) * 6, angle: 3.14},
    {x: 204, y: 148, angle: 0, crab: true},
    {x: 258, y: 105, angle: -0.1},
  ];
  drawReef(g, t, {home, body, head, prey, fixed, carriesPrey: false, clawAngle, jaw});
}
