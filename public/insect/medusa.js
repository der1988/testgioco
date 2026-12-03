import { rect, line } from "./art.js";
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export function createMedusa() {
  const state = { x: 144, y: 110, vx: 0, vy: 0, nx: 0, ny: -1, squeeze: 0, pulse: 0, time: 0, wake: [] };
  function step(dt, { x = 0, y = 0, aim, action = false, pressure = +action } = {}) {
    const requested = clamp(pressure, 0, 1);
    let remaining = clamp(dt, 0, 0.1);
    while (remaining > 0) {
      const h = Math.min(1 / 120, remaining);
      remaining -= h;
      state.time += h;
      const dx = aim?.x ?? x, dy = aim?.y ?? y;
      if (Math.hypot(dx, dy) > 0.16) {
        const a = Math.atan2(state.ny, state.nx), b = Math.atan2(dy, dx);
        const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a));
        const angle = a + clamp(turn, -h * 3.8, h * 3.8);
        state.nx = Math.cos(angle);
        state.ny = Math.sin(angle);
      }
      const old = state.squeeze;
      const response = requested > old ? 5.2 : 9.8;
      state.squeeze += (requested - old) * (1 - Math.exp(-response * h));
      // Only opening propels it; shallow taps can't replace a full breath.
      const pulse = Math.max(0, old * old - state.squeeze * state.squeeze);
      state.pulse *= Math.exp(-5 * h);
      if (pulse > 0) {
        state.vx += state.nx * pulse * 69;
        state.vy += state.ny * pulse * 69;
        state.pulse += pulse;
        if (pulse > 0.018 && (!state.wake.length || state.wake[0].age > 0.065))
          state.wake.unshift({ x: state.x - state.nx * 9, y: state.y - state.ny * 9, age: 0 });
      }
      const current = 6 + 13 * Math.sin(state.time * 0.62 + state.y * 0.039);
      state.vx += (current - state.vx * 0.94) * h;
      state.vy += (13 + 5 * Math.sin(state.time * 0.9 + state.x * 0.05) - state.vy * 0.94) * h;
      const xx = state.x + state.vx * h, yy = state.y + state.vy * h;
      state.x = clamp(xx, 23, 297);
      state.y = clamp(yy, 23, 151);
      if (state.x !== xx) state.vx = 0;
      if (state.y !== yy) state.vy = 0;
      for (const w of state.wake) { w.age += h; w.x += current * h * 0.34; }
      while (state.wake.at(-1)?.age >= 0.8) state.wake.pop();
    }
  }
  return { state, step, draw: (ctx, t = 0) => drawMedusa(ctx, state, t) };
}

function drawMedusa(g, state, t) {
  rect(g, 0, 0, 320, 180, "#254a54");
  rect(g, 5, 6, 310, 52, "#355e66");
  rect(g, 5, 58, 310, 64, "#2c525b");
  rect(g, 5, 140, 310, 33, "#21444c");
  for (let i = 0; i < 54; i++) {
    const y = 11 + (i * 43) % 152;
    const x = 8 + ((i * 37 + t * (5 + 2 * Math.sin(y * .039 + t * .62))) % 301 + 301) % 301;
    rect(g, x, y, i % 4 === 0 ? 3 : 1, 1, i % 4 ? "#527879" : "#6e9391");
  }
  for (let i = 0; i < 19; i++) {
    const x = 7 + i * 17;
    rect(g, x, 169 + i % 5, 11, 6, "#314b46");
    const a = x + Math.sin(t * 0.9 + i) * 4;
    line(g, x, 174, a + 1, 165 - i % 5 * 4, "#427269");
    line(g, x, 174, a - 5, 167 - i % 4 * 3, "#385e57");
  }
  for (const w of state.wake) {
    const size = 4 + w.age * 20;
    for (let i = 0; i < 15; i++) {
      const a = i * Math.PI * 2 / 15;
      rect(g, w.x + Math.cos(a) * size, w.y + Math.sin(a) * size * 0.66, 1, 1, w.age < 0.32 ? "#86a9a2" : "#577e81");
    }
  }
  const half = Math.round(14 - state.squeeze * 6), height = Math.round(8 + state.squeeze * 5);
  const { x, y, nx, ny } = state;
  function local(s, f) { return [x - ny * s + nx * f, y + nx * s + ny * f]; }
  for (let i = -3; i <= 3; i++) {
    const root = i * (half / 4);
    let point = local(root, -1);
    for (let j = 1; j <= 7; j++) {
      const sway = Math.sin(t * 4 + i * 1.2 - j * .8);
      const drift = (-state.vx * ny + state.vy * nx) * -0.035 * j;
      const next = local(root + sway * (j * .52 + state.pulse * 2) + drift, -1 - j * (2.1 + (i + 3) % 3 * .32));
      line(g, ...point, ...next, j > 4 ? "#8d9bac" : "#ccaac1");
      point = next;
    }
  }
  for (let s = -half; s <= half; s++) {
    const maxF = Math.ceil(height * Math.sqrt(1 - (s / half) ** 2));
    for (let f = 0; f <= maxF; f++) {
      const color = f === maxF ? "#efcbd4" : f === 0 ? "#c0839b" : f < maxF * 0.48 ? "#ac7d9a" : "#ce9db1";
      rect(g, ...local(s, f), 1, 1, color);
    }
    if (s % 3 === 0) rect(g, ...local(s, -1), 1, 1, "#e8b3bd");
  }
  for (const s of [-half * .32, half * .32]) {
    const [a, b] = local(s, height * .37);
    rect(g, a - 1, b, 3, 1, "#edbac8");
    rect(g, a, b - 1, 1, 3, "#edbac8");
  }
  rect(g, 0, 0, 320, 5, "#19363e");
  rect(g, 0, 175, 320, 5, "#19363e");
  rect(g, 0, 0, 5, 180, "#19363e");
  rect(g, 315, 0, 5, 180, "#19363e");
}

export function drawMedusaPreview(ctx, t = 0) {
  const phase = ((t % 2.4) + 2.4) % 2.4;
  drawMedusa(ctx, { x: 145 + Math.sin(t) * 25, y: 110 - 23 * Math.sin(phase * Math.PI / 2.4), vx: 0, vy: -8,
    nx: 0, ny: -1, squeeze: phase < 0.7 ? phase / 0.7 : Math.exp(-(phase - 0.7) * 7), pulse: 0, wake: [] }, t);
}
