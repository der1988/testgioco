import { type Cartridge, arena, distance } from "../kit";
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
    const tiles = Array.from({ length: 75 }, (_, j) => ({
      x: 25 + (j % 15) * 19,
      y: 49 + Math.floor(j / 15) * 22 + Math.sin(j * 0.81) * 3,
      fall: -1,
      heading: 0,
      kind: j % 11 === 0 ? 2 : j % 4 === 0 ? 1 : 0,
    }));
    let time = 0,
      pushes = 0,
      fallen = 0,
      cursor = 0,
      combo = 0,
      streak = 0;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        const chosen = tiles[cursor];
        const angle = time * 4.5;
        if (i.pressed("a") && chosen.fall < 0) {
          chosen.fall = 0;
          chosen.heading = angle;
          pushes++;
          streak = 0;
          fx.sound("metal");
        }
        for (let j = 0; j < tiles.length; j++) {
          const t = tiles[j];
          if (t.fall < 0 || t.fall >= 1) continue;
          t.fall += dt * 3.4 * (i.power ?? 1);
          if (t.fall < 1) continue;
          fallen++;
          streak++;
          combo = Math.max(combo, streak);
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
        if (tiles[cursor].fall >= 0) {
          const next = tiles.findIndex((t) => t.fall < 0);
          if (next >= 0) cursor = next;
        }
        if (fallen === tiles.length) result = "win";
        else if (time > 95) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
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
        const t = tiles[cursor];
        d.ring(t.x, t.y, 9, p[3]);
        d.line(
          t.x,
          t.y,
          t.x + Math.cos(time * 4.5) * 12,
          t.y + Math.sin(time * 4.5) * 12,
          p[4],
        );
      },
      hud: () => `DOWN ${fallen}/75  PUSHES ${pushes}  CHAIN ${combo}`,
      score: () => Math.max(0, fallen * 100 + combo * 12 - pushes * 20),
      outcome: () => result,
    };
  },
};
