import { disk, line, rect } from "./art.js";

const W = 320, H = 180, tau = Math.PI * 2;
const inner = { left: 7, top: 8, right: 313, bottom: 172 };
const slot = { left: 88, right: 104, top: 82, bottom: 100 };
const channel = { left: 145, right: 221 };
const blocks = [
  { x: slot.left, y: 0, right: slot.right, bottom: slot.top },
  { x: slot.left, y: slot.bottom, right: slot.right, bottom: H },
];
const shelf = { x: 269, y: 91, rx: 30, ry: 28 };
const fans = [{ x: 52, y: 116 }, { x: 263, y: 103 }, { x: 288, y: 59 }];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const mod = (n, d) => ((n % d) + d) % d;
const onStone = (x, y) => ((x - shelf.x) / shelf.rx) ** 2 + ((y - shelf.y) / shelf.ry) ** 2 < 1;
const wet = (x) => x >= channel.left && x < channel.right;
const near = (x, y, item, r) => Math.hypot(x - item.x, y - item.y) <= r;
const radius = (s) => s.carrying || s.mounted || s.shell === "wide" ? 11 : 5;
function fits(x, y, r) {
  return x >= inner.left + r && x <= inner.right - r && y >= inner.top + r && y <= inner.bottom - r &&
    !blocks.some(b => Math.hypot(x - clamp(x, b.x, b.right), y - clamp(y, b.y, b.bottom)) < r);
}

function placeBallast(s, side) {
  for (const [u, v] of [[15, 0], [8, 12], [8, -12], [-11, 0], [0, 0]]) {
    const ca = Math.cos(s.angle), sa = Math.sin(s.angle);
    const x = s.x + ca * u * side - sa * v, y = s.y + sa * u * side + ca * v;
    if (fits(x, y, 4)) return { x, y };
  }
  return { x: s.x, y: s.y };
}

function closestTap(state) {
  return [...fans, state.spare].filter(item => near(state.x, state.y, item, 23))
    .sort((a, b) => Math.hypot(state.x - a.x, state.y - a.y) -
      Math.hypot(state.x - b.x, state.y - b.y))[0];
}

export function createPozzaMaree() {
  const state = {
    x: 28, y: 91, angle: 0, stride: 0, shell: "wide", spare: { x: 47, y: 91, type: "narrow" },
    ballast: { x: 127, y: 91 }, carrying: false, mounted: false, flow: 0,
    charge: 0, tap: null,
  };
  let elapsed = 0, grip = false, fixed = false;
  function step(dt, { x = 0, y = 0, pressure, action = false, secondary = 0, fix = false } = {}, sound) {
    dt = clamp(dt, 0, 0.05);
    if (!dt) return;
    elapsed += dt;
    const press = secondary > 0.08;
    if (press && !grip && !state.mounted && near(state.x, state.y, state.ballast, 18))
      state.carrying = true;
    if (fix && !fixed) {
      if (state.mounted) {
        state.mounted = false;
        state.ballast = placeBallast(state, -1);
      } else if (state.carrying) {
        state.mounted = true;
        state.carrying = false;
      } else if (near(state.x, state.y, state.spare, 18) &&
        fits(state.x, state.y, state.spare.type === "wide" ? 11 : 5)) {
        [state.shell, state.spare.type] = [state.spare.type, state.shell];
      }
    }
    if (!press && grip && state.carrying) {
      state.carrying = false;
      state.ballast = placeBallast(state, 1);
    }
    grip = press;
    fixed = fix;

    const n = Math.max(1, Math.hypot(x, y));
    let rate = state.shell === "wide" ? 42 : 55;
    if (state.mounted) rate *= 0.70;
    if (state.carrying) rate *= 0.76;
    const current = wet(state.x) ? (76 + Math.sin(elapsed * 1.25) * 7) * (state.mounted ? 0.23 : 1) : 0;
    state.flow = current;
    const r = radius(state);
    const old = { x: state.x, y: state.y };
    const nx = state.x + (x * rate / n - current) * dt, ny = state.y + y * rate / n * dt;
    if (fits(nx, state.y, r)) state.x = nx;
    if (fits(state.x, ny, r)) state.y = ny;
    if (Math.hypot(x, y) > 0.11) state.angle = Math.atan2(y, x);
    state.stride += Math.hypot(old.x - state.x, old.y - state.y) * 0.30;

    if (state.tap) {
      state.tap.age += dt;
      if (state.tap.age > 0.55) state.tap = null;
    }
    const strength = clamp(pressure ?? Number(action), 0, 1);
    if (strength > 0.015) state.charge = Math.max(state.charge, strength);
    else if (state.charge > 0) {
      const target = !state.carrying ? closestTap(state) : undefined;
      if (target) {
        const force = state.charge;
        const bed = onStone(target.x, target.y) ? "rock" : "sand";
        const material = target.type === "wide" ? "spirale" : "ventaglio";
        const pitch = material === "spirale" ? 300 : 474;
        state.tap = { x: target.x, y: target.y, age: 0, force };
        sound?.({
          type: "shell-tap", material, bed, force,
          frequency: pitch * (bed === "rock" ? 1 : 0.83) * (1 + force * 0.08),
          ratio: material === "spirale" ? 2.71 : 2.23,
          decay: bed === "rock" ? 0.18 + force * 0.13 : 0.067 + force * 0.05,
        });
      }
      state.charge = 0;
    }
  }
  return { state, step, draw: (ctx, t = elapsed) => draw(ctx, t, state) };
}

function ellipse(g, x, y, rx, ry, ink) {
  for (let row = -Math.floor(ry); row <= Math.floor(ry); row++) {
    const span = Math.floor(rx * Math.sqrt(1 - (row / ry) ** 2));
    rect(g, x - span, y + row, 2 * span + 1, 1, ink);
  }
}

function sand(g, t) {
  rect(g, 0, 0, W, H, "#b09a78");
  for (let y = 6; y < 175; y++) {
    const edge = channel.left - 10 + Math.round(6 * Math.sin(y / 16) + 2 * Math.sin(t * 0.91 + y / 12));
    const end = channel.right + 8 + Math.round(8 * Math.cos(y / 21) + 3 * Math.sin(t * 1.1 + y / 16));
    rect(g, edge - 5, y, end - edge + 10, 1, "#a0a388");
    rect(g, edge, y, end - edge, 1, "#799c8a");
    rect(g, channel.left + 5, y, channel.right - channel.left - 10, 1, "#658e83");
    rect(g, 164 + Math.round(6 * Math.sin(y / 17)), y, 38 + Math.round(4 * Math.cos(y / 13)), 1, "#587f79");
  }
  for (let i = 0; i < 111; i++) {
    const x = 10 + i * 67 % 301, y = 10 + i * 37 % 155;
    if (wet(x) || onStone(x, y)) continue;
    rect(g, x, y, 1 + i % 5, 1, i % 3 ? "#aa9270" : "#c7b38c");
  }
  // Strong, regular streaks read as current; returning tide only laps the sand edges.
  for (let i = 0; i < 45; i++) {
    const travel = 41 + i % 5 * 6 + Math.sin(t * 1.25) * 3;
    const x = channel.left + mod(i * 19 - t * travel, 71);
    const y = 10 + i * 39 % 155 + Math.sin(t * 1.5 + i) * 1.5;
    rect(g, x, y, 3 + i % 7, 1, i % 4 === 0 ? "#a3bbb0" : "#7ba297");
    if (i % 6 === 0) rect(g, x + 7, y + 2, 4, 1, "#8caea0");
  }
  for (let i = 0; i < 38; i++) {
    const y = 7 + i * 23 % 166;
    const edge = (i % 2 ? channel.left - 10 + 6 * Math.sin(y / 16) :
      channel.right + 8 + 8 * Math.cos(y / 21));
    if (Math.sin(t * 1.25 + i / 2) > -0.5)
      rect(g, edge + Math.sin(t * 1.25 + y / 12) * 3.5, y, 2 + i % 3, 1, "#b9c9ad");
  }

  ellipse(g, shelf.x + 2, shelf.y + 3, shelf.rx + 1, shelf.ry + 1, "#8e9984");
  ellipse(g, shelf.x, shelf.y, shelf.rx, shelf.ry, "#788d83");
  ellipse(g, shelf.x - 1, shelf.y - 2, shelf.rx - 3, shelf.ry - 5, "#a8a78d");
  for (let i = 0; i < 27; i++) {
    const a = i * 2.3999, d = Math.sqrt((i + 1) / 30);
    const x = shelf.x + Math.cos(a) * d * 25, y = shelf.y + Math.sin(a) * d * 22;
    rect(g, x, y, 3 + i % 7, 1, i % 3 ? "#949981" : "#c1bba1");
  }

  for (const [x, y, h, color] of [
    [16, 43, 13, "#7b8559"], [41, 141, 15, "#818359"], [116, 35, 18, "#7d926b"],
    [125, 150, 17, "#76875d"], [149, 49, 15, "#759982"], [220, 147, 18, "#68917f"],
    [268, 48, 23, "#718762"], [298, 141, 21, "#7f8e64"],
  ]) {
    ellipse(g, x, y + 1, 6, 2, "#8b8b6b");
    for (let i = -2; i < 3; i++) {
      const h1 = h - Math.abs(i * 3);
      const sway = Math.sin(t * 1.14 + i + x) * 3;
      line(g, x + i, y, x + i * 2 + sway * 0.36, y - h1 * 0.49, "#586f56");
      line(g, x + i * 2 + sway * 0.36, y - h1 * 0.49, x + i * 3 + sway, y - h1, color);
    }
  }
}

function stoneGate(g) {
  for (const part of blocks) {
    const bottom = Math.min(176, part.bottom), top = Math.max(4, part.y);
    rect(g, part.x, top, part.right - part.x, bottom - top, "#647568");
    rect(g, part.x + 2, top, 11, bottom - top, "#8d9280");
    rect(g, part.x + 3, top, 2, bottom - top, "#a9a38b");
    for (let i = 0; i < 11; i++) {
      const y = top + 5 + i * (bottom - top - 8) / 11;
      rect(g, part.x + 3 + i * 5 % 7, y, 2 + i % 4, 1, i % 4 ? "#747d6d" : "#c6b99b");
      if (i % 3 === 0) rect(g, part.x + 7, y + 1, 4, 2, "#788664");
    }
  }
  rect(g, slot.left + 1, slot.top - 2, slot.right - slot.left - 1, 2, "#b4ac8d");
  rect(g, slot.left + 1, slot.bottom, slot.right - slot.left - 1, 1, "#abb094");
  for (let x = 81; x < 111; x += 3) rect(g, x, 91 + Math.sin(x) * 1.4, 2, 1, "#bea57f");
}

function shellArt(g, x, y, type, active = false) {
  const wide = type === "wide", r = wide ? 9 : 5;
  ellipse(g, x + 1, y + 3, r + 2, r * 0.57, "#737d67");
  disk(g, x, y, r, "#554740");
  disk(g, x - 1, y - 1, r - 2, wide ? "#a88881" : "#dabe8c");
  const a = wide ? 4 : 2, ink = wide ? "#704e5b" : "#8a6450";
  line(g, x + a, y + a - 1, x + a, y - a, ink);
  line(g, x + a, y - a, x - a - 1, y - a, ink);
  line(g, x - a - 1, y - a, x - a - 1, y + 1, ink);
  line(g, x - a - 1, y + 1, x, y + 1, ink);
  rect(g, x, y, 1, 2, ink);
  rect(g, x - a, y - r + 1, r - 2, 1, wide ? "#d3ae95" : "#f1d4a0");
  if (active) rect(g, x - 3, y + r + 4, 7, 1, "#f5deb0");
}

function fanshell(g, x, y) {
  ellipse(g, x + 1, y + 2, 6, 2, "#6e7667");
  ellipse(g, x, y, 5, 4, "#6f5354");
  ellipse(g, x - 1, y - 1, 4, 3, "#be938a");
  for (let i = -1; i <= 1; i++) line(g, x + i * 3, y - 2, x, y + 2, "#dcb199");
}

function ballastArt(g, x, y) {
  ellipse(g, x + 1, y + 2, 9, 4, "#596d60");
  ellipse(g, x, y, 8, 6, "#455d5c");
  ellipse(g, x - 1, y - 1, 6, 4, "#839486");
  line(g, x - 5, y - 2, x + 3, y - 4, "#b9b49b");
  line(g, x, y - 2, x + 5, y + 1, "#697d70");
  rect(g, x - 1, y + 1, 3, 1, "#a2a488");
}

function crab(g, t, s) {
  const P = (u, v) => [s.x + Math.cos(s.angle) * u - Math.sin(s.angle) * v,
    s.y + Math.sin(s.angle) * u + Math.cos(s.angle) * v];
  const touch = s.tap && (1 - s.tap.age / 0.55);
  ellipse(g, s.x + 1, s.y + 2, 10, 5, "#67755f");
  for (const side of [-1, 1]) {
    const pitch = s.charge * (side > 0 ? -3 : 0) + (touch && side > 0 ? touch * 5 : 0);
    for (let i = 0; i < 4; i++) {
      const u = 4 - i * 2.5;
      const wobble = Math.sin(s.stride + i * 1.79 + side * 0.8) * 1.8;
      line(g, ...P(u, side), ...P(u - 1, side * 5), "#694a40");
      line(g, ...P(u - 1, side * 5), ...P(u - 2 + wobble, side * 7), "#9c624e");
    }
    const claw = P(9 + pitch, 3 * side);
    line(g, ...P(4, side), ...P(7 + pitch, 4 * side), "#97604d");
    line(g, ...P(7 + pitch, 4 * side), ...claw, "#ba8366");
    disk(g, ...claw, 2, "#c98f71");
    line(g, ...claw, ...P(11 + pitch, 2 * side), "#dcaa85");
    const sweep = Math.sin(t * 2.2 + side) * 0.5;
    line(g, ...P(5, side), ...P(8, side * (1.7 + sweep)), "#4b4139");
  }
  disk(g, ...P(2, 0), 4, "#b0775d");
  shellArt(g, ...P(-2, 0), s.shell);
  if (s.mounted) {
    const [x, y] = P(-5, 0);
    ballastArt(g, x, y - 4);
    line(g, x - 3, y + 1, x + 4, y - 6, "#c8aa79");
  }
  if (s.carrying) ballastArt(g, ...P(14, 0));
}

function draw(g, t, s, preview = false) {
  sand(g, t);
  stoneGate(g);
  for (const item of fans) fanshell(g, item.x, item.y);
  shellArt(g, s.spare.x, s.spare.y, s.spare.type, !preview && near(s.x, s.y, s.spare, 18));
  if (!s.carrying && !s.mounted) ballastArt(g, s.ballast.x, s.ballast.y);
  if (s.tap) {
    const r = 3 + s.tap.age * (16 + s.tap.force * 24);
    for (let i = 0; i < 24; i++) {
      if (i % 7 > 3) continue;
      const a = i / 24 * tau;
      rect(g, s.tap.x + Math.cos(a) * r, s.tap.y + Math.sin(a) * r * 0.54, 2, 1,
        s.tap.age < 0.23 ? "#d5d8b6" : "#a8bb9d");
    }
  }
  crab(g, t, s);
  const frame = "#607165";
  rect(g, 0, 0, W, 5, frame); rect(g, 0, H - 5, W, 5, frame);
  rect(g, 0, 0, 5, H, frame); rect(g, W - 5, 0, 5, H, frame);
  rect(g, 5, 5, W - 10, 1, "#a9aa8a");
  rect(g, 5, H - 6, W - 10, 1, "#899b84");
}

const previewWorld = createPozzaMaree();
export function drawPozzaMareePreview(g, t = 0) {
  draw(g, t, { ...previewWorld.state, x: 173 + Math.sin(t * 0.67) * 30, y: 91 + Math.sin(t * 1.2) * 8,
    angle: Math.cos(t * 0.67) < 0 ? Math.PI : 0, mounted: true, shell: "narrow", stride: t * 5 }, true);
}
