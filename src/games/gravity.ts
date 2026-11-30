import {
  type Cartridge,
  arena,
  ball,
  clamp,
  distance,
  levelOf,
  move,
  rand,
  species,
} from "../kit";
const p = ["#16172b", "#322f50", "#7f70b0", "#ab8bdd", "#e1d1ff"] as const;
export const gravity: Cartridge = {
  name: "GRAVITY",
  controls: "ARROWS  MOVE   HOLD A  ATTRACT",
  goal: "ABSORB THE FIELD BEFORE TIME RUNS OUT",
  palette: p,
  preview(d, t) {
    d.disk(30, 17, 7, p[1]);
    d.ring(30, 17, 8, p[3]);
    for (let j = 0; j < 4; j++) {
      const a = t * 4 + j * 1.6;
      d.rect(30 + Math.cos(a) * 13, 17 + Math.sin(a) * 12, 2, 2, p[4]);
    }
  },
  create(fx) {
    const core = ball(160, 101, 5);
    let bits = Array.from({ length: 66 }, () => ({
      ...ball(rand(19, 302), rand(38, 159), rand(1, 3)),
      size: rand(1, 3),
    }));
    let count = 0,
      time = 0,
      level = 1,
      active = false;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        const pull = i.held("a"),
          radius = 34 + level * 8;
        move(core, i, dt, pull ? 87 : 109);
        for (const b of bits) {
          const len = distance(core, b) || 0.1;
          if ((len < radius || (level >= 9 && pull)) && (pull || active)) {
            const rate =
              (pull ? 149 : -173) *
              (i.power ?? 1) *
              (1 + level * 0.1) *
              (len > radius ? 0.48 : 1);
            b.vx += ((core.x - b.x) / len) * rate * dt;
            b.vy += ((core.y - b.y) / len) * rate * dt;
            if (active && !pull) {
              b.vx -= ((core.x - b.x) / len) * 57;
              b.vy -= ((core.y - b.y) / len) * 57;
            }
          }
          b.vx *= 0.992;
          b.vy *= 0.992;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < 13 || b.x > 307) {
            b.x = clamp(b.x, 13, 307);
            b.vx *= -0.7;
          }
          if (b.y < 30 || b.y > 165) {
            b.y = clamp(b.y, 30, 165);
            b.vy *= -0.7;
          }
          if (pull && len < core.r + 2) {
            b.size = 0;
            count++;
            fx.effect(b.x, b.y, p[3], "impact");
          }
        }
        bits = bits.filter((b) => b.size > 0);
        active = pull;
        const n = levelOf(count, 6);
        if (n > level) {
          level = n;
          core.r = 5 + n * 0.68;
          fx.sound("power", n);
        }
        if (!bits.length) result = "win";
        else if (time > 70) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
        for (const b of bits) d.rect(b.x, b.y, b.size, b.size, p[3]);
        if (active)
          for (let j = 0; j < 5; j++) {
            const a = j * 1.26 + time * 0.8,
              r = 14 + level * 2;
            d.line(
              core.x,
              core.y,
              core.x + Math.cos(a) * r,
              core.y + Math.sin(a) * r,
              p[1],
              3,
            );
          }
        d.ring(core.x, core.y, core.r + 3, species(level));
        d.disk(core.x, core.y, core.r, p[0]);
      },
      hud: () =>
        `MASS ${count}  LEFT ${bits.length}  TIME ${Math.max(0, Math.ceil(70 - time))}`,
      score: () => count * 100,
      outcome: () => result,
      level: () => level,
    };
  },
};
