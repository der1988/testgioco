import {
  type Cartridge,
  clamp,
  levelOf,
  paintBall,
  rand,
  species,
} from "../kit";
import type { Pixels } from "../pixels";
const p = ["#182820", "#2d4130", "#688c5b", "#b1bd73", "#f1e7ba"] as const;
function debris(d: Pixels, x: number, y: number, r: number, type: number) {
  if (type === 0) d.rect(x - r / 2, y - r / 2, r, r, p[3]);
  if (type === 1) d.disk(x, y, r * 0.68, p[2]);
  if (type === 2) {
    d.rect(x - 1, y, 2, r, "#705943");
    d.disk(x, y - r * 0.25, r * 0.65, p[2]);
    d.rect(x, y - r * 0.5, 1, r * 0.7, p[3]);
  }
  if (type === 3) {
    d.rect(x - r * 0.8, y, r * 1.6, r * 0.56, "#c08563");
    d.rect(x - r * 0.43, y - r * 0.4, r * 0.86, r * 0.5, "#e1a686");
    d.rect(x - r * 0.47, y + r * 0.5, 2, 2, p[0]);
    d.rect(x + r * 0.34, y + r * 0.5, 2, 2, p[0]);
  }
  if (type === 4) {
    d.rect(x - r * 0.53, y, r * 1.06, r * 0.88, p[4]);
    d.line(x - r * 0.65, y, x, y - r * 0.62, "#c08563", 2);
    d.line(x, y - r * 0.62, x + r * 0.65, y, "#c08563", 2);
    d.rect(x - 1, y + r * 0.4, 2, r * 0.45, p[2]);
  }
}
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
      vx = 0,
      time = 0,
      height = 0,
      vy = 0,
      mass = 0,
      level = 1,
      count = 0;
    const attached: typeof objects = [];
    let result: "win" | "lose" | undefined;
    const radius = () => 9 + level * 1.8;
    return {
      step(dt, i) {
        time += dt;
        y += dt * (45 + level * 2);
        vx +=
          (i.x * (131 - level * 3) - vx) *
          (1 - Math.exp(-dt * (15 - level * 0.82)));
        x = clamp(x + vx * dt, 17 + radius(), 303 - radius());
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
              attached.push(o);
              if (attached.length > 18) attached.shift();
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
          d.rect(o.x - o.r / 2, yy + o.r * 0.65, o.r * 1.5, 1, p[0]);
          debris(d, o.x, yy, o.r, o.type);
        }
        paintBall(d, { x, y: 76 - height, r: radius() }, species(level));
        for (const o of attached) {
          const a = o.y * 0.218 + y * 0.038;
          debris(
            d,
            x + Math.cos(a) * radius() * 0.8,
            76 - height + Math.sin(a) * radius() * 0.8,
            Math.max(2, o.r * 0.66),
            o.type,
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
