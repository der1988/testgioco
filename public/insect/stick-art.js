import { disk, line, rect } from "./art.js";
import { branches } from "./simulation.js";

const leafTones = [
  ["#54704c", "#789157", "#a0a871"],
  ["#65784d", "#8d9d60", "#b4b17b"],
  ["#486646", "#6d8753", "#94a36b"],
];

function leaf(g, x, y, angle, length, tones, narrow = false) {
  const c = Math.cos(angle), s = Math.sin(angle), width = narrow ? 2 : 3.2;
  for (let i = 0; i <= length; i++) {
    const f = i / length, half = Math.floor(Math.sin(f * Math.PI) * width);
    for (let j = -half; j <= half; j++) {
      const px = x + i * c - j * s, py = y + i * s + j * c;
      const tint = j === 0 && i < length - 2 ? tones[2] : j < 0 ? tones[1] : tones[0];
      rect(g, px, py, 1, 1, tint);
    }
  }
}

function branchesLayer(g, t) {
  for (const [k, [x, y, X, Y]] of branches.entries()) {
    const dx = X - x, dy = Y - y, length = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const c = dx / length, s = dy / length;
    const at = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    const bark = ["#5d6543", "#796f4b", "#586244"][k];
    const seam = ["#4c513b", "#5a5338", "#454f38"][k];
    const ridge = ["#a49d6e", "#aaa071", "#9aa46d"][k];
    for (const j of [9, 21, 33, 49, 66, 81, 92]) {
      const u = length * j / 100, parity = (j + k) % 2 ? -1 : 1;
      const twig = a + parity * (0.66 + (j % 7) * 0.045);
      const n = 9 + j % 9;
      const start = at(u, 0), end = [start[0] + n * Math.cos(twig), start[1] + n * Math.sin(twig)];
      line(g, ...start, ...end, seam);
      line(g, ...at(u + 1, -1), end[0], end[1] - 1, bark);
      const wind = Math.sin(t * (0.8 + k * 0.07) + j) * 0.15;
      leaf(g, ...end, twig + wind, 8 + j % 5, leafTones[k]);
      leaf(g, (start[0] + end[0]) * 0.5, (start[1] + end[1]) * 0.5,
        twig - parity * 0.94 + wind, 6 + j % 4, leafTones[(k + 1) % 3], true);
    }
    for (const d of [4, 3]) line(g, x + 2, y + d, X + 2, Y + d, "#788255");
    line(g, ...at(0, 1), ...at(length, 1), seam);
    line(g, x, y, X, Y, bark); // The visible centre line is the actual camouflage segment.
    line(g, ...at(1, -1.3), ...at(length - 1, -1.3), ridge);
    for (let u = 7; u < length - 4; u += 11) {
      line(g, ...at(u, 0), ...at(u + 2 + u % 5, 0), (u % 4) ? seam : ridge);
      if (u % 5 === 0) rect(g, ...at(u + 4, -2), 1, 1, "#b4a577");
    }
  }
}

export function drawStickRoom(g, t = 0) {
  rect(g, 0, 0, 320, 180, "#4c5f48");
  rect(g, 5, 5, 310, 170, "#adad79");
  for (const [x, y, r, color] of [
    [39, 42, 30, "#aaa875"], [120, 144, 26, "#a4a572"], [263, 65, 27, "#a5a775"],
    [297, 133, 16, "#a2a170"], [154, 52, 18, "#b6b380"],
  ]) disk(g, x, y, r, color);

  for (let i = 0; i < 145; i++) {
    const x = 8 + i * 143 % 299, y = 8 + (i * 73 + i * i * 29) % 163;
    rect(g, x, y, i % 4 + 1, 1, ["#a5a471", "#b5b283", "#a9aa75"][i % 3]);
    if (i % 9 === 0) rect(g, x + 2, y + 1, 1, 1, "#bbba8b");
  }
  for (const [x, y, r] of [[37, 143, 9], [23, 158, 12], [283, 35, 10], [303, 49, 7], [290, 153, 10]]) {
    disk(g, x + 2, y + 2, r, "#8d9163");
    disk(g, x, y, r - 1, "#858367");
    disk(g, x - 1, y - 2, r - 3, "#98967a");
    line(g, x - r * .42, y - r * .39, x + r * .4, y - r * .39, "#a6a688");
  }
  for (const [x, y, direction, length] of [[14, 14, .9, 32], [69, 17, 1.77, 21], [302, 162, 3.51, 30], [173, 166, 4.77, 23], [13, 114, -.2, 20], [299, 20, 2.67, 25]]) {
    const c = Math.cos(direction), s = Math.sin(direction);
    line(g, x, y, x + c * length, y + s * length, "#829263");
    for (let i = 8; i < length; i += 5) {
      const parity = i % 2 ? 1 : -1;
      leaf(g, x + c * i, y + s * i,
        direction + parity * .65 + Math.sin(t + i) * .1,
        4 + Math.floor((length - i) / 3), leafTones[2], true);
    }
  }
  branchesLayer(g, t);
  rect(g, 4, 5, 312, 1, "#81946b");
  rect(g, 4, 174, 312, 1, "#81946b");
  for (let x = 10; x < 309; x += 13) rect(g, x, 178, 5, 1, "#69825a");
}

export function drawStickAnimal(g, state, t = 0) {
  const { x, y, angle, camouflaged, walking = false, stride = 0 } = state;
  const c = Math.cos(angle), s = Math.sin(angle);
  const pos = (u, v) => [x + c * u - s * v, y + s * u + c * v];
  const edge = (u, v, U, V, dark) => line(g, ...pos(u, v), ...pos(U, V), dark);
  const ink = camouflaged ? "#595d3e" : "#334b33";
  const tint = camouflaged ? "#737550" : "#678253";
  const sheen = camouflaged ? "#92905f" : "#a8a968";
  const pad = camouflaged ? "#656446" : "#536946";
  const breathing = Math.sin(t * 2.45) * .35;
  for (let j = 0; j < 3; j++) {
    const u = 4 - 3.4 * j;
    for (const side of [-1, 1]) {
      // Alternating tripods, with distal tips leading the thin knee segments.
      const wave = walking ? Math.sin(stride * 2.3 + j * Math.PI + (side < 0 ? 0 : Math.PI)) : 0;
      const kick = u + (1 - j) * 1.9 + wave * 2.4;
      const spread = 5.2 + j * 0.32 - (walking ? Math.max(0, wave) * 1.2 : 0);
      edge(u, 0, kick + .8, side * 3.4, ink);
      edge(kick + .8, side * 3.4, kick - 1.4, side * spread, tint);
      edge(kick - 1.4, side * spread, kick - 3.1, side * spread, pad);
    }
  }
  edge(-11, 0, -6, breathing, tint);
  edge(-7, breathing, 7, 0, ink);
  edge(-6, -1 + breathing, 5, -1, tint);
  edge(-2, -1, 1, -1, sheen);
  edge(-5, 1, 2, 1, tint);
  edge(5, 0, 8, 0, ink);
  rect(g, ...pos(7, -1), 1, 1, camouflaged ? "#a19367" : "#dac689");
  for (const side of [-1, 1]) {
    const feeler = Math.sin(t * 3.1 + side * 2.4) * .8;
    edge(7, side * .6, 10, side * 2.1, ink);
    edge(10, side * 2.1, 13, side * 3.2 + feeler, tint);
  }
}

export function drawStickRoomPreview(g, t = 0) {
  drawStickRoom(g, t);
  const [a, b, c, d] = branches[0], f = 0.48 + Math.sin(t * .55) * .047;
  drawStickAnimal(g, {
    x: a + (c - a) * f, y: b + (d - b) * f + 11,
    angle: Math.atan2(d - b, c - a), stride: t * 7, walking: true,
  }, t);
}
