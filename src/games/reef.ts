import { type Cartridge, clamp } from "../kit";
const p = ["#102c34", "#234650", "#4e7771", "#c2af7b", "#dce4bf"] as const;
export const reef: Cartridge = {
  name: "REEF AMBUSH",
  controls: "LEFT RIGHT BASE   I J K O ARM   A STRIKE   S FIX",
  goal: "EMERGE QUIETLY, APPROACH FROM BEHIND AND BRING PREY HOME",
  palette: p,
  preview(d, t) {
    d.disk(17, 26, 12, p[1]);
    d.disk(18, 24, 6, p[0]);
    d.line(18, 25, 38, 16, p[2], 1);
    d.line(38, 16, 42, 12, p[3]);
    d.line(42, 12, 44, 15, p[4]);
    d.line(38, 16, 43, 19, p[3]);
    d.line(43, 19, 45, 16, p[4]);
  },
  create(fx) {
    const home = { x: 35, y: 145 }, head = { ...home };
    const body = Array.from({ length: 5 }, (_, j) => ({ x: home.x + j * 3, y: home.y }));
    Object.assign(head, body.at(-1)!);
    const lengths = [0, 3, 3, 3, 3];
    let fixed = 0, steerX = 0, steerY = 0, clawAngle = 0, jaw = .85;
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
        const sx = i.rx ?? 0, sy = i.ry ?? 0;
        const steering = Math.hypot(sx, sy) > .12;
        const before = { ...head };
        if (phase === "stalk") {
          // Chain's movable base, fixed joints, tip curve and segment constraints.
          const baseX = clamp(home.x + i.x * 75 * dt, 25, 100);
          const dx = baseX - home.x;
          home.x = baseX;
          for (let j = 0; j <= fixed; j++) body[j].x += dx;
          if (i.pressed("s")) {
            fixed = Math.max(0, body.length - 2);
            fx.sound("power");
          }
          if (steering) {
            const blend = 1 - Math.exp(-dt * 12);
            steerX += (sx - steerX) * blend;
            steerY += (sy - steerY) * blend;
            if (lengths.at(-1)! >= 5 && body.length < 70) {
              // A new joint starts coincident with the tip, with no position jump.
              body.push({ ...body.at(-1)! });
              lengths.push(0);
            }
            const last = lengths.length - 1;
            lengths[last] = Math.min(5, lengths[last] + dt * (5 / .6) * Math.min(1, Math.hypot(sx, sy)));
          } else { steerX = 0; steerY = 0; }
          if (steering || dx !== 0) {
            const curve = (x: number) => Math.sign(x) * (.8 * Math.abs(x) + .4 * x * x);
            const end = body.at(-1)!;
            if (steering) { end.x += curve(steerX) * 190 * dt; end.y += curve(steerY) * 190 * dt; }
            for (let pass = 0; pass < 14; pass++) {
              Object.assign(body[0], home);
              for (let j = fixed + 1; j < body.length; j++) {
                const a = body[j - 1], b = body[j];
                const dx = b.x - a.x, dy = b.y - a.y;
                const len = Math.hypot(dx, dy) || 1, error = (len - lengths[j]) / len;
                if (j > fixed + 1) { a.x += dx * error * .5; a.y += dy * error * .5; }
                const weight = j === fixed + 1 ? 1 : .5;
                b.x = clamp(b.x - dx * error * weight, 12, 308);
                b.y = clamp(b.y - dy * error * weight, 30, 150);
              }
            }
          }
          Object.assign(head, body.at(-1)!);
        } else if (phase === "strike" || phase === "return") {
          const destination = phase === "strike" ? prey[target] : home;
          const dx = destination.x - head.x, dy = destination.y - head.y, gap = Math.hypot(dx, dy);
          const step = Math.min(gap, dt * (phase === "strike" ? 330 : 245));
          head.x += dx / (gap || 1) * step; head.y += dy / (gap || 1) * step;
          if (gap < 6) {
            if (phase === "strike") { prey[target].cool = 7; carry = true; phase = "return"; fx.sound("power"); }
            else { if (carry) caught++; carry = false; phase = "rest"; timer = 0; fixed = 0; steerX = 0; steerY = 0; body.splice(5); lengths.splice(5); lengths.fill(0); body.forEach((v) => Object.assign(v, home)); Object.assign(head, home); }
          } else if (phase === "strike" && timer > .65) phase = "return";
        } else if (timer > 1.2) { phase = "stalk"; target = -1; }
        // Only the explicit attack/retreat may move the body without stick input.
        if (phase === "strike" || phase === "return") {
          for (let j = 0; j < body.length; j++) {
            const t = j / (body.length - 1);
            body[j].x = home.x + (head.x - home.x) * t;
            body[j].y = home.y + (head.y - home.y) * t;
          }
        }
        const neck = body.at(-2)!;
        if (Math.hypot(head.x - neck.x, head.y - neck.y) > .05)
          clawAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
        jaw += ((carry || phase === "return" ? .12 : .85) - jaw) * (1 - Math.exp(-dt * 18));
        const speed = Math.hypot(head.x - before.x, head.y - before.y) / Math.max(dt, .001);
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
        for (let j = 1; j < body.length; j++) d.line(body[j-1].x, body[j-1].y, body[j].x, body[j].y, j <= fixed ? p[3] : p[2], 1.2);
        d.disk(head.x, head.y, 1.3, p[4]);
        // Two articulated fingers follow the terminal segment and close on capture.
        for (const sign of [-1, 1]) {
          const angle = clawAngle + sign * jaw;
          const hingeX = head.x + Math.cos(angle) * 3.5;
          const hingeY = head.y + Math.sin(angle) * 3.5;
          const tipAngle = angle - sign * (jaw + .65);
          d.line(head.x, head.y, hingeX, hingeY, p[3], 1);
          d.line(hingeX, hingeY, hingeX + Math.cos(tipAngle) * 2.7,
            hingeY + Math.sin(tipAngle) * 2.7, p[4], .8);
        }
        if (carry) d.disk(head.x + Math.cos(clawAngle) * 3,
          head.y + Math.sin(clawAngle) * 3, 1.6, p[3]);
        d.disk(home.x - 11, 145, 22, p[1]); d.disk(home.x - 1, 145, 10, p[0]);
        d.line(home.x - 15, 128, home.x + 5, 129, p[2], 3);

      },
      hud: () => `${phase.toUpperCase()}  ·  PREY ${caught}  ·  R2 STRIKE`,
      score: () => caught,
      outcome: () => undefined,
    };
  },
};
