import { ball, clamp, distance, integrate, paintBall, rand } from "../kit";
import { session } from "../experiments/common";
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

export const parity = odd(
  "PARITY OAR",
  "A LEFT STROKE   S RIGHT STROKE",
  "ALTERNATE STROKES TO AIM AND CROSS THE BUOYS",
  2,
  (fx, p) => {
    const boat = ball(47, 95, 5);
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
        const pressureLeft =
          i.leftTrigger ?? Number(i.held("a") || i.pressed("a"));
        const pressureRight =
          i.rightTrigger ?? Number(i.held("s") || i.pressed("s"));
        left = Math.max(0, left - dt * 3);
        right = Math.max(0, right - dt * 3);
        for (const [side, pressure, previous] of [
          ["a", pressureLeft, previousLeft],
          ["s", pressureRight, previousRight],
        ] as const) {
          const increase = Math.max(0, pressure - previous);
          if (increase <= 0.015) continue;
          const sign = side === "a" ? 1 : -1;
          spin += sign * increase * 1.6;
          const impulse = increase * 39 * (i.power ?? 1);
          boat.vx += Math.cos(heading) * impulse;
          boat.vy += Math.sin(heading) * impulse;
          if (side === "a") left = pressure;
          else right = pressure;
          if (previous < 0.1) {
            streak = side === last ? 0 : Math.min(4, streak + 1);
            last = side;
            fx.sound("bounce");
          }
        }
        previousLeft = pressureLeft;
        previousRight = pressureRight;
        heading += spin * dt;
        spin *= Math.exp(-dt * 5);
        boat.vx *= Math.pow(0.26, dt);
        boat.vy *= Math.pow(0.26, dt);
        integrate(boat, dt);
        if (boat.x < 14 || boat.x > 306) {
          boat.x = clamp(boat.x, 14, 306);
          boat.vx *= -0.65;
        }
        if (boat.y < 32 || boat.y > 164) {
          boat.y = clamp(boat.y, 32, 164);
          boat.vy *= -0.65;
        }
        if (gates[next] && distance(boat, gates[next]) < 17) {
          next++;
          fx.effect(boat.x, boat.y, p[4], "power");
        }
      },
      draw(d) {
        for (const [sign, stroke] of [
          [-1, left],
          [1, right],
        ]) {
          const ax = boat.x - Math.sin(heading) * sign * 4,
            ay = boat.y + Math.cos(heading) * sign * 4;
          const angle = heading + sign * (1.1 + stroke * 0.8);
          d.line(
            ax,
            ay,
            ax + Math.cos(angle) * 12,
            ay + Math.sin(angle) * 12,
            p[3],
          );
          if (stroke > 0)
            d.ring(
              ax + Math.cos(angle) * 12,
              ay + Math.sin(angle) * 12,
              2 + (1 - stroke) * 7,
              p[2],
            );
        }
        gates.forEach((g, j) => {
          d.ring(g.x, g.y, 15, j === next ? p[4] : p[2]);
        });
        d.line(
          boat.x - Math.cos(heading) * 6,
          boat.y - Math.sin(heading) * 6,
          boat.x + Math.cos(heading) * 8,
          boat.y + Math.sin(heading) * 8,
          p[4],
          5,
        );
        d.line(
          boat.x - Math.sin(heading) * 8,
          boat.y + Math.cos(heading) * 8,
          boat.x + Math.sin(heading) * 8,
          boat.y - Math.cos(heading) * 8,
          p[3],
        );
      },
      hud: () => `BUOYS ${next}/5  ALTERNATION ${streak}`,
      score: () => next * 110 + streak,
      win: () => next === 5,
    });
  },
  (d, t, p) => {
    d.line(20, 19, 40, 13, p[4], 3);
    d.line(27, 10 + Math.sin(t * 8) * 3, 31, 26, p[3]);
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
