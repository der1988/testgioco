import { ball, clamp, distance, move, rand, paintBall } from "../kit";
import { palette, prototype, session } from "./common";

function field(kind: number, name: string, controls: string, goal: string) {
  const p = palette(kind + 3);
  return prototype(
    name,
    controls,
    goal,
    p,
    (fx) => {
      const center = ball(160, 100, 5),
        gate = { x: 157, y: 52 };
      const grains = Array.from({ length: kind === 2 ? 40 : 34 }, (_, i) => ({
        ...ball(rand(22, 295), kind === 1 ? rand(38, 70) : rand(40, 156), 2),
        type: i % 3,
        held: false,
        done: false,
      }));
      let score = 0,
        toggle = 1,
        pulse = 0,
        oxygen = 1;
      return session(p, 75, {
        step(dt, i, t) {
          move(center, i, dt, kind === 1 ? 83 : 108);
          if (i.pressed("a")) {
            if (kind === 2 && oxygen >= 0.25) {
              pulse = 0.42;
              oxygen -= 0.25;
              fx.sound("power");
            }
            if (kind === 3) {
              toggle *= -1;
              fx.sound("metal");
            }
          }
          const ratio = i.power ?? 1;
          if (kind === 2) {
            pulse = Math.max(0, pulse - dt);
            oxygen = Math.min(1, oxygen + dt * 0.27);
          }
          if (kind === 1) gate.x = 157 + Math.sin(t * 0.5) * 62;
          for (const [idx, g] of grains.entries()) {
            if (g.done) continue;
            const dx = center.x - g.x,
              dy = center.y - g.y,
              len = Math.max(1, distance(center, g));
            if (kind === 0 && g.held) {
              const a = t * 0.94 + idx * 2.4,
                r = 18 + (idx % 7) * 2;
              g.x = center.x + Math.cos(a) * r;
              g.y = center.y + Math.sin(a) * r;
              if (Math.abs(center.x - 160) < 21 && center.y < 57) {
                g.done = true;
                score++;
                fx.effect(g.x, g.y, p[4], "power");
              }
              continue;
            }
            let vx = 0,
              vy = 0;
            if (kind === 0 && i.held("a") && len < 54 * ratio) {
              vx = dx * 4;
              vy = dy * 4;
              if (len < 11) g.held = true;
            }
            if (kind === 1) {
              vy = 29;
              if (len < 48 * ratio) {
                vx = dx * 3;
                vy = i.held("a") ? -84 : dy * 2;
              }
            }
            if (kind === 2 && pulse) {
              const range = 12 + (0.42 - pulse) * 121 * ratio;
              if (Math.abs(len - range) < 6) {
                g.held = true;
                g.vx = -dx * 3;
                g.vy = -dy * 3;
              }
            }
            if (kind === 3) {
              vx = toggle * 34;
              if (len < 47 * ratio) {
                vx = dx * 1.8 + toggle * 24;
                vy = dy * 1.8;
              }
            }
            g.vx += (vx - g.vx) * dt * (kind === 2 ? 2 : 6);
            g.vy += (vy - g.vy) * dt * (kind === 2 ? 2 : 6);
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            if (g.x < 13 || g.x > 307) {
              if (
                kind === 3 &&
                g.y > 81 &&
                g.y < 116 &&
                ((g.x < 13 && g.type !== 2) || (g.x > 307 && g.type === 2))
              ) {
                g.done = true;
                score++;
              } else g.x = clamp(g.x, 13, 307);
            }
            if (kind === 1 && g.y > 153) {
              if (Math.abs(g.x - gate.x) < 29) {
                g.done = true;
                score++;
              } else {
                g.y = 42;
                g.x = rand(21, 298);
              }
            } else g.y = clamp(g.y, 28, 166);
            if (
              kind === 2 &&
              g.held &&
              g.x > 38 &&
              g.x < 284 &&
              g.y > 46 &&
              g.y < 149
            ) {
              g.done = true;
              score++;
              fx.effect(g.x, g.y, p[3], "bounce");
              for (const n of grains)
                if (!n.done && distance(g, n) < 15) n.held = true;
            }
          }
        },
        draw(d) {
          if (kind === 0) {
            d.ring(160, 46, 18, p[3]);
            d.rect(139, 52, 42, 2, p[2]);
          }
          if (kind === 1) {
            d.rect(gate.x - 29, 154, 58, 5, p[3]);
            d.rect(center.x - 14, center.y, 28, 2, p[2]);
          }
          if (kind === 2) {
            d.rect(38, 46, 245, 1, p[2]);
            d.rect(38, 149, 245, 1, p[2]);
            if (pulse)
              d.ring(center.x, center.y, 12 + (0.42 - pulse) * 121, p[3]);
          }
          if (kind === 3) {
            d.rect(10, 81, 3, 35, p[2]);
            d.rect(308, 81, 3, 35, p[4]);
            d.text(toggle > 0 ? ">" : "<", center.x, center.y - 13, p[3]);
          }
          for (const g of grains)
            if (!g.done) d.rect(g.x, g.y, 2, 2, p[g.held ? 4 : g.type + 2]);
          paintBall(d, center, p[4]);
        },
        hud: () => `DELIVERED ${score}/${kind === 2 ? 24 : 22}`,
        score: () => score * 100,
        win: () => score >= (kind === 2 ? 24 : 22),
      });
    },
    (d, t) => {
      d.disk(30, 16, 4, p[4]);
      for (let j = 0; j < 8; j++) {
        const a = t * 3 + j * 0.83;
        d.rect(
          30 + Math.cos(a) * (8 + (j % 3) * 3),
          16 + Math.sin(a) * 10,
          2,
          2,
          p[2 + (j % 3)],
        );
      }
    },
  );
}
export const fieldGames = [
  field(
    0,
    "ORBIT GARDEN",
    "ARROWS MOVE   HOLD A GATHER",
    "CARRY ORBITING SEEDS TO THE TOP GATE",
  ),
  field(
    1,
    "TIDE GATE",
    "ARROWS MOVE   A PUSH UP",
    "MOVE THE VALVE TO GUIDE FALLING DROPS",
  ),
  field(
    2,
    "BLOOM",
    "ARROWS MOVE   A BLOOM",
    "START A CHAIN OF BLOOMS BETWEEN THE BORDERS",
  ),
  field(
    3,
    "POLAR DRIFT",
    "ARROWS MOVE   A REVERSE",
    "SORT PALE GRAINS RIGHT AND DARK LEFT",
  ),
];
