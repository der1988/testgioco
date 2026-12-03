import { disk, line, rect } from "./art.js";
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const rocks = [[48, 101, 19, 13], [114, 76, 19, 15], [166, 115, 17, 15],
  [228, 87, 22, 17], [279, 124, 19, 13], [103, 143, 17, 11], [176, 47, 19, 11], [279, 48, 17, 12]];
const reach = 40, bodyLeash = 40;
const phase = Math.PI / 8;
const ellipse = (g, x, y, rx, ry, ink) => {
  for (let j = -ry; j <= ry; j++) {
    const w = Math.floor(rx * Math.sqrt(1 - (j / ry) ** 2));
    rect(g, x - w, y + j, 2 * w + 1, 1, ink);
  }
};
const armAngle = (i) => phase + i * Math.PI * 2 / 5;
const fitRock = (x, y, r) => ((x - r[0]) / (r[2] - 2)) ** 2 + ((y - r[1]) / (r[3] - 2)) ** 2 <= 1;

export function createStellaMarina() {
  const state = {
    x: 53, y: 101, vx: 0, vy: 0,
    anchor: { x: 43, y: 103, rock: 0, arm: 2 },
    selected: -1, target: undefined, aimX: 0, aimY: 0,
  };

  function updateAim(aim) {
    const len = Math.hypot(aim?.x ?? 0, aim?.y ?? 0);
    if (len < 0.23) {
      state.selected = -1;
      state.target = undefined;
      return;
    }
    const dx = aim.x / len, dy = aim.y / len;
    state.aimX = dx;
    state.aimY = dy;
    const a = Math.atan2(dy, dx);
    // Pick the nearest free arm: even in the current anchor's sector another
    // arm can bend toward the rock while the old one retains its grip.
    state.selected = [0, 1, 2, 3, 4].filter((i) => i !== state.anchor.arm)
      .reduce((best, i) => Math.cos(a - armAngle(i)) > Math.cos(a - armAngle(best)) ? i : best);
    state.target = undefined;
    for (let r = 9; r <= reach; r++) {
      const x = state.x + dx * r, y = state.y + dy * r;
      const i = rocks.findIndex((rock, index) => index !== state.anchor.rock && fitRock(x, y, rock));
      if (i >= 0) {
        state.target = { x, y, rock: i, arm: state.selected };
        break;
      }
    }
  }

  function step(dt, { x = 0, y = 0, aim, action = false } = {}) {
    let remaining = clamp(dt, 0, 0.1);
    if (!remaining) return;
    const mag = Math.max(1, Math.hypot(x, y));
    while (remaining > 0) {
      const h = Math.min(1 / 120, remaining);
      remaining -= h;
      const drag = 1 - Math.exp(-12 * h);
      state.vx += (x * 37 / mag - state.vx) * drag;
      state.vy += (y * 37 / mag - state.vy) * drag;
      let xx = clamp(state.x + state.vx * h, 16, 304), yy = clamp(state.y + state.vy * h, 16, 160);
      const ax = xx - state.anchor.x, ay = yy - state.anchor.y, dist = Math.hypot(ax, ay);
      if (dist > bodyLeash) {
        const ux = ax / dist, uy = ay / dist;
        xx = state.anchor.x + ux * bodyLeash;
        yy = state.anchor.y + uy * bodyLeash;
        const outward = Math.max(0, state.vx * ux + state.vy * uy);
        state.vx -= ux * outward;
        state.vy -= uy * outward;
      }
      state.x = xx;
      state.y = yy;
    }
    updateAim(aim);
    if (action && state.target) {
      state.anchor = state.target;
      state.target = undefined;
    }
  }
  return { state, step, draw: (ctx, t = 0) => drawStellaMarina(ctx, state, t) };
}

function thickArm(g, x, y, tipX, tipY, i, t, fixed) {
  let prevX = x, prevY = y;
  for (let j = 1; j <= 12; j++) {
    const f = j / 12;
    const bend = Math.sin(f * Math.PI) * (3 + Math.sin(t * 1.7 + i) * (fixed ? 0.7 : 1.5));
    const a = armAngle(i);
    const xx = x + (tipX - x) * f - Math.sin(a) * bend;
    const yy = y + (tipY - y) * f + Math.cos(a) * bend;
    const r = Math.max(1, Math.round(4 * (1 - f)));
    line(g, prevX, prevY, xx, yy, "#5b4948");
    disk(g, xx, yy, r + 1, "#72493f");
    disk(g, xx, yy - 1, r, fixed ? "#e5aa6b" : "#ce8556");
    if (j % 3 === 1) rect(g, xx, yy - 1, 1, 1, "#f2be7e");
    prevX = xx; prevY = yy;
  }
}

function drawStellaMarina(g, state, t) {
  rect(g, 0, 0, 320, 180, "#66817a");
  for (let i = 0; i < 135; i++) {
    const x = 5 + (i * 47) % 307, y = 7 + (i * 31 + Math.floor(i / 6) * 4) % 167;
    rect(g, x, y, i % 5 ? 2 : 5, 1, i % 4 ? "#738e80" : "#799481");
  }
  for (let i = 0; i < 37; i++) {
    const x = 7 + (i * 73) % 304 + Math.sin(t * .82 + i) * 5;
    const y = 11 + (i * 41) % 155;
    rect(g, x, y, 1 + i % 5, 1, "#809a88");
  }
  rocks.forEach(([x, y, rx, ry], i) => {
    ellipse(g, x + 3, y + 4, rx + 1, ry + 2, "#506c65");
    ellipse(g, x, y + 2, rx, ry, "#5c655e");
    ellipse(g, x, y, rx, ry - 2, "#8c9280");
    ellipse(g, x - 3, y - 2, rx - 5, Math.max(2, ry - 6), "#a5a18a");
    line(g, x - rx + 5, y + 1, x - 1, y - ry + 5, "#b2aa90");
    for (let j = 0; j < 5; j++) {
      const a = x + ((j * 17 + i) % rx) - rx / 2;
      const b = y + ((j * 11 + i) % ry) - ry / 2;
      rect(g, a, b, j % 3 + 2, 1, "#75836e");
    }
  });
  for (const [x, y] of [[17, 50], [29, 152], [303, 83], [205, 154], [239, 24]]) {
    for (let j = -2; j <= 2; j++) {
      const sway = Math.sin(t * 1.2 + j + y) * 3;
      line(g, x + j * 2, y, x + j * 4 + sway, y - 9 - Math.abs(j * 3), "#54796a");
      rect(g, x + j * 4 + sway - 1, y - 8 - Math.abs(j * 3), 3, 2, "#829770");
    }
  }
  ellipse(g, state.x + 2, state.y + 3, 12, 6, "#506c65");
  if (state.target) {
    ellipse(g, state.target.x, state.target.y, 3, 2, "#627c66");
    rect(g, state.target.x, state.target.y, 1, 1, "#f1d8a2");
  }
  for (let i = 0; i < 5; i++) {
    const a = armAngle(i), length = 15 + Math.sin(t * 2 + i) * 1.5;
    let x = state.x + Math.cos(a) * length, y = state.y + Math.sin(a) * length * 0.77;
    const fixed = i === state.anchor.arm;
    if (fixed) {
      x = state.anchor.x; y = state.anchor.y;
    } else if (i === state.selected) {
      x = state.target?.x ?? state.x + state.aimX * (length + 4);
      y = state.target?.y ?? state.y + state.aimY * (length + 4);
    }
    thickArm(g, state.x, state.y, x, y, i, t, fixed);
  }
  disk(g, state.x, state.y, 5, "#c77e54");
  disk(g, state.x - 1, state.y - 1, 3, "#dfa168");
  rect(g, state.x - 1, state.y - 2, 1, 1, "#f2c489");
  rect(g, 0, 0, 320, 5, "#415b55");
  rect(g, 0, 175, 320, 5, "#415b55");
  rect(g, 0, 0, 5, 180, "#415b55");
  rect(g, 315, 0, 5, 180, "#415b55");
}

export function drawStellaMarinaPreview(ctx, t = 0) {
  const s = 0.5 + Math.sin(t * 1.2) * 0.5;
  drawStellaMarina(ctx, { x: 48 + s * 33, y: 101 - s * 11, anchor: { x: 47, y: 101, rock: 0, arm: 2 },
    selected: 0, target: s > 0.5 ? { x: 102, y: 81 } : undefined, aimX: 0.95, aimY: -0.31 }, t);
}
