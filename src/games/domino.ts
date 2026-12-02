import { aimMarker, type Cartridge, arena, distance } from "../kit";
const p = ["#221a2a", "#472f48", "#ad7caa", "#db9c88", "#f5ddad"] as const;
export const domino: Cartridge = {
  name: "DOMINO",
  controls: "A  PUSH IN THE CURRENT DIRECTION",
  goal: "TOPPLE THE WHOLE PATTERN IN FEWER PUSHES",
  palette: p,
  preview(d, t) {
    for (let j = 0; j < 7; j++)
      d.line(
        12 + j * 6,
        26,
        12 + j * 6 + Math.max(0, Math.min(8, (t % 2) * 29 - j * 4)),
        15,
        p[(j % 3) + 2],
        2,
      );
  },
  create(fx) {
    const layouts = [
      (j: number) => ({
        x: 48 + (j % 9) * 28,
        y: 59 + Math.floor(j / 9) * 35 + Math.sin(j * 0.6) * 5,
      }),
      (j: number) => ({
        x: 55 + (j % 7) * 31 + (Math.floor(j / 7) % 2) * 14,
        y: 46 + Math.floor(j / 7) * 31 + Math.sin(j) * 4,
      }),
      (j: number) => {
        const outer = j < 15;
        const angle = (j / (outer ? 15 : 10)) * Math.PI * 2;
        return {
          x: 160 + Math.cos(angle) * (outer ? 97 : 43),
          y: 99 + Math.sin(angle) * (outer ? 53 : 26),
        };
      },
    ];
    const patterns = layouts.map((layout) =>
      Array.from({ length: 25 }, (_, j) => ({
        ...layout(j),
        fall: -1,
        heading: 0,
        kind: j % 11 === 0 ? 2 : j % 4 === 0 ? 1 : 0,
      })),
    );
    const total = patterns.reduce((sum, pattern) => sum + pattern.length, 0);
    let time = 0,
      pushes = 0,
      fallen = 0,
      cursor = 0,
      combo = 0,
      streak = 0,
      layout = 0,
      changeIn = 0,
      rolling = false;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        if (time > 105) {
          result = "lose";
          return;
        }
        if (changeIn > 0) {
          changeIn -= dt;
          if (changeIn <= 0) {
            layout++;
            cursor = 0;
            fx.sound("power", layout * 3);
          }
          return;
        }
        const tiles = patterns[layout];
        const chosen = tiles[cursor];
        const angle = time * 4.5;
        if (i.pressed("a") && !rolling && chosen.fall < 0) {
          chosen.fall = 0;
          chosen.heading = angle;
          pushes++;
          streak = 0;
          rolling = true;
          fx.sound("metal");
        }
        for (let j = 0; j < tiles.length; j++) {
          const t = tiles[j];
          if (t.fall < 0 || t.fall >= 1) continue;
          t.fall += dt * 3.5 * (i.power ?? 1);
          if (t.fall < 1) continue;
          fallen++;
          streak++;
          combo = Math.max(combo, streak);
          if (streak % 5 === 0) fx.sound("combo", Math.min(10, streak));
          fx.effect(t.x, t.y, p[t.kind + 2], t.kind === 2 ? "break" : "bounce");
          for (const next of tiles)
            if (next.fall < 0) {
              const len = distance(t, next),
                a = Math.atan2(next.y - t.y, next.x - t.x);
              if (
                len < 34 &&
                (t.kind === 2 ||
                  (t.kind === 1 && Math.abs(Math.sin(a - t.heading)) < 0.92) ||
                  Math.cos(a - t.heading) > 0.52)
              ) {
                next.fall = 0;
                next.heading = a;
              }
            }
        }
        rolling = tiles.some((t) => t.fall >= 0 && t.fall < 1);
        if (!rolling && tiles[cursor].fall >= 0) {
          const upright = tiles.findIndex((t) => t.fall < 0);
          if (upright >= 0) cursor = upright;
          else if (fallen === total) result = "win";
          else changeIn = 0.9;
        }
      },
      draw(d) {
        arena(d, p, time);
        const tiles = patterns[layout];
        for (const t of tiles) {
          const f = Math.max(0, t.fall),
            x = t.x + Math.cos(t.heading) * f * 7,
            y = t.y + Math.sin(t.heading) * f * 7;
          d.rect(
            x - 2,
            y - 5 + f * 3,
            5,
            10 - f * 6,
            t.fall >= 1 ? p[1] : p[t.kind + 2],
          );
          d.rect(x - 1, y - 4 + f * 3, 2, 1, p[4]);
        }
        if (changeIn > 0) {
          d.text("PATTERN CLEARED", 160, 158, p[4], 1, "center");
          return;
        }
        if (rolling) return;
        const t = tiles[cursor];
        d.ring(t.x, t.y, 9, p[3]);
        d.line(
          t.x,
          t.y,
          t.x + Math.cos(time * 4.5) * 12,
          t.y + Math.sin(time * 4.5) * 12,
          p[4],
        );
        aimMarker(
          d,
          t.x + Math.cos(time * 4.5) * 12,
          t.y + Math.sin(time * 4.5) * 12,
          p[4],
          p[0],
        );
      },
      hud: () =>
        `PATTERN ${layout + 1}/3  DOWN ${fallen}/${total}  PUSHES ${pushes}  CHAIN ${combo}`,
      score: () => Math.max(0, fallen * 100 + combo * 12 - pushes * 20),
      outcome: () => result,
    };
  },
};
