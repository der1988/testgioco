import { disk, line, rect } from "./art.js";

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const siphon = { x: 190, y: 112 };
const cloudAt = (t) => {
  const phase = ((t % 14) + 14) % 14;
  return clamp((phase - 5.2) / 1.15) * clamp((10.4 - phase) / 1.55);
};

export function createVongola() {
  const state = { time: 0, opening: 0, sand: 0, intake: 0, filteredPulse: 0,
    clog: 0, expelled: 0, particles: [] };
  let spawn = 0;
  function step(dt, { pressure, action = false } = {}) {
    dt = clamp(dt, 0, 0.05);
    const command = clamp(pressure ?? +action);
    state.time += dt;
    state.opening += (command - state.opening) * (1 - Math.exp(-7 * dt));
    state.sand = cloudAt(state.time);
    state.intake = state.opening * (1 - state.clog * 0.75) * (0.86 + 0.14 * Math.sin(state.time * 2.6));
    state.clog = clamp(state.clog + state.sand * state.intake * dt * 0.62);
    const cleaning = state.opening < 0.19 ? Math.min(state.clog, dt * 0.63) : 0;
    state.clog -= cleaning;
    state.expelled = Math.min(1, state.expelled * Math.exp(-3.2 * dt) + cleaning * 3);
    state.filteredPulse = clamp(state.filteredPulse * Math.exp(-1.3 * dt) +
      (1 - state.sand) * state.intake * dt * 3.2);

    spawn -= dt;
    if (spawn <= 0) {
      spawn = 0.055;
      const i = Math.floor(state.time * 91);
      state.particles.push({ x: 285 + i % 21, y: 40 + i * 41 % 101,
        speed: 29 + i % 17, dust: i % 11 < state.sand * 10, captured: false });
    }
    for (const p of state.particles) {
      const dx = siphon.x - p.x, dy = siphon.y - p.y;
      const r = Math.hypot(dx, dy), draw = state.intake * clamp((68 - r) / 40);
      p.x += (-p.speed * (1 - draw) + dx * draw * 3.9) * dt;
      p.y += (Math.sin(state.time * 2 + p.speed) * 2.9 + dy * draw * 5 + (p.dust ? 3 : 0)) * dt;
      if (r < 6 && state.intake > 0.08 && p.x >= siphon.x - 6) p.captured = true;
    }
    state.particles = state.particles.filter((p) => p.x > 8 && p.y < 151 && !p.captured);
  }
  return { state, step, draw: (ctx, t = state.time) => draw(ctx, t, state) };
}

function draw(g, t, s) {
  rect(g, 0, 0, 320, 180, "#55787a");
  for (let y = 8; y < 145; y += 14)
    rect(g, 6, y, 308, 14,
      y < 35 ? "#789a92" : y < 62 ? "#6d9089" : y < 99 ? "#638781" : "#547976");
  for (let i = 0; i < 10; i++) {
    const x = 14 + i * 29 + Math.sin(t * 0.65 + i) * 6;
    line(g, x, 12, x - 15, 47 + i % 3 * 9, "#78988d");
    line(g, x + 7, 18, x - 1, 38 + i % 3 * 9, "#7b9b8e");
  }
  const swell = Math.round(Math.sin(t * 1.6) * 2);
  for (let i = 0; i < 31; i++) {
    const x = 8 + ((i * 41 - t * (8 + i % 3)) % 300 + 300) % 300;
    const y = 14 + i * 11 % 117 + swell;
    rect(g, x, y, 2 + i % 12, 1, i % 4 === 0 ? "#a5bba4" : "#72958c");
  }
  for (const [x, y, height] of [[37, 143, 49], [44, 142, 36], [58, 143, 28],
      [277, 144, 43], [284, 144, 56], [290, 145, 24]]) {
    const sway = Math.sin(t * 1.15 + x) * 4;
    line(g, x, y, x + 3 + sway, y - height, "#476d59");
    for (let i = 1; i < 5; i++)
      line(g, x + i * 0.6 + sway * i / 5, y - i * height / 5,
        x + (i % 2 ? 10 : -5) + sway * i / 3, y - i * height / 5 - 8, "#568166");
  }
  for (let x = 5; x < 315; x++) {
    const y = 145 + Math.round(3 * Math.sin(x / 23));
    rect(g, x, y, 1, 175 - y, "#a49772");
    rect(g, x, y, 1, 1, "#c7b994");
    if (x % 3) rect(g, x, y + 3 + x * 17 % 20, 1, 1, x % 4 ? "#8f815e" : "#c2b285");
  }
  for (const [x, y, r] of [[63, 149, 7], [74, 153, 4], [228, 149, 4], [257, 154, 7], [288, 147, 5]]) {
    disk(g, x, y, r, "#817e65");
    rect(g, x - r + 1, y - r + 2, r + 1, 1, "#b0aa83");
  }

  for (const p of s.particles) {
    if (p.dust) rect(g, p.x, p.y, 2, 1, "#d4b481");
    else if (p.y % 8 > 3) rect(g, p.x, p.y, 1, 1, "#b5d3b5");
  }
  // Companion grains make the head of the sandy current readable before it hits the valves.
  if (s.sand > 0.04) for (let i = 0; i < Math.round(s.sand * 47); i++) {
    const x = 99 + ((i * 23 - t * (24 + i % 7)) % 210 + 210) % 210;
    const y = 65 + i * 13 % 76 + Math.sin(t + i) * 4;
    rect(g, x, y, i % 4 === 0 ? 2 : 1, 1, i % 4 ? "#bea47b" : "#d0b886");
  }
  if (s.intake > 0.035) for (let i = 0; i < 11; i++) {
    const age = ((t * (0.9 + s.intake) + i * 0.27) % 1);
    const x = siphon.x + 2 + (1 - age) * (25 + i % 4 * 3);
    const y = siphon.y + Math.sin(i * 2.1 + age) * (1 - age) * 17;
    rect(g, x, y, i % 2 + 1, 1, i % 5 < s.sand * 4 ? "#d9ba84" : "#b5d7bb");
  }
  if (s.filteredPulse > 0.08) for (let i = 0; i < 7; i++) {
    const rise = (t * 29 + i * 4.5) % 28;
    const x = 162 + Math.sin(rise / 6 + i) * 4, y = 102 - rise;
    rect(g, x, y, 2 + (i % 3 === 0), 1, s.filteredPulse > 0.55 ? "#b9d9c0" : "#90b7a9");
  }
  for (let i = 0; i < Math.ceil(s.expelled * 17); i++) {
    const r = (t * 38 + i * 5) % 20;
    rect(g, 190 + r, 116 + r * 0.45 + Math.sin(i * 2) * r / 3, 2, 1, "#c1a076");
  }

  const gap = Math.round(s.opening * 18);
  const x = 153, y = 128;
  disk(g, x + 1, y + 8, 24, "#817f65");
  for (let dy = -9; dy <= 10; dy++) {
    const width = Math.sqrt(1 - (dy / 11) ** 2) * 28;
    rect(g, x - width, y + dy, width * 2, 1, dy > 6 ? "#73604e" : "#957b61");
  }
  rect(g, x - 2, y + 7, 25, 1, "#b29972");
  for (let i = 0; i < 9; i++) line(g, x - 18 + i * 3, y + 2, x - 11 + i * 4, y + 8, "#ad9070");
  if (gap > 1) {
    for (let i = 0; i < 23; i++) {
      const dx = i * 1.2;
      const height = Math.round(gap * (0.45 + i * 0.026));
      rect(g, x - 2 + dx, y - 6 - height, 2, height + 2, s.clog > 0.45 ? "#8c6954" : "#675248");
    }
    line(g, x + 23, y - 5, siphon.x, siphon.y, "#a38268");
    line(g, x + 22, y - 8, siphon.x - 2, siphon.y - 2, s.clog > 0.45 ? "#c39a6f" : "#bdab8e");
    if (s.clog > 0.02) for (let i = 0; i < Math.round(s.clog * 23); i++)
      rect(g, x + i * 7 % 23, y - 7 - Math.round(gap * 0.5) + i * 3 % 5, 1 + i % 2, 1, "#d2ae76");
  }
  const upper = (dx) => y - 7 - Math.round(gap * (dx + 24) / 53);
  for (let dx = -24; dx <= 29; dx++) {
    const curve = Math.max(1, Math.round(15 * Math.sqrt(Math.max(0, 1 - ((dx - 2) / 27) ** 2))));
    rect(g, x + dx, upper(dx) - curve, 1, curve, dx % 4 ? "#c2a887" : "#b29a7a");
    rect(g, x + dx, upper(dx) - curve, 1, 1, "#dfc6a0");
    rect(g, x + dx, upper(dx) - 1, 1, 1, "#887057");
  }
  for (let i = 0; i < 9; i++) {
    const dx = -17 + i * 5;
    line(g, x + dx, upper(dx) - 2, x + dx * 0.55, upper(dx * 0.55) - 11, "#d0b897");
  }
  rect(g, 0, 0, 320, 5, "#45675f"); rect(g, 0, 175, 320, 5, "#45675f");
  rect(g, 0, 0, 5, 180, "#45675f"); rect(g, 315, 0, 5, 180, "#45675f");
  rect(g, 5, 5, 310, 1, "#87a497");
}

export function drawVongolaPreview(ctx, t) {
  draw(ctx, t, { opening: 0.61 + Math.sin(t * 1.2) * 0.31, clog: 0,
    sand: 0, intake: 0.65, filteredPulse: 0.8, expelled: 0, particles: [] });
}
