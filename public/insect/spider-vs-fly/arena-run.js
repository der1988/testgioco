// Port from Spider vs Fly, der1988/spider@cf9dc8090318d56802edff8d2d5eefb3c5e9e7ee (src/arena-run.ts).
import { anchorCrawlerRope, castCrawler, closeCrawlerRopes, createCrawler, jumpCrawler, tickCrawler } from './crawler.js';
import { capStrands, createHunt, platforms, spawn, tickHunt, WEB_SECONDS } from './hunt.js';
import { silkMotion } from './pad-controls.js';
import { DEFAULT_TUNING } from './spider.js';
import { fixSilk, leaveSilk } from './threads.js';
export const arenaStep = 1 / 120;
const axisRange = 127;
export const initialAim = {
    x: .56,
    y: -.828
};
export function arenaInput(move, aim, jump = false, fire = false) {
    const axis = (n)=>Math.round(Math.max(-1, Math.min(1, n)) * axisRange);
    return [
        axis(move.x),
        axis(move.y),
        axis(aim?.x ?? 0),
        axis(aim?.y ?? 0),
        (jump ? 1 : 0) | (fire ? 2 : 0)
    ];
}
export function createArena(mode, seed) {
    return {
        hunt: createHunt(seed, mode),
        spider: createCrawler(spawn, platforms),
        aim: {
            ...initialAim
        },
        down: false
    };
}
function finishWebs(run, before, emit) {
    const { hunt } = run;
    if (hunt.strands.length === before) return;
    for(let i = before; i < hunt.strands.length; i++)hunt.strands[i].expiresAt = hunt.clock + WEB_SECONDS;
    const evicted = capStrands(hunt);
    emit?.(evicted ? 'evict' : 'fix');
}
export function advanceArena(run, input, emit) {
    const { hunt, spider } = run;
    const [x, y, ax, ay, buttons] = input;
    if (ax || ay) {
        const length = Math.hypot(ax, ay);
        run.aim = {
            x: ax / length,
            y: ay / length
        };
    }
    if (buttons & 1 && jumpCrawler(spider)) emit?.('jump');
    if (buttons & 2) {
        const target = {
            x: spider.x + run.aim.x * 70,
            y: spider.y + run.aim.y * 70
        };
        if (castCrawler(spider, platforms, target)) {
            emit?.('attach');
            const before = hunt.strands.length;
            if (anchorCrawlerRope(spider, platforms, hunt.strands)) finishWebs(run, before, emit);
            else if (spider.firstAnchor) emit?.('double');
        } else emit?.('miss');
    }
    const move = {
        x: x / axisRange,
        y: y / axisRange
    };
    const motion = silkMotion(move, run.down);
    run.down = motion.down;
    if (motion.detach && spider.rope) {
        const old = closeCrawlerRopes(spider);
        if (old) leaveSilk(hunt, old, DEFAULT_TUNING.range);
        emit?.('release');
    }
    const axis = (n)=>Math.sign(n) * Math.max(0, (Math.abs(n) - .12) / .88);
    const active = hunt.strands.filter((s)=>s === hunt.cocoon?.strand || (s.expiresAt ?? Infinity) > hunt.clock + arenaStep);
    tickCrawler(spider, platforms, {
        x: axis(move.x),
        y: axis(move.y)
    }, motion.reel, arenaStep, active);
    const before = hunt.strands.length;
    anchorCrawlerRope(spider, platforms, hunt.strands);
    fixSilk(hunt, spider, platforms);
    finishWebs(run, before, emit);
    const result = tickHunt(hunt, spider, arenaStep);
    if (result) emit?.(result);
    return result;
}
