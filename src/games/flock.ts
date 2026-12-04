import { clamp, type Cartridge, type Controls } from "../kit";
import type { Pixels } from "../pixels";

type Vec = { x: number; y: number; z: number };
type Bird = Vec & { vx: number; vy: number; vz: number; phase: number; trust: number };
const N = 156, CELL = 26;
const palette = ["#17314d", "#506d92", "#acabc9", "#ffc9a6", "#fff1bd"] as const;
const hash = (x: number) => { const f = Math.sin(x * 127.1 + 11.7) * 43758.5453; return f - Math.floor(f); };
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const key = (x: number, y: number, z: number) => (x + 32) + 64 * (y + 16) + 4096 * z;

export function projectFlock(p: Vec) {
  const scale = 132 / (112 + p.z);
  return { x: 160 + p.x * scale, y: 89 + p.y * scale, scale };
}

export function createFlockSimulation() {
  const leader: Bird = { x: -51, y: 18, z: 43, vx: 0, vy: 0, vz: 0, phase: 0, trust: 1 };
  const birds: Bird[] = Array.from({ length: N }, (_, i) => {
    const a = i * 2.399963, r = 76 * Math.sqrt((i + 1) / N), depth = hash(i * 5 + 2);
    return { x: 17 + Math.cos(a) * r, y: -3 + Math.sin(a) * r * .46, z: 73 + (depth - .5) * 90,
      vx: -14 + hash(i + 8) * 13, vy: Math.sin(a) * 3, vz: Math.cos(a) * 5, phase: hash(i + 90) * 7, trust: 0 };
  });
  const state = { leader, birds, follow: false, time: 0 };
  const grid = new Map<number, number[]>();
  const forces = new Float64Array(N * 3);
  function step(dt: number, input: Pick<Controls, "x" | "y" | "ry" | "pressed">) {
    dt = clamp(dt, 0, .05);
    if (input.pressed("a")) state.follow = !state.follow;
    state.time += dt;
    const t = state.time;
    leader.vx += (input.x * 64 - leader.vx) * ease(5, dt);
    leader.vy += (input.y * 53 - leader.vy) * ease(5, dt);
    leader.vz += ((input.ry ?? 0) * -65 - leader.vz) * ease(4.1, dt);
    leader.z = clamp(leader.z + leader.vz * dt, 3, 184);
    const lim = projectFlock(leader).scale;
    leader.x = clamp(leader.x + leader.vx * dt, -145 / lim, 145 / lim);
    leader.y = clamp(leader.y + leader.vy * dt, -72 / lim, 73 / lim);
    grid.clear();
    for (let i = 0; i < N; i++) {
      const b = birds[i], k = key(Math.floor(b.x / CELL), Math.floor(b.y / CELL), Math.floor(b.z / CELL));
      const bin = grid.get(k);
      if (bin) bin.push(i);
      else grid.set(k, [i]);
    }
    const turn = t * .38;
    for (let i = 0; i < N; i++) {
      const b = birds[i], cx = Math.floor(b.x / CELL), cy = Math.floor(b.y / CELL), cz = Math.floor(b.z / CELL);
      let nx = 0, ny = 0, nz = 0, ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0, n = 0;
      for (let zz = -1; zz <= 1; zz++) for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) {
        const bin = grid.get(key(cx + xx, cy + yy, cz + zz));
        if (!bin) continue;
        for (const j of bin) {
          if (j === i) continue;
          const q = birds[j], x = q.x - b.x, y = q.y - b.y, z = q.z - b.z, r2 = x * x + y * y + z * z;
          if (r2 >= CELL * CELL) continue;
          nx += x; ny += y; nz += z; ax += q.vx; ay += q.vy; az += q.vz; n++;
          if (r2 < 64) { const push = 9 / (2 + r2); sx -= x * push; sy -= y * push; sz -= z * push; }
        }
      }
      const dx = leader.x - b.x, dy = leader.y - b.y, dz = leader.z - b.z;
      const dist = Math.hypot(dx, dy, dz);
      b.trust += ((state.follow ? 1 : 0) - b.trust) * ease(state.follow ? .7 + .95 * hash(i * 3 + 1) : 1.05, dt);
      const orbit = turn + (i % 3 - 1) * .85;
      const tx = 91 * Math.cos(orbit), ty = 33 * Math.sin(orbit * 1.6), tz = 87 + 58 * Math.sin(orbit);
      const af = .43 * (1 - b.trust), lf = b.trust * Math.min(1.15, 65 / (18 + dist));
      const roll = turn * 2.1 + b.x * .025 + b.phase * .36;
      const offsetX = 25 * Math.cos(i * 2.399963 + turn), offsetY = 15 * Math.sin(i * 2.399963 + turn);
      const offsetZ = 26 * Math.sin(i * 2.399963 + turn * 1.17);
      const m = i * 3;
      forces[m] = (tx - b.x) * af + (dx + offsetX) * lf + leader.vx * b.trust * .76 + sx * 6 + Math.sin(roll) * 3 + (n ? ((ax / n - b.vx) * 1.4 + nx / n * .36) : 0);
      forces[m + 1] = (ty - b.y) * af + (dy + offsetY) * lf + leader.vy * b.trust * .76 + sy * 6 + Math.cos(roll) * 5 + (n ? ((ay / n - b.vy) * 1.4 + ny / n * .36) : 0);
      forces[m + 2] = (tz - b.z) * af + (dz + offsetZ) * lf + leader.vz * b.trust * .76 + sz * 6 + Math.sin(roll + .7) * 5 + (n ? ((az / n - b.vz) * 1.4 + nz / n * .36) : 0);
    }
    const mix = ease(1.9, dt);
    for (let i = 0; i < N; i++) {
      const b = birds[i], m = i * 3;
      b.vx += (forces[m] - b.vx) * mix; b.vy += (forces[m + 1] - b.vy) * mix; b.vz += (forces[m + 2] - b.vz) * mix;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z = clamp(b.z + b.vz * dt, 1, 202);
    }
  }
  return { state, step };
}

// Scan-converted cloud sprites, precomputed once. Short stepped contour runs
// keep all edges on the native pixel grid, with sunrise on the upper ridges.
type Span = [number, number, number, string];
function cloud(seed: number, width: number, height: number, colors: readonly string[]) {
  const peaks = Array.from({ length: 10 }, (_, i) => ({
    x: .08 + i * .092 + hash(seed + i) * .063, y: .49 + hash(seed * 3 + i) * .21,
    w: .077 + hash(seed + i * 3) * .081, h: .15 + hash(seed + i * 7) * .24,
  }));
  const spans: Span[] = [];
  for (let y = 0; y < height; y++) {
    let last = "", start = 0;
    for (let x = 0; x <= width; x++) {
      const nx = x / width, ny = y / height;
      let v = -1;
      if (x < width) for (const p of peaks) {
        const d = 1 - ((nx - p.x) / p.w) ** 2 - ((ny - p.y) / p.h) ** 2;
        if (d > v) v = d;
      }
      const noise = Math.sin(x * .11 + y * .21 + seed) * .09 + Math.sin(x * .061 - y * .27) * .06;
      const end = Math.min(1, nx * 9, (1 - nx) * 9);
      const edge = v + noise - (1 - end) * 1.15, lit = ny + (1 - v) * .13;
      const col = edge < .01 || ny > .84 + Math.sin(nx * 11) * .035 ? ""
        : colors[lit < .47 ? 0 : lit < .59 ? 1 : lit < .74 ? 2 : 3];
      if (col !== last) {
        if (last) spans.push([start, y, x - start, last]);
        last = col; start = x;
      }
    }
  }
  return spans;
}
const cloudLayers = [
  { x: -26, y: 9, z: 197, drift: 1.0, s: cloud(2, 183, 41, ["#9baec4", "#879fb9", "#8096b5", "#8195b0"]) },
  { x: 187, y: 19, z: 177, drift: 1.15, s: cloud(18, 182, 38, ["#c9bac5", "#a9aec7", "#96a6c1", "#879dba"]) },
  { x: -45, y: 109, z: 161, drift: 1.3, s: cloud(10, 230, 69, ["#fff0cc", "#f7d8c8", "#ddbdc3", "#bfabc3"]) },
  { x: 167, y: 108, z: 120, drift: 1.5, s: cloud(49, 184, 69, ["#fff0cc", "#f3d0c0", "#d9b8cb", "#bca4bf"]) },
  { x: -35, y: 134, z: 82, drift: 2.0, s: cloud(8, 217, 64, ["#eee1dc", "#d9c8d2", "#acacc8", "#979dc1"]) },
  { x: 191, y: -14, z: 60, drift: 2.2, s: cloud(99, 167, 48, ["#96b3cf", "#809ebd", "#7190b1", "#6688ac"]) },
  { x: 213, y: 148, z: 33, drift: 2.5, s: cloud(7, 136, 64, ["#e8d0d4", "#cfc2d6", "#a9a7c7", "#9397ba"]) },
];
const sky = Array.from({ length: 90 }, (_, i) => {
  const t = i / 89;
  const a = t < .7 ? [65, 99, 151] : [194, 169, 186], b = t < .7 ? [194, 169, 186] : [240, 189, 154];
  const u = t < .7 ? t / .7 : (t - .7) / .3;
  return "#" + a.map((v, j) => Math.round(v + (b[j] - v) * u).toString(16).padStart(2, "0")).join("");
});

function bird(d: Pixels, b: Bird, t: number, lead = false, follow = false) {
  const { x, y, scale } = projectFlock(b), flap = Math.sin(t * (6.6 + Math.sin(b.phase) * 1.8) + b.phase * 3);
  const c = lead ? "#243450" : b.z < 92 ? "#283552" : b.z < 148 ? "#3d506e" : "#596786";
  const wing = (lead ? 3.8 : 2.5) * scale, nose = Math.sign(b.vx || 1);
  // One-pixel steps on a far body, paired silhouette and belly on the leader.
  const roll = clamp(b.vy * .08, -1.2, 1.2), lift = flap * Math.min(2.4, wing * .72);
  if (lead) {
    const glow = follow ? "#fff1af" : "#f9d6a6";
    d.rect(x - wing - 1, y + lift - roll - 1, 2, 2, glow);
    d.rect(x + wing - 1, y + lift + roll - 1, 2, 2, glow);
    d.rect(x - 2, y + 1, 5, 1, "#fae0b2");
    d.rect(x + 2 * nose, y - 1, 1, 1, glow);
  }
  for (let i = 1; i <= Math.max(1, Math.round(wing)); i++) {
    const f = i / Math.max(1, wing);
    d.rect(x - i, y + (lift - roll) * f, 1, 1, c);
    d.rect(x + i, y + (lift + roll) * f, 1, 1, c);
  }
  d.rect(x - (lead ? 1 : 0), y, lead ? 3 : 1, lead || scale > .9 ? 2 : 1, c);
}

function draw(d: Pixels, state: ReturnType<typeof createFlockSimulation>["state"]) {
  const t = state.time;
  for (let i = 0; i < sky.length; i++) d.rect(0, i * 2, 320, 2, sky[i]);
  d.rect(149, 125, 23, 1, "#f9d1af");
  d.rect(155, 123, 11, 1, "#f5c8ae");
  d.rect(158, 118, 5, 2, "#f7d5b6");
  d.rect(154, 120, 13, 3, "#f7d5b6");
  d.rect(151, 123, 19, 4, "#ffe8c1");
  const order = [...state.birds].sort((a, b) => b.z - a.z);
  let i = 0;
  for (const layer of cloudLayers) {
    while (i < order.length && order[i].z >= layer.z) {
      bird(d, order[i++], t);
    }
    const offset = Math.sin(t * .17 + layer.drift) * 5 + Math.sin(t * .041) * layer.drift * 8;
    for (const [x, y, w, c] of layer.s) d.rect(layer.x + x + offset, layer.y + y, w, 1, c);
  }
  while (i < order.length) {
    bird(d, order[i++], t);
  }
  // A warm silhouette identifies the player even when a low cloud veils the flock.
  bird(d, state.leader, t, true, state.follow);
}

const preview = createFlockSimulation();
const noPress = () => false;
let previewClock = 0;
export const flock: Cartridge = {
  name: "FLOCK",
  controls: "STICK SX / FRECCE GUIDA  ·  STICK DX ↑↓ / I K PROFONDITÀ  ·  ✕ / A RADUNA O LIBERA",
  goal: "Attraversa le nuvole, raduna lo stormo e lascialo tornare al vento.",
  palette,
  preview(d, time) {
    const dt = time >= previewClock ? time - previewClock : 0;
    previewClock = time;
    if (dt > 0) preview.step(Math.min(dt, .05), { x: Math.cos(time * .36) * .34, y: Math.sin(time * .27) * .23, ry: Math.sin(time * .21) * .12, pressed: noPress });
    draw(d, preview.state);
  },
  create() {
    const sim = createFlockSimulation();
    return {
      sandbox: true,
      step: sim.step,
      draw: d => draw(d, sim.state),
      hud: () => sim.state.follow ? "STORMO IN RACCOLTA" : "VOLO LIBERO",
      score: () => 0,
      outcome: () => undefined,
    };
  },
};
