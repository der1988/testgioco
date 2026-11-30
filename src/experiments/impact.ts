import {
  ball,
  block,
  clamp,
  grid,
  enclosure,
  hit,
  bounce,
  integrate,
  paintBall,
  paintBlocks,
} from "../kit";
import { palette, prototype, session } from "./common";

function impact(kind: number, name: string, controls: string, goal: string) {
  const p = palette(kind + 2);
  return prototype(
    name,
    controls,
    goal,
    p,
    (fx) => {
      const pieces = grid(4, 9, (row, col) =>
        block(
          38 + col * 27,
          55 + row * 20,
          22,
          10,
          (row + col) % 3,
          kind === 0 && row % 2 ? 2 : 1,
        ),
      );
      const b = ball(160, 153, 5, kind === 0 ? 115 : 0, kind === 0 ? -102 : 0);
      let count = 0,
        launches = 0,
        launched = kind < 1,
        energy = 1,
        previousY = b.y;
      const reset = () => {
        b.x = 160;
        b.y = kind === 1 ? 32 : 153;
        b.vx = b.vy = 0;
        launched = false;
      };
      if (kind === 1) reset();
      return session(p, 85, {
        step(dt, i, t) {
          const power = i.power ?? 1;
          if (kind === 3) {
            energy = clamp(energy + dt * (i.held("a") ? -0.62 : 0.34), 0, 1);
            const speed = (i.held("a") && energy > 0.08 ? 195 : 102) * power;
            b.vx += (i.x * speed - b.vx) * dt * 12;
            b.vy += (i.y * speed - b.vy) * dt * 12;
            integrate(b, dt);
            enclosure(b);
          } else {
            if (!launched) {
              b.x =
                kind === 1
                  ? 160 + Math.sin(t * 2.2) * 106
                  : clamp(b.x + i.x * 125 * dt, 16, 304);
              if (i.pressed("a")) {
                launched = true;
                launches++;
                b.vx = kind === 1 ? Math.cos(t * 2.2) * 74 : i.x * 87;
                b.vy = (kind === 1 ? 45 : -128) * power;
                fx.sound("bounce");
              }
              return;
            }
            if (kind === 0) {
              b.vx += i.x * dt * 98;
              if (i.pressed("a")) {
                b.vy *= -power;
                fx.sound("metal");
              }
            } else if (kind === 2) {
              energy = clamp(energy + dt * (i.held("a") ? -0.74 : 0.42), 0, 1);
              b.vx += (i.x * 115 - b.vx) * dt * 6;
              if (i.held("a") && energy > 0.03) b.vy *= Math.exp(-dt * 6);
            }
            previousY = b.y;
            integrate(b, dt, kind === 1 ? 200 : kind === 2 ? 130 : 0);
            enclosure(b, kind === 0);
            if (b.y > 176) reset();
            if (
              kind === 2 &&
              previousY + b.r <= 164 &&
              b.y + b.r > 164 &&
              Math.abs(b.vy) < 63
            ) {
              b.y = 153;
              b.vy = 0;
              launched = false;
            }
          }
          for (const tile of pieces) {
            if (!tile.hp || !hit(b, tile)) continue;
            const strength = Math.hypot(b.vx, b.vy);
            if (
              (kind === 3 && strength < 125) ||
              (kind === 1 && strength < 68)
            ) {
              bounce(b, tile, 0.86);
              fx.sound("bounce");
              break;
            }
            tile.hp--;
            if (!tile.hp) count++;
            fx.effect(
              b.x,
              b.y,
              p[tile.kind + 2],
              "break",
              strength > 140 ? 2 : 1,
            );
            if (kind !== 1) bounce(b, tile, kind === 0 ? 1.02 : 0.82);
            if (kind === 1 && tile.kind === 2) b.vy = Math.max(60, b.vy * 0.8);
            break;
          }
          if (kind === 0) {
            b.vx = clamp(b.vx, -155, 155);
            if (Math.abs(b.vy) < 55) b.vy = Math.sign(b.vy || 1) * 72;
          }
        },
        draw(d, t) {
          paintBlocks(d, pieces, p);
          paintBall(d, b, p[4]);
          if (kind === 1 && !launched) d.line(160, 29, b.x, b.y, p[2]);
          if (kind === 2 || kind === 3) {
            d.rect(19, 161, 46, 2, p[1]);
            d.rect(19, 161, 46 * energy, 2, p[4]);
          }
          if (kind === 0) d.rect(b.x, b.y - 9, 2, 2, p[3]);
          if (kind === 3 && energy > 0.08)
            d.ring(b.x, b.y, 7 + energy * 2, p[3]);
        },
        hud: () =>
          `BROKEN ${count}/${pieces.length}` +
          (kind === 1 ? `  DROPS ${launches}` : ""),
        score: () => count * 100,
        win: () => count === pieces.length,
      });
    },
    (d, t) => {
      d.rect(15, 23, 33, 5, p[2]);
      d.rect(20, 16, 22, 4, p[3]);
      d.disk(
        30 + Math.sin(t * 4 + kind) * 13,
        13 + Math.cos(t * 5) * 8,
        4,
        p[4],
      );
    },
  );
}
export const impactGames = [
  impact(
    0,
    "RICOCHET RAIL",
    "LEFT RIGHT STEER   A FLIP",
    "REVERSE THE BOUNCE TO CLEAR THE RAILS",
  ),
  impact(1, "GLASS DROP", "A DROP", "PICK A COLUMN AND PUNCH THROUGH GLASS"),
  impact(
    2,
    "COMET BRAKE",
    "A LAUNCH / BRAKE   ARROWS STEER",
    "BRAKE THE FALL TO SET UP ANOTHER LAUNCH",
  ),
  impact(
    3,
    "RAM RAIL",
    "ARROWS MOVE   HOLD A DASH",
    "CHARGE THROUGH THE CRATES",
  ),
];
