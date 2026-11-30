import {
  type Cartridge,
  arena,
  block,
  grid,
  clamp,
  levelOf,
  paintBlocks,
  species,
  distance,
} from "../kit";
const p = ["#171e21", "#324247", "#68868a", "#b8a681", "#e9e7c7"] as const;
export const chain: Cartridge = {
  name: "CHAIN",
  controls: "A  THROW / RECALL   ARROWS  STEER",
  goal: "SWEEP AWAY THE CRATES",
  palette: p,
  preview(d, t) {
    let x = 27,
      y = 7;
    for (let i = 0; i < 6; i++) {
      const xx = x + Math.sin(t * 4 - i * 0.4) * 4;
      d.line(x, y, xx, y + 4, p[3]);
      d.rect(xx, y + 3, 2, 2, p[4]);
      x = xx;
      y += 4;
    }
  },
  create(fx) {
    const crates = grid(7, 13, (r, c) =>
      block(
        19 + c * 22,
        91 + r * 10,
        15,
        7,
        (r + c) % 6 === 0 ? 2 : (r + c) % 2,
      ),
    );
    const links = Array.from({ length: 3 }, (_, i) => ({
      x: 160,
      y: 42 + i * 6,
      px: 160,
      py: 42 + i * 6,
    }));
    let time = 0,
      anchor = 160,
      reach = 43,
      swept = 0,
      upgrades = 0,
      level = 1,
      loose = false;
    let caught: { crate: (typeof crates)[number]; until: number } | undefined;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        if (caught && time >= caught.until) {
          const tail = links.at(-1)!;
          fx.effect(tail.x, tail.y, p[caught.crate.kind + 2], "break", 2);
          caught = undefined;
        }
        anchor = clamp(anchor + i.x * 118 * dt, 27, 293);
        if (i.pressed("a")) {
          loose = !loose;
          if (loose) {
            const tail = links.at(-1)!;
            tail.px -= Math.sin(time * 3) * 4;
            tail.py -= 6;
          }
          fx.sound("metal");
        }
        reach +=
          ((loose ? (126 + level * 3) * (i.power ?? 1) : 29) - reach) * dt * 4;
        const rest = reach / (links.length - 1);
        for (let j = 1; j < links.length; j++) {
          const l = links[j];
          const drag = caught && j === links.length - 1 ? 0.91 : 0.985;
          const dx = (l.x - l.px) * drag,
            dy = (l.y - l.py) * drag;
          l.px = l.x;
          l.py = l.y;
          l.x += dx + (loose ? i.x * 0.19 : Math.sin(time * 4) * 0.2);
          l.y += dy + 0.034;
        }
        for (let it = 0; it < 9; it++) {
          links[0].x = anchor;
          links[0].y = 34;
          for (let j = 1; j < links.length; j++) {
            const a = links[j - 1],
              b = links[j],
              len = distance(a, b) || 0.1,
              q = ((len - rest) / len) * (j === 1 ? 1 : 0.5),
              dx = (b.x - a.x) * q,
              dy = (b.y - a.y) * q;
            if (j > 1) {
              a.x += dx;
              a.y += dy;
            }
            b.x = clamp(b.x - dx, 10, 310);
            b.y = clamp(b.y - dy, 28, 168);
          }
        }
        if (loose)
          for (const t of crates)
            if (
              t.hp &&
              links.some((l, j) => {
                const a = links[Math.max(0, j - 1)],
                  dx = l.x - a.x,
                  dy = l.y - a.y;
                const x = t.x + t.w / 2,
                  y = t.y + t.h / 2;
                const ratio = clamp(
                  ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1),
                  0,
                  1,
                );
                return (
                  Math.hypot(x - (a.x + dx * ratio), y - (a.y + dy * ratio)) <
                  9 + level * 0.28
                );
              })
            ) {
              t.hp = 0;
              swept++;
              const tail = links.at(-1)!;
              if (
                !caught &&
                distance(tail, { x: t.x + t.w / 2, y: t.y + t.h / 2 }) < 12
              )
                caught = { crate: t, until: time + 0.28 };
              if (t.kind === 2 || swept % 7 === 0) {
                upgrades++;
                const n = levelOf(upgrades, 2);
                if (n > level) {
                  level = n;
                  const last = links.at(-1)!;
                  links.push({ ...last, y: last.y + 4 });
                  fx.sound("power", level);
                }
              }
              fx.effect(t.x + 7, t.y, p[t.kind + 2], "metal");
            }
        if (swept === crates.length && !caught) result = "win";
        else if (time > 100) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
        paintBlocks(d, crates, p);
        for (let j = 1; j < links.length; j++) {
          const a = links[j - 1],
            b = links[j];
          d.line(a.x, a.y, b.x, b.y, p[2], 2);
          d.ring(b.x, b.y, 2, species(level));
        }
        d.rect(anchor - 5, 32, 11, 4, p[4]);
        if (caught) {
          const tail = links.at(-1)!;
          const crate = caught.crate;
          d.rect(
            tail.x - crate.w / 2,
            tail.y + 2,
            crate.w,
            crate.h,
            p[crate.kind + 2],
          );
          d.rect(tail.x - crate.w / 2 + 2, tail.y + 3, crate.w - 4, 1, p[4]);
        }
      },
      hud: () => `LINKS ${links.length}  BROKEN ${swept}/${crates.length}`,
      score: () => swept * 100 + level,
      outcome: () => result,
      level: () => level,
    };
  },
};
