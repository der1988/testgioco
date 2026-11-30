import {
  type Cartridge,
  arena,
  ball,
  block,
  bounce,
  clamp,
  grid,
  hit,
  integrate,
  enclosure,
  paintBall,
  levelOf,
  species,
} from "../kit";
const p = ["#251827", "#4a324b", "#a97691", "#cc927f", "#f4dcb2"] as const;
export const inflate: Cartridge = {
  name: "INFLATE",
  controls: "ARROWS  MOVE   HOLD A  GROW   S  VENT",
  goal: "REACH FULL VOLUME AND HOLD IT AT THE CENTER",
  palette: p,
  preview(d, t) {
    const r = 4 + Math.sin(t * 3) ** 2 * 8;
    d.disk(30, 15, r, p[3]);
    d.line(30, 15 + r, 29, 30, p[4]);
  },
  create(fx) {
    const soft = grid(2, 5, (r, c) =>
      block(60 + c * 45, 58 + r * 68, 14, 10, 0, 3),
    );
    const spikes = [
      block(18, 41, 20, 111, 1),
      block(282, 41, 20, 111, 1),
      block(115, 34, 90, 6, 1),
    ];
    const b = ball(160, 100, 5);
    let pressure = 0,
      level = 1,
      time = 0,
      full = 0,
      crushed = 0;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        pressure = clamp(
          pressure +
            dt * (i.held("s") ? -69 : i.held("a") ? 30 * (i.power ?? 1) : 0),
          0,
          100,
        );
        const n = levelOf(pressure, 11);
        if (n > level) fx.sound("power", n);
        level = n;
        b.r = 5 + pressure * 0.24;
        const drag = 1 - Math.exp(-dt * (9 - pressure * 0.04));
        b.vx += (i.x * (118 - pressure * 0.57) - b.vx) * drag;
        b.vy += (i.y * (118 - pressure * 0.57) - pressure * 0.43 - b.vy) * drag;
        integrate(b, dt);
        enclosure(b, true, 0.65);
        if (pressure > 30 && spikes.some((t) => hit(b, t))) {
          fx.effect(b.x, b.y, p[3], "break", 4);
          result = "lose";
        }
        for (const t of soft)
          if (t.hp && hit(b, t)) {
            bounce(b, t, 0.55);
            if (pressure > 52) {
              t.hp = 0;
              crushed++;
              fx.effect(t.x, t.y, p[3], "impact");
            }
          }
        if (
          pressure >= 99 &&
          Math.abs(b.x - 160) < 26 &&
          Math.abs(b.y - 94) < 25
        )
          full += dt;
        else full = Math.max(0, full - dt);
        if (full > 1.6) result = "win";
        else if (time > 75) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
        d.ring(160, 94, 26, p[1]);
        for (const t of soft)
          if (t.hp) {
            d.rect(t.x, t.y, t.w, t.h, p[2]);
            d.rect(t.x + 2, t.y + 1, t.w - 4, 1, p[4]);
          }
        for (const t of spikes) {
          d.rect(t.x, t.y, t.w, t.h, p[1]);
          for (let yy = t.y; yy < t.y + t.h; yy += 4)
            d.rect(t.x + t.w / 2, yy, 3, 2, p[3]);
        }
        paintBall(d, b, species(level));
        d.line(b.x, b.y + b.r, b.x - 2, b.y + b.r + 8, p[4]);
      },
      hud: () =>
        `VOL ${Math.floor(pressure)}%  HOLD ${Math.min(100, Math.floor(full * 62.5))}%`,
      score: () => Math.floor(pressure * 10 + full * 100 + crushed * 30),
      outcome: () => result,
      level: () => level,
    };
  },
};
