export const pigments = [
  ["#23283b", "#343e55", "#64728e", "#e9ce99"],
  ["#26322c", "#475840", "#748963", "#c5df89"],
  ["#111f28", "#203539", "#597460", "#f7df83"],
  ["#352720", "#54382c", "#aa725a", "#e9a874"],
  ["#342a22", "#5c4c35", "#957650", "#e3bb79"],
  ["#30382e", "#48543a", "#738656", "#c1cf8d"],
  ["#32272c", "#653e36", "#aa6f50", "#eeb583"],
  ["#29372e", "#46533d", "#8c9660", "#f1ce74"],
  ["#3c322b", "#68533e", "#a68661", "#e0ba8a"],
  ["#1b3039", "#294951", "#578487", "#a9dbca"],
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
  if (kind === 0 || kind === 1 || kind === 5 || kind === 7) {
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

export function bug(g, x, y, k, t, angle = 0) {
  const [, shadow, mid, col] = pigments[k];
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const pos = (u, v) => [x + u * cos - v * sin, y + u * sin + v * cos];
  const edge = (u, v, U, V, c) => line(g, ...pos(u, v), ...pos(U, V), c);
  const dot = (u, v, r, c) => disk(g, ...pos(u, v), r, c);
  const legs = k === 0 ? 4 : 3;
  const long = k === 9 ? 13 : k === 0 ? 10 : 7;
  for (const side of [-1, 1])
    for (let j = 0; j < legs; j++) {
      const at = (j - (legs - 1) / 2) * 3;
      const stride = Math.sin(t * 13 + j * 2 + side) * 2;
      const knee = at + (j - 1) * 3;
      edge(at, 0, knee, side * (long - 3), mid);
      edge(knee, side * (long - 3), knee + stride - 3, side * long, col);
    }
  if (k === 1) {
    for (const side of [-1, 1]) {
      edge(-4, side * 2, -11, side * 8, col);
      edge(-11, side * 8, -17, side * 3, mid);
    }
    edge(-12, 0, 6, 0, mid);
  }
  if (k === 5) {
    edge(-15, 0, 9, 0, mid);
    edge(-14, -1, 8, -1, col);
    edge(7, 0, 15, 3, col);
    edge(7, 0, 15, -3, col);
    return;
  }
  if (k === 2 || k === 7) {
    const wing = 3 + Math.abs(Math.sin(t * 62)) * 3;
    for (const side of [-1, 1]) {
      dot(-2, side * wing, 3, mid);
      edge(-7, side * wing, 2, side * wing, col);
    }
  }
  dot(-5, 0, k === 3 ? 4 : 5, mid);
  dot(0, 0, k === 3 ? 2 : 4, col);
  dot(k === 0 ? 4 : 6, 0, k === 0 ? 3 : 2, col);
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
  if (k === 2) dot(-8, 0, 2, "#f8e98f");
  if (k === 0) {
    dot(5, -1, 1, "#fff8dd");
    dot(5, 1, 1, "#fff8dd");
  } else {
    dot(7, -1, 1, shadow);
    edge(7, 0, 11, -4, mid);
    edge(7, 0, 11, 4, mid);
  }
}
