import { session } from "../experiments/common";
import { aimMarker, clamp } from "../kit";
import { odd } from "./common";

export const amberPress = odd(
  "AMBER PRESS",
  "LEFT RIGHT MOVE   HOLD A PRESS",
  "PRESS SIX LEAVES WITHOUT CRACKING THE AMBER",
  2,
  (fx, p) => {
    let x = 160,
      heat = 0,
      index = 0,
      cracks = 0;
    const leaves = [69, 244, 115, 208, 154, 91];
    return session(p, 55, {
      step(dt, i) {
        x = clamp(x + i.x * dt * 110, 22, 298);
        const pressing = i.held("a");
        heat = clamp(heat + dt * (pressing ? (i.power ?? 1) : -2), 0, 1);
        if (pressing || heat < 0.52) return;
        const clean = heat < 0.85 && Math.abs(x - leaves[index]) < 14;
        if (clean) index++;
        else cracks++;
        fx.effect(x, 103, clean ? p[4] : p[2], clean ? "power" : "break", 2);
        heat = 0;
      },
      draw(d) {
        d.rect(24, 108, 272, 9, p[1]);
        d.disk(leaves[index] ?? x, 103, 6, p[3]);
        d.line(leaves[index] ?? x, 100, leaves[index] ?? x, 105, p[2]);
        d.rect(x - 11, 64 + heat * 27, 22, 9, p[4]);
        d.rect(89, 134, 142, 5, p[1]);
        d.rect(89, 134, 142 * heat, 5, heat >= 0.85 ? p[2] : p[4]);
        d.rect(163, 132, 2, 9, p[3]);
        d.rect(209, 132, 2, 9, p[3]);
      },
      hud: () => `LEAVES ${index}/6  CRACKS ${cracks}/3`,
      score: () => index * 100,
      win: () => index === leaves.length,
      lose: () => cracks >= 3,
    });
  },
  (d, t, p) => {
    d.rect(21, 8 + Math.sin(t * 4) * 5, 18, 5, p[4]);
    d.disk(30, 25, 4, p[3]);
  },
);

export const mothPost = odd(
  "MOTH POST",
  "LEFT RIGHT MOVE   A RELEASE",
  "SEND SIX LETTERS AROUND THE MOVING SHUTTER",
  1,
  (fx, p) => {
    let x = 160,
      launchX = 0,
      launchSpeed = 127,
      letter: { x: number; y: number; vx: number } | undefined;
    let sent = 0,
      missed = 0;
    const shutter = (t: number) => 160 + Math.sin(t * 2) * 102;
    return session(p, 65, {
      step(dt, i, t) {
        x = clamp(x + i.x * 126 * dt, 28, 292);
        launchX = i.x * 40;
        launchSpeed = 127 * (i.power ?? 1);
        if (i.pressed("a") && !letter) letter = { x, y: 145, vx: launchX };
        if (!letter) return;
        letter.x = clamp(letter.x + letter.vx * dt, 22, 298);
        letter.y -= launchSpeed * dt;
        if (
          Math.abs(letter.y - 94) < 5 &&
          Math.abs(letter.x - shutter(t)) < 45
        ) {
          missed++;
          fx.effect(letter.x, letter.y, p[2], "break");
          letter = undefined;
        } else if (letter.y < 42) {
          sent++;
          fx.effect(letter.x, 42, p[4], "power");
          letter = undefined;
        }
      },
      draw(d, t) {
        d.rect(21, 39, 278, 4, p[3]);
        d.rect(shutter(t) - 42, 91, 84, 6, p[2]);
        d.rect(x - 6, 146, 12, 8, p[4]);
        if (letter) d.rect(letter.x - 3, letter.y, 7, 4, p[4]);
        else {
          const targetX = clamp(
            x + (launchX * (145 - 94)) / launchSpeed,
            22,
            298,
          );
          for (let frame = 1; frame < 6; frame++)
            d.rect(
              x + ((targetX - x) * frame) / 6,
              145 - (51 * frame) / 6,
              1,
              1,
              p[3],
            );
          aimMarker(d, targetX, 94, p[4], p[0]);
        }
      },
      hud: () => `SENT ${sent}/6  LOST ${missed}/4`,
      score: () => sent * 100,
      win: () => sent >= 6,
      lose: () => missed >= 4,
    });
  },
  (d, t, p) => {
    d.rect(24, 22 - (t % 1) * 16, 8, 4, p[4]);
    d.rect(26 + Math.sin(t * 4) * 12, 17, 15, 3, p[2]);
  },
);

export const seamRider = odd(
  "SEAM RIDER",
  "UP DOWN MOVE   A SWAP SIDE",
  "FOLLOW EIGHT STITCHES ON BOTH SIDES OF THE SEAM",
  5,
  (fx, p) => {
    let y = 94,
      side = 0,
      index = 0,
      holes = 0,
      travel = 0;
    const marks = [72, 124, 90, 62, 132, 102, 74, 113];
    return session(p, 30, {
      step(dt, i) {
        y = clamp(y + i.y * dt * 95, 39, 152);
        if (i.pressed("a")) side = 1 - side;
        travel += dt * 95;
        if (travel < 170) return;
        travel = 0;
        const hit =
          side === index % 2 &&
          Math.abs(marks[index] - y) < 14 * (i.power ?? 1);
        if (!hit) holes++;
        index++;
        fx.effect(77, y, hit ? p[4] : p[2], hit ? "power" : "break");
      },
      draw(d) {
        d.rect(22, 40, 277, 52, p[0]);
        d.rect(22, 96, 277, 55, p[1]);
        for (let x = 24; x < 298; x += 11) d.rect(x, 93, 5, 1, p[2]);
        d.disk(77, y, 5, side ? p[3] : p[4]);
        if (index < marks.length) {
          const label = index % 2 ? "DARK THREAD" : "LIGHT THREAD";
          d.ring(247 - travel, marks[index], 9, index % 2 ? p[3] : p[4]);
          d.text(label, 175, 157, p[4]);
        }
      },
      hud: () => `STITCHES ${index - holes}/8  MISSED ${holes}/3`,
      score: () => (index - holes) * 100,
      win: () => index === marks.length && holes < 3,
      lose: () => holes >= 3,
    });
  },
  (d, t, p) => {
    d.line(13, 17, 48, 17, p[2]);
    d.disk(22 + (t % 1) * 15, 17 + Math.sin(t * 6) * 6, 3, p[4]);
  },
);
