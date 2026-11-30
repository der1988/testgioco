import {
  type Cartridge,
  clamp,
  levelOf,
  paintBall,
  rand,
  species,
} from "../kit";
const p = ["#182820", "#2d4130", "#688c5b", "#b1bd73", "#f1e7ba"] as const;
export const avalanche: Cartridge = {
  name: "AVALANCHE",
  controls: "LEFT RIGHT  STEER   A  JUMP",
  goal: "GATHER THE MOST MASS BEFORE THE FINISH",
  palette: p,
  preview(d, t) {
    d.line(10, 28, 49, 20, p[2]);
    d.disk(23 + Math.sin(t * 3) * 9, 17, 6, p[4]);
    d.rect(41, 21, 3, 4, p[3]);
  },
  create(fx) {
    const objects = Array.from({ length: 210 }, (_, j) => ({
      x: rand(25, 294),
      y: 65 + j * 11,
      r: 2 + Math.floor(j / 19) * 0.62,
      taken: false,
      type: Math.floor(j / 42),
    }));
    let y = 0,
      x = 160,
      time = 0,
      height = 0,
      vy = 0,
      mass = 0,
      level = 1,
      count = 0;
    let result: "win" | "lose" | undefined;
    const radius = () => 9 + level * 1.8;
    return {
      step(dt, i) {
        time += dt;
        y += dt * (45 + level * 2);
        x = clamp(
          x + i.x * (131 - level * 3) * dt,
          17 + radius(),
          303 - radius(),
        );
        if (i.pressed("a") && height === 0) {
          vy = 72 * (i.power ?? 1);
          fx.sound("bounce", level);
        }
        if (height || vy > 0) {
          height = Math.max(0, height + vy * dt);
          vy -= 160 * dt;
          if (!height) vy = 0;
        }
        for (const o of objects)
          if (
            !o.taken &&
            Math.hypot(o.x - x, o.y - y) < radius() + o.r + 4 &&
            height < 6
          ) {
            if (o.r <= radius() * 0.62) {
              o.taken = true;
              mass += Math.round(o.r * o.r);
              count++;
              fx.effect(o.x, 75, p[3], "impact");
            } else {
              x = clamp(x + (x < o.x ? -1 : 1) * 30 * dt, 25, 295);
              y -= 17 * dt;
            }
          }
        const n = levelOf(count, 4);
        if (n > level) {
          level = n;
          fx.sound("power", n);
        }
        if (y > 2400) result = mass >= 140 ? "win" : "lose";
        else if (time > 100) result = "lose";
      },
      draw(d) {
        for (let j = 0; j < 18; j++) {
          const yy = 28 + j * 8 - (y % 8);
          d.rect(14, yy, 292, 1, p[1]);
        }
        for (const o of objects) {
          const yy = 76 + o.y - y;
          if (o.taken || yy < 24 || yy > 170) continue;
          d.rect(o.x, yy, o.r * 1.5, o.r * 1.6, p[(o.type % 3) + 2]);
          if (o.type >= 2) d.rect(o.x - 1, yy - 2, o.r * 1.9, 2, p[3]);
        }
        paintBall(d, { x, y: 76 - height, r: radius() }, species(level));
        for (let j = 0; j < Math.min(count, 36); j++) {
          const a = j * 2.4 + y * 0.038;
          d.rect(
            x + Math.cos(a) * radius() * 0.8,
            76 - height + Math.sin(a) * radius() * 0.8,
            2 + (j % 3),
            2,
            p[2],
          );
        }
      },
      hud: () => `MASS ${mass}  DIST ${Math.floor(y / 24)}%`,
      score: () => mass,
      outcome: () => result,
      level: () => level,
    };
  },
};
