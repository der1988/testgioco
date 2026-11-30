import { clamp, distance, rand } from "../kit";
import { session } from "../experiments/common";
import { odd, slide } from "./common";

const stops = [
  { x: 51, y: 58 },
  { x: 105, y: 139 },
  { x: 157, y: 81 },
  { x: 218, y: 134 },
  { x: 272, y: 66 },
];

export const still = odd(
  "STILL ROOM",
  "ARROWS MOVE   RELEASE TO ADVANCE ROOM",
  "WAIT FOR THE ROOM TO MOVE THE BARRIERS",
  2,
  (fx, p) => {
    const dot = { x: 22, y: 98 };
    const doors = [84, 142, 198, 253];
    let room = 0,
      passed = 0,
      stopped = 0;
    return session(p, 80, {
      step(dt, i) {
        if (!i.x && !i.y) {
          room += dt * (i.power ?? 1);
          stopped += dt;
        } else {
          const old = { ...dot };
          slide(dot, i, dt, 110);
          for (const [index, x] of doors.entries()) {
            const y = 96 + Math.sin(room * 2.2 + index) * 39;
            if (Math.abs(dot.x - x) < 5 && Math.abs(dot.y - y) > 12) {
              dot.x = old.x;
              break;
            }
          }
          if (dot.x > doors[passed] + 8) {
            passed++;
            fx.sound("power");
          }
        }
      },
      draw(d) {
        for (const [index, x] of doors.entries()) {
          const y = 96 + Math.sin(room * 2.2 + index) * 39;
          d.rect(x - 2, 28, 5, y - 40, p[2]);
          d.rect(x - 2, y + 12, 5, 168 - y - 12, p[2]);
          d.rect(x - 2, y - 13, 5, 1, p[4]);
          d.rect(x - 2, y + 12, 5, 1, p[4]);
        }
        d.rect(294, 70, 6, 53, p[3]);
        d.disk(dot.x, dot.y, 3, p[4]);
      },
      hud: () => `GAPS ${passed}/4  WAIT ${Math.floor(stopped)}S`,
      score: () => passed * 200 + Math.floor(dot.x),
      win: () => dot.x >= 294,
    });
  },
  (d, t, p) => {
    const gap = 17 + Math.sin(t * 3) * 6;
    d.line(30, 5, 30, gap - 3, p[2], 3);
    d.line(30, gap + 3, 30, 29, p[2], 3);
    d.disk(14 + (t % 1) * 13, gap, 2, p[4]);
  },
);

export const lantern = odd(
  "LEAK LANTERN",
  "ARROWS WALK   A LIGHT / COVER",
  "SPEND YOUR FLAME TO LIGHT FIVE LAMPS",
  3,
  (fx, p) => {
    const hand = { x: 31, y: 95 };
    const lit = new Set<number>();
    const oil = [
      { x: 97, y: 77 },
      { x: 185, y: 133 },
      { x: 240, y: 58 },
    ].map((q) => ({ ...q, used: false }));
    let fuel = 56,
      covered = true,
      place = 0;
    return session(p, 75, {
      step(dt, i) {
        slide(hand, i, dt, 105);
        if (i.pressed("a")) {
          covered = !covered;
          fx.sound("metal");
        }
        if (!covered) fuel = Math.max(0, fuel - (dt * 14) / (i.power ?? 1));
        for (const pot of oil)
          if (!pot.used && distance(pot, hand) < 10) {
            pot.used = true;
            fuel = Math.min(100, fuel + 27);
            fx.sound("power");
          }
        const next = stops[place];
        if (next && !covered && fuel > 1 && distance(hand, next) < 11) {
          lit.add(place++);
          fuel = Math.max(0, fuel - 6);
          fx.effect(next.x, next.y, p[4], "power");
        }
      },
      draw(d) {
        for (const [id, q] of stops.entries()) {
          d.line(q.x, q.y + 7, q.x, q.y - 4, p[2], 2);
          d.disk(q.x, q.y - 5, lit.has(id) ? 7 : 4, lit.has(id) ? p[4] : p[1]);
        }
        for (const q of oil) if (!q.used) d.rect(q.x - 2, q.y - 2, 5, 5, p[3]);
        if (!covered && fuel > 0) d.ring(hand.x, hand.y, 11, p[3]);
        d.disk(hand.x, hand.y, 4, p[4]);
        d.rect(16, 163, 80, 2, p[1]);
        d.rect(16, 163, fuel * 0.8, 2, p[4]);
      },
      hud: () => `LAMPS ${place}/5  OIL ${Math.round(fuel)}`,
      score: () => place * 160 + Math.floor(fuel),
      win: () => place === 5,
      lose: () => fuel <= 0 && oil.every((q) => q.used),
    });
  },
  (d, t, p) => {
    d.ring(30, 17, 9 + Math.sin(t * 6) * 2, p[3]);
    d.rect(27, 15, 7, 6, p[4]);
  },
);

export const melt = odd(
  "MELT CLOCK",
  "ARROWS WALK   HOLD A FREEZE",
  "BUILD ICE UNDER YOUR FEET BEFORE IT MELTS",
  4,
  (fx, p) => {
    const bird = { x: 27, y: 97 };
    const frost = new Map<number, number>();
    const size = 14,
      columns = 20,
      rows = 9,
      ox = 20,
      oy = 35;
    const index = (x: number, y: number) =>
      clamp(Math.floor((y - oy) / size), 0, rows - 1) * columns +
      clamp(Math.floor((x - ox) / size), 0, columns - 1);
    const land = (j: number) =>
      j % columns < 2 ||
      j % columns >= 18 ||
      ((j % columns) % 6 === 3 && Math.floor(j / columns) % 3 !== 2);
    let freeze = 1,
      water = 0;
    return session(p, 68, {
      step(dt, i, t) {
        slide(bird, i, dt, i.held("a") ? 51 : 114);
        bird.x = clamp(bird.x, 22, 296);
        bird.y = clamp(bird.y, 37, 159);
        const tile = index(bird.x, bird.y);
        if (i.held("a") && freeze > 0.02) {
          frost.set(tile, t + 2.8 * (i.power ?? 1));
          freeze = Math.max(0, freeze - dt * 0.23);
        } else if (land(tile)) freeze = Math.min(1, freeze + dt * 0.61);
        if (!land(tile) && (frost.get(tile) ?? 0) < t) water += dt;
        else water = Math.max(0, water - dt * 1.4);
        if (bird.x > 276 && water < 0.3) fx.sound("power");
      },
      draw(d, t) {
        for (let j = 0; j < columns * rows; j++) {
          const frozen = (frost.get(j) ?? -1) > t;
          d.rect(
            ox + (j % columns) * size,
            oy + Math.floor(j / columns) * size,
            13,
            13,
            land(j) ? p[2] : frozen ? p[3] : p[1],
          );
        }
        d.rect(279, 74, 12, 45, p[4]);
        d.disk(bird.x, bird.y, 3, p[4]);
        d.rect(18, 164, 80, 3, p[1]);
        d.rect(18, 164, 80 * freeze, 3, p[3]);
      },
      hud: () =>
        `FROST ${Math.round(freeze * 100)}%  WATER ${Math.round(water * 100)}`,
      score: () => Math.floor(bird.x * 5 + freeze * 60),
      win: () => bird.x > 276 && water < 0.3,
      lose: () => water > 0.85,
    });
  },
  (d, t, p) => {
    for (let j = 0; j < 5; j++)
      d.rect(12 + j * 7, 21, 6, 6, j < Math.floor(t * 4) % 6 ? p[3] : p[1]);
    d.disk(15 + (t % 2) * 15, 18, 3, p[4]);
  },
);

export const tide = odd(
  "LOW TIDE",
  "ARROWS WALK   A ANCHOR",
  "CROSS THE SANDBARS WHEN THE WATER UNCOVERS THEM",
  5,
  (fx, p) => {
    const walker = { x: 24, y: 94 };
    const rocks = [62, 123, 183, 244, 286];
    let wet = 0,
      best = walker.x,
      anchored = false;
    function sea(x: number, y: number, t: number) {
      if (rocks.some((r) => Math.abs(x - r) < 11)) return false;
      const depth = 0.55 + 0.45 * Math.sin(t * 1.45 + x * 0.014);
      return (
        x > 35 &&
        x < 274 &&
        Math.abs(y - (93 + Math.sin(x * 0.035) * 34)) > 13 + depth * 15
      );
    }
    return session(p, 78, {
      step(dt, i, t) {
        if (i.pressed("a")) {
          anchored = !anchored;
          fx.sound("metal");
        }
        const submerged = sea(walker.x, walker.y, t);
        if (!anchored) {
          slide(walker, i, dt, submerged ? 49 : 111);
          if (submerged)
            walker.y = clamp(walker.y + Math.sin(t * 0.64) * dt * 27, 30, 165);
        }
        if (submerged) wet += (dt * (anchored ? 0.23 : 1)) / (i.power ?? 1);
        else wet = Math.max(0, wet - dt * 0.78);
        best = Math.max(best, walker.x);
      },
      draw(d, t) {
        for (let x = 21; x < 299; x += 5)
          for (let y = 34; y < 164; y += 5)
            d.rect(x, y, 5, 5, sea(x, y, t) ? p[1] : p[2]);
        rocks.forEach((x) => d.rect(x - 5, 44, 11, 109, p[3]));
        d.disk(walker.x, walker.y, 4, p[4]);
        if (anchored)
          d.line(
            walker.x - 5,
            walker.y + 5,
            walker.x + 5,
            walker.y + 5,
            p[4],
            2,
          );
      },
      hud: () => `WET ${wet.toFixed(1)}  ${anchored ? "ANCHORED" : "WALKING"}`,
      score: () => Math.round(best * 5),
      win: () => walker.x > 286,
      lose: () => wet > 4,
    });
  },
  (d, t, p) => {
    d.line(10, 23, 47, 23, p[2], 3);
    d.rect(11, 14 + Math.sin(t * 3) * 6, 35, 5, p[3]);
    d.disk(28, 16, 2, p[4]);
  },
);

export const orchard = odd(
  "INTERVAL ORCHARD",
  "LEFT RIGHT TREE   A TAKE / RETURN",
  "LET FRUIT REST FOR ITS MARKED INTERVAL",
  0,
  (fx, p) => {
    const trees = [
      { need: 1.1, age: -1, baked: false },
      { need: 2.15, age: -1, baked: false },
      { need: 0.75, age: -1, baked: false },
      { need: 1.62, age: -1, baked: false },
      { need: 2.62, age: -1, baked: false },
    ];
    let cursor = 0,
      harvest = 0,
      spoiled = 0,
      total = 0;
    return session(p, 65, {
      step(dt, i, t) {
        cursor =
          (cursor +
            Number(i.pressed("right")) -
            Number(i.pressed("left")) +
            5) %
          5;
        if (!i.pressed("a")) return;
        const tree = trees[cursor];
        if (tree.baked) return;
        if (tree.age < 0) {
          tree.age = t;
          fx.sound("metal");
        } else {
          const miss = Math.abs(t - tree.age - tree.need);
          if (miss < 0.22 * (i.power ?? 1)) {
            tree.baked = true;
            harvest++;
            total += Math.round(100 * (1 - miss * 0.7));
            fx.effect(42 + cursor * 57, 105, p[4], "power");
          } else {
            spoiled++;
            fx.effect(42 + cursor * 57, 105, p[2], "bounce");
          }
          tree.age = -1;
        }
      },
      draw(d, t) {
        trees.forEach((tree, i) => {
          const x = 42 + i * 57;
          d.line(x, 100, x, 133, p[2], 3);
          d.disk(x, 98, 16, p[1]);
          if (tree.baked) d.disk(x, 96, 5, p[4]);
          else if (tree.age >= 0)
            d.ring(x, 96, Math.min(16, 4 + (t - tree.age) * 7), p[3]);
          else d.disk(x, 101, 4, p[3]);
          d.text(tree.need.toFixed(2), x, 141, p[4], 1, "center");
          if (i === cursor) d.rect(x - 10, 153, 20, 2, p[4]);
        });
      },
      hud: () => `RIPE ${harvest}/5  SPOILED ${spoiled}/8`,
      score: () => total,
      win: () => harvest === 5,
      lose: () => spoiled >= 8,
    });
  },
  (d, t, p) => {
    d.line(31, 28, 31, 14, p[2], 2);
    d.disk(31, 14, 10, p[1]);
    d.disk(32, 13, 3 + Math.sin(t * 4), p[4]);
  },
);

export const draft = odd(
  "GAP DRAFT",
  "ARROWS MOVE WINDOW   A DRAW AIR",
  "PULL PAPER THROUGH THE WALL SLOT IN THREE DRAFTS",
  1,
  (fx, p) => {
    const aperture = { x: 159, y: 97 },
      paper = [
        { x: 38, y: 48 },
        { x: 31, y: 101 },
        { x: 46, y: 144 },
      ].map((q) => ({ ...q, vx: 0, vy: 0, done: false }));
    let gust = 0,
      draws = 0,
      lost = 0;
    return session(p, 70, {
      step(dt, i, t) {
        slide(aperture, i, dt, 110);
        aperture.x = 159;
        gust = Math.max(0, gust - dt);
        if (i.pressed("a") && !gust) {
          gust = 1.48 * (i.power ?? 1);
          draws++;
          fx.sound("metal");
        }
        for (const q of paper) {
          if (q.done) continue;
          if (gust && q.x < 160) {
            q.vx += dt * 94;
            q.vy += (aperture.y - q.y) * dt * 3.9;
          }
          if (q.x > 160) q.vx += dt * 51;
          q.vx *= Math.pow(0.22, dt);
          q.vy *= Math.pow(0.18, dt);
          q.x += q.vx * dt;
          q.y = clamp(q.y + q.vy * dt, 30, 164);
          if (q.x > 154 && q.x < 163 && Math.abs(q.y - aperture.y) > 17) {
            q.x = 153;
            q.vx = -38;
            lost++;
            fx.sound("bounce");
          }
          if (q.x > 278) {
            q.done = true;
            fx.effect(q.x, q.y, p[4], "power");
          }
        }
      },
      draw(d, t) {
        d.rect(157, 27, 5, aperture.y - 44, p[2]);
        d.rect(157, aperture.y + 17, 5, 151 - aperture.y, p[2]);
        if (gust)
          for (let j = 0; j < 9; j++)
            d.line(
              158 - ((t * 52 + j * 9) % 75),
              aperture.y + ((j % 3) - 1) * 5,
              158,
              aperture.y,
              p[3],
            );
        for (const q of paper)
          if (!q.done) {
            d.rect(q.x - 3, q.y - 2, 7, 5, p[4]);
            d.rect(q.x + 1, q.y, 2, 2, p[2]);
          }
      },
      hud: () =>
        `PASSED ${paper.filter((q) => q.done).length}/3  DRAFTS ${draws}  BUMPS ${lost}`,
      score: () =>
        paper.filter((q) => q.done).length * 240 +
        Math.max(0, 170 - draws * 11 - lost * 3),
      win: () => paper.every((q) => q.done),
    });
  },
  (d, t, p) => {
    d.line(35, 7, 35, 13, p[2], 3);
    d.line(35, 20, 35, 29, p[2], 3);
    d.rect(12 + (t % 1) * 31, 15, 6, 4, p[4]);
  },
);

export const environmentGames = [still, lantern, melt, tide, orchard, draft];
