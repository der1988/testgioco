import { shoot } from "./spider-vs-fly/spider.js";
import {
  castCrawler,
  jumpCrawler,
  closeCrawlerRopes,
  tickCrawler,
} from "./spider-vs-fly/crawler.js";
import { WEB_SECONDS, capStrands, tickHunt } from "./spider-vs-fly/hunt.js";
import {
  advanceArena,
  arenaInput,
  arenaStep,
  createArena,
} from "./spider-vs-fly/arena-run.js";
import { platforms, WIDTH, HEIGHT } from "./spider-vs-fly/hunt.js";

export { platforms as chamber, WIDTH, HEIGHT };

export function spiderWorld(seed, emit, { simulation = false } = {}) {
  const run = createArena("loop", seed);
  run.hunt.simulation = simulation;
  let remainder = 0;
  let previousFire = false;
  let previousJump = false;
  let fire = false;
  let jump = false;
  let heldCast = false;
  let tethered = false;

  function step(
    dt,
    {
      x = 0,
      y = 0,
      action = false,
      jump: jumpHeld = false,
      aim,
      firePressed = false,
      jumpPressed = false,
      holdWeb,
    } = {},
  ) {
    if (run.hunt.phase === "over") return;
    fire ||= firePressed || (action && !previousFire);
    jump ||= jumpPressed || (jumpHeld && !previousJump);
    previousFire = action;
    previousJump = jumpHeld;
    remainder += Math.min(dt, 0.05);
    while (remainder + 1e-9 >= arenaStep && run.hunt.phase !== "over") {
      if (holdWeb === undefined)
        advanceArena(run, arenaInput({ x, y }, aim, jump, fire), emit);
      else {
        const { spider, hunt } = run;
        if (aim && Math.hypot(aim.x, aim.y) > 0.22) {
          const len = Math.hypot(aim.x, aim.y);
          run.aim = { x: aim.x / len, y: aim.y / len };
        }
        if (jump) jumpCrawler(spider);
        if (holdWeb && !heldCast) {
          const target = {
            x: spider.x + run.aim.x * 70,
            y: spider.y + run.aim.y * 70,
          };
          tethered = shoot(spider, platforms, target, { range: 420 });
          if (tethered) {
            spider.grounded = false;
            spider.support = undefined;
            spider.vy = -65;
            emit?.("attach");
          }
        }
        if (!holdWeb && heldCast && tethered && spider.rope) {
          const start = { x: spider.rope.x, y: spider.rope.y };
          const end = { x: spider.x, y: spider.y };
          if (Math.hypot(end.x - start.x, end.y - start.y) > 4) {
            hunt.strands.push({
              from: start,
              to: end,
              expiresAt: hunt.clock + WEB_SECONDS,
              shakeUntil: 0,
            });
            capStrands(hunt);
          }
          closeCrawlerRopes(spider);
          tethered = false;
          emit?.("fix");
        }
        heldCast = holdWeb;
        if (holdWeb && spider.rope)
          spider.rope.length = Math.max(9, spider.rope.length - 42 * arenaStep);
        let climbing;
        if (!spider.rope && y < -0.25) {
          for (const strand of hunt.strands) {
            const dx = strand.to.x - strand.from.x,
              dy = strand.to.y - strand.from.y;
            const length = Math.hypot(dx, dy);
            if (length < 1) continue;
            const at = Math.max(
              0,
              Math.min(
                1,
                ((spider.x - strand.from.x) * dx +
                  (spider.y + 6 - strand.from.y) * dy) /
                  (length * length),
              ),
            );
            const px = strand.from.x + dx * at,
              py = strand.from.y + dy * at;
            if (Math.hypot(spider.x - px, spider.y + 6 - py) > 9) continue;
            const target = Math.max(
              0,
              Math.min(1, at + ((dy > 0 ? -1 : 1) * 58 * arenaStep) / length),
            );
            spider.x = strand.from.x + dx * target;
            spider.y = strand.from.y + dy * target - 6;
            spider.vx = spider.vy = 0;
            spider.support = undefined;
            spider.grounded = true;
            spider.thread = strand;
            climbing = true;
            break;
          }
        }
        const before = hunt.strands.length;
        const axis = (n) =>
          Math.sign(n) * Math.max(0, (Math.abs(n) - 0.12) / 0.88);
        if (!climbing)
          tickCrawler(
            spider,
            platforms,
            { x: axis(x), y: axis(y) },
            y < -0.5,
            arenaStep,
            hunt.strands,
          );

        for (let i = before; i < hunt.strands.length; i++)
          hunt.strands[i].expiresAt = hunt.clock + WEB_SECONDS;
        const event = tickHunt(hunt, spider, arenaStep);
        if (event) emit?.(event);
      }
      fire = jump = false;
      remainder -= arenaStep;
    }
  }

  return { run, step };
}
