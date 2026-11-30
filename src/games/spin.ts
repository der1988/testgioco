import {
  type Cartridge,
  arena,
  ball,
  clamp,
  distance,
  levelOf,
  paintBall,
  rand,
  species,
} from "../kit";
const p = ["#251823", "#493444", "#bd756f", "#e2a773", "#f8dba0"] as const;
export const spin: Cartridge = {
  name: "SPIN",
  controls: "ARROWS  MOVE   A  DASH",
  goal: "KNOCK OUT RIVALS TO STAY SPINNING",
  palette: p,
  preview(d, t) {
    d.disk(30, 19, 8, p[3]);
    d.line(23, 17, 37, 17, p[4], 2);
    d.rect(29, 8 + Math.sin(t * 8), 2, 5, p[4]);
  },
  create(fx) {
    const b = ball(160, 105, 7);
    const rivals = Array.from({ length: 50 }, (_, j) => ({
      ...ball(rand(16, 304), rand(43, 161), rand(3, 6)),
      phase: j * 2.4,
      alive: true,
      wakes: j * 0.63,
    }));
    let time = 0,
      energy = 75,
      downs = 0,
      dash = 0,
      lock = 0,
      level = 1,
      theta = 0;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        lock = Math.max(0, lock - dt);
        dash = Math.max(0, dash - dt);
        energy -= dt * (4 + level * 0.3);
        if (i.pressed("a") && !lock && energy > 5) {
          energy -= 4;
          dash = 0.2;
          lock = 0.49;
          fx.sound("bounce");
        }
        const velocity = dash ? 245 * (i.power ?? 1) : 91 + level * 4;
        b.x = clamp(b.x + i.x * velocity * dt, 16, 304);
        b.y = clamp(b.y + i.y * velocity * dt, 35, 159);
        theta += dt * (7 + energy * 0.25);
        for (const e of rivals)
          if (e.alive && time >= e.wakes) {
            const a = Math.atan2(b.y - e.y, b.x - e.x);
            e.x = clamp(
              e.x + (Math.cos(a) * 14 + Math.sin(e.phase + time) * 10) * dt,
              16,
              304,
            );
            e.y = clamp(e.y + Math.sin(a) * 14 * dt, 37, 161);
            if (distance(b, e) > b.r + e.r) continue;
            e.alive = false;
            downs++;
            energy = clamp(energy + (dash ? 13 : 8), 0, 100);
            fx.effect(e.x, e.y, p[3], dash ? "break" : "impact", 2);
          }
        const n = levelOf(downs, 4);
        if (n > level) {
          level = n;
          b.r = 7 + n * 0.62;
          fx.sound("power", n);
        }
        if (level === 10) result = "win";
        else if (energy < 0 || time > 95) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
        for (const e of rivals)
          if (e.alive && time >= e.wakes) {
            paintBall(d, e, p[2]);
            d.rect(e.x - 1, e.y - 1, 2, 2, p[4]);
          }
        paintBall(d, b, species(level));
        for (let j = 0; j < 2 + Math.floor(level / 2); j++) {
          const a = theta + (j * 6.283) / (2 + Math.floor(level / 2));
          d.line(
            b.x,
            b.y,
            b.x + Math.cos(a) * (b.r + 2),
            b.y + Math.sin(a) * (b.r + 2),
            p[1],
            2,
          );
        }
      },
      hud: () => `SPIN ${Math.max(0, Math.floor(energy))}  KO ${downs}`,
      score: () => downs * 100 + Math.floor(Math.max(0, energy)),
      outcome: () => result,
      level: () => level,
    };
  },
};
