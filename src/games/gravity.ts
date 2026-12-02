import { type Cartridge, ball, clamp, arena } from "../kit";
const p = ["#17212b", "#314351", "#83a9b0", "#d4b68a", "#eee4c6"] as const;
export const gravity: Cartridge = {
  name: "GRAVITY",
  controls: "ARROWS MOVE   HOLD A ATTRACT   S RELEASE",
  goal: "CONCENTRATE MATTER AND AIM ITS RELEASE",
  palette: p,
  preview(d, t) {
    d.disk(30, 17, 5, p[1]);
    d.ring(30, 17, 10, p[3]);
    for (let j = 0; j < 5; j++)
      d.disk(30 + Math.cos(t + j) * 15, 17 + Math.sin(t + j) * 11, 1, p[4]);
  },
  create(fx) {
    const core = ball(160, 98, 5),
      bits = Array.from({ length: 110 }, () => ({
        ...ball(17 + Math.random() * 287, 33 + Math.random() * 129, .35 + Math.random() * .75),
        response: .6 + Math.random() * 1.1, drift: Math.random() * Math.PI * 2,
      }),
      );
    let aim = { x: 1, y: 0 },
      previous = 0,
      time = 0;
    return {
      sandbox: true,
      step(dt, i) {
        time += dt;
        core.x = clamp(core.x + i.x * 85 * dt, 18, 302);
        core.y = clamp(core.y + i.y * 85 * dt, 35, 160);
        if (Math.hypot(i.rx ?? 0, i.ry ?? 0) > 0.12) {
          const len = Math.hypot(i.rx!, i.ry!);
          aim = { x: i.rx! / len, y: i.ry! / len };
        }
        const strength = i.rightTrigger ?? Number(i.held("a"));
        const release = previous > 0.04 && strength <= 0.04;
        for (const bit of bits) {
          bit.vx += Math.cos(time * .7 + bit.drift) * dt * 3;
          bit.vy += Math.sin(time * .9 + bit.drift) * dt * 3;
          const target = { x: core.x + aim.x * 9, y: core.y + aim.y * 9 };
          const dx = target.x - bit.x,
            dy = target.y - bit.y,
            gap = Math.hypot(dx, dy) || 1;
          if (strength > 0.01) {
            const force = (strength * strength * 420 * bit.response / (.65 + bit.r * bit.r)) / Math.max(1, gap / 40);
            bit.vx += (dx / gap) * force * dt;
            bit.vy += (dy / gap) * force * dt;
            const damping = Math.exp(-dt * (0.5 + strength * 4));
            bit.vx *= damping;
            bit.vy *= damping;
          }
          if (release && gap < 48) {
            bit.vx = aim.x * (110 + previous * 190);
            bit.vy = aim.y * (110 + previous * 190);
          }
          bit.x = clamp(bit.x + bit.vx * dt, 13, 307);
          bit.y = clamp(bit.y + bit.vy * dt, 30, 166);
          if (bit.x === 13 || bit.x === 307) bit.vx *= -0.7;
          if (bit.y === 30 || bit.y === 166) bit.vy *= -0.7;
        }
        if (release) fx.sound("metal");
        previous = strength;
      },
      draw(d) {
        arena(d, ["#ced5ce", "#b3c1b9", "#718e88", "#4b6563", "#eee4c6"], time);
        for (const b of bits) d.disk(b.x, b.y, b.r, "#080b0b");
        d.disk(core.x, core.y, 5, p[4]);
        const x = core.x + aim.x * 25,
          y = core.y + aim.y * 25;
        d.line(core.x, core.y, x, y, p[2]);
        d.ring(x, y, 3, p[4]);
      },
      hud: () => `ATTRACTION ${Math.round(previous * 100)}%`,
      score: () => 0,
      outcome: () => undefined,
    };
  },
};
