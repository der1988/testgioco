import {
  type Cartridge,
  ball,
  block,
  clamp,
  levelOf,
  paintBlocks,
  paintBall,
  rand,
  species,
} from "../kit";
const p = ["#171a24", "#30384b", "#6f82a3", "#d47d83", "#f2d999"] as const;
export const magnet: Cartridge = {
  name: "MAGNET",
  controls: "ARROWS  MOVE   A  REPEL",
  goal: "USE METAL TO BREACH THE GATES",
  palette: p,
  preview(d, t) {
    d.disk(30, 17, 7, p[3]);
    for (let j = 0; j < 5; j++)
      d.rect(
        30 + Math.cos(t * 4 + j * 1.2) * 13,
        17 + Math.sin(t * 4 + j * 1.2) * 11,
        2,
        2,
        p[4],
      );
  },
  create(fx) {
    const barriers = Array.from({ length: 12 }, (_, row) =>
      Array.from({ length: 8 }, (_, col) =>
        block(13 + col * 37, 126 + row * 72, 35, 10, col % 2, 1),
      ),
    );
    const gates = barriers.flat();
    const metal = Array.from({ length: 170 }, (_, j) => ({
      x: rand(19, 300),
      y: 62 + j * 4.9,
      vx: 0,
      vy: 0,
      held: false,
      spent: false,
    }));
    const b = ball(160, 47, 7);
    let time = 0,
      depth = 0,
      gained = 0,
      level = 1,
      broken = 0,
      repulse = 0;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        repulse = Math.max(0, repulse - dt);
        const held = metal.filter((m) => m.held);
        b.x = clamp(b.x + i.x * dt * (104 - held.length * 1.6), 16, 304);
        b.y += (dt * (37 + i.y * 18)) / (1 + held.length * 0.018);
        if (i.pressed("a") && held.length) {
          repulse = 0.55;
          held.forEach((m, j) => {
            m.held = false;
            m.vx = ((j % 7) - 3) * 24;
            m.vy = (172 + level * 9) * (i.power ?? 1);
          });
          fx.sound("metal", level);
        }
        for (let j = 0; j < metal.length; j++) {
          const m = metal[j];
          if (m.spent || Math.abs(m.y - b.y) > 165) continue;
          if (m.held) {
            const a = j * 2.4 + time * (2 + level * 0.15);
            m.x = b.x + Math.cos(a) * (10 + (j % 5));
            m.y = b.y + Math.sin(a) * (9 + (j % 6));
            continue;
          }
          const dx = b.x - m.x,
            dy = b.y - m.y,
            len = Math.hypot(dx, dy);
          if (len < 35 + level * 4 && repulse === 0 && Math.abs(m.vy) < 130) {
            m.vx += dx * dt * 7;
            m.vy += dy * dt * 7;
            if (len < 11 && held.length < 38) {
              m.held = true;
              held.push(m);
              gained++;
              const n = levelOf(gained, 4);
              if (n > level) {
                level = n;
                fx.sound("power", level);
              }
            }
          }
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.vy <= 100) continue;
          const row = barriers[Math.round((m.y - 126) / 72)];
          if (!row) continue;
          for (const t of row)
            if (
              t.hp &&
              m.x > t.x - 2 &&
              m.x < t.x + t.w + 2 &&
              Math.abs(m.y - t.y) < 7
            ) {
              t.hp = 0;
              m.spent = true;
              broken++;
              fx.effect(m.x, Math.min(151, m.y - b.y + 60), p[4], "metal");
              break;
            }
        }
        const wall = barriers[Math.floor((b.y + 6 - 126) / 72)]?.find(
          (t) =>
            t.hp &&
            b.x + 5 > t.x &&
            b.x - 5 < t.x + t.w &&
            b.y + 6 >= t.y &&
            b.y < t.y + t.h,
        );
        if (wall) b.y = wall.y - 6.1;
        depth = Math.max(depth, b.y);
        if (b.y > 948) result = "win";
        else if (time > 95) result = "lose";
      },
      draw(d) {
        const offset = b.y - 62;
        paintBlocks(d, gates, p, offset);
        for (const m of metal)
          if (!m.spent) d.rect(m.x, m.y - offset, 2, 2, m.held ? p[4] : p[2]);
        d.ring(b.x, 62, 15 + level * 2, repulse ? p[3] : p[1]);
        const r = 7 + level * 0.48,
          angle = time * (2.3 + level * 0.08);
        for (let j = 0; j <= 18; j++) {
          const a = angle + (j / 18) * Math.PI * 1.53;
          d.rect(
            b.x + Math.cos(a) * r - 2,
            62 + Math.sin(a) * r - 2,
            4,
            4,
            j < 4 || j > 14 ? p[4] : species(level),
          );
        }
      },
      hud: () =>
        `MASS ${metal.filter((m) => m.held).length}  DIST ${Math.floor(depth)}`,
      score: () => Math.floor(depth) + broken * 70,
      outcome: () => result,
      level: () => level,
    };
  },
};
