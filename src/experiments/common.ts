import {
  type Palette,
  type Cartridge,
  type Controls,
  type Services,
  type Game,
  arena,
} from "../kit";
import type { Pixels } from "../pixels";

const colors = [
  ["#19252b", "#304555", "#678699", "#a5d0d4", "#ecf2de"],
  ["#25202d", "#443653", "#9a77aa", "#c5a8cf", "#f7e5ba"],
  ["#272018", "#493924", "#a27546", "#dcad6c", "#f7ead0"],
  ["#142b25", "#29473e", "#4e8368", "#96c18b", "#e3edbc"],
  ["#2a1b20", "#493039", "#a26365", "#e39478", "#ffdfbc"],
  ["#17232d", "#354053", "#657697", "#90a9d3", "#e7e6d5"],
] as const;
export const palette = (id: number): Palette => colors[id % colors.length];

export function prototype(
  name: string,
  controls: string,
  goal: string,
  p: Palette,
  build: (fx: Services) => Game,
  icon: (d: Pixels, t: number) => void,
): Cartridge {
  return { name, controls, goal, palette: p, create: build, preview: icon };
}

export function session(
  p: Palette,
  duration: number,
  behavior: {
    step(dt: number, input: Controls, time: number): void;
    draw(d: Pixels, time: number): void;
    score(): number;
    hud(): string;
    win(): boolean;
    lose?(): boolean;
  },
): Game {
  let time = 0,
    outcome: "win" | "lose" | undefined;
  return {
    step(dt, input) {
      if (outcome) return;
      time += dt;
      behavior.step(dt, input, time);
      if (behavior.win()) outcome = "win";
      else if (time >= duration || behavior.lose?.()) outcome = "lose";
    },
    draw(d) {
      arena(d, p, time);
      behavior.draw(d, time);
    },
    score: behavior.score,
    outcome: () => outcome,
    hud: () =>
      behavior.hud() + "  " + Math.max(0, Math.ceil(duration - time)) + "S",
  };
}
