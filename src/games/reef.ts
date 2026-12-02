import { type Cartridge, clamp } from "../kit";
const p = ["#102c34", "#234650", "#4e7771", "#c2af7b", "#dce4bf"] as const;
export const reef: Cartridge = {
  name: "REEF AMBUSH",
  controls: "ARROWS EMERGE   I J K O AIM   A STRIKE",
  goal: "EMERGE QUIETLY, APPROACH FROM BEHIND AND BRING PREY HOME",
  palette: p,
  preview(d, t) {
    d.disk(17, 26, 12, p[1]);
    d.disk(18, 24, 6, p[0]);
    d.line(18, 25, 38 + Math.sin(t) * 3, 16, p[2], 4);
    d.disk(40, 16, 3, p[3]);
  },
  create(fx) {
    const home = { x: 35, y: 145 }, head = { ...home };
    const body = Array.from({ length: 22 }, () => ({ ...home }));
    const prey = Array.from({ length: 12 }, (_, j) => ({
      x: 85 + Math.random() * 210, y: 45 + Math.random() * 100,
      angle: Math.random() * Math.PI * 2, crab: j % 4 === 0, fear: 0, cool: 0,
    }));
    let time = 0, phase: "stalk" | "strike" | "return" | "rest" = "stalk",
      target = -1, timer = 0, caught = 0, trigger = false, carry = false;
    return {
      sandbox: true,
      step(dt, i) {
        time += dt; timer += dt;
        const pressed = (i.rightTrigger ?? 0) > .3 || i.held("a");
        if (pressed && !trigger && phase === "stalk") {
          target = -1;
          let nearest = 83;
          prey.forEach((v, j) => {
            const gap = Math.hypot(v.x - head.x, v.y - head.y);
            if (!v.cool && gap < nearest) { nearest = gap; target = j; }
          });
          phase = target >= 0 ? "strike" : "return"; timer = 0;
          fx.sound("bounce");
        }
        trigger = pressed;
        const sx = Math.abs(i.rx ?? 0) > .12 ? i.rx! : i.x;
        const sy = Math.abs(i.ry ?? 0) > .12 ? i.ry! : i.y;
        const speed = Math.min(1, Math.hypot(sx, sy)) * 27;
        if (phase === "stalk") {
          head.x = clamp(head.x + sx * dt * 27, 35, 285);
          head.y = clamp(head.y + sy * dt * 27, 35, 150);
          const reach = Math.hypot(head.x - home.x, head.y - home.y);
          if (reach > 205) { head.x = home.x + (head.x - home.x) * 205 / reach; head.y = home.y + (head.y - home.y) * 205 / reach; }
        } else if (phase === "strike" || phase === "return") {
          const destination = phase === "strike" ? prey[target] : home;
          const dx = destination.x - head.x, dy = destination.y - head.y, gap = Math.hypot(dx, dy);
          const step = Math.min(gap, dt * (phase === "strike" ? 330 : 245));
          head.x += dx / (gap || 1) * step; head.y += dy / (gap || 1) * step;
          if (gap < 6) {
            if (phase === "strike") { prey[target].cool = 7; carry = true; phase = "return"; fx.sound("power"); }
            else { if (carry) caught++; carry = false; phase = "rest"; timer = 0; }
          } else if (phase === "strike" && timer > .65) phase = "return";
        } else if (timer > 1.2) { phase = "stalk"; target = -1; }
        for (let j = 0; j < body.length; j++) {
          const t = j / (body.length - 1);
          body[j].x = home.x + (head.x - home.x) * t;
          body[j].y = home.y + (head.y - home.y) * t + Math.sin(t * 9 - time * 2) * Math.sin(t * Math.PI) * 3;
        }
        for (const v of prey) {
          if (v.cool > 0) { v.cool -= dt; if (v.cool <= 0) { v.x = 280; v.y = v.crab ? 148 : 50 + Math.random() * 80; } continue; }
          const dx = head.x - v.x, dy = head.y - v.y, gap = Math.hypot(dx, dy);
          const sees = (dx * Math.cos(v.angle) + dy * Math.sin(v.angle)) / (gap || 1) > -.2;
          v.fear = Math.max(0, v.fear - dt);
          if (gap < 60 && (sees && speed > 8 || speed > 20 || phase === "strike")) { v.fear = 1.5; v.angle = Math.atan2(-dy, -dx); }
          else v.angle += Math.sin(time * .6 + v.y) * dt * .3;
          const rate = v.fear ? 65 : v.crab ? 3 : 9;
          v.x += Math.cos(v.angle) * rate * dt;
          v.y = v.crab ? 148 : v.y + Math.sin(v.angle) * rate * dt;
          if (v.x < 60 || v.x > 300) { v.x = clamp(v.x, 60, 300); v.angle = Math.PI - v.angle; }
          if (!v.crab && (v.y < 35 || v.y > 140)) { v.y = clamp(v.y, 35, 140); v.angle *= -1; }
        }
      },
      draw(d) {
        d.rect(0, 0, 320, 180, p[0]);
        for (let j = 0; j < 20; j++) {
          const x = (j * 47 + 28) % 320;
          d.line(x, 20, x + 24, 155, p[1]);
          d.ring((j * 67) % 310, 150 - (time * 7 + j * 13) % 120, .6, p[2]);
        }
        d.rect(0, 155, 320, 25, p[1]);
        for (let j = 0; j < 30; j++) d.disk(j * 12, 161 + j % 4, 3 + j % 3, p[2]);
        for (const v of prey) if (v.cool <= 0) {
          if (v.crab) {
            d.disk(v.x, v.y, 3, p[3]);
            for (const sign of [-1, 1]) for (let j = 0; j < 3; j++) d.line(v.x + sign * 2, v.y, v.x + sign * 5, v.y - 2 + j * 2, p[3]);
          } else {
            d.line(v.x - Math.cos(v.angle) * 4, v.y - Math.sin(v.angle) * 4, v.x + Math.cos(v.angle) * 4, v.y + Math.sin(v.angle) * 4, p[3], 3);
            d.disk(v.x + Math.cos(v.angle) * 3, v.y + Math.sin(v.angle) * 3, .6, p[0]);
          }
          if (v.fear > 0) d.ring(v.x, v.y, 6, p[2]);
        }
        for (let j = 1; j < body.length; j++) d.line(body[j-1].x, body[j-1].y, body[j].x, body[j].y, p[2], 6 - j / 10);
        d.disk(head.x, head.y, 3.2, p[4]);
        d.disk(head.x + 1, head.y - 1, .7, p[0]);
        if (carry) d.disk(head.x + 4, head.y, 2, p[3]);
        d.disk(24, 145, 22, p[1]); d.disk(34, 145, 10, p[0]);
        d.line(20, 128, 40, 129, p[2], 3);
        d.ring(head.x, head.y, 8, p[2]);
      },
      hud: () => `${phase.toUpperCase()}  ·  PREY ${caught}  ·  R2 STRIKE`,
      score: () => caught,
      outcome: () => undefined,
    };
  },
};
