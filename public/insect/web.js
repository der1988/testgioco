import {
  advanceArena,
  arenaInput,
  arenaStep,
  createArena,
} from "./spider-vs-fly/arena-run.js";
import { platforms, WIDTH, HEIGHT } from "./spider-vs-fly/hunt.js";

export { platforms as chamber, WIDTH, HEIGHT };

export function spiderWorld(seed) {
  const run = createArena("loop", seed);
  let remainder = 0;
  let previousFire = false;
  let previousJump = false;
  let fire = false;
  let jump = false;

  function step(dt, {
    x = 0, y = 0, action = false, jump: jumpHeld = false, aim,
  } = {}) {
    if (run.hunt.phase === "over") return;
    fire ||= action && !previousFire;
    jump ||= jumpHeld && !previousJump;
    previousFire = action;
    previousJump = jumpHeld;
    remainder += Math.min(dt, .05);
    while (remainder + 1e-9 >= arenaStep && run.hunt.phase !== "over") {
      advanceArena(run, arenaInput({ x, y }, aim, jump, fire));
      fire = jump = false;
      remainder -= arenaStep;
    }
  }

  return { run, step };
}
