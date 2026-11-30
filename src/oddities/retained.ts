import { ball, clamp, distance, move, paintBall } from "../kit";
import { session } from "../experiments/common";
import { odd, slide } from "./common";

export const slackline = odd(
  "SLACKLINE",
  "LEFT RIGHT BALANCE   A CROUCH",
  "CROSS THE ROPE WITHOUT TIPPING",
  0,
  (fx, p) => {
    let tilt = 0,
      position = 18,
      fall = 0;
    return session(p, 75, {
      step(dt, i, t) {
        const wind = Math.sin(t * 1.75) * 0.48 + Math.sin(t * 4.2) * 0.32;
        tilt += dt * (wind + i.x * 2.1 * (i.power ?? 1) + tilt * 0.72);
        if (i.held("a")) tilt *= Math.exp(-2.9 * dt);
        position +=
          Math.max(0.2, 1 - Math.abs(tilt)) * (i.held("a") ? 13 : 28) * dt;
        fall = Math.abs(tilt) > 1.04 ? fall + dt : Math.max(0, fall - dt);
      },
      draw(d) {
        d.line(24, 104, 296, 104, p[2], 2);
        d.rect(19, 94, 5, 20, p[3]);
        d.rect(296, 94, 5, 20, p[3]);
        const x = Math.min(294, position);
        d.line(x, 105, x + tilt * 14, 89, p[4], 3);
        d.disk(x + tilt * 14, 86, 3, p[4]);
        d.line(x - 13, 97 - tilt * 12, x + 13, 97 + tilt * 12, p[3], 2);
      },
      hud: () =>
        `BALANCE ${Math.round((1 - Math.min(1, Math.abs(tilt))) * 100)}%`,
      score: () => Math.round(position),
      win: () => position >= 294,
      lose: () => fall > 0.65,
    });
  },
  (d, t, p) => {
    d.line(12, 25, 47, 25, p[2]);
    d.line(28, 25, 30 + Math.sin(t * 3) * 3, 13, p[4], 2);
  },
);

export const courier = odd(
  "ICE COURIER",
  "ARROWS SKATE",
  "BRAKE YOUR MOMENTUM AT EIGHT DELIVERY STOPS",
  2,
  (fx, p) => {
    const skater = ball(55, 94, 4),
      depots = Array.from({ length: 8 }, (_, j) => ({
        x: 37 + ((j * 113) % 248),
        y: 46 + ((j * 47) % 104),
      }));
    let parcel = 0;
    return session(p, 65, {
      step(dt, i) {
        move(skater, i, dt, 118, 2.2);
        const depot = depots[parcel];
        if (depot && distance(skater, depot) < 12 * (i.power ?? 1)) {
          parcel++;
          fx.effect(depot.x, depot.y, p[4], "power");
        }
      },
      draw(d) {
        const depot = depots[parcel];
        if (depot) {
          d.ring(depot.x, depot.y, 10, p[3]);
          d.rect(depot.x - 2, depot.y - 2, 4, 4, p[4]);
        }
        d.line(
          skater.x,
          skater.y,
          skater.x - skater.vx * 0.12,
          skater.y - skater.vy * 0.12,
          p[2],
        );
        paintBall(d, skater, p[4]);
      },
      hud: () => `DELIVERED ${parcel}/8`,
      score: () => parcel * 150,
      win: () => parcel >= 8,
    });
  },
  (d, t, p) => {
    d.ring(41, 16, 5, p[2]);
    d.line(12, 18, 17 + Math.sin(t * 4) * 7, 18, p[3]);
    d.disk(21 + Math.sin(t * 4) * 7, 18, 3, p[4]);
  },
);

export const split = odd(
  "SPLIT CURRENT",
  "ARROWS STEER BOTH   A MIRROR",
  "BRING BOTH CORES INTO THE MATCHED RINGS",
  5,
  (fx, p) => {
    const b = ball(160, 94, 4);
    let score = 0,
      flip = 1;
    const gate = () => ({
      x: 46 + ((score * 61) % 230),
      y: 55 + ((score * 29) % 78),
    });
    const twin = () => ({ x: 320 - b.x, y: flip > 0 ? 181 - b.y : b.y });
    const mirrorGate = () => ({
      x: 320 - gate().x,
      y: score % 2 ? gate().y : 181 - gate().y,
    });
    return session(p, 68, {
      step(dt, i) {
        if (i.pressed("a")) {
          flip *= -1;
          fx.sound("metal");
        }
        move(b, i, dt, 107);
        if (
          distance(b, gate()) < 14 * (i.power ?? 1) &&
          distance(twin(), mirrorGate()) < 15 * (i.power ?? 1)
        ) {
          fx.effect(gate().x, gate().y, p[4], "power", 2);
          score++;
        }
      },
      draw(d) {
        const a = gate(),
          q = mirrorGate(),
          n = twin();
        d.line(160, 33, 160, 163, p[1]);
        d.ring(a.x, a.y, 10, p[3]);
        d.ring(q.x, q.y, 10, p[2]);
        paintBall(d, b, p[4]);
        d.disk(n.x, n.y, 4, p[2]);
      },
      hud: () => `PAIRS ${score}/10`,
      score: () => score * 100,
      win: () => score >= 10,
    });
  },
  (d, t, p) => {
    const x = Math.sin(t * 4) * 8;
    d.line(30, 6, 30, 29, p[1]);
    d.disk(19 + x, 16 + x * 0.35, 3, p[4]);
    d.disk(41 - x, 16 - x * 0.35, 3, p[3]);
  },
);

export const bloom = odd(
  "BLOOM",
  "ARROWS MOVE   A BLOOM",
  "START A CHAIN OF BLOOMS BETWEEN THE BORDERS",
  2,
  (fx, p) => {
    const center = { x: 160, y: 100 };
    const seeds = Array.from({ length: 40 }, (_, j) => ({
      x: 49 + (j % 10) * 24,
      y: 51 + Math.floor(j / 10) * 27,
      age: -1,
    }));
    let radius = -1,
      origin = { ...center },
      energy = 1,
      opened = 0;
    return session(p, 75, {
      step(dt, i) {
        slide(center, i, dt);
        energy = Math.min(1, energy + dt * 0.33);
        if (i.pressed("a") && energy >= 0.26) {
          radius = 0;
          origin = { ...center };
          energy -= 0.26;
          fx.sound("power");
        }
        if (radius >= 0) {
          radius += dt * 105 * (i.power ?? 1);
          for (const seed of seeds)
            if (seed.age < 0 && Math.abs(distance(seed, origin) - radius) < 4)
              seed.age = 0;
          if (radius > 69 * (i.power ?? 1)) radius = -1;
        }
        for (const seed of seeds) {
          if (seed.age < 0 || seed.age >= 0.72) continue;
          seed.age += dt;
          if (seed.age < 0.72) continue;
          opened++;
          fx.effect(seed.x, seed.y, p[4], "bounce");
          for (const neighbor of seeds)
            if (neighbor.age < 0 && distance(seed, neighbor) < 27.5)
              neighbor.age = 0;
        }
      },
      draw(d) {
        for (const seed of seeds) {
          if (seed.age < 0) d.rect(seed.x, seed.y, 3, 3, p[2]);
          else {
            d.disk(
              seed.x,
              seed.y,
              seed.age < 0.72 ? 1 + seed.age * 5 : 5,
              p[3],
            );
            d.rect(seed.x, seed.y, 1, 1, p[4]);
          }
        }
        if (radius >= 0) d.ring(origin.x, origin.y, radius, p[2]);
        d.disk(center.x, center.y, 3, p[4]);
      },
      hud: () => `FLOWERS ${opened}/40  ENERGY ${Math.round(100 * energy)}%`,
      score: () => opened * 100,
      win: () => opened >= 40,
    });
  },
  (d, t, p) => {
    d.ring(30, 17, 3 + (t % 1) * 12, p[2]);
    for (let j = 0; j < 3; j++) d.disk(19 + j * 11, 17, 3, p[4]);
  },
);
