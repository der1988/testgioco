import { clamp, distance } from "../kit";
import { session } from "../experiments/common";
import { delta, inside, key, odd } from "./common";

function tiles(kind: number, name: string, controls: string, goal: string) {
  return odd(
    name,
    controls,
    goal,
    kind,
    (fx, p) => {
      const width = 13,
        height = 7,
        cell = 18,
        ox = 43,
        oy = 34;
      const node = { x: 1, y: 3 };
      let moves = 0,
        found = 0,
        wait = 0,
        season = 0,
        fold = 0,
        noise = 0,
        cargo = false;
      const trace = [{ ...node }, { ...node }, { ...node }, { ...node }];
      let ghost = { ...node };
      const marks = [
        { x: 3, y: 1 },
        { x: 5, y: 5 },
        { x: 7, y: 2 },
        { x: 9, y: 5 },
        { x: 11, y: 1 },
      ];
      const alive = Array(5).fill(true);
      const wear = new Map<string, number>();
      const cutRows = [1, 3, 5];
      let last = 0;
      function terrain(x: number, y: number) {
        if (kind === 3) return (x * 11 + y * 7) % 9 < 3;
        if (kind === 4) return x === 6;
        return (x * 13 + y * 17) % 19 === 0 && x > 2 && x < 11;
      }
      // Targets are always traversable and the entry cannot be soft locked.
      function blocked(x: number, y: number) {
        if (marks.some((m) => m.x === x && m.y === y)) return false;
        if (kind === 3) return terrain(x, y) && (x + y) % 4 !== season;
        return terrain(x, y);
      }
      return session(p, 82, {
        step(dt, i, t) {
          wait = Math.max(0, wait - dt);
          if (i.pressed("a")) {
            if (kind === 3) season = (season + 1) % 4;
            if (kind === 4) fold = (fold + 1) % cutRows.length;
            if (kind === 0 && trace.length > 1) ghost = trace.shift()!;
            fx.sound("metal");
          }
          if (kind === 2) {
            noise = Math.max(0, noise - dt * (i.power ?? 1) * 0.88);
          }
          if (kind === 1)
            for (const [k, age] of wear)
              if (t - age > 4.2 * (i.power ?? 1)) wear.delete(k);
          const direction = delta(i);
          if (direction.x || direction.y) {
            if (wait) return;
            wait = 0.08 / (i.power ?? 1);
            let x = node.x + direction.x,
              y = node.y + direction.y;
            if (kind === 4 && x === 6 && node.y === cutRows[fold]) {
              x += direction.x;
              y = 6 - y;
            }
            if (!inside(x, y, width, height) || blocked(x, y)) return;
            if (kind === 1 && wear.has(key(x, y))) {
              fx.sound("bounce");
              return;
            }
            if (kind === 2) {
              const volume = 0.5 + Math.sin(t * 2.7) * 0.5;
              if (volume < 0.55) {
                noise += 0.75 / (i.power ?? 1);
                last = t;
                fx.sound("metal");
              }
            }
            if (kind === 1) wear.set(key(node.x, node.y), t);
            trace.push({ ...node });
            if (trace.length > Math.round(4 * (i.power ?? 1)))
              ghost = trace.shift()!;
            node.x = x;
            node.y = y;
            moves++;
          }
          for (const [id, m] of marks.entries()) {
            if (!alive[id]) continue;
            const same = node.x === m.x && node.y === m.y;
            const replay = ghost.x === m.x && ghost.y === m.y;
            if (kind === 5) {
              if (same && !cargo && id === 4 - found) {
                alive[id] = false;
                cargo = true;
                fx.sound("metal");
              }
              continue;
            }
            if (kind === 0 ? replay : same) {
              alive[id] = false;
              found++;
              fx.effect(
                ox + m.x * cell + 8,
                oy + m.y * cell + 8,
                p[4],
                "power",
              );
            }
          }
          if (kind === 5 && cargo && node.x === 1 && node.y === 3) {
            cargo = false;
            found++;
            fx.effect(ox + 26, oy + 62, p[4], "power");
          }
        },
        draw(d, t) {
          for (let y = 0; y < height; y++)
            for (let x = 0; x < width; x++) {
              const sx = ox + x * cell,
                sy = oy + y * cell;
              d.rect(
                sx,
                sy,
                cell - 1,
                cell - 1,
                blocked(x, y) ? p[2] : wear.has(key(x, y)) ? p[3] : p[1],
              );
              if (kind === 3 && terrain(x, y))
                d.text(String(((x + y) % 4) + 1), sx + 6, sy + 5, p[4]);
              if (
                kind === 4 &&
                x === 6 &&
                (y === cutRows[fold] || y === 6 - cutRows[fold])
              )
                d.rect(sx + 5, sy + 3, 6, 11, p[4]);
            }
          for (const [j, m] of marks.entries())
            if (alive[j]) {
              const sx = ox + m.x * cell + 8,
                sy = oy + m.y * cell + 8;
              d.ring(sx, sy, 5, p[kind !== 5 || j === 4 - found ? 4 : 3]);
              if (kind === 5) d.text(String(j + 1), sx - 1, sy - 2, p[0]);
            }
          if (kind === 0)
            d.rect(
              ox + ghost.x * cell + 4,
              oy + ghost.y * cell + 4,
              9,
              9,
              p[2],
            );
          d.rect(ox + node.x * cell + 4, oy + node.y * cell + 4, 9, 9, p[4]);
          if (kind === 5) {
            d.ring(ox + 26, oy + 62, 6, p[3]);
            if (cargo)
              d.rect(
                ox + node.x * cell + 10,
                oy + node.y * cell + 9,
                5,
                4,
                p[3],
              );
          }
          if (kind === 2) {
            const volume = 0.5 + 0.5 * Math.sin(t * 2.7);
            d.rect(46, 164, 84, 2, p[1]);
            d.rect(46, 164, volume * 84, 2, volume > 0.55 ? p[4] : p[2]);
            if (t - last < 0.18) d.rect(185, 164, 33, 2, p[3]);
          }
        },
        hud: () =>
          `MARKS ${found}/5` +
          (kind === 2
            ? `  NOISE ${noise.toFixed(1)}`
            : kind === 3
              ? `  SEASON ${season + 1}`
              : cargo
                ? "  RETURN TO DOCK"
                : ""),
        score: () => found * 110 + Math.max(0, 80 - moves),
        win: () => found === 5,
        lose: () => noise > 4,
      });
    },
    (d, t, p) => {
      for (let j = 0; j < 7; j++) {
        const x = 10 + (j % 4) * 10,
          y = 8 + Math.floor(j / 4) * 9;
        d.rect(x, y, 8, 7, j % 3 ? p[2] : p[1]);
      }
      d.rect(10 + (Math.floor(t * 4) % 4) * 10, 9 + (kind % 3) * 5, 5, 5, p[4]);
    },
  );
}

export const terrainGames = [
  tiles(
    0,
    "BORROWED STEP",
    "ARROWS MOVE   A ADVANCE SHADOW",
    "WALK PAST MARKS SO YOUR DELAYED COPY HITS THEM",
  ),
  tiles(
    1,
    "LEFTOVER SKY",
    "ARROWS MOVE",
    "EACH STEP USES A TILE. WAIT FOR IT TO RETURN.",
  ),
  tiles(
    2,
    "QUIET TRAFFIC",
    "ARROWS STEP",
    "STEP DURING THE NOISE SWELL TO COVER YOUR TRACKS",
  ),
  tiles(
    3,
    "WRONG SEASON",
    "ARROWS MOVE   A SEASON",
    "CHANGE SEASON TO MAKE THE TERRAIN PASSABLE",
  ),
  tiles(
    4,
    "CUT THE MAP",
    "ARROWS MOVE   A MOVE SEAM",
    "CROSS THE CUT TO THE OPPOSITE ROW",
  ),
  tiles(
    5,
    "SALVAGE ORDER",
    "ARROWS MOVE",
    "BRING EACH NUMBER BACK TO THE DOCK IN REVERSE ORDER",
  ),
];
