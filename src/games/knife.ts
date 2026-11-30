import { VerticalDive } from "../dive";
import { type Cartridge, arena, clamp, grid, levelOf, species } from "../kit";
const p = ["#171322", "#322940", "#90668c", "#cf777a", "#ffe3a8"] as const;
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
    const cords = grid(9, 1, (row) => ({
      x: 12,
      y: 52 + row * 66,
      w: 295,
      h: 2,
      kind: row % 3,
      hp: 1,
    }));
    let y = 39,
      vy = 32,
      level = 1,
      charge = 0,
      combo = 0,
      elapsed = 0;
    const dive = new VerticalDive(0.6);
    let done: "win" | "lose" | undefined;
    const width = () => 14 + level * 1.8;
    const camera = () => Math.max(0, y - 72);
    function grow() {
      charge++;
      const next = levelOf(charge, 2);
      if (next > level) fx.sound("power", next);
      level = next;
    }
    return {
      step(dt, i) {
        elapsed += dt;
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
        const blade = Math.sin(dive.angle),
          tip = width();
        const reach = Math.abs(blade) * tip * 0.72 + 3;
        for (const cord of cords) {
          if (!cord.hp || vy <= 0 || old > cord.y + 2 || y + reach < cord.y)
            continue;
          if (blade > 0.22 - level * 0.035 && vy > 26) {
            cord.hp = 0;
            combo++;
            grow();
            vy *= dive.locked ? 0.94 : 0.78;
            if (dive.locked) dive.consume(0.045);
            fx.effect(160, cord.y - camera(), p[cord.kind + 2], "break", 2);
          } else {
            dive.release();
            vy = -145 - level * 5;
            y = cord.y - reach - 1;
            combo = 0;
            if (blade < -0.28) {
              grow();
              fx.effect(160, y - camera(), species(level), "power", 2);
            } else fx.effect(160, y - camera(), p[4], "bounce");
          }
          break;
        }
        if (y < 30) {
          y = 30;
          vy = Math.abs(vy) * 0.8;
        }
        if (y > 632) done = cords.every((c) => !c.hp) ? "win" : "lose";
        if (elapsed > 95) done = "lose";
      },
      draw(d) {
        arena(d, p, elapsed);
        const offset = camera();
        for (const cord of cords) {
          const yy = cord.y - offset;
          if (!cord.hp || yy < 28 || yy > 169) continue;
          const sag = Math.max(0, 10 - Math.abs(cord.y - y)) * 0.65;
          d.line(13, yy, 160, yy + sag, p[cord.kind + 2], 2);
          d.line(160, yy + sag, 306, yy, p[cord.kind + 2], 2);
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
        `CORDS ${cords.filter((c) => c.hp).length}  COMBO ${combo}  POWER ${Math.round(100 * dive.fraction)}%`,
      score: () =>
        cords.filter((c) => !c.hp).length * 100 + Math.floor(clamp(y, 0, 632)),
      outcome: () => done,
      level: () => level,
    };
  },
};
