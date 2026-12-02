import {
  aimMarker,
  type Cartridge,
  arena,
  ball,
  grid,
  block,
  hit,
  bounce,
  integrate,
  paintBall,
  paintBlocks,
  species,
  levelOf,
  enclosure,
} from "../kit";
const p = ["#201915", "#473429", "#a65d45", "#d88e62", "#f4cf8e"] as const;
export const wreckingBall: Cartridge = {
  name: "WRECKING BALL",
  controls: "A  RELEASE",
  goal: "DEMOLISH THE WALL IN FEWER DROPS",
  palette: p,
  preview(d, t) {
    const x = 29 + Math.sin(t * 4) * 17;
    d.line(29, 6, x, 24, p[2]);
    d.disk(x, 24, 5, p[4]);
    d.rect(14, 29, 31, 3, p[3]);
  },
  create(fx) {
    const bricks = grid(7, 12, (r, c) =>
      block(51 + c * 18 + (r % 2) * 4, 82 + r * 10, 16, 8, r % 2),
    );
    let b = ball(160, 68, 6),
      level = 1,
      launches = 0,
      hits = 0,
      elapsed = 0,
      free = 0,
      attached = true,
      throwPower = 1;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        elapsed += dt;
        throwPower = i.power ?? 1;
        if (elapsed >= 110) {
          result = "lose";
          return;
        }
        const a = Math.sin(elapsed * 2.8) * 0.94;
        if (attached) {
          b.x = 160 + Math.sin(a) * 75;
          b.y = 38 + Math.cos(a) * 35;
          if (i.pressed("a")) {
            attached = false;
            free = 0;
            launches++;
            b.vx = Math.cos(elapsed * 2.8) * 96 * throwPower;
            b.vy = 12;
          }
          return;
        }
        free += dt;
        integrate(b, dt, 160);
        enclosure(b, false);
        for (const t of bricks)
          if (t.hp && hit(b, t)) {
            t.hp = 0;
            hits++;
            bounce(b, t, 1.04);
            b.vx += b.vx < 0 ? -8 : 8;
            fx.effect(b.x, b.y, p[t.kind + 2], "impact", level >= 8 ? 3 : 1);
            if (level >= 6)
              for (const next of bricks)
                if (
                  next.hp &&
                  Math.hypot(next.x - t.x, next.y - t.y) < 12 + level * 3.2
                ) {
                  next.hp = 0;
                  hits++;
                }
            if (level === 10) {
              for (let row = 5; row >= 0; row--)
                for (let col = 0; col < 12; col++) {
                  const unsupported = bricks[row * 12 + col];
                  if (!unsupported.hp) continue;
                  const below = (row + 1) * 12;
                  const supported = bricks
                    .slice(
                      below + Math.max(0, col - 1),
                      below + Math.min(12, col + 2),
                    )
                    .some(
                      (base) =>
                        base.hp && Math.abs(base.x - unsupported.x) < base.w,
                    );
                  if (supported) continue;
                  unsupported.hp = 0;
                  hits++;
                  fx.effect(
                    unsupported.x + 8,
                    unsupported.y + 3,
                    p[unsupported.kind + 2],
                    "break",
                  );
                }
            }
            break;
          }
        if (b.y + b.r >= 165 && b.vy > 0) {
          b.y = 165 - b.r;
          b.vy = -Math.min(238, Math.max(148, b.vy * 0.94));
          const viable = bricks.filter((t) => t.hp);
          const forward = viable.filter(
            (t) => t.x >= b.x - 100 && t.x <= b.x + 100,
          );
          const target = (forward.length ? forward : viable).sort(
            (a, z) => z.y - a.y,
          )[0];
          if (target)
            b.vx = 0.35 * b.vx + 0.65 * (target.x + target.w / 2 - b.x) * 2.5;
          hits += 3;
          fx.effect(b.x, 165, p[4], "elastic", 2);
          if (Math.abs(b.vx) < 35) b.vx = b.x < 160 ? 62 : -62;
        }
        const next = levelOf(hits, 4);
        if (next > level) {
          level = next;
          b.r = 6 + level * 0.9;
          fx.sound("power", level);
        }
        if (bricks.every((t) => !t.hp)) result = "win";
        else if (free > 6) {
          if (launches >= 15) result = "lose";
          else attached = true;
        }
      },
      draw(d) {
        arena(d, p, elapsed);
        paintBlocks(d, bricks, p);
        d.rect(12, 165, 296, 3, p[3]);
        if (attached) {
          d.line(160, 37, b.x, b.y, p[2]);
          const vx = Math.cos(elapsed * 2.8) * 96 * throwPower;
          const guide = ball(b.x, b.y, b.r, vx, 12);
          for (let k = 1; k <= 72; k++) {
            integrate(guide, 1 / 120, 160);
            enclosure(guide, false);
            if (
              bricks.some((block) => block.hp && hit(guide, block)) ||
              guide.y + guide.r >= 165 ||
              k === 72
            ) {
              aimMarker(d, guide.x, guide.y, p[4], p[0]);
              break;
            }
            if (k % 8 === 0) d.rect(guide.x, guide.y, 1, 1, p[3]);
          }
        }
        paintBall(d, b, species(level));
      },
      hud: () =>
        `DEMOLISHED ${Math.floor((100 * bricks.filter((t) => !t.hp).length) / bricks.length)}%  DROPS ${launches}`,
      score: () =>
        bricks.filter((t) => !t.hp).length * 100 +
        (result === "win" ? Math.max(0, 1600 - launches * 100) : 0),
      outcome: () => result,
      level: () => level,
    };
  },
};
