import {
  aimMarker,
  type Cartridge,
  arena,
  ball,
  block,
  clamp,
  grid,
  hit,
  levelOf,
  paintBall,
  paintBlocks,
  species,
} from "../kit";
const p = ["#18212d", "#303e53", "#597685", "#a489bf", "#ebc9e0"] as const;
export const yoyo: Cartridge = {
  name: "YOYO",
  controls: "ARROWS  ANCHOR   A  THROW / RETURN",
  goal: "CLEAR THE FIELD WITH THE TETHER",
  palette: p,
  preview(d, t) {
    const x = 30 + Math.sin(t * 4) * 15,
      y = 10 + (1 + Math.cos(t * 4)) * 8;
    d.line(30, 6, x, y, p[2]);
    d.disk(x, y, 5, p[4]);
  },
  create(fx) {
    const targets = grid(6, 11, (r, c) =>
      block(35 + c * 23, 91 + r * 12, 17, 7, (r + c) % 6 === 0 ? 2 : r % 2),
    );
    const anchor = { x: 160, y: 46 },
      b = ball(160, 60, 5);
    let out = false,
      len = 18,
      level = 1,
      broken = 0,
      combo = 0,
      time = 0,
      charge = 0;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        anchor.x = clamp(anchor.x + i.x * 126 * dt, 20, 300);
        anchor.y = clamp(anchor.y + i.y * 117 * dt, 32, 143);
        if (i.pressed("a")) {
          out = !out;
          if (out) {
            b.vx = Math.sin(time * 3.5) * 122;
            b.vy = 144 * (i.power ?? 1);
          } else combo = 0;
          fx.sound("metal", level);
        }
        const mass = 1 + (level - 1) * 0.09;
        len +=
          (((out ? 103 + level * 8 : 16) - len) * dt * 5) / Math.sqrt(mass);
        b.vy += 121 * dt;
        if (out) b.vx += (i.x * 46 * dt) / mass;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const dx = b.x - anchor.x,
          dy = b.y - anchor.y,
          dist = Math.hypot(dx, dy) || 1;
        if (dist > len) {
          const nx = dx / dist,
            ny = dy / dist,
            radial = b.vx * nx + b.vy * ny;
          b.x = anchor.x + nx * len;
          b.y = anchor.y + ny * len;
          b.vx -= nx * Math.max(0, radial);
          b.vy -= ny * Math.max(0, radial);
        }
        if (b.x < 13 || b.x > 307) {
          b.x = clamp(b.x, 13, 307);
          b.vx *= -0.84;
        }
        if (b.y > 165) {
          b.y = 165;
          b.vy = -Math.max(66, b.vy * 0.78);
        }
        if (out)
          for (const t of targets)
            if (t.hp && hit({ ...b, r: b.r + level * 0.5 }, t)) {
              t.hp = 0;
              broken++;
              combo++;
              if (combo % 4 === 0) fx.sound("combo", level);
              charge += t.kind === 2 ? 5 : 1;
              b.vx += t.kind === 2 ? 35 : 7;
              b.vy -= 20;
              fx.effect(
                b.x,
                b.y,
                p[t.kind + 2],
                t.kind === 2 ? "power" : "break",
              );
            }
        const n = levelOf(charge, 5);
        if (n > level) {
          level = n;
          b.r = 5 + n * 0.55;
          fx.sound("power", n);
        }
        if (broken === targets.length) result = "win";
        else if (time > 100) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
        paintBlocks(d, targets, p);
        d.line(anchor.x, anchor.y, b.x, b.y, p[3]);
        d.rect(anchor.x - 3, anchor.y - 3, 7, 7, p[4]);
        if (!out) {
          const dx = Math.sin(time * 3.5) * 122;
          const velocity = Math.hypot(dx, 144);
          aimMarker(
            d,
            b.x + (dx * 15) / velocity,
            Math.min(168, b.y + (144 * 15) / velocity),
            p[4],
            p[0],
          );
        }
        paintBall(d, b, species(level));
        const angle = time * (12 + level * 3);
        d.line(
          b.x,
          b.y,
          b.x + Math.cos(angle) * b.r * 0.8,
          b.y + Math.sin(angle) * b.r * 0.8,
          p[1],
        );
      },
      hud: () =>
        `LINE ${Math.floor(len)}  LEFT ${targets.length - broken}  CHAIN ${combo}`,
      score: () => broken * 100 + combo,
      outcome: () => result,
      level: () => level,
    };
  },
};
