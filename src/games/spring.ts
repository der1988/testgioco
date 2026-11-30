import {
  type Cartridge,
  ball,
  block,
  clamp,
  integrate,
  levelOf,
  paintBlocks,
  species,
} from "../kit";
const p = ["#132527", "#2b4b4a", "#6b9a83", "#daae6c", "#e7e1a6"] as const;
export const spring: Cartridge = {
  name: "SPRING",
  controls: "LEFT RIGHT  STEER   HOLD A  COMPRESS",
  goal: "CLIMB THE PLATFORM STACK",
  palette: p,
  preview(d, t) {
    const y = 11 + Math.abs(Math.sin(t * 4)) * 10;
    for (let j = 0; j < 4; j++)
      d.line(
        24 + (j % 2) * 9,
        y + j * 2,
        33 - (j % 2) * 9,
        y + (j + 1) * 2,
        p[4],
      );
    d.rect(15, 29, 30, 2, p[2]);
  },
  create(fx) {
    const blocks = Array.from({ length: 44 }, (_, r) =>
      block(55 + (r % 3) * 52, 153 - r * 23, r === 0 ? 210 : 108, 5, r % 3),
    );
    const b = ball(160, 125, 6, 0, 20);
    let level = 1,
      landings = 0,
      peak = 0,
      charge = 0,
      resting = false,
      time = 0,
      follow = 0;
    let support = blocks[0];
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        b.vx += (i.x * 105 - b.vx) * dt * 10;
        const old = b.y;
        b.x = clamp(b.x + b.vx * dt, 18, 302);
        if (
          resting &&
          i.held("a") &&
          b.x >= support.x &&
          b.x <= support.x + support.w
        )
          charge = clamp(charge + dt * 1.7 * (i.power ?? 1), 0, 1);
        else {
          if (resting) {
            b.vy = -132 - charge * 115 - level * 8;
            resting = false;
            charge = 0;
            fx.sound("power", level);
          }
          b.x -= b.vx * dt;
          integrate(b, dt, 230);
          b.x = clamp(b.x, 18, 302);
          if (b.vy > 0)
            for (const t of blocks)
              if (
                t.hp &&
                old + 7 <= t.y &&
                b.y + 7 >= t.y &&
                b.x >= t.x - 4 &&
                b.x <= t.x + t.w + 4
              ) {
                b.y = t.y - 7;
                landings++;
                if (i.held("a")) {
                  resting = true;
                  support = t;
                  b.vy = 0;
                } else b.vy = -122 - level * 9;
                const shattered = level >= 8 && t !== blocks[0] && !resting;
                if (shattered) t.hp = 0;
                fx.effect(
                  b.x,
                  b.y - follow,
                  p[3],
                  shattered ? "break" : "elastic",
                  2,
                );
                break;
              }
        }
        follow = Math.min(follow, b.y - 65, 0);
        peak = Math.max(peak, 153 - b.y);
        const n = Math.max(levelOf(landings, 4), levelOf(peak, 101));
        if (n > level) {
          level = n;
          fx.sound("power", n);
        }
        if (peak > 1000) result = "win";
        else if (b.y - follow > 184 || time > 95) result = "lose";
      },
      draw(d) {
        paintBlocks(d, blocks, p, follow);
        const y = b.y - follow;
        for (let j = 0; j < 7; j++)
          d.line(
            b.x + (j % 2 ? 5 : -5),
            y - 6 + j * (2 - charge),
            b.x + (j % 2 ? -5 : 5),
            y - 6 + (j + 1) * (2 - charge),
            species(level),
            2,
          );
      },
      hud: () =>
        `HEIGHT ${Math.floor(peak)}  COMPRESSION ${Math.floor(charge * 100)}%`,
      score: () => Math.floor(peak) + landings * 9,
      outcome: () => result,
      level: () => level,
    };
  },
};
