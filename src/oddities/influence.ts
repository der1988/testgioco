import { ball, clamp, distance, integrate, paintBall, rand } from "../kit";
import { prototype, session } from "../experiments/common";
import type { Pixels } from "../pixels";
import { odd, slide } from "./common";

export const moth = odd(
  "MOTH LENS",
  "ARROWS LAMP   HOLD A DIM",
  "GUIDE THE MOTH WITHOUT TOUCHING IT",
  0,
  (fx, p) => {
    const lamp = { x: 106, y: 92 },
      b = ball(96, 90, 4);
    const flowers = [
      { x: 80, y: 53 },
      { x: 212, y: 66 },
      { x: 251, y: 135 },
      { x: 163, y: 126 },
      { x: 46, y: 101 },
      { x: 265, y: 45 },
      { x: 61, y: 146 },
      { x: 269, y: 145 },
      { x: 48, y: 43 },
      { x: 280, y: 95 },
    ];
    const shadow = { x: 156, y: 91 };
    let next = 0,
      warnings = 0,
      grace = 0;
    return session(p, 150, {
      step(dt, i, t) {
        slide(lamp, i, dt, 135);
        const attraction = i.held("a") ? -2.1 : 3.7 * (i.power ?? 1);
        b.vx += (lamp.x - b.x) * dt * attraction;
        b.vy += (lamp.y - b.y) * dt * attraction;
        b.vx *= Math.pow(0.15, dt);
        b.vy *= Math.pow(0.15, dt);
        integrate(b, dt);
        b.x = clamp(b.x, 14, 306);
        b.y = clamp(b.y, 30, 165);
        const f = flowers[next];
        if (f && distance(f, b) < 14) {
          next++;
          fx.effect(f.x, f.y, p[4], "power");
        }
        shadow.y = 94 + Math.sin(t * 1.9) * 38;
        shadow.x = 156 + Math.sin(t * 0.75) * 80;
        grace = Math.max(0, grace - dt);
        if (distance(b, shadow) < 19 && grace === 0) {
          warnings++;
          grace = 0.8;
          b.vx = -b.vx;
          b.vy = -b.vy;
          fx.effect(b.x, b.y, p[2], "impact", 2);
        }
      },
      draw(d, t) {
        for (const [j, f] of flowers.entries())
          d.ring(f.x, f.y, 8, j === next ? p[4] : p[1]);
        d.disk(shadow.x, shadow.y, 15, p[0]);
        d.ring(shadow.x, shadow.y, 16, p[2]);
        d.ring(lamp.x, lamp.y, 17, p[3]);
        d.disk(lamp.x, lamp.y, 3, p[4]);
        d.line(
          b.x - 4,
          b.y + Math.sin(t * 35) * 3,
          b.x + 4,
          b.y - Math.sin(t * 35) * 3,
          p[4],
          2,
        );
        paintBall(d, b, p[2]);
      },
      hud: () => `FLOWERS ${next}/10  SHOCKS ${warnings}/4`,
      score: () => next * 100,
      win: () => next === flowers.length,
      lose: () => warnings >= 4,
    });
  },
  (d, t, p) => {
    d.ring(40, 17, 8, p[3]);
    d.disk(17 + (t % 1) * 15, 17, 3, p[4]);
  },
);

export const skyStaple = odd(
  "SKY STAPLE",
  "ARROWS CURSOR   A PIN / UNPIN",
  "PIN MOVING CLOUDS OVER SITES TO MAKE RAIN",
  1,
  (fx, p) => {
    const hand = { x: 150, y: 70 };
    const plots = [43, 96, 152, 212, 268].map((x, j) => ({
      x,
      wet: 0,
      need: 2.7 + j * 0.23,
    }));
    const clouds = Array.from({ length: 6 }, (_, j) => ({
      x: 36 + j * 47,
      y: 50 + (j % 3) * 18,
      speed: 26 + (j % 2) * 7,
      pin: false,
    }));
    let free = 2;
    return session(p, 75, {
      step(dt, i) {
        slide(hand, i, dt, 115);
        if (i.pressed("a")) {
          const near = clouds.find(
            (c) => distance(c, hand) < 23 * (i.power ?? 1),
          );
          if (near && (near.pin || free > 0)) {
            free += near.pin ? 1 : -1;
            near.pin = !near.pin;
            fx.sound("metal");
          }
        }
        for (const c of clouds) {
          if (!c.pin) c.x = (c.x + c.speed * dt + 320) % 320;
          else
            for (const q of plots)
              if (Math.abs(q.x - c.x) < 25)
                q.wet = Math.min(q.need, q.wet + dt);
        }
      },
      draw(d, t) {
        for (const q of plots) {
          d.rect(q.x - 12, 147, 25, 12, p[1]);
          d.rect(q.x - 10, 156 - q.wet * 3, 20, q.wet * 3, p[3]);
        }
        for (const c of clouds) {
          d.disk(c.x, c.y, 10, p[3]);
          d.disk(c.x + 8, c.y + 3, 7, p[3]);
          d.rect(c.x - 12, c.y + 5, 29, 5, p[3]);
          if (c.pin) {
            d.rect(c.x - 1, c.y - 13, 3, 8, p[4]);
            for (let j = 0; j < 6; j++)
              d.rect(
                c.x + ((j % 3) - 1) * 5,
                c.y + 13 + ((t * 83 + j * 11) % 49),
                1,
                3,
                p[2],
              );
          }
        }
        d.ring(hand.x, hand.y, 7, p[4]);
      },
      hud: () =>
        `WET ${plots.filter((q) => q.wet >= q.need).length}/5  PINS ${free}`,
      score: () => Math.floor(plots.reduce((a, q) => a + q.wet, 0) * 100),
      win: () => plots.every((q) => q.wet >= q.need),
    });
  },
  (d, t, p) => {
    d.disk(29 + Math.sin(t * 4) * 7, 12, 7, p[3]);
    for (let j = 0; j < 4; j++)
      d.rect(27 + j * 4, 20 + ((t * 24 + j) % 9), 1, 3, p[4]);
  },
);

const pondPalette = ["#283930", "#476358", "#729183", "#abc19c", "#e7d8ad"] as const;
type PondWake = { x: number; y: number; age: number; power: number; direction: number };

function pondLine(d: Pixels, x: number, y: number, a: number, b: number, ink: string) {
  const size = Math.max(1, Math.ceil(Math.hypot(a - x, b - y)));
  for (let i = 0; i <= size; i++) d.rect(x + (a - x) * i / size, y + (b - y) * i / size, 1, 1, ink);
}

function pondOval(d: Pixels, x: number, y: number, rx: number, ry: number, ink: string) {
  for (let row = -ry; row <= ry; row++) {
    const span = Math.floor(rx * Math.sqrt(1 - (row / ry) ** 2));
    d.rect(x - span, y + row, 2 * span + 1, 1, ink);
  }
}

function pondRing(d: Pixels, x: number, y: number, r: number, squash: number, ink: string, offset = 0) {
  const count = Math.max(10, Math.ceil(r * 5));
  for (let i = 0; i < count; i++) {
    if ((i + offset) % 9 < 3) continue;
    const a = i / count * 2 * Math.PI;
    d.rect(x + Math.cos(a) * r, y + Math.sin(a) * r * squash, 1, 1, ink);
  }
}

function drawPond(d: Pixels, t: number) {
  d.rect(0, 24, 320, 156, "#6a8064");
  for (let i = 0; i < 80; i++) {
    const x = (i * 73 + 29) % 320, y = 24 + i * 57 % 154;
    d.rect(x, y, 2 + i % 5, 1, i % 3 ? "#778a68" : "#596f59");
  }
  for (let x = 7; x < 314; x++) {
    const edge = Math.max(0, 18 - Math.min(x - 7, 313 - x)) * .15;
    const high = 29 + Math.round(1.6 * Math.sin(x * 0.066) + edge);
    const low = 169 + Math.round(2.4 * Math.cos(x * 0.053) - edge);
    d.rect(x, high - 2, 1, low - high + 5, "#969874");
    d.rect(x, high, 1, low - high, "#80a088");
    if (x > 14 && x < 306) d.rect(x, high + 4, 1, low - high - 9, "#678e80");
    if (x > 24 && x < 298) d.rect(x, high + 10, 1, low - high - 22, "#578579");
    if (x > 49 && x < 269) {
      const sway = Math.round(Math.sin(x * .046) * 5);
      d.rect(x, 58 + sway, 1, 91 - sway, "#527e75");
    }
    if (x % 6 < 3) {
      d.rect(x, high, 1, 1, "#adb291");
      d.rect(x, low, 1, 1, "#768a66");
    }
  }
  for (let i = 0; i < 53; i++) {
    const x = 14 + (i * 59 + Math.round(Math.sin(t * .75 + i) * 5)) % 287;
    const y = 37 + i * 47 % 125;
    d.rect(x, y, 3 + i % 14, 1, i % 6 === 1 ? "#83a997" : "#699286");
    if (i % 7 === 0) d.rect(x - 4, y + 3, 5, 1, "#6d9a8b");
  }
  for (const [i, x] of [15, 33, 75, 110, 211, 266, 293, 302].entries()) {
    const down = i % 3 !== 1, y = down ? 174 : 28;
    const side = i % 2 ? -1 : 1;
    const h = 9 + i * 7 % 14;
    const bow = Math.sin(t * (0.87 + i * .025) + i) * 1.7;
    const a = x + side * 4 + bow, b = y + (down ? -h : h);
    pondLine(d, x, y, a, b, "#5a7758");
    pondLine(d, x, y, a + 8, b + (down ? 5 : -5), "#78936a");
    d.rect(a - 1, b, 2, 2, "#a29a68");
  }
  for (const [i, x, y] of [[0, 35, 44], [1, 81, 151], [2, 164, 47], [3, 244, 44], [4, 287, 146]]) {
    const bob = Math.sin(t * .91 + i) * 1.35;
    pondOval(d, x + bob, y + 1, 7 + i % 2, 3, "#446e5d");
    pondOval(d, x + bob - 1, y, 6 + i % 2, 2, "#719364");
    pondLine(d, x + bob, y, x + bob + 8, y - 2, "#618b78");
    d.rect(x + bob - 4, y - 1, 3, 1, "#a3ad76");
  }
}

function drawPondGate(d: Pixels, x: number, y: number, active: boolean, visited: boolean, t: number, scale = 1) {
  const phase = ((t % 1.45) + 1.45) % 1.45 / 1.45;
  if (active) {
    pondRing(d, x, y, (9 + phase * 7) * scale, .88, phase > .68 ? "#a3c6a9" : "#e2d6a5");
    pondRing(d, x, y, 15 * scale, .94, "#a0c1a7", 4);
    d.rect(x - 1, y, 2, 1, "#e5d9ae");
  } else pondRing(d, x, y, 14.5 * scale, .94, visited ? "#658e83" : "#89ac99");
}

function legTip(x: number, y: number, angle: number, side: -1 | 1, stroke: number) {
  const back = -5 - stroke * 7;
  const span = side * (11 - Math.abs(stroke) * 2.1);
  return { x: x + Math.cos(angle) * back - Math.sin(angle) * span,
    y: y + Math.sin(angle) * back + Math.cos(angle) * span };
}

function drawPondWake(d: Pixels, wake: PondWake) {
  const r = 1.8 + wake.age * (12 + wake.power * 9);
  pondRing(d, wake.x, wake.y, r, .7, wake.age < .23 ? "#d2d7ab" : wake.age < .56 ? "#a5c2a8" : "#80a798",
    wake.direction < 0 ? 5 : 0);
  if (wake.age < .3 && wake.power >= .6) {
    const n = wake.age * 20;
    d.rect(wake.x - n, wake.y + n * .4, 1, 1, "#dce0bb");
    d.rect(wake.x + n * .65, wake.y - n * .71, 1, 1, "#ced6b2");
  }
}

function drawDivingBeetle(d: Pixels, x: number, y: number, angle: number, left: number, right: number, t: number, speed: number) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const local = (a: number, b: number): [number, number] => [x + a * cos - b * sin, y + a * sin + b * cos];
  const l = (a: number, b: number, c: number, e: number, ink: string) => pondLine(d, ...local(a, b), ...local(c, e), ink);
  const dot = (a: number, b: number, ink: string) => d.rect(...local(a, b), 1, 1, ink);
  for (const side of [-1, 1] as const) {
    const stroke = side === -1 ? left : right;
    const shimmer = Math.sin(t * (4 + Math.min(7, speed * 0.22)) + side) * (speed > 2 ? 0.7 : 0.42);
    for (const a of [1, 3]) {
      const seam = a + 2 + shimmer;
      l(a, side * 2, seam, side * 5, "#4f5b49");
      l(seam, side * 5, seam - 2, side * 6, "#465644");
    }
    const knee = -3 - stroke * 3;
    l(-2, side * 3, knee, side * 7, "#495646");
    const tip = legTip(x, y, angle, side, stroke);
    pondLine(d, ...local(knee, side * 7), tip.x, tip.y, "#56634e");
    if (Math.abs(stroke) > .27) pondLine(d, ...local(knee - 1, side * 7), tip.x - cos, tip.y - sin, "#887d5b");
  }
  for (let row = -3; row <= 3; row++) {
    const trim = row === -3 ? "#b3a174" : row === 3 ? "#7f7954" : "#3e4d3e";
    l(-7 + Math.abs(row) * .61, row, 4 - Math.abs(row) * .63, row, trim);
  }
  l(-5, -2, 2, -2, "#626b52");
  l(-6, 1, 1, 1, "#495544");
  l(3, -2, 6, -1, "#59624a");
  l(3, 2, 6, 1, "#495745");
  l(5, -1, 8, -3, "#536650");
  l(5, 1, 8, 3, "#536650");
  dot(0, 0, "#394a3b");
  dot(6, 0, "#d0bd88");
}

export const parity = prototype(
  "PARITY OAR",
  "UP DOWN LEFT LEG   I K RIGHT LEG",
  "PADDLE THE BEETLE THROUGH FIVE RIPPLES",
  pondPalette,
  (fx) => {
    const p = pondPalette;
    const beetle = ball(47, 95, 5);
    let wakes: PondWake[] = [];
    const wakeCooldown = [0, 0];
    let heading = 0,
      next = 0,
      last = "",
      streak = 0,
      left = 0,
      right = 0,
      previousLeft = 0,
      previousRight = 0,
      spin = 0;
    const gates = [
      { x: 83, y: 92 },
      { x: 129, y: 69 },
      { x: 183, y: 104 },
      { x: 232, y: 133 },
      { x: 273, y: 102 },
    ];
    return session(p, 70, {
      step(dt, i) {
        for (const w of wakes) w.age += dt;
        wakes = wakes.filter((w) => w.age < 0.79);
        wakeCooldown[0] = Math.max(0, wakeCooldown[0] - dt);
        wakeCooldown[1] = Math.max(0, wakeCooldown[1] - dt);
        // A stroke works away from centre; recovery does not undo the thrust.
        const strokeAxis = (value: number) => {
          const magnitude = Math.abs(value);
          return magnitude <= 0.12 ? 0 : Math.sign(value) * Math.min(1, (magnitude - 0.12) / 0.88);
        };
        left = strokeAxis(i.y);
        right = strokeAxis(i.ry ?? 0);
        for (const [side, stroke, previous] of [
          ["left", left, previousLeft],
          ["right", right, previousRight],
        ] as const) {
          const prior = Math.sign(previous) === Math.sign(stroke) ? Math.abs(previous) : 0;
          const increase = Math.max(0, Math.abs(stroke) - prior);
          if (increase === 0) continue;
          const thrust = Math.sign(stroke) * increase;
          // Screen-down is a backward kick, driving the beetle forwards.
          spin += (side === "left" ? 1 : -1) * thrust * 1.6;
          const impulse = thrust * 39 * (i.power ?? 1);
          beetle.vx += Math.cos(heading) * impulse;
          beetle.vy += Math.sin(heading) * impulse;
          const slot = side === "left" ? 0 : 1;
          if (!wakeCooldown[slot]) {
            const tip = legTip(beetle.x, beetle.y, heading, side === "left" ? -1 : 1, stroke);
            wakes.push({ ...tip, age: 0, power: Math.abs(stroke), direction: Math.sign(stroke) });
            wakeCooldown[slot] = 0.054;
          }
          if (prior === 0) {
            streak = side === last ? 0 : Math.min(4, streak + 1);
            last = side;
            fx.sound("water");
          }
        }
        previousLeft = left;
        previousRight = right;
        heading += spin * dt;
        spin *= Math.exp(-dt * 5);
        beetle.vx *= Math.pow(0.26, dt);
        beetle.vy *= Math.pow(0.26, dt);
        integrate(beetle, dt);
        if (beetle.x < 14 || beetle.x > 306) {
          beetle.x = clamp(beetle.x, 14, 306);
          beetle.vx *= -0.65;
        }
        if (beetle.y < 32 || beetle.y > 164) {
          beetle.y = clamp(beetle.y, 32, 164);
          beetle.vy *= -0.65;
        }
        if (gates[next] && distance(beetle, gates[next]) < 17) {
          next++;
          fx.effect(beetle.x, beetle.y, p[4], "power");
        }
      },
      draw(d, t) {
        drawPond(d, t);
        gates.forEach((g, j) => drawPondGate(d, g.x, g.y, j === next, j < next, t));
        for (const w of wakes) drawPondWake(d, w);
        drawDivingBeetle(d, beetle.x, beetle.y, heading, left, right, t, Math.hypot(beetle.vx, beetle.vy));
      },
      hud: () => `RIPPLES ${next}/5  ALTERNATION ${streak}`,
      score: () => next * 110 + streak,
      win: () => next === 5,
    });
  },
  (d, t) => {
    d.rect(9, 2, 46, 31, "#789271");
    d.rect(12, 4, 39, 27, "#537d70");
    d.rect(9, 13, 6, 8, "#88956c");
    d.rect(47, 21, 8, 8, "#899b76");
    const l = Math.sin(t * 5), r = Math.sin(t * 5 + 2.2);
    drawPondGate(d, 41, 15, true, false, t, 0.48);
    drawDivingBeetle(d, 26 + Math.sin(t * 2.4) * 2, 20, -0.22, l, r, t, 12);
  },
);

export const silt = odd(
  "SILT WHEEL",
  "LEFT RIGHT TURN   HOLD A OPEN SCOOPS",
  "LOAD WET SILT THEN DRAIN IT IN THE UPPER TANK",
  3,
  (fx, p) => {
    const grains = Array.from({ length: 40 }, (_, j) => ({
      x: rand(121, 199),
      y: rand(137, 153),
      phase: j * 0.72,
    }));
    let angle = 0,
      stored = 0,
      delivered = 0;
    return session(p, 65, {
      step(dt, i) {
        angle += i.x * dt * 2.5;
        if (!i.held("a")) return;
        const paddle = {
          x: 160 + Math.cos(angle) * 56,
          y: 97 + Math.sin(angle) * 52,
        };
        if (paddle.y > 120) {
          const n = grains.findIndex(
            (g) => distance(g, paddle) < 13 * (i.power ?? 1),
          );
          if (n >= 0 && stored < 10) {
            grains.splice(n, 1);
            stored++;
            fx.sound("bounce");
          }
        } else if (paddle.y < 62 && stored) {
          delivered += stored;
          stored = 0;
          fx.effect(paddle.x, paddle.y, p[4], "power", 2);
        }
      },
      draw(d, t) {
        d.rect(107, 125, 106, 34, p[1]);
        d.rect(113, 40, 95, 14, p[2]);
        d.ring(160, 97, 52, p[2]);
        for (const g of grains)
          d.rect(g.x + Math.sin(t + g.phase), g.y, 2, 2, p[3]);
        for (let j = 0; j < 4; j++) {
          const a = angle + (j * Math.PI) / 2,
            x = 160 + Math.cos(a) * 56,
            y = 97 + Math.sin(a) * 52;
          d.line(160, 97, x, y, p[2]);
          d.rect(x - 5, y - 3, 11, 6, j ? p[3] : p[4]);
        }
      },
      hud: () => `IN TANK ${delivered}/22  LOAD ${stored}`,
      score: () => delivered * 110 + stored,
      win: () => delivered >= 22,
    });
  },
  (d, t, p) => {
    d.ring(30, 17, 11, p[2]);
    d.line(
      30,
      17,
      30 + Math.cos(t * 4) * 11,
      17 + Math.sin(t * 4) * 11,
      p[4],
      2,
    );
  },
);

export const harbor = odd(
  "PAPER HARBOR",
  "ARROWS GUST   HOLD A BLOW",
  "PUSH THREE PAPER BOATS INTO THE MOORINGS",
  4,
  (fx, p) => {
    const fan = { x: 51, y: 102 };
    const boats = [ball(74, 62, 5), ball(48, 100, 5), ball(79, 137, 5)].map(
      (b) => ({ ...b, home: false }),
    );
    return session(p, 70, {
      step(dt, i, t) {
        slide(fan, i, dt, 130);
        for (const b of boats) {
          if (b.home) continue;
          const dist = Math.max(6, distance(b, fan));
          if (i.held("a") && dist < 71 * (i.power ?? 1)) {
            b.vx += ((b.x - fan.x) / dist) * 168 * dt;
            b.vy += ((b.y - fan.y) / dist) * 168 * dt;
          }
          b.vx *= Math.pow(0.22, dt);
          b.vy *= Math.pow(0.22, dt);
          b.vy += Math.sin(t + b.x / 60) * 8 * dt;
          integrate(b, dt);
          b.x = clamp(b.x, 14, 302);
          b.y = clamp(b.y, 32, 163);
          if (b.x > 277 && b.y > 64 && b.y < 139) {
            b.home = true;
            fx.effect(b.x, b.y, p[4], "power");
          }
        }
      },
      draw(d, t) {
        d.rect(277, 61, 26, 81, p[1]);
        d.line(277, 64, 277, 138, p[4]);
        for (const b of boats) {
          d.line(b.x - 6, b.y, b.x + 6, b.y, p[4], 3);
          d.line(b.x, b.y, b.x + 2, b.y - 8, p[3], 2);
        }
        d.ring(fan.x, fan.y, 7, p[4]);
        d.line(
          fan.x,
          fan.y,
          fan.x + Math.cos(t * 20) * 6,
          fan.y + Math.sin(t * 20) * 6,
          p[3],
        );
      },
      hud: () => `MOORED ${boats.filter((b) => b.home).length}/3`,
      score: () =>
        boats.filter((b) => b.home).length * 300 +
        Math.floor(boats.reduce((a, b) => a + b.x, 0)),
      win: () => boats.every((b) => b.home),
    });
  },
  (d, t, p) => {
    const x = 17 + (t % 2) * 13;
    d.line(x, 24, x + 18, 24, p[3], 3);
    d.line(x + 7, 23, x + 10, 10, p[4], 2);
  },
);

export const rangeBell = odd(
  "RANGE BELL",
  "ARROWS MOVE   A RING",
  "FIND THE HIDDEN BELL BY RINGING CLOSER",
  5,
  (fx, p) => {
    const dial = { x: 160, y: 100 };
    let found = 0,
      range = 0,
      flash = 0,
      misses = 0;
    let bell = { x: rand(33, 285), y: rand(45, 148) };
    return session(p, 68, {
      step(dt, i) {
        slide(dial, i, dt, 126);
        flash = Math.max(0, flash - dt);
        if (i.pressed("a") && !flash) {
          range = distance(dial, bell);
          flash = 0.38;
          if (range < 13 * (i.power ?? 1)) {
            found++;
            fx.effect(dial.x, dial.y, p[4], "power");
            bell = { x: rand(33, 285), y: rand(45, 148) };
          } else {
            misses++;
            fx.sound(
              range < 43 ? "metal" : "bounce",
              Math.round(10 - range / 31),
            );
          }
        }
      },
      draw(d) {
        d.ring(dial.x, dial.y, 5, p[4]);
        if (flash) d.ring(dial.x, dial.y, Math.min(88, range), p[3]);
      },
      hud: () => `BELLS ${found}/5  LAST RANGE ${Math.round(range)}`,
      score: () => found * 200 + Math.max(0, 150 - misses * 2),
      win: () => found >= 5,
    });
  },
  (d, t, p) => {
    d.disk(31, 18, 4, p[4]);
    d.ring(31, 18, 5 + (t % 1) * 11, p[3]);
  },
);
export const influenceGames = [
  moth,
  skyStaple,
  parity,
  silt,
  harbor,
  rangeBell,
];
