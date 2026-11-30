import {
  type Controls,
  type Services,
  type Game,
  type Point,
  clamp,
} from "../kit";
import { palette, prototype } from "../experiments/common";
import type { Pixels } from "../pixels";

export const delta = (i: Controls): Point => ({
  x: Number(i.pressed("right")) - Number(i.pressed("left")),
  y: Number(i.pressed("down")) - Number(i.pressed("up")),
});
export const inside = (x: number, y: number, w: number, h: number) =>
  x >= 0 && x < w && y >= 0 && y < h;
export const slide = (p: Point, i: Controls, dt: number, speed = 95) => {
  p.x = clamp(p.x + i.x * speed * dt, 15, 305);
  p.y = clamp(p.y + i.y * speed * dt, 30, 165);
};
export const key = (x: number, y: number) => x + ":" + y;

export function odd(
  name: string,
  controls: string,
  goal: string,
  id: number,
  build: (fx: Services, p: ReturnType<typeof palette>) => Game,
  icon: (d: Pixels, t: number, p: ReturnType<typeof palette>) => void,
) {
  const p = palette(id);
  return prototype(
    name,
    controls,
    goal,
    p,
    (fx) => build(fx, p),
    (d, t) => icon(d, t, p),
  );
}
