import { clamp, distance } from "../kit";
import { session } from "../experiments/common";
import { delta, odd } from "./common";

const boardIcon: Parameters<typeof odd>[5] = (d, t, p) => {
  for (let j = 0; j < 5; j++)
    d.rect(
      13 + j * 7,
      10 + (j % 2) * 9,
      5,
      6,
      j === Math.floor(t * 4) % 5 ? p[4] : p[2],
    );
};

export const knot = odd(
  "KNOT TABLE",
  "A SELECT END   ARROWS DRAG",
  "MOVE THE ENDS UNTIL NO STRANDS CROSS",
  1,
  (fx, p) => {
    const pins = [
      { x: 78, y: 49 },
      { x: 239, y: 141 },
      { x: 240, y: 55 },
      { x: 88, y: 139 },
      { x: 149, y: 43 },
      { x: 183, y: 146 },
      { x: 62, y: 101 },
      { x: 258, y: 94 },
    ];
    let pointer = 0,
      cross = 0;
    const strands = pins
      .map((a, j) => ({ a, b: pins[j ^ 1] }))
      .filter((_, j) => !(j % 2));
    const orient = (
      a: { x: number; y: number },
      b: { x: number; y: number },
      c: { x: number; y: number },
    ) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const clash = (a: (typeof strands)[number], b: (typeof strands)[number]) =>
      orient(a.a, a.b, b.a) * orient(a.a, a.b, b.b) < 0 &&
      orient(b.a, b.b, a.a) * orient(b.a, b.b, a.b) < 0;
    return session(p, 65, {
      step(dt, i) {
        if (i.pressed("a")) {
          pointer = (pointer + 1) % pins.length;
          fx.sound("metal");
        }
        pins[pointer].x = clamp(
          pins[pointer].x + i.x * 105 * dt * (i.power ?? 1),
          36,
          284,
        );
        pins[pointer].y = clamp(
          pins[pointer].y + i.y * 105 * dt * (i.power ?? 1),
          34,
          161,
        );
        cross = 0;
        for (let j = 0; j < strands.length; j++)
          for (let k = j + 1; k < strands.length; k++)
            if (clash(strands[j], strands[k])) cross++;
      },
      draw(d) {
        strands.forEach(({ a, b }, j) =>
          d.line(a.x, a.y, b.x, b.y, [p[2], p[3], p[4], "#d29982"][j], 2),
        );
        pins.forEach((pin, j) => {
          d.disk(pin.x, pin.y, 4, j === pointer ? p[4] : p[3]);
          if (j === pointer) d.ring(pin.x, pin.y, 7, p[4]);
        });
      },
      hud: () => `CROSSINGS ${cross}  END ${pointer + 1}`,
      score: () => Math.max(0, 600 - 100 * cross),
      win: () => cross === 0,
    });
  },
  boardIcon,
);

export const typecase = odd(
  "TYPECASE",
  "ARROWS SELECT   A ROTATE THREE",
  "TURN THE NEXT THREE LETTERS AS ONE TYPE BLOCK",
  2,
  (fx, p) => {
    const placed = Array.from({ length: 12 }, (_, i) => i % 4);
    function roll(at: number) {
      for (let j = 0; j < 3; j++)
        placed[(at + j) % placed.length] =
          (placed[(at + j) % placed.length] + 1) % 4;
    }
    const recipe = [1, 4, 5, 8, 0, 9, 11];
    recipe.forEach(roll);
    let cursor = 0,
      turns = 0,
      cool = 0;
    return session(p, 80, {
      step(dt, i) {
        const step = delta(i);
        cursor = (cursor + step.x + 6 * step.y + 12) % 12;
        cool = Math.max(0, cool - dt);
        if (i.pressed("a") && !cool) {
          cool = 0.14 / (i.power ?? 1);
          roll(cursor);
          turns++;
          fx.sound("metal");
        }
      },
      draw(d) {
        placed.forEach((value, j) => {
          const x = 37 + (j % 6) * 43,
            y = 57 + Math.floor(j / 6) * 45;
          d.rect(x, y, 31, 27, value === j % 4 ? p[2] : p[1]);
          d.text("ABCD"[value], x + 10, y + 5, p[4], 2);
          d.text("ABCD"[j % 4], x + 22, y + 19, p[3]);
          if ((j - cursor + 12) % 12 < 3) d.rect(x, y + 28, 31, 2, p[4]);
        });
      },
      hud: () =>
        `MATCH ${placed.filter((v, j) => v === j % 4).length}/12  TURNS ${turns}`,
      score: () =>
        placed.filter((v, j) => v === j % 4).length * 100 -
        Math.min(turns, 100),
      win: () => placed.every((v, j) => v === j % 4),
    });
  },
  boardIcon,
);

export const hinge = odd(
  "HINGE TOWN",
  "ARROWS WALK   A TURN PANELS",
  "ROTATE EACH PANEL TO JOIN THE EXITS",
  3,
  (fx, p) => {
    const masks = [5, 3, 10, 6, 12, 9, 5, 3, 5, 9, 6, 12, 3, 6, 9, 10];
    const rotations = Array.from(
      { length: 16 },
      (_, j) => (j * 5 + Math.floor(j / 4)) % 4,
    );
    const exits = [
      { x: 3, y: 3 },
      { x: 0, y: 3 },
      { x: 3, y: 0 },
    ];
    const here = { x: 0, y: 0 };
    let visited = 0,
      turns = 0,
      cool = 0;
    function opening(x: number, y: number, side: number) {
      const at = y * 4 + x;
      return Boolean(masks[at] & (1 << ((side - rotations[at] + 4) % 4)));
    }
    return session(p, 84, {
      step(dt, i) {
        cool = Math.max(0, cool - dt);
        if (i.pressed("a") && !cool) {
          cool = 0.13 / (i.power ?? 1);
          const at = here.y * 4 + here.x;
          rotations[at] = (rotations[at] + 1) % 4;
          turns++;
          fx.sound("metal");
        }
        const { x, y } = delta(i);
        if (x || y) {
          const side = x === 1 ? 1 : x === -1 ? 3 : y === 1 ? 2 : 0;
          const a = here.x + x,
            b = here.y + y;
          if (
            a >= 0 &&
            a < 4 &&
            b >= 0 &&
            b < 4 &&
            opening(here.x, here.y, side)
          ) {
            const at = b * 4 + a;
            // The incoming hinge can align with any open end by rotating.
            for (let j = 0; j < 4 && !opening(a, b, (side + 2) % 4); j++)
              rotations[at] = (rotations[at] + 1) % 4;
            here.x = a;
            here.y = b;
            if (exits[visited] && distance(here, exits[visited]) === 0) {
              visited++;
              fx.sound("power");
            }
          }
        }
      },
      draw(d) {
        for (let y = 0; y < 4; y++)
          for (let x = 0; x < 4; x++) {
            const a = 80 + x * 40,
              b = 36 + y * 32;
            d.rect(a, b, 35, 28, p[1]);
            d.rect(a + 14, b + 10, 6, 7, p[2]);
            if (opening(x, y, 0)) d.rect(a + 15, b, 4, 12, p[3]);
            if (opening(x, y, 1)) d.rect(a + 17, b + 12, 18, 4, p[3]);
            if (opening(x, y, 2)) d.rect(a + 15, b + 13, 4, 15, p[3]);
            if (opening(x, y, 3)) d.rect(a, b + 12, 18, 4, p[3]);
          }
        if (exits[visited])
          d.ring(
            96 + exits[visited].x * 40,
            50 + exits[visited].y * 32,
            8,
            p[4],
          );
        d.disk(96 + here.x * 40, 50 + here.y * 32, 4, p[4]);
      },
      hud: () => `EXITS ${visited}/3  TURNS ${turns}`,
      score: () => visited * 100 - Math.min(turns, 60),
      win: () => visited === 3,
    });
  },
  boardIcon,
);

export const inkDebt = odd(
  "INK DEBT",
  "LEFT RIGHT SELECT   A POUR",
  "BALANCE FIVE INK WELLS WITHOUT SPILLING",
  4,
  (fx, p) => {
    const goals = [5, 2, 7, 4, 6],
      jars = [2, 7, 2, 9, 4];
    let from = -1,
      cursor = 0,
      moves = 0,
      cool = 0;
    return session(p, 80, {
      step(dt, i) {
        cursor = (cursor + delta(i).x + 5) % 5;
        cool = Math.max(0, cool - dt);
        if (!i.pressed("a") || cool) return;
        cool = 0.12 / (i.power ?? 1);
        if (from === -1) {
          if (jars[cursor] > 0) from = cursor;
        } else {
          if (from !== cursor && jars[from] > 0 && jars[cursor] < 9) {
            jars[from]--;
            jars[cursor]++;
            moves++;
            fx.sound("bounce");
          }
          from = -1;
        }
      },
      draw(d) {
        jars.forEach((ink, j) => {
          const x = 32 + j * 55;
          d.rect(x, 55, 35, 76, j === cursor ? p[3] : p[1]);
          d.rect(x + 2, 57, 31, 72, p[0]);
          if (ink) d.rect(x + 4, 127 - ink * 7, 27, ink * 7, p[2]);
          d.rect(x + 2, 127 - goals[j] * 7, 31, 1, p[4]);
          d.text(String(ink) + "/" + goals[j], x + 12, 139, p[4]);
          if (j === from) d.rect(x, 49, 35, 2, p[4]);
        });
      },
      hud: () =>
        `BALANCED ${jars.filter((v, i) => v === goals[i]).length}/5  POURS ${moves}`,
      score: () =>
        jars.filter((v, i) => v === goals[i]).length * 180 -
        Math.min(120, moves),
      win: () => jars.every((v, i) => v === goals[i]),
    });
  },
  boardIcon,
);

export const counterprint = odd(
  "COUNTERPRINT",
  "ARROWS MOVE   A STAMP   S TURN",
  "PRINT A SHAPE BY RELATING ITS POSITIVE AND NEGATIVE",
  5,
  (fx, p) => {
    const wanted = new Set([2, 8, 9, 10, 12, 13, 14, 15, 17, 22, 27]);
    const fixed = new Set([4, 11, 20, 30, 31]);
    const ink = new Set<number>();
    const hand = { x: 2, y: 2 };
    let flip = false,
      stamps = 0,
      cool = 0;
    return session(p, 85, {
      step(dt, i) {
        const dd = delta(i);
        hand.x = clamp(hand.x + dd.x, 0, 6);
        hand.y = clamp(hand.y + dd.y, 0, 4);
        if (i.pressed("s")) {
          flip = !flip;
          fx.sound("metal");
        }
        cool = Math.max(0, cool - dt);
        if (i.pressed("a") && !cool) {
          cool = 0.12 / (i.power ?? 1);
          const at = hand.y * 7 + hand.x;
          if (!fixed.has(at)) {
            if (flip) ink.delete(at);
            else ink.add(at);
            stamps++;
            fx.sound("bounce");
          }
        }
      },
      draw(d) {
        for (let j = 0; j < 35; j++) {
          const x = 63 + (j % 7) * 28,
            y = 39 + Math.floor(j / 7) * 24;
          d.rect(x, y, 23, 20, ink.has(j) ? p[3] : p[1]);
          if (wanted.has(j)) d.rect(x + 9, y + 7, 4, 4, p[4]);
          if (fixed.has(j)) d.rect(x, y, 3, 20, p[0]);
          if (j === hand.y * 7 + hand.x)
            d.rect(x, y + 20, 23, 2, flip ? p[2] : p[4]);
        }
      },
      hud: () => `MATRIX ${flip ? "ERASE" : "INK"}  STAMPS ${stamps}`,
      score: () =>
        [...wanted].filter((j) => ink.has(j)).length * 80 -
        Math.min(stamps, 80),
      win: () =>
        ink.size === wanted.size && [...wanted].every((j) => ink.has(j)),
    });
  },
  boardIcon,
);

export const edgeBudget = odd(
  "EDGE BUDGET",
  "ARROWS CHOOSE LINK   A BUILD",
  "CONNECT THE CITIES USING ONLY SIX LINKS",
  4,
  (fx, p) => {
    const edges = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [0, 4],
      [1, 5],
      [2, 6],
      [0, 6],
      [2, 4],
      [1, 3],
    ];
    const cities = Array.from({ length: 7 }, (_, j) => ({
      x: 160 + Math.cos(j * 0.897) * 104,
      y: 99 + Math.sin(j * 0.897) * 52,
    }));
    const built = new Set<number>();
    let cursor = 0,
      cool = 0;
    function span() {
      const reached = new Set([0]);
      for (let k = 0; k < 7; k++)
        for (const j of built) {
          const [a, b] = edges[j];
          if (reached.has(a) || reached.has(b)) {
            reached.add(a);
            reached.add(b);
          }
        }
      return reached;
    }
    return session(p, 72, {
      step(dt, i) {
        const step = delta(i);
        cursor = (cursor + step.x + 3 * step.y + 12) % 12;
        cool = Math.max(0, cool - dt);
        if (i.pressed("a") && !cool) {
          cool = 0.12 / (i.power ?? 1);
          if (built.has(cursor)) built.delete(cursor);
          else if (built.size < 6) built.add(cursor);
          fx.sound("metal");
        }
      },
      draw(d) {
        const reached = span();
        edges.forEach(([a, b], j) => {
          const c = cities[a],
            n = cities[b];
          d.line(
            c.x,
            c.y,
            n.x,
            n.y,
            j === cursor ? p[4] : built.has(j) ? p[3] : p[1],
            built.has(j) ? 2 : 1,
          );
        });
        cities.forEach((c, j) =>
          d.disk(c.x, c.y, 5, reached.has(j) ? p[4] : p[2]),
        );
      },
      hud: () => `CITIES ${span().size}/7  LINKS ${built.size}/6`,
      score: () => span().size * 100,
      win: () => span().size === 7,
    });
  },
  boardIcon,
);

export const arrangementGames = [
  knot,
  typecase,
  hinge,
  inkDebt,
  counterprint,
  edgeBudget,
];
