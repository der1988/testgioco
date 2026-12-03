import { grassPatches, hopperFootGap } from "./jump.js";
import { approvedSprites } from "./approved-sprites.js";
export const pigments = [
  ["#c2cf92", "#638155", "#82945f", "#243c2d"],
  ["#bdcf91", "#a5b97d", "#738756", "#243c2d"],
  ["#172920", "#395237", "#7d9655", "#e4e6ac"],
  ["#bcaa79", "#a48e62", "#7d694c", "#493a29"],
  ["#b5a374", "#9a865e", "#765e40", "#42372a"],
  ["#bac591", "#9eaf76", "#6f8656", "#344a31"],
  ["#c2ae84", "#a99062", "#916a46", "#503d2c"],
  ["#c7ca94", "#a7b27a", "#758853", "#414e2b"],
  ["#c8b68b", "#af9b74", "#886d4e", "#49392c"],
  ["#91ada2", "#77978a", "#557a6c", "#2f5044"],
  ["#bec99d", "#a5b484", "#718960", "#334733"],
  ["#526f73", "#8ba59b", "#9dba9f", "#e7d6a4"],
];

export function rect(g, x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(
    Math.round(x),
    Math.round(y),
    Math.max(1, Math.round(w)),
    Math.max(1, Math.round(h)),
  );
}
export function line(g, x, y, X, Y, color) {
  const count = Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y))) || 1;
  for (let i = 0; i <= count; i++)
    rect(g, x + ((X - x) * i) / count, y + ((Y - y) * i) / count, 1, 1, color);
}
export function disk(g, x, y, r, color) {
  for (let row = -Math.floor(r); row <= r; row++) {
    const span = Math.floor(Math.sqrt(r * r - row * row));
    rect(g, x - span, y + row, span * 2 + 1, 1, color);
  }
}
function oval(g, x, y, rx, ry, c) {
  for (let row = -ry; row <= ry; row++) {
    const span = Math.floor(rx * Math.sqrt(1 - (row / ry) ** 2));
    rect(g, x - span, y + row, 2 * span + 1, 1, c);
  }
}

export const isSideView = (kind) =>
  kind === 0 || kind === 1 || kind === 2 || kind === 11 || kind === 14;

export function habitat(g, w, h, kind, t = 0) {
  const [ink, shade, foliage, light] = pigments[kind];
  rect(g, 0, 0, w, h, ink);
  for (let j = 0; j < 20; j++) {
    const x = 12 + ((j * 47) % (w - 23)),
      y = 14 + ((j * 31) % (h - 24));
    rect(g, x, y, 2 + (j % 7), 1, shade);
    if (kind === 9)
      rect(g, x + Math.sin(t * 0.8 + j) * 7, y + 3, 4 + (j % 9), 1, foliage);
  }
  if (kind === 10) {
    for (let j = 0; j < 5; j++) {
      const x = w * ((j * 0.23 + 0.18) % 0.84) + 4;
      const y = h * (0.31 + (j % 3) * 0.19);
      oval(g, x, y + 2, 6, 2, shade);
      line(g, x - 5, y, x + 5, y, foliage);
      rect(g, x - 1, y - 2, 4, 1, shade);
    }
  }
  if (isSideView(kind)) {
    const floor = Math.round(h * (kind === 1 ? 165 / 180 : 0.92));
    rect(g, 6, floor, w - 12, h - floor - 5, shade);
    line(g, 6, floor, w - 7, floor, foliage);
    for (let x = 9; x < w - 9; x += 8)
      rect(g, x, floor + (x % 3) + 2, 3, 1, ink);
  }
  if (kind === 0 || kind === 1 || kind === 2 || kind === 5 || kind === 7) {
    for (let side of [0, 1]) {
      const root = side ? w - 12 : 11,
        end = side ? w * 0.68 : w * 0.32;
      line(g, root, h - 8, end, h * 0.33, shade);
      for (let j = 1; j <= 6; j++) {
        const f = j / 8,
          x = root + (end - root) * f,
          y = h - 8 + (h * 0.33 - h + 8) * f;
        line(g, x, y, x + (side ? -1 : 1) * (6 + j), y - 6, shade);
        if (kind !== 0)
          oval(g, x + (side ? -1 : 1) * (6 + j), y - 7, 4, 2, shade);
      }
    }
  }
  rect(g, 0, 0, w, 5, shade);
  rect(g, 0, h - 6, w, 6, shade);
  rect(g, 0, 0, 5, h, shade);
  rect(g, w - 5, 0, 5, h, shade);
  rect(g, 5, 5, w - 10, 1, foliage);
  rect(g, 5, h - 7, w - 10, 1, foliage);
  for (let x = 10; x < w - 7; x += 11) {
    rect(g, x, 2, 4, 1, foliage);
    rect(g, x, h - 4, 4, 1, ink);
  }
  for (const x of [3, w - 7])
    for (const y of [3, h - 7]) {
      rect(g, x, y, 4, 4, foliage);
      rect(g, x + 1, y + 1, 2, 2, light);
    }
}

export function bug(g, x, y, k, t, angle = 0, player = false, facing = 1) {
  const name = { 1: "Cavalletta", 4: "Scarabeo", 5: "Insetto stecco" }[k];
  if (name) {
    drawApproved(
      g,
      name,
      k === 5 ? (t === 0 ? 0 : 1) : Math.floor(t * 13) % 2,
      x,
      y,
      angle,
      facing,
    );
    return;
  }

  const [ground, shade, mid, ink] = pigments[k];
  const shadow = k === 2 ? "#243c2d" : ink;
  const col = k === 3 && player ? "#62462f" : ink;
  const scale = 0.74;
  const rotation = k === 2 ? Math.sin(angle) * 0.29 : angle;
  const cos = Math.cos(rotation),
    sin = Math.sin(rotation);
  const direction = k === 2 && Math.cos(angle) < 0 ? -1 : facing;
  const pos = (u, v) => [
    x + scale * (u * direction * cos - v * sin),
    y + scale * (u * direction * sin + v * cos),
  ];
  const edge = (u, v, U, V, c) => line(g, ...pos(u, v), ...pos(U, V), c);
  const dot = (u, v, r, c) =>
    disk(g, ...pos(u, v), Math.max(1, Math.round(r * scale)), c);
  if (isSideView(k)) {
    if (k === 2) {
      const flap = Math.sin(t * 48) * 4;
      edge(-4, -2, -10, -6 + flap, mid);
      edge(-10, -6 + flap, 1, -3 + flap, col);
      dot(-7, 1, 3, "#f8e98f");
      dot(-3, -1, 4, shadow);
      edge(-6, -1, -2, -1, mid);
      dot(4, -1, 2, col);
      edge(5, -2, 9, -5, mid);
      return;
    }
    const legs = k === 0 ? 4 : 3;
    const stride = Math.sin(t * 13);
    for (const [phase, tint] of [
      [-1, shadow],
      [1, col],
    ]) {
      for (let j = 0; j < legs; j++) {
        const joint = j - 1;
        const reach = (j - 1.5) * 5 + stride * (j % 2 ? 2 : -2) * phase;
        edge(joint, -1, reach, phase < 0 ? 2 : 3, tint);
        edge(reach, phase < 0 ? 2 : 3, reach + 2, phase < 0 ? 5 : 6, tint);
      }
    }
    if (k === 0) {
      dot(-5, -1, 5, mid);
      dot(1, 0, 3, col);
      dot(5, -1, 2, col);
      dot(5, -2, 1, "#fff8dd");
    } else {
      edge(-2, 1, -10, 5, mid);
      edge(-10, 5, -15, 2, col);
      edge(-10, -2, 4, 0, mid);
      dot(-1, -1, 3, col);
      edge(-3, -1, 0, -1, shade);
      dot(5, -2, 2, col);
      edge(6, -2, 11, -7, mid);
    }
    return;
  }
  for (const side of [-1, 1])
    for (let j = 0; j < 3; j++) {
      const at = (j - 1) * 3;
      const stride = Math.sin(t * 13 + j * 2 + side) * 2;
      const knee = at + (j - 1) * 3;
      const reach = k === 9 ? 13 : 7;
      edge(at, 0, knee, side * (reach - 3), mid);
      edge(knee, side * (reach - 3), knee + stride - 3, side * reach, col);
    }
  if (k === 5) {
    edge(-15, 0, 9, 0, mid);
    edge(-14, -1, 8, -1, col);
    edge(7, 0, 15, 3, col);
    edge(7, 0, 15, -3, col);
    return;
  }
  if (k === 7) {
    const wing = 3 + Math.abs(Math.sin(t * 62)) * 3;
    for (const side of [-1, 1]) {
      dot(-2, side * wing, 3, mid);
      edge(-7, side * wing, 2, side * wing, col);
    }
  }
  dot(-5, 0, k === 3 ? 4 : 5, shadow);
  edge(-8, -1, -4, -1, mid);
  dot(0, 0, k === 3 ? 2 : 4, col);
  dot(6, 0, 2, col);
  if (k === 4 || k === 6) {
    edge(-10, 0, -1, 0, shadow);
    edge(-8, -2, -2, -2, col);
  }
  if (k === 7) {
    edge(-7, -3, -7, 3, shadow);
    edge(-3, -3, -3, 3, shadow);
  }
  if (k === 8)
    for (let j = 0; j < 3; j++) edge(-10 + j * 3, -3, -10 + j * 3, 3, shadow);
  dot(7, -1, 1, ground === "#172920" ? mid : "#eff3c8");
  edge(7, 0, 11, -4, mid);
  edge(7, 0, 11, 4, mid);
}

function drawApproved(g, name, pose, x, y, angle = 0, facing = 1) {
  const sprite = approvedSprites[name][pose];
  const cosine = Math.cos(angle),
    sine = Math.sin(angle);
  for (let row = 0; row < sprite.length; row++)
    for (let col = 0; col < sprite[row].length; col++) {
      const color = sprite[row][col];
      if (!color) continue;
      const u = (col - 16) * facing,
        v = row - 13;
      rect(
        g,
        x + u * cosine - v * sine,
        y + u * sine + v * cosine,
        1,
        1,
        color,
      );
    }
}
export function drawGrasshopper(g, hop, stride) {
  g.save();
  g.translate(hop.x, hop.y);
  g.rotate(hop.angle);
  const scale = 0.55;
  g.scale(scale, scale);
  const pose =
    hop.charge > 0.03 ? 1 : !hop.support ? 2 : Math.floor(stride * 13) % 2;
  const sprite = approvedSprites.Cavalletta[pose];
  const foot = sprite.reduce((last, row, j) => row.some(Boolean) ? j : last, 0);
  // Align the bottom edge of the foot pixel before rotating the whole sprite.
  const offset = hop.support ? hopperFootGap / scale - (foot + 1 - 13) : 0;
  sprite.forEach((row, y) => row.forEach((color, x) => {
    if (!color) return;
    g.fillStyle = color;
    g.fillRect((x - 16) * hop.facing, y - 13 + offset, 1, 1);
  }));
  g.restore();
}

export function drawFly(g, state, time) {
  rect(g, state.x - 3, state.y, 6, 1, state.z > 30 ? "#a8b68d" : "#819361");
  g.save();
  g.translate(state.x, state.y - state.z);
  g.scale(0.86, 0.86);
  drawApproved(
    g,
    "Mosca",
    state.grooming ? 2 : state.wings ? 1 : 0,
    0,
    0,
    state.angle,
  );
  if (state.wings) {
    const spread = 3 + Math.round(Math.abs(Math.sin(time * 54)) * 4);
    line(g, -3, -1, -6, -spread, "#eff3c8");
    line(g, -3, 1, -6, spread, "#eff3c8");
  }
  g.restore();
}

export function drawBird(g, bird, time) {
  const { x, y, facing, phase } = bird;
  const ink = "#33372b";
  rect(g, x - 6, y - 2, 12, 5, ink);
  rect(g, x - 5, y + 1, 9, 3, "#d4c862");
  rect(g, x + facing * 5 - 3, y - 5, 6, 5, ink);
  rect(g, x + facing * 6 - 1, y - 3, 3, 2, "#f2ecd3");
  rect(g, x + facing * 9 - 1, y - 3, 2, 1, ink);
  const lift = phase === "alert" ? 0 : Math.round(Math.sin(time * 26) * 5);
  line(g, x, y, x - facing * 7, y - 3 + lift, "#648072");
  line(g, x, y + 1, x - facing * 11, y + 2, ink);
}

export function drawFish(g, fish) {
  const x = 0,
    y = 0,
    facing = 1;
  const pixels = new Map();
  const context = g;
  const cosine = Math.cos(fish.angle),
    sine = Math.sin(fish.angle);
  g = {
    set fillStyle(value) {
      this.color = value;
    },
    fillRect(px, py, w, h) {
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const a = px + i,
            b = py + j;
          const xx = Math.round(fish.x + a * cosine - b * sine),
            yy = Math.round(fish.y + a * sine + b * cosine);
          pixels.set(xx + "," + yy, { x: xx, y: yy, color: this.color });
        }
    },
  };
  const wag = Math.round(Math.sin(fish.stride * 5) * 2);
  const ink = "#304b45",
    flesh = "#d5aa80";
  line(g, x - 9 * facing, y, x - 13 * facing, y - 4 + wag, flesh);
  line(g, x - 9 * facing, y, x - 13 * facing, y + 4 + wag, flesh);
  line(g, x - 13 * facing, y - 4 + wag, x - 13 * facing, y + 4 + wag, ink);
  for (let row = -3; row <= 3; row++)
    rect(
      g,
      x - 8 + Math.abs(row),
      y + row,
      16 - Math.abs(row) * 2,
      1,
      row === -3 ? ink : flesh,
    );
  for (let row = -2; row <= 2; row++)
    line(
      g,
      x - 6 * facing,
      y + row,
      x + (2 - Math.abs(row) * 3) * facing,
      y + row,
      ink,
    );
  rect(g, x + 5 * facing, y - 1, 1, 1, ink);
  rect(g, x + 4 * facing, y - 2, 1, 1, "#f5efd0");
  line(g, x - 1, y - 3, x - 3 * facing, y - 6, "#b48765");
  if (fish.mouth) rect(g, x + 8 * facing, y, 2, 1, "#f5efd0");
  for (const pixel of pixels.values())
    rect(context, pixel.x, pixel.y, 1, 1, pixel.color);
}

export function drawMeadow(g, time, foreground = false) {
  for (const [a, b] of grassPatches) {
    for (let x = a; x <= b; x += 3) {
      const tall = 10 + (x * 7 % 13);
      const sway = Math.sin(time * 1.2 + x * .2) * 1.2;
      if ((x % 2 === 0) !== foreground) continue;
      const ink = foreground ? "#526e3e" : "#81955a";
      line(g, x, 165, x - 2 + sway, 165 - tall, ink);
      line(g, x, 164, x + 3 + sway, 170 - tall, ink);
      if (x % 9 === 0) rect(g, x - 2 + sway, 163 - tall, 2, 3, "#b0a974");
    }
  }
}
