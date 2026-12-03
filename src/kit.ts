import { Pixels } from "./pixels";

export type Tone =
  | "impact"
  | "bounce"
  | "elastic"
  | "metal"
  | "break"
  | "power"
  | "combo"
  | "win"
  | "lose"
  | "water" | "hoof" | "bleat" | "flutter" | "night" | "micro";
export type Point = { x: number; y: number };
export type Ball = Point & { vx: number; vy: number; r: number };
export type Block = Point & { w: number; h: number; kind: number; hp: number };
export type Palette = readonly [string, string, string, string, string];
export type Controls = {
  held(key: string): boolean;
  pressed(key: string): boolean;
  x: number;
  y: number;
  power?: number;
  rx?: number;
  ry?: number;
  leftTrigger?: number;
  rightTrigger?: number;
};
export type Services = {
  effect(
    x: number,
    y: number,
    color: string,
    tone: Tone,
    weight?: number,
  ): void;
  sound(kind: Tone, level?: number): void;
};
export type Game = {
  step(dt: number, input: Controls): void;
  draw(d: Pixels): void;
  hud(): string;
  score(): number;
  outcome(): "win" | "lose" | undefined;
  level?(): number;
  completedRounds?(): number;
  sandbox?: boolean;
};
export type Cartridge = {
  name: string;
  controls: string;
  goal: string;
  palette: Palette;
  preview(d: Pixels, time: number): void;
  create(services: Services): Game;
};

export const clamp = (n: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, n));
export const rand = (lo: number, hi: number) => lo + (hi - lo) * Math.random();
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export const levelOf = (count: number, perLevel = 4) =>
  clamp(1 + Math.floor(count / perLevel), 1, 10);
export const evolution = [
  "#fff5dc",
  "#f5db6f",
  "#f4a05a",
  "#ed6f66",
  "#e883b0",
  "#ba92e3",
  "#829eed",
  "#72d3df",
  "#95e78d",
  "#fffbc2",
];
export const species = (n: number) => evolution[clamp(n, 1, 10) - 1];
export const ball = (
  x: number,
  y: number,
  r: number,
  vx = 0,
  vy = 0,
): Ball => ({ x, y, r, vx, vy });
export function block(
  x: number,
  y: number,
  w: number,
  h: number,
  kind = 0,
  hp = 1,
): Block {
  return { x, y, w, h, kind, hp };
}
export function grid<T extends Block>(
  rows: number,
  cols: number,
  config: (row: number, col: number) => T,
) {
  return Array.from({ length: rows * cols }, (_, i) =>
    config(Math.floor(i / cols), i % cols),
  );
}
export function enclosure(b: Ball, bottom = true, restitution = 0.9) {
  if (b.x - b.r < 10 && b.vx < 0) {
    b.x = 10 + b.r;
    b.vx *= -restitution;
  }
  if (b.x + b.r > 310 && b.vx > 0) {
    b.x = 310 - b.r;
    b.vx *= -restitution;
  }
  if (b.y - b.r < 27 && b.vy < 0) {
    b.y = 27 + b.r;
    b.vy *= -restitution;
  }
  if (bottom && b.y + b.r > 168 && b.vy > 0) {
    b.y = 168 - b.r;
    b.vy *= -restitution;
  }
}
export function hit(b: Ball, t: Block) {
  return (
    b.x + b.r >= t.x &&
    b.x - b.r <= t.x + t.w &&
    b.y + b.r >= t.y &&
    b.y - b.r <= t.y + t.h &&
    Math.hypot(
      b.x - clamp(b.x, t.x, t.x + t.w),
      b.y - clamp(b.y, t.y, t.y + t.h),
    ) <= b.r
  );
}
export function bounce(b: Ball, t: Block, elasticity = 1) {
  const x = b.x - (t.x + t.w / 2),
    y = b.y - (t.y + t.h / 2);
  if (Math.abs(x / (t.w / 2 + b.r)) > Math.abs(y / (t.h / 2 + b.r))) {
    b.x = x < 0 ? t.x - b.r : t.x + t.w + b.r;
    b.vx = Math.abs(b.vx) * Math.sign(x || 1) * elasticity;
  } else {
    b.y = y < 0 ? t.y - b.r : t.y + t.h + b.r;
    b.vy = Math.abs(b.vy) * Math.sign(y || 1) * elasticity;
  }
}
export function integrate(b: Ball, dt: number, gravity = 0) {
  b.vy += gravity * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
}
export function paintBall(d: Pixels, b: Point & { r: number }, color: string) {
  d.disk(b.x + 2, b.y + 3, b.r, "#080e13");
  d.disk(b.x, b.y, b.r, color);
  if (b.r > 3)
    d.rect(
      b.x - b.r * 0.35,
      b.y - b.r * 0.4,
      Math.max(1, b.r * 0.3),
      1,
      "#fff7de",
    );
}
export function paintBlocks(
  d: Pixels,
  blocks: Block[],
  p: Palette,
  offset = 0,
) {
  for (const b of blocks) {
    if (b.hp <= 0 || b.y - offset < -b.h || b.y - offset > 180) continue;
    const y = b.y - offset;
    d.rect(b.x + 1, y + 2, b.w, b.h, "#091013");
    d.rect(b.x, y, b.w, b.h, p[(b.kind % 3) + 2]);
    d.rect(b.x + 2, y, Math.max(2, b.w - 4), 1, p[4]);
    if (b.hp > 1) d.rect(b.x + b.w - 4, y + 3, 2, 2, p[0]);
  }
}
export function move(
  b: Ball,
  input: Controls,
  dt: number,
  speed: number,
  drag = 12,
) {
  const alpha = 1 - Math.exp(-dt * drag);
  b.vx += (input.x * speed - b.vx) * alpha;
  b.vy += (input.y * speed - b.vy) * alpha;
  integrate(b, dt);
  enclosure(b);
}
export function arena(d: Pixels, p: Palette, time = 0) {
  for (let y = 35; y < 169; y += 12)
    for (let x = 16; x < 302; x += 16)
      d.rect(x + ((y >> 3) % 2) * 4, y, 1, 1, p[1]);
  d.rect(9, 26, 302, 1, p[1]);
  d.rect(9, 169, 302, 1, p[1]);
  d.rect(9, 26, 1, 144, p[1]);
  d.rect(310, 26, 1, 144, p[1]);
  d.rect(11 + ((time * 24) % 284), 169, 5, 1, p[2]);
}

export function aimMarker(
  d: Pixels,
  x: number,
  y: number,
  color: string,
  ink: string,
) {
  d.rect(x - 1, y - 1, 3, 3, color);
  d.rect(x, y, 1, 1, ink);
}
