import {
  type Cartridge,
  block,
  clamp,
  grid,
  levelOf,
  paintBlocks,
  species,
} from "../kit";
const p = ["#281d18", "#4f3829", "#9b6848", "#bea865", "#efcf83"] as const;
export const drill: Cartridge = {
  name: "DRILL",
  controls: "LEFT RIGHT  STEER   HOLD A  DRILL",
  goal: "DIG TO BEDROCK WITHOUT OVERHEATING",
  palette: p,
  preview(d, t) {
    d.rect(13, 26, 34, 4, p[2]);
    d.line(23, 13, 36, 13, p[4], 4);
    d.line(25, 15, 30, 24 + Math.sin(t * 5) * 2, p[3], 3);
  },
  create(fx) {
    const soil = grid(33, 15, (r, c) => ({
      ...block(
        11 + c * 20,
        63 + r * 19,
        19,
        18,
        (r * 3 + c * 5) % 11 === 0 ? 2 : r % 2,
        1 + (r % 5 === 4 ? 1 : 0),
      ),
      work: 0,
    }));
    let x = 160,
      y = 42,
      temp = 0,
      level = 1,
      ore = 0,
      clock = 0,
      time = 0,
      locked = false;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        const firing = i.held("a") && !locked;
        temp = clamp(temp + (firing ? 30 - level * 0.8 : -62) * dt, 0, 100);
        if (temp === 100 && !locked) {
          locked = true;
          fx.sound("lose");
        }
        if (locked && temp < 28) locked = false;
        x = clamp(x + i.x * 103 * dt, 18, 302);
        clock += dt * (firing ? 14 + level * 2 : 3);
        const target = soil.find(
          (t) =>
            t.hp > 0 &&
            x > t.x - 4 &&
            x < t.x + t.w + 4 &&
            y + 9 >= t.y &&
            y < t.y + t.h,
        );
        if (target && firing) {
          target.work += dt * (3.5 + level * 0.5) * (i.power ?? 1);
          if (target.work >= 1) {
            target.work -= 1;
            target.hp--;
            if (!target.hp) {
              ore += target.kind === 2 ? 4 : 1;
              fx.effect(
                x,
                76,
                p[target.kind + 2],
                target.kind === 2 ? "power" : "break",
              );
            }
          }
        }
        if (!target) y += dt * (firing ? 103 + level * 5 : 37);
        const n = levelOf(ore, 4);
        if (n > level) {
          level = n;
          fx.sound("power", n);
        }
        if (y > 701) result = "win";
        else if (time > 100) result = "lose";
      },
      draw(d) {
        const offset = Math.max(0, y - 66);
        paintBlocks(d, soil, p, offset);
        for (const t of soil)
          if (t.hp && t.work > 0 && t.y - offset >= 26 && t.y - offset < 170)
            d.rect(
              t.x + 2,
              t.y - offset + t.h - 3,
              (t.w - 4) * t.work,
              1,
              p[4],
            );
        d.rect(
          x - 6 - level * 0.5,
          y - offset - 6,
          13 + level,
          10,
          locked ? p[2] : species(level),
        );
        for (let j = 0; j < 4; j++)
          d.rect(
            x - (5 - j) + Math.sin(clock + j) * 2,
            y - offset + 4 + j * 2,
            10 - j * 2,
            2,
            p[3],
          );
        d.rect(15, 160, 74, 3, p[1]);
        d.rect(15, 160, temp * 0.74, 3, locked ? "#f46f68" : p[4]);
      },
      hud: () => `HEAT ${Math.floor(temp)}  DEPTH ${Math.floor(y)}`,
      score: () => Math.floor(y) + ore * 35,
      outcome: () => result,
      level: () => level,
    };
  },
};
