import { ball, clamp, distance, move, paintBall } from "../kit";
import { palette, prototype, session } from "./common";

const marks = [
  "#e6ba72",
  "#80bbcf",
  "#d58c99",
  "#8dcc88",
  "#e1d9a9",
  "#9f9bd2",
  "#bdd59c",
  "#f1af84",
];

function board(kind: number, name: string, controls: string, goal: string) {
  const p = palette(kind + 2);
  return prototype(
    name,
    controls,
    goal,
    p,
    (fx) => {
      let x = 0,
        y = 0,
        score = 0,
        errors = 0,
        points = 0,
        cooldown = 0,
        selected = -1,
        remaining = 0,
        revealA = -1,
        revealB = -1,
        flip = 1;
      const pairs = Array.from({ length: 16 }, (_, i) => ({
        value: (i * 11) % 8,
        open: false,
      }));
      for (let j = pairs.length - 1; j > 0; j--) {
        const k = Math.floor(Math.random() * (j + 1));
        [pairs[j], pairs[k]] = [pairs[k], pairs[j]];
      }
      const grid = Array<number>(35).fill(0);
      const patch = (px: number, py: number) => {
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (px + dx >= 0 && px + dx < 7 && py + dy >= 0 && py + dy < 5)
            grid[(py + dy) * 7 + px + dx] ^= 1;
      };
      for (const n of [0, 8, 11, 15, 17, 24, 28, 33])
        patch(n % 7, Math.floor(n / 7));
      const cargo: { x: number; y: number; type: number }[] = [];
      let spawn = 0,
        picker = 160,
        pickerTone = 0,
        stackX = 123,
        stackW = 74,
        layer = 0,
        blockX = 123;
      const stack: { x: number; w: number }[] = [{ x: 123, w: 74 }];
      const b = ball(160, 94, 4);
      return session(p, kind === 2 ? 90 : 68, {
        step(dt, i, t) {
          const power = i.power ?? 1;
          cooldown = Math.max(0, cooldown - dt);
          if (kind === 0) {
            blockX =
              160 -
              stackW / 2 +
              Math.sin(t * (1.6 + layer * 0.12)) * (65 + layer * 2);
            if (i.pressed("a")) {
              const left = Math.max(blockX, stackX),
                right = Math.min(blockX + stackW, stackX + stackW),
                width = right - left;
              if (width < 4 / power) {
                errors++;
                fx.effect(blockX, 125, p[2], "impact", 2);
                return;
              }
              stackX = left;
              stackW = Math.max(8, Math.min(right - left + 2 * power, 74));
              stack.push({ x: stackX, w: stackW });
              layer++;
              points += Math.round(width);
              fx.effect(stackX, 133 - layer * 7, p[4], "metal");
            }
            return;
          }
          if (kind === 1 || kind === 2) {
            const columns = kind === 1 ? 4 : 7,
              rows = kind === 1 ? 4 : 5;
            const dx = Number(i.pressed("right")) - Number(i.pressed("left")),
              dy = Number(i.pressed("down")) - Number(i.pressed("up"));
            x = clamp(x + dx, 0, columns - 1);
            y = clamp(y + dy, 0, rows - 1);
            if (kind === 1) {
              if (cooldown === 0) {
                revealA = revealB = -1;
              }
              const at = y * columns + x;
              if (
                i.pressed("a") &&
                !pairs[at].open &&
                at !== selected &&
                cooldown === 0
              ) {
                if (selected < 0) {
                  selected = at;
                  fx.sound("metal");
                } else {
                  if (pairs[selected].value === pairs[at].value) {
                    pairs[selected].open = pairs[at].open = true;
                    score++;
                    fx.sound("power");
                  } else {
                    revealA = selected;
                    revealB = at;
                    cooldown = 0.68 * power;
                    errors++;
                    fx.sound("bounce");
                  }
                  selected = -1;
                }
              }
            } else if (i.pressed("a") && cooldown === 0) {
              cooldown = 0.14 / power;
              patch(x, y);
              score = grid.filter((v) => !v).length;
              fx.sound("metal");
            }
            return;
          }
          if (kind === 4) {
            if (i.pressed("a")) {
              flip *= -1;
              fx.sound("metal");
            }
            move(b, i, dt, 107);
            const gate = {
              x: 46 + ((score * 61) % 230),
              y: 55 + ((score * 29) % 78),
            };
            const twin = { x: 320 - b.x, y: flip > 0 ? 181 - b.y : b.y };
            const other = {
              x: 320 - gate.x,
              y: score % 2 ? gate.y : 181 - gate.y,
            };
            if (
              distance(b, gate) < 14 * power &&
              distance(twin, other) < 15 * power
            ) {
              score++;
              fx.effect(gate.x, gate.y, p[4], "power", 2);
            }
            return;
          }
          spawn -= dt;
          if (kind === 3) {
            if (i.pressed("left")) x = (x + 2) % 3;
            if (i.pressed("right")) x = (x + 1) % 3;
          } else picker = clamp(picker + i.x * 155 * dt, 25, 295);
          if (i.pressed("a")) pickerTone = (pickerTone + 1) % 3;
          if (spawn < 0) {
            spawn = kind === 3 ? 1.25 * power : 1.0;
            cargo.push({
              x: kind === 3 ? 160 : 35 + Math.random() * 250,
              y: 34,
              type: remaining++ % 3,
            });
          }
          for (let j = cargo.length - 1; j >= 0; j--) {
            const c = cargo[j];
            c.y += dt * (kind === 3 ? 62 : 72);
            if (kind === 3 && c.y > 101)
              c.x += ([90, 160, 230][x] - c.x) * dt * 5;
            if (c.y <= 151) continue;
            if (
              kind === 3
                ? x === c.type
                : Math.abs(picker - c.x) < 25 * power && pickerTone === c.type
            ) {
              score++;
              fx.effect(c.x, c.y, marks[c.type], "power");
            } else {
              errors++;
              fx.effect(c.x, 153, p[2], "impact");
            }
            cargo.splice(j, 1);
          }
        },
        draw(d) {
          if (kind === 0) {
            for (const [j, s] of stack.entries())
              d.rect(s.x, 157 - j * 9, s.w, 7, marks[j % marks.length]);
            d.rect(blockX, 157 - stack.length * 9, stackW, 7, p[4]);
            return;
          }
          if (kind === 1 || kind === 2) {
            const columns = kind === 1 ? 4 : 7;
            for (let j = 0; j < (kind === 1 ? 16 : 35); j++) {
              const a = 66 + (j % columns) * (kind === 1 ? 50 : 27),
                b = 38 + Math.floor(j / columns) * (kind === 1 ? 31 : 24);
              const open =
                kind === 1
                  ? pairs[j].open ||
                    selected === j ||
                    revealA === j ||
                    revealB === j
                  : !!grid[j];
              d.rect(
                a,
                b,
                kind === 1 ? 37 : 21,
                19,
                open ? marks[kind === 1 ? pairs[j].value : j % 3] : p[1],
              );
              if (j === y * columns + x)
                d.rect(a, b + 20, kind === 1 ? 37 : 21, 2, p[4]);
              if (open && kind === 1)
                d.text(
                  String(pairs[j].value + 1),
                  a + 18,
                  b + 7,
                  p[0],
                  1,
                  "center",
                );
            }
            return;
          }
          if (kind === 4) {
            const gate = {
              x: 46 + ((score * 61) % 230),
              y: 55 + ((score * 29) % 78),
            };
            d.ring(gate.x, gate.y, 10, p[3]);
            d.ring(320 - gate.x, score % 2 ? gate.y : 181 - gate.y, 10, p[2]);
            paintBall(d, b, p[4]);
            d.disk(320 - b.x, flip > 0 ? 181 - b.y : b.y, 4, p[2]);
            return;
          }
          if (kind === 3) {
            for (let j = 0; j < 3; j++) {
              const left = [90, 160, 230][j];
              d.line(160, 102, left, 148, j === x ? p[4] : p[1], 2);
              d.rect(left - 15, 151, 30, 4, marks[j]);
            }
          } else d.rect(picker - 23, 151, 46, 5, marks[pickerTone]);
          for (const c of cargo) d.rect(c.x - 3, c.y - 3, 7, 7, marks[c.type]);
        },
        hud: () =>
          kind === 0
            ? `STACK ${layer}/12  MISSES ${errors}/4`
            : kind === 4
              ? `PAIRS ${score}/10`
              : kind === 2
                ? `DARK ${grid.filter((v) => !v).length}/35`
                : `${kind === 1 ? "PAIRS" : "SORTED"} ${score}/${kind === 1 ? 8 : 12}  MISSES ${errors}`,
        score: () =>
          kind === 0
            ? points
            : kind === 2
              ? grid.filter((v) => !v).length * 100
              : score * 100,
        win: () =>
          kind === 0
            ? layer >= 12
            : kind === 1
              ? score >= 8
              : kind === 2
                ? grid.every((v) => v === 0)
                : kind === 4
                  ? score >= 10
                  : score >= 12,
        lose: () =>
          kind === 0
            ? errors >= 4
            : kind === 3 || kind === 5
              ? errors >= 10
              : false,
      });
    },
    (d, t) => {
      for (let j = 0; j < 6; j++)
        d.rect(
          15 + (j % 3) * 11,
          17 + Math.floor(j / 3) * 7,
          8,
          5,
          marks[(j + Math.floor(t * 2) + kind) % marks.length],
        );
      d.rect(23 + Math.sin(t * 4) * 8, 8, 12, 4, p[4]);
    },
  );
}
export const boardGames = [
  board(0, "STACK", "A DROP", "ALIGN TWELVE BLOCKS WITHOUT MISSING FOUR TIMES"),
  board(
    1,
    "PAIR PULSE",
    "ARROWS CURSOR   A TURN",
    "MATCH THE PAIRS FROM MEMORY",
  ),
  board(
    2,
    "PATCHWORK",
    "ARROWS CURSOR   A INVERT",
    "FLIP THE CELL AND ITS NEIGHBORS TO CLEAR ALL",
  ),
  board(
    3,
    "SWITCHYARD",
    "LEFT RIGHT ROUTE",
    "SEND EACH BLOCK TO ITS MATCHING LANE",
  ),
  board(
    4,
    "SPLIT CURRENT",
    "ARROWS STEER BOTH   A MIRROR",
    "BRING BOTH CORES INTO THE MATCHED RINGS",
  ),
  board(
    5,
    "SAND SIFTER",
    "LEFT RIGHT SLIDE   A COLOR",
    "CATCH FALLING GRAINS WITH MATCHING COLOR",
  ),
];
