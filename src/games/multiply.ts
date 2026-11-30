import {
  type Cartridge,
  arena,
  ball,
  block,
  bounce,
  clamp,
  enclosure,
  grid,
  hit,
  integrate,
  paintBall,
  paintBlocks,
} from "../kit";
const p = ["#141c21", "#2b424e", "#598095", "#69b7ab", "#f5dc93"] as const;
const rows = 7,
  columns = 17,
  maxBalls = 240;
export const multiply: Cartridge = {
  name: "MULTIPLY",
  controls: "LEFT RIGHT  PADDLE   A  SPLIT",
  goal: "BREAK EVERY BLOCK",
  palette: p,
  preview(d, t) {
    for (let i = 0; i < 3; i++)
      d.disk(23 + i * 7 + Math.sin(t * 4 + i) * 5, 11 + i * 5, 2, p[4]);
    d.rect(14, 28, 31, 2, p[3]);
  },
  create(fx) {
    const tiles = grid(rows, columns, (r, c) =>
      block(16 + c * 17, 43 + r * 8, 15, 6, (r * 3 + c) % 13 === 0 ? 2 : r % 2),
    );
    let balls = [ball(160, 143, 3, 79, -92)],
      charges = 3,
      x = 160,
      elapsed = 0,
      combo = 0,
      total = 0;
    let result: "win" | "lose" | undefined;
    function contactedTile(b: (typeof balls)[number]) {
      const firstRow = Math.max(0, Math.ceil((b.y - b.r - 49) / 8));
      const lastRow = Math.min(rows - 1, Math.floor((b.y + b.r - 43) / 8));
      const firstColumn = Math.max(0, Math.ceil((b.x - b.r - 31) / 17));
      const lastColumn = Math.min(
        columns - 1,
        Math.floor((b.x + b.r - 16) / 17),
      );
      for (let row = firstRow; row <= lastRow; row++)
        for (let column = firstColumn; column <= lastColumn; column++) {
          const tile = tiles[row * columns + column];
          if (tile.hp && hit(b, tile)) return tile;
        }
    }
    return {
      step(dt, i) {
        elapsed += dt;
        x = clamp(x + i.x * 180 * dt, 31, 289);
        if (
          i.pressed("a") &&
          charges &&
          balls.length &&
          balls.length < maxBalls
        ) {
          const source = balls.slice(0, maxBalls - balls.length);
          charges--;
          for (const b of source)
            balls.push(
              ball(
                b.x,
                b.y,
                b.r,
                b.vx * 0.78 + 40 * (i.power ?? 1),
                b.vy * 0.91 - 20,
              ),
            );
          fx.sound("power", Math.min(10, combo));
        }
        const inPlay = balls.length;
        let paddleHit = false;
        for (let id = 0; id < inPlay; id++) {
          const b = balls[id];
          const oldBottom = b.y + b.r;
          integrate(b, dt);
          enclosure(b, false);
          if (
            b.vy > 0 &&
            oldBottom <= 156 &&
            b.y + b.r >= 156 &&
            Math.abs(b.x - x) <= 24 + b.r
          ) {
            b.y = 156 - b.r;
            b.vx += (b.x - x) * 4.7;
            b.vx = clamp(b.vx, -146, 146);
            b.vy = -Math.max(72, Math.abs(b.vy));
            paddleHit = true;
          }
          const t = contactedTile(b);
          if (!t) continue;
          t.hp = 0;
          total++;
          combo++;
          bounce(b, t);
          b.vy = Math.sign(b.vy || -1) * clamp(Math.abs(b.vy), 55, 142);
          if (t.kind === 2) charges = Math.min(9, charges + 2);
          if (total % 22 === 0)
            for (let n = 0; n < 5 && balls.length < maxBalls; n++)
              balls.push(ball(b.x, b.y, 3, (n - 2) * 39, -91 + n * 6));
          fx.effect(b.x, b.y, p[t.kind + 2], t.kind === 2 ? "power" : "break");
          if (combo % 6 === 0) fx.sound("combo", Math.min(10, combo / 6));
        }
        if (paddleHit) fx.sound("bounce");
        const before = balls.length;
        balls = balls.filter((b) => b.y < 178);
        if (before > balls.length) combo = 0;
        if (total === tiles.length) result = "win";
        else if (!balls.length || elapsed > 110) result = "lose";
      },
      draw(d) {
        arena(d, p, elapsed);
        paintBlocks(d, tiles, p);
        d.rect(x - 24, 156, 48, 4, p[3]);
        d.rect(x - 18, 156, 36, 1, p[4]);
        for (const b of balls) paintBall(d, b, p[4]);
      },
      hud: () =>
        `BALLS ${balls.length}  CHARGES ${charges}  LEFT ${tiles.length - total}  CHAIN ${combo}`,
      score: () => total * 100 + combo,
      outcome: () => result,
    };
  },
};
