import {
  type Cartridge,
  ball,
  block,
  clamp,
  grid,
  hit,
  integrate,
  levelOf,
  species,
} from "../kit";
const p = ["#241917", "#473431", "#a27d54", "#829b9a", "#f0ce96"] as const;
const material = [p[2], "#966c83", p[3], p[4]] as const;
export const sawfall: Cartridge = {
  name: "SAWFALL",
  controls: "LEFT RIGHT  STEER   A  REVERSE",
  goal: "SAW THROUGH WOOD, ROPE AND METAL",
  palette: p,
  preview(d, t) {
    d.rect(13, 27, 34, 3, p[2]);
    d.ring(30, 17, 8, p[4]);
    for (let i = 0; i < 7; i++)
      d.rect(
        29 + Math.cos(i * 0.9 + t * 8) * 9,
        16 + Math.sin(i * 0.9 + t * 8) * 9,
        2,
        2,
        p[4],
      );
  },
  create(fx) {
    const wall = grid(64, 9, (r, c) => {
      const kind =
        (r + c * 3) % 7 === 0
          ? 3
          : (r + c * 2) % 11 === 0
            ? 2
            : (c + r) % 3 === 0
              ? 1
              : 0;
      return block(
        18 + c * 32,
        67 + r * 49,
        28,
        kind === 1 ? 4 : 8,
        kind,
        kind >= 2 ? 2 : 1,
      );
    });
    const b = ball(160, 38, 5, 0, 45);
    let peak = 38,
      time = 0,
      cut = 0,
      charge = 0,
      level = 1,
      angle = 0,
      dir = 1,
      cooldown = 0;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        cooldown = Math.max(0, cooldown - dt);
        if (i.pressed("a")) {
          dir *= -1;
          b.vx += dir * 36 * (i.power ?? 1);
          fx.sound("metal", level);
        }
        b.vx += (i.x * 104 + dir * 20 - b.vx) * dt * 7;
        b.vy = Math.min(133, b.vy);
        integrate(b, dt, 128);
        b.x = clamp(b.x, 12 + b.r, 308 - b.r);
        angle += dir * (9 + level * 0.7) * dt;
        for (const tile of wall)
          if (tile.hp && hit(b, tile) && !cooldown) {
            if (tile.kind === 3 && tile.hp > 1) {
              tile.hp--;
              b.vy = -67 - level * 3;
              b.y = tile.y - b.r - 1;
              charge += 4;
              cooldown = 0.2;
              fx.effect(b.x, 75, p[4], "elastic", 2);
            } else if (tile.kind === 2 && tile.hp > 1 && level < 6) {
              tile.hp--;
              b.vy = -46;
              b.y = tile.y - b.r - 1;
              cooldown = 0.14;
              fx.effect(b.x, 75, p[3], "metal", 2);
            } else {
              tile.hp = 0;
              cut++;
              charge++;
              b.vy *= tile.kind === 1 ? 0.88 : 0.73;
              fx.effect(
                b.x,
                75,
                material[tile.kind],
                tile.kind === 2 ? "metal" : "break",
              );
            }
            break;
          }
        const n = levelOf(charge, 5);
        if (n > level) {
          level = n;
          b.r = 5 + level * 0.6;
          fx.sound("power", level);
        }
        peak = Math.max(peak, b.y);
        if (b.y > 3210) result = "win";
        else if (time > 80) result = "lose";
      },
      draw(d) {
        const offset = Math.max(0, b.y - 70);
        for (const tile of wall) {
          const y = tile.y - offset;
          if (!tile.hp || y + tile.h < 24 || y > 179) continue;
          d.rect(tile.x + 1, y + 2, tile.w, tile.h, p[0]);
          d.rect(tile.x, y, tile.w, tile.h, material[tile.kind]);
          if (tile.kind === 1) {
            for (let xx = tile.x + 2; xx < tile.x + tile.w; xx += 4)
              d.rect(xx, y, 1, tile.h, p[1]);
          } else {
            d.rect(tile.x + 2, y + 1, tile.w - 4, 1, tile.hp > 1 ? p[4] : p[1]);
            if (tile.kind === 3) {
              d.line(tile.x + 4, y + 5, tile.x + 11, y + 2, p[1]);
              d.line(tile.x + 15, y + 5, tile.x + 22, y + 2, p[1]);
            }
          }
        }
        d.disk(b.x, b.y - offset, b.r, species(level));
        for (let j = 0; j < 7 + level; j++) {
          const a = angle + (j * Math.PI * 2) / (7 + level);
          d.rect(
            b.x + Math.cos(a) * (b.r + 1) - 1,
            b.y - offset + Math.sin(a) * (b.r + 1) - 1,
            2,
            2,
            species(level),
          );
        }
        d.disk(b.x, b.y - offset, 2, p[1]);
      },
      hud: () => `DEPTH ${Math.floor(peak)}  CUTS ${cut}`,
      score: () => Math.floor(peak) + cut * 33,
      outcome: () => result,
      level: () => level,
    };
  },
};
