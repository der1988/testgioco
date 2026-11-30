import {
  type Cartridge,
  arena,
  ball,
  block,
  bounce,
  clamp,
  distance,
  enclosure,
  grid,
  hit,
  integrate,
} from "../kit";
const p = ["#1b202b", "#35404d", "#df728a", "#59c7bd", "#f2cd73"] as const;
const pigment = [
  p[1],
  p[2],
  p[3],
  "#a787d1",
  p[4],
  "#ed9c68",
  "#a4cf80",
  "#e6cfbc",
];
export const paint: Cartridge = {
  name: "PAINT",
  controls: "ARROWS  BEND THE BALL   A  SPLASH",
  goal: "PAINT 95 PERCENT OF THE SURFACES",
  palette: p,
  preview(d, t) {
    for (let i = 0; i < 6; i++) d.rect(12 + i * 6, 21, 5, 5, p[(i % 3) + 2]);
    d.disk(30 + Math.sin(t * 4) * 12, 14, 4, p[4]);
  },
  create(fx) {
    const targets = grid(5, 12, (r, c) => ({
      ...block(16 + c * 24 + (r % 2) * 3, 42 + r * 24, 20, 5, (r + c) % 3),
      ink: 0,
    }));
    const b = ball(160, 146, 5, 82, -87);
    let time = 0,
      painted = 0,
      ink = 4,
      flash = 0,
      mode = 0;
    let result: "win" | "lose" | undefined;
    function stain(t: (typeof targets)[number], color: number) {
      if (!t.ink) painted++;
      t.ink |= 1 << color;
    }
    return {
      step(dt, i) {
        time += dt;
        flash = Math.max(0, flash - dt);
        b.vx = clamp(b.vx + i.x * 110 * dt, -183, 183);
        b.vy = clamp(b.vy + i.y * 102 * dt, -155, 155);
        if (Math.hypot(b.vx, b.vy) < 60) {
          b.vx += Math.sign(b.vx || 1) * 45 * dt;
          b.vy += Math.sign(b.vy || 1) * 45 * dt;
        }
        integrate(b, dt);
        enclosure(b);
        if (i.pressed("a") && ink) {
          ink--;
          flash = 0.32;
          fx.effect(b.x, b.y, p[mode + 2], "power", 2);
          for (const t of targets)
            if (
              distance(b, { x: t.x + t.w / 2, y: t.y + t.h / 2 }) <
              49 * (i.power ?? 1)
            )
              stain(t, mode);
        }
        for (const t of targets)
          if (hit(b, t)) {
            bounce(b, t);
            const fresh = !t.ink;
            stain(t, mode);
            if (fresh && t.kind === 2) {
              ink = Math.min(9, ink + 1);
              mode = (mode + 1) % 3;
              fx.sound("power");
            } else if (fresh) fx.effect(b.x, b.y, p[mode + 2], "impact");
            break;
          }
        if (painted >= Math.ceil(targets.length * 0.95)) result = "win";
        else if (time > 75) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
        for (const t of targets) {
          d.rect(t.x, t.y, t.w, t.h, pigment[t.ink]);
          if (t.ink) {
            d.rect(t.x + 2, t.y - 1, t.w * 0.64, 1, pigment[t.ink]);
            d.rect(t.x + t.w - 4, t.y + t.h, 2, 2, pigment[t.ink]);
          }
          if (t.kind === 2 && !t.ink) d.rect(t.x + 8, t.y + 1, 3, 3, p[4]);
        }
        if (flash) d.ring(b.x, b.y, (0.32 - flash) * 150 + 6, p[mode + 2]);
        d.disk(b.x, b.y, b.r, p[mode + 2]);
        d.rect(b.x - 2, b.y - 2, 2, 2, p[4]);
      },
      hud: () =>
        `COVERAGE ${Math.floor((100 * painted) / targets.length)}%  INK ${ink}  TIME ${Math.max(0, Math.ceil(75 - time))}`,
      score: () => painted * 100 + ink,
      outcome: () => result,
    };
  },
};
