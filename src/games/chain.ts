import { type Cartridge, clamp, arena } from "../kit";
const p = ["#172126", "#344950", "#72928c", "#b2b9a2", "#eee5bd"] as const;
export const chain: Cartridge = {
  name: "CHAIN",
  controls: "ARROWS BASE   A EXTEND / RETRACT   S FIX",
  goal: "FREE MECHANICAL ARM SIMULATION",
  palette: p,
  preview(d, t) {
    for (let j = 0; j < 6; j++)
      d.line(
        12 + j * 6,
        25 - j * 2,
        18 + j * 6,
        23 - j * 2 + Math.sin(t) * 2,
        p[4],
        2,
      );
  },
  create(fx) {
    const base = { x: 160, y: 47 };
    const nodes = Array.from({ length: 5 }, (_, i) => ({
      x: 160,
      y: 47 + i * 3,
      px: 160,
      py: 47 + i * 3,
    }));
    let extended = false,
      fixed = 0,
      grow = 0,
      time = 0;
    return {
      step(dt, i) {
        time += dt;
        const dx = i.x * 75 * dt;
        base.x = clamp(base.x + dx, 25, 295);
        for (let j = 0; j <= fixed; j++) {
          nodes[j].x += dx;
          nodes[j].px += dx;
        }
        if (i.pressed("a")) {
          extended = !extended;
          if (!extended) fixed = 0;
          fx.sound("metal");
        }
        if (i.pressed("s") && extended) {
          fixed = Math.max(0, nodes.length - 2);
          fx.sound("power");
        }
        if (extended && Math.hypot(i.rx ?? 0, i.ry ?? 0) > 0.12) {
          grow += dt;
          if (grow > 0.6 && nodes.length < 70) {
            grow = 0;
            const end = nodes.at(-1)!;
            nodes.push({ ...end, y: end.y + 4, py: end.y });
          }
        } else if (!extended && nodes.length > 5) {
          grow += dt;
          if (grow > 0.05) {
            nodes.pop();
            grow = 0;
          }
        }
        const curve = (x: number) =>
          Math.sign(x) * (0.8 * Math.abs(x) + 0.4 * x * x);
        for (let j = fixed + 1; j < nodes.length; j++) {
          const n = nodes[j],
            vx = (n.x - n.px) * 0.93,
            vy = (n.y - n.py) * 0.93;
          n.px = n.x;
          n.py = n.y;
          n.x += vx;
          n.y += vy + dt * dt * 100;
        }
        const end = nodes.at(-1)!;
        if (extended) {
          end.x += curve(i.rx ?? 0) * 190 * dt;
          end.y += curve(i.ry ?? 0) * 190 * dt;
        }
        const length = extended ? 5 : 2;
        for (let pass = 0; pass < 14; pass++) {
          nodes[0].x = base.x;
          nodes[0].y = base.y;
          for (let j = fixed + 1; j < nodes.length; j++) {
            const a = nodes[j - 1],
              b = nodes[j],
              dx = b.x - a.x,
              dy = b.y - a.y,
              len = Math.hypot(dx, dy) || 1;
            const error = (len - length) / len;
            const weight = j === fixed + 1 ? 1 : 0.5;
            if (j > fixed + 1) {
              a.x += dx * error * 0.5;
              a.y += dy * error * 0.5;
            }
            b.x = clamp(b.x - dx * error * weight, 12, 308);
            b.y = clamp(b.y - dy * error * weight, 30, 166);
          }
        }
      },
      draw(d) {
        arena(d, p, time);
        d.rect(base.x - 8, base.y - 4, 16, 6, p[2]);
        for (let j = 1; j < nodes.length; j++) {
          const a = nodes[j - 1],
            b = nodes[j];
          d.line(a.x, a.y, b.x, b.y, j <= fixed ? p[3] : p[2], 2);
          d.rect(b.x - 1, b.y - 1, 2, 2, p[4]);
        }
      },
      sandbox: true,
      hud: () =>
        `SEGMENTS ${nodes.length}  ${extended ? "EXTENDED" : "RETRACTED"}  FIXED ${fixed}`,
      score: () => 0,
      outcome: () => undefined,
    };
  },
};
