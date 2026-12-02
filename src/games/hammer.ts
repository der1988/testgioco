import { VerticalDive } from "../dive";
import {
  type Cartridge,
  arena,
  ball,
  block,
  hit,
  grid,
  paintBlocks,
  levelOf,
  species,
} from "../kit";
const p = ["#21151b", "#482b37", "#984e58", "#cf8265", "#f7d7a6"] as const;
export const hammer: Cartridge = {
  name: "HAMMER",
  controls: "A  DROP",
  goal: "STRIKE THE TOWER WITH THE HEAD",
  palette: p,
  preview(d, t) {
    const a = t * 5,
      x = 30 + Math.cos(a) * 13,
      y = 17 + Math.sin(a) * 10;
    d.line(30, 17, x, y, p[2], 2);
    d.rect(x - 4, y - 2, 9, 5, p[4]);
  },
  create(fx) {
    const slabs = grid(18, 3, (r, c) =>
      block(119 + c * 27, 67 + r * 35, 23, 8, r % 3, r % 6 === 5 ? 2 : 1),
    );
    let y = 38,
      vy = 0,
      time = 0,
      level = 1,
      charge = 0,
      depth = 38,
      combo = 0,
      falling = false,
      used = false;
    const dive = new VerticalDive(0);
    const waves: { x: number; y: number; radius: number; peak: number }[] = [];
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        const offset = Math.max(0, y - 67);
        for (let j = waves.length - 1; j >= 0; j--) {
          const wave = waves[j];
          wave.radius += dt * 230;
          for (const slab of slabs)
            if (
              slab.hp &&
              Math.hypot(
                slab.x + slab.w / 2 - wave.x,
                slab.y + slab.h / 2 - wave.y,
              ) < wave.radius
            ) {
              slab.hp = 0;
              charge++;
              fx.effect(
                slab.x + slab.w / 2,
                slab.y - offset,
                p[slab.kind + 2],
                "break",
              );
            }
          if (wave.radius >= wave.peak) waves.splice(j, 1);
        }

        if (i.pressed("a") && !used) {
          used = true;
          if (!falling) {
            falling = true;
            vy = 92;
            fx.sound("bounce");
          }
        }
        if (falling) {
          vy = Math.min(155, vy + 168 * dt);
        }
        if (
          dive.update(
            dt,
            4 + level * 0.19,
            falling && vy > 34,
            (0.37 + level * 0.062) * (i.power ?? 1),
          )
        ) {
          fx.sound("power", level);
        }
        if (dive.locked) vy = Math.max(vy, 125);
        if (falling) y += vy * dt;
        const angle = dive.angle;
        const hitOffset = Math.max(0, y - 67),
          len = 15 + level;
        const head = ball(
          160 + Math.cos(angle) * len,
          y + Math.sin(angle) * len,
          4 + level * 0.56,
        );
        const handle = ball(
          160 - Math.cos(angle) * len * 0.56,
          y - Math.sin(angle) * len * 0.56,
          3,
        );
        for (const slab of slabs) {
          if (!slab.hp || vy < 0) continue;
          if (hit(head, slab)) {
            slab.hp--;
            combo++;
            charge++;
            const impact = Math.abs(vy);
            const alignment = Math.abs(Math.sin(angle));
            vy =
              slab.hp > 0
                ? -impact * (0.38 + alignment * 0.42)
                : impact * (0.56 + alignment * 0.35);
            if (vy < 0) {
              dive.release();
              y = slab.y - Math.max(head.r + Math.sin(angle) * len, 3) - 1;
            }
            if (dive.locked) dive.consume(0.042);
            fx.effect(
              head.x,
              head.y - hitOffset,
              p[slab.kind + 2],
              "impact",
              2,
            );
            if (combo % 3 === 0) fx.sound("combo", level);
            if (level >= 8)
              waves.push({
                x: head.x,
                y: head.y,
                radius: 5,
                peak: 29 + (level - 8) * 7,
              });
            break;
          }
          if (hit(handle, slab)) {
            dive.release();
            vy = -Math.min(
              245,
              Math.abs(vy) * (0.55 + 0.55 * Math.abs(Math.sin(angle))) + 22,
            );
            combo = 0;
            charge++;
            fx.effect(handle.x, handle.y - hitOffset, p[4], "elastic", 2);
            break;
          }
        }
        if (y < 36) {
          y = 36;
          vy = 0;
          falling = used;
        }
        const next = levelOf(charge, 2);
        if (next > level) {
          level = next;
          fx.sound("power", level);
        }
        depth = Math.max(depth, y);
        if (y > 710) result = "win";
        else if (time > 90) result = "lose";
      },
      draw(d) {
        const offset = 0;
        arena(d, p, time);
        d.c.save();
        d.c.translate(72, 26);
        d.c.scale(0.55, 0.2);
        paintBlocks(d, slabs, p, offset);
        for (const wave of waves)
          d.ring(
            wave.x,
            wave.y - offset,
            wave.radius,
            wave.radius < wave.peak / 2 ? p[4] : p[3],
          );
        const angle = dive.angle;
        if (dive.locked)
          d.rect(158, y - offset - 45, 3, 22 * dive.fraction, p[3]);
        const len = 15 + level,
          hx = 160 + Math.cos(angle) * len,
          hy = y - offset + Math.sin(angle) * len;
        d.line(
          160 - Math.cos(angle) * len * 0.55,
          y - offset - Math.sin(angle) * len * 0.55,
          hx,
          hy,
          p[2],
          3,
        );
        d.line(
          hx - Math.sin(angle) * 6,
          hy + Math.cos(angle) * 6,
          hx + Math.sin(angle) * 6,
          hy - Math.cos(angle) * 6,
          species(level),
          5 + level * 0.45,
        );
        d.c.restore();
      },
      hud: () =>
        `DEPTH ${Math.floor(depth)}  COMBO ${combo}  POWER ${Math.round(100 * dive.fraction)}%`,
      score: () => Math.floor(depth) + slabs.filter((t) => !t.hp).length * 48,
      outcome: () => result,
      level: () => level,
    };
  },
};
