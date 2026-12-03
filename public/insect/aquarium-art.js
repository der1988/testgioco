import { line, rect } from "./art.js";

const tones = {
  outline: "#344e4c", rim: "#718676", top: "#829d86",
  flank: "#b3b99a", silver: "#cfd4b0", belly: "#929f81",
  amber: "#c8ac83", stripe: "#52675a", fin: "#77958a",
  finRay: "#a7bba1", eye: "#283f43", gleam: "#eee5c3",
};

// A roll around the head-to-tail axis affects only the projected dorsal depth.
// The belly is never drawn above the back on either side of a vertical turn.
export function rasboraRollProjection(angle) {
  const view = Math.cos(angle);
  const x = Math.max(-1, Math.min(1, view / 0.43));
  return x * (1.5 - 0.5 * x * x);
}

export function drawRasbora(g, fish) {
  // The head is anchored to the simulated pose. The travelling wave only
  // bends the soft rear of the body and grows into the forked tail.
  const phase = (fish.stride ?? 0) * 2.85;
  const speed = Math.min(1, Math.hypot(fish.vx ?? 0, fish.vy ?? 0) / 80);
  const a = Math.cos(fish.angle), b = Math.sin(fish.angle);
  const roll = rasboraRollProjection(fish.angle);
  const pixels = new Map();
  const local = {
    fillStyle: tones.outline,
    fillRect(x, y, w, h) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const dorsal = (y + j) * roll;
        const xx = Math.round(fish.x + (x + i) * a - dorsal * b);
        const yy = Math.round(fish.y + (x + i) * b + dorsal * a);
        pixels.set(xx + "," + yy, [xx, yy, this.fillStyle]);
      }
    },
  };
  const bend = x => Math.sin(phase + x * 0.19) *
    Math.min(1, Math.max(0, (1 - x) / 12)) ** 1.65 * (1.42 + speed * .42);
  const back = bend(-8), tip = bend(-14);
  const spread = 2.8 + .6 * Math.cos(phase - 1.6);
  for (const side of [-1, 1]) {
    const tipY = tip + side * spread;
    line(local, -8, back, -14, tipY, tones.rim);
    line(local, -9, back, -13, tipY + side * .45, tones.finRay);
    line(local, -9, back, -12, tip + side * .95, tones.fin);
  }
  // Body cross-sections taper to the caudal stem and to a small, still snout.
  const radii = [0,1,1,1,2,2,2,3,3,3,3,3,3,3,2,2,1,0];
  for (let j = 0; j < radii.length; j++) {
    const x = j - 9, y = Math.round(bend(x)), r = radii[j];
    rect(local, x, y - r, 1, r * 2 + 1, tones.outline);
    if (r > 0) rect(local, x, y - r + 1, 1, r * 2 - 1, x > -3 ? tones.amber : tones.flank);
    if (r > 1) rect(local, x, y - r + 1, 1, 1, x > -5 ? tones.silver : tones.top);
    if (r > 1) rect(local, x, y + r - 1, 1, 1, tones.belly);
    if (x >= -7 && x <= 1) rect(local, x, y, 1, 1, tones.stripe);
  }
  line(local, -4, -2 + bend(-4), -2, -4 + bend(-2), tones.fin);
  const fin = Math.sin(phase * 1.43 + .7) * .75;
  line(local, 1, 1, -2, 3 + fin, tones.finRay);
  rect(local, 5, -1, 1, 1, tones.eye);
  rect(local, 6, 0, 1, 1, tones.gleam);
  // Visible feeding without moving the hitbox or the head.
  if (fish.mouth) rect(local, 8, 0, 1, 1, tones.gleam);
  for (const [x, y, color] of pixels.values()) rect(g, x, y, 1, 1, color);
}

function stone(g, x, y, width, tall) {
  for (let row = -tall; row <= tall; row++) {
    const span = Math.floor(width * Math.sqrt(1 - (row / tall) ** 2));
    rect(g, x - span + 1, y + row + 2, span * 2 + 1, 1, "#38575b");
    rect(g, x - span, y + row, span * 2 + 1, 1, row < -1 ? "#799186" : "#597671");
  }
  line(g, x - width * .54, y - 2, x + width * .41, y - tall + 1, "#8fa499");
}

function stems(g, x, floor, tall, t, phase) {
  for (const side of [-1, 0, 1]) {
    let a = x + side * 2, b = floor;
    for (let j = 1; j <= 6; j++) {
      const sway = Math.sin(t * .75 + phase + j * .38) * j * .72;
      const X = x + side * (2 + j * 1.4) + sway;
      const Y = floor - j / 6 * (tall - 12 * Math.abs(side));
      line(g, a - 1, b, X - 1, Y, "#406b65");
      line(g, a, b, X, Y, side ? "#67927c" : "#7f9d83");
      if (j % 2 && Y < floor - 18) {
        const turn = j === 3 ? -1 : 1;
        line(g, X, Y, X + (4 + j) * turn, Y - 4, "#6a957b");
        rect(g, X + (4 + j) * turn - 1, Y - 4, 3, 1, "#83a388");
      }
      a = X; b = Y;
    }
  }
}

export function drawAquariumRoom(g, t) {
  rect(g, 0, 0, 320, 180, "#263e48");
  const bands = ["#577c7b", "#4b7173", "#41656b", "#395b65", "#345460", "#2f4d57"];
  bands.forEach((color, i) => rect(g, 5, 5 + i * 28, 310, 28, color));
  for (let k = 0; k < 6; k++) {
    const x = 26 + 51 * k + Math.sin(t * .55 + k) * 4;
    rect(g, x - 12, 8 + k % 2, 28, 1, "#77948c");
    line(g, x, 11, x + 23, 68 + k % 3 * 11, "#547a79");
  }
  for (let i = 0; i < 36; i++) {
    const x = 9 + (i * 43) % 299 + Math.sin(t * .62 + i * .45) * 2;
    const y = 16 + (i * 41) % 140;
    rect(g, x, y, 1 + i % 3, 1, i % 7 ? "#547779" : "#78978f");
  }
  for (let x = 5; x < 315; x++) {
    const y = Math.round(158 + 2.8 * Math.cos(x * .046) + 1.8 * Math.sin(x * .15));
    rect(g, x, y, 1, 175 - y, "#5e7d72");
    rect(g, x, y + 6, 1, 169 - y, "#4e7068");
    if (x % 3) rect(g, x, y, 1, 1, "#789187");
  }
  for (let i = 0; i < 36; i++)
    rect(g, 9 + (i * 41) % 302, 162 + (i * 17) % 11, 1 + i % 4, 1, i % 3 ? "#738e80" : "#8fa18f");
  for (const [x,y,w,h] of [[24,161,13,6],[66,166,9,3],[226,161,12,5],[269,162,20,7],[289,165,10,5]])
    stone(g,x,y,w,h);
  for (const [x,y,h] of [[20,162,45],[55,161,32],[86,162,39],[248,159,39],[286,161,55],[303,160,29]])
    stems(g,x,y,h,t,x*.15);
  for (let i = 0; i < 10; i++) {
    const y = 168 - (t * (4 + i % 3) + i * 19) % 150;
    const x = 15 + i * 31 + Math.sin(t + i * .6) * 2;
    rect(g, x, y, 1, 1, "#9db4a6");
    if (i % 3 === 1) rect(g, x - 1, y + 1, 2, 1, "#759990");
  }
  for (const x of [3,314]) for (const y of [2,175]) {
    rect(g, x, y, 3, 3, "#446b65");
    rect(g, x + 1, y + 1, 1, 1, "#789688");
  }
}

export function drawAquariumRoomPreview(g, t) {
  drawAquariumRoom(g, t);
  drawRasbora(g, {x: 154 + Math.cos(t * .8) * 7, y: 92 + Math.sin(t * 1.2) * 3, angle: -.15, stride: t * 2.7});
}
