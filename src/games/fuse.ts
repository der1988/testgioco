import { type Cartridge, arena, distance, levelOf, species } from "../kit";
const p = ["#211921", "#553948", "#b2726e", "#ed9268", "#f5d790"] as const;
export const fuse: Cartridge = {
  name: "FUSE",
  controls: "UP DOWN  BRANCH   A FAST   S SLOW",
  goal: "FOLLOW THE FUSE AND IGNITE THE CHARGES",
  palette: p,
  preview(d, t) {
    d.line(10, 23, 28, 16, p[2]);
    d.line(28, 16, 48, 9, p[2]);
    d.line(28, 16, 47, 26, p[2]);
    d.disk(10 + (t % 1) * 37, 21 - Math.sin(t * 3) * 7, 3, p[4]);
  },
  create(fx) {
    const bands = Array.from({ length: 34 }, (_, j) =>
      Array.from({ length: 3 }, (_, r) => ({
        x: 24 + j * 42,
        y: 59 + r * 39,
        hard: (j * 7 + r * 3) % 12 === 0 ? 1 + Math.floor(j / 6) : 0,
        lit: false,
        timer: -1,
      })),
    );
    let x = 24,
      y = 98,
      row = 1,
      chosen = 1,
      time = 0,
      heat = 1,
      count = 0,
      chain = 0,
      best = 0,
      next = 1,
      finishDelay = 0.4;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        if (i.pressed("up")) chosen = Math.max(0, chosen - 1);
        if (i.pressed("down")) chosen = Math.min(2, chosen + 1);
        x += dt * (i.held("a") ? 79 * (i.power ?? 1) : i.held("s") ? 25 : 47);
        y += (59 + chosen * 39 - y) * Math.min(1, dt * 9);
        if (next < bands.length && x >= bands[next][0].x) {
          const cell = bands[next][chosen];
          row = chosen;
          if (!cell.lit && cell.hard <= heat) cell.timer = 0.04;
          else if (!cell.lit) {
            chain = 0;
            fx.sound("metal");
          }
          next++;
        }
        for (const band of bands)
          for (const cell of band) {
            if (cell.lit || cell.timer < 0) continue;
            cell.timer -= dt;
            if (cell.timer > 0) continue;
            cell.lit = true;
            count++;
            chain++;
            best = Math.max(best, chain);
            const n = levelOf(count, 5);
            if (n > heat) {
              heat = n;
              fx.sound("power", n);
            }
            fx.effect(cell.x - x + 65, cell.y, p[3], "break", 2);
            if (chain % 5 === 0) fx.sound("combo", heat);
            if (count % 5 === 0 || heat >= 7) {
              const index = Math.floor((cell.x - 24) / 42);
              const neighbors = [...bands[index], ...(bands[index + 1] ?? [])];
              for (const near of neighbors)
                if (
                  !near.lit &&
                  near.timer < 0 &&
                  distance(near, cell) < (heat >= 7 ? 46 : 40) &&
                  near.hard <= heat
                )
                  near.timer = 0.12 + distance(near, cell) * 0.002;
            }
          }
        if (next >= bands.length) {
          finishDelay -= dt;
          if (finishDelay <= 0) result = count >= 24 ? "win" : "lose";
        }
      },
      draw(d) {
        arena(d, p, time);
        const offset = x - 65;
        for (const band of bands) {
          const xx = band[0].x - offset;
          if (xx < -48 || xx > 325) continue;
          for (const cell of band) {
            d.line(xx - 39, cell.y, xx, cell.y, p[1]);
            d.line(xx - 25, cell.y, xx, 98, p[1]);
            d.disk(
              xx,
              cell.y,
              4,
              cell.lit ? p[1] : cell.hard > heat ? p[2] : p[3],
            );
          }
        }
        d.line(65, 59 + row * 39, 65, y, p[3]);
        d.disk(65, y, 3 + heat * 0.4, species(heat));
        d.rect(76, 57 + chosen * 39, 3, 3, p[4]);
      },
      hud: () => `IGNITED ${count}  CHAIN ${chain}  HEAT ${heat}`,
      score: () => count * 100 + best,
      outcome: () => result,
      level: () => heat,
    };
  },
};
