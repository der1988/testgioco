import { disk, line, rect } from "./art.js";

const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
const border = { l: 13, r: 306, t: 12, b: 168 };
const stones = [{x: 66,y: 53,r: 13},{x: 254,y: 117,r: 16},{x: 135,y: 140,r: 10},{x: 205,y: 45,r: 12}];

export function createGirino() {
  const state = { x: 118, y: 94, heading: 0, speed: 0, bend: 0, wakes: [] };
  let clock = 0, zone = 0, lastStroke = null, turn = 0;
  function step(dt, { x = 0 } = {}) {
    dt = clamp(dt, 0, 0.05);
    if (!dt) return;
    clock += dt;
    const intensity = Math.min(1, Math.abs(x));
    const side = intensity >= 0.36 ? Math.sign(x) : 0;
    if (side && side !== zone) {
      const elapsed = lastStroke ? clock - lastStroke.at : Infinity;
      const alternate = lastStroke && side !== lastStroke.side && elapsed < 0.85;
      if (alternate) {
        const symmetry = Math.min(intensity, lastStroke.intensity);
        const rhythm = clamp(1.17 - Math.abs(elapsed - 0.26), 0.52, 1);
        state.speed = Math.min(112, state.speed + (32 + 16 * rhythm) * symmetry);
        turn += side * ((intensity - symmetry) * 0.56 + (lastStroke.paired ? 0 : symmetry * 0.42));
        state.wakes.push({ x: state.x - Math.cos(state.heading) * 9, y: state.y - Math.sin(state.heading) * 9, age: 0 });
      } else {
        turn += side * intensity * 0.42;
        state.speed = Math.min(112, state.speed + 3 * intensity);
      }
      lastStroke = { at: clock, side, intensity, paired: Boolean(alternate) };
    }
    zone = side;
    const targetBend = clamp(x, -1, 1);
    state.bend += (targetBend - state.bend) * Math.min(1, 13 * dt);
    state.heading += turn * Math.min(1, 7 * dt);
    turn *= Math.exp(-7 * dt);
    state.speed *= Math.exp(-1.32 * dt);
    state.x += Math.cos(state.heading) * state.speed * dt;
    state.y += Math.sin(state.heading) * state.speed * dt;
    const limitedX = clamp(state.x, border.l, border.r);
    const limitedY = clamp(state.y, border.t, border.b);
    if (limitedX !== state.x || limitedY !== state.y) {
      const hx = Math.cos(state.heading);
      const hy = Math.sin(state.heading);
      state.heading = Math.atan2(limitedY !== state.y ? -hy : hy, limitedX !== state.x ? -hx : hx);
      state.speed *= 0.24;
      state.x = limitedX;
      state.y = limitedY;
    }
    for (const {x, y, r} of stones) {
      const dx = state.x - x, dy = state.y - y, d = Math.hypot(dx, dy), margin = r + 5;
      if (d >= margin) continue;
      const normal = d > 0 ? Math.atan2(dy, dx) : state.heading + Math.PI;
      state.x = x + Math.cos(normal) * margin;
      state.y = y + Math.sin(normal) * margin;
      if (Math.cos(state.heading - normal) < 0) state.heading = 2 * normal - state.heading + Math.PI;
      state.speed *= 0.36;
    }
    for (const wake of state.wakes) wake.age += dt;
    state.wakes = state.wakes.filter((w) => w.age < 0.78);
  }
  return { state, step, draw: (ctx, t = 0) => scene(ctx, t, state) };
}

function drawPlant(g, x, y, h, t) {
  for (let i = 0; i < 3; i++) {
    let a = x + i * 2, b = y;
    for (let k = 1; k < 5; k++) {
      const xx = x + i * 2 + (i - 1) * k * 1.9 + Math.sin(t * 0.8 + x + k * 0.44) * k * 0.62;
      const yy = y - k * (h - Math.abs(i - 1) * 10) / 4;
      line(g, a, b, xx, yy, i === 1 ? "#83a284" : "#547e71");
      if (k % 2) rect(g, xx - 2, yy, 5, 1, "#6f9579");
      a = xx; b = yy;
    }
  }
}

function scene(g, t, s) {
  rect(g, 0, 0, 320, 180, "#304951");
  rect(g, 5, 5, 310, 170, "#648c87");
  for (let y = 7; y < 175; y += 14)
    rect(g, 7, y, 306, 13, y < 63 ? "#688e89" : y < 126 ? "#5d857f" : "#577d75");
  for (let i = 0; i < 57; i++) {
    const x = 10 + (i * 43) % 299, y = 8 + (i * 31) % 162;
    rect(g, x, y, 2 + i % 4, 1, i % 3 ? "#567c75" : "#80998c");
    if (i % 5 === 1) rect(g, x + Math.sin(t * 0.62 + i) * 4, y - 2, 4, 1, "#8ca799");
  }
  for (const {x,y,r} of stones) {
    disk(g,x+2,y+2,r,"#416661");
    disk(g,x,y,r,"#52746d");
    disk(g,x-2,y-2,r-2,"#68877a");
    line(g,x-r/2,y-3,x+r/3,y-r/2,"#91a391");
  }
  drawPlant(g, 23, 152, 40, t);
  drawPlant(g, 82, 155, 28, t);
  drawPlant(g, 283, 71, 33, t);
  drawPlant(g, 259, 52, 26, t);
  for (const wake of s.wakes) {
    const r = 2 + wake.age * 10, c = wake.age < 0.25 ? "#a4b9a2" : "#789d92";
    line(g, wake.x-r, wake.y, wake.x-2, wake.y-2, c);
    line(g, wake.x+2, wake.y+2, wake.x+r, wake.y, c);
  }
  const ca = Math.cos(s.heading), sa = Math.sin(s.heading);
  const local = (x, y) => [s.x + ca*x-sa*y, s.y+sa*x+ca*y];
  let p = local(-3, 0);
  for (let i = 1; i < 7; i++) {
    const flex = s.bend * i * 1.04 + Math.sin(i * 0.72 - t * 5) * (s.speed / 65 + 0.23) * i * 0.51;
    const q = local(-3 - i*2.7, flex);
    line(g, ...p, ...q, i < 5 ? "#344a4b" : "#4e655d");
    if (i < 5) line(g,p[0],p[1]-1,q[0],q[1]-1,"#7f8e71");
    p = q;
  }
  disk(g, s.x+1, s.y+1, 6, "#46675c");
  disk(g, s.x, s.y, 6, "#333f41");
  disk(g, s.x-1, s.y-1, 4, "#526859");
  const eye = local(3, -2.4);
  rect(g, eye[0], eye[1], 2, 1, "#c8ca99");
}
export function drawGirinoPreview(g, t = 0) {
  scene(g, t, {
    x: 150 + 21 * Math.sin(t * 0.63), y: 94, heading: 0.1,
    speed: 55, bend: Math.sin(t * 5) * 0.75, wakes: [{x: 132, y: 95, age: 0.23}],
  });
}
