import { VerticalDive } from "../dive";
import { type Cartridge, arena, clamp, levelOf, species } from "../kit";
const p = ["#171322", "#322940", "#90668c", "#cf777a", "#ffe3a8"] as const;
const floor = 1540;
const cordCount = 21;
export const knife: Cartridge = {
  name: "KNIFE",
  controls: "A  FLICK",
  goal: "CUT EVERY CORD AND REACH THE FLOOR",
  palette: p,
  preview(d, t) {
    d.line(13, 25, 45, 25, p[3]);
    d.line(30, 17 + Math.sin(t * 5) * 8, 35, 10 + Math.sin(t * 5) * 8, p[4], 2);
  },
  create(fx) {
    const cords = Array.from({ length: cordCount }, (_, row) => ({
      y: 53 + row * 70,
      color: p[2 + (row % 3)],
      bend: 0,
      severed: 0,
    }));
    let y = 39,
      vy = 32,
      level = 1,
      charge = 0,
      combo = 0,
      cut = 0,
      elapsed = 0;
    const dive = new VerticalDive(0.6);
    let done: "win" | "lose" | undefined;
    const width = () => 14 + level * 1.8;
    const camera = () => Math.max(0, y - 72);
    function grow(amount: number) {
      charge += amount;
      const next = levelOf(charge, 3);
      if (next > level) fx.sound("power", next);
      level = next;
    }
    return {
      step(dt, i) {
        elapsed += dt;
        for (const cord of cords) cord.bend *= Math.exp(-dt * 9);
        if (i.pressed("a")) {
          vy = -123 - level * 3;
          dive.release();
          dive.angle += 0.2;
          fx.sound("bounce", level);
        }
        const old = y;
        vy = Math.min(185, vy + 220 * dt);
        if (
          dive.update(
            dt,
            3.8 + level * 0.19,
            vy > 28,
            (0.33 + level * 0.055) * (i.power ?? 1),
          )
        ) {
          fx.sound("power", level);
        }
        if (dive.locked) vy = Math.max(vy, 118);
        y += vy * dt;
        const blade = Math.sin(dive.angle);
        const length = width();
        const reach =
          Math.max(blade * length * 0.72, -blade * length * 0.55) + 2;
        for (const cord of cords) {
          const surface = cord.y + cord.bend;
          if (cord.severed || vy <= 0 || old > surface || y + reach < surface)
            continue;
          cord.bend = clamp(vy * 0.065, 3, 12);
          if (blade > 0.43 - level * 0.023 && vy > 47 - level * 1.7) {
            cord.severed = elapsed;
            cut++;
            combo++;
            grow(2);
            vy *= dive.locked ? 0.94 : 0.78;
            if (dive.locked) dive.consume(0.045);
            fx.effect(
              160,
              cord.y + cord.bend - camera(),
              cord.color,
              "break",
              2,
            );
            if (combo % 3 === 0) fx.sound("combo", level);
          } else {
            dive.release();
            const handleDown = blade < -0.3;
            vy = handleDown ? -140 - level * 5 : -85 - level * 2;
            y = surface - reach - 1;
            combo = 0;
            if (handleDown) {
              grow(1);
              fx.effect(160, y - camera(), species(level), "power", 2);
            } else fx.effect(160, y - camera(), cord.color, "elastic");
          }
          break;
        }
        if (y < 30) {
          y = 30;
          vy = Math.abs(vy) * 0.8;
        }
        if (y >= floor) done = cut === cords.length ? "win" : "lose";
        else if (elapsed > 115) done = "lose";
      },
      draw(d) {
        arena(d, p, elapsed);
        const offset = camera();
        for (const cord of cords) {
          const yy = cord.y - offset;
          if (yy < 28 || yy > 169) continue;
          const age = cord.severed ? elapsed - cord.severed : 0;
          if (age < 0.25) {
            const separation = age * 174;
            d.line(
              13,
              yy,
              160 - separation,
              yy + cord.bend - age * 13,
              cord.color,
              2,
            );
            d.line(
              160 + separation,
              yy + cord.bend - age * 13,
              306,
              yy,
              cord.color,
              2,
            );
          }
          d.rect(10, yy - 3, 5, 7, p[1]);
          d.rect(305, yy - 3, 5, 7, p[1]);
        }
        const len = width(),
          ux = Math.cos(dive.angle),
          uy = Math.sin(dive.angle),
          yy = y - offset;
        if (dive.locked) d.rect(158, yy - 47, 3, 23 * dive.fraction, p[3]);
        d.line(160 - ux * len * 0.55, yy - uy * len * 0.55, 160, yy, p[3], 3);
        d.line(
          160,
          yy,
          160 + ux * len * 0.72,
          yy + uy * len * 0.72,
          species(level),
          level > 7 ? 4 : 2,
        );
      },
      hud: () =>
        `CORDS ${cords.length - cut}  COMBO ${combo}  POWER ${Math.round(100 * dive.fraction)}%`,
      score: () => cut * 100 + Math.floor(clamp(y, 0, floor)),
      outcome: () => done,
      level: () => level,
    };
  },
};
