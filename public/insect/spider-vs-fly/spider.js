// Port from Spider vs Fly, der1988/spider@cf9dc8090318d56802edff8d2d5eefb3c5e9e7ee (src/spider.ts).
export const DEFAULT_TUNING = {
    range: 155,
    acceleration: 360,
    reelSpeed: 66,
    gravity: 300,
    walkSpeed: 54,
    airAcceleration: 120,
    minLength: 15,
    jumpSpeed: 118
};
export const SPIDER_HALF_WIDTH = 7;
export const SPIDER_HALF_HEIGHT = 8;
const STEP = 1 / 120;
const EPSILON = 1e-7;
const MAX_SWING_SPEED = 210;
const JUMP_BUFFER = .13;
const GROUND_GRACE = .09;
export function createSpider(point) {
    return {
        ...point,
        vx: 0,
        vy: 0,
        grounded: false,
        facing: 1,
        jumpBuffer: 0,
        groundGrace: 0
    };
}
export function queueJump(spider) {
    spider.jumpBuffer = JUMP_BUFFER;
}
export function detach(spider) {
    delete spider.rope;
}
function rayDistance(origin, direction, surface) {
    let near = 0;
    let far = Infinity;
    for (const axis of [
        'x',
        'y'
    ]){
        const edge = surface[axis];
        const end = edge + (axis === 'x' ? surface.w : surface.h);
        const start = origin[axis];
        const speed = direction[axis];
        if (Math.abs(speed) < EPSILON) {
            if (start < edge || start > end) return Infinity;
            continue;
        }
        const a = (edge - start) / speed;
        const b = (end - start) / speed;
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
        if (far < near) return Infinity;
    }
    return near;
}
export function aimHit(spider, surfaces, target, tuning) {
    const dx = target.x - spider.x;
    const dy = target.y - spider.y;
    const magnitude = Math.hypot(dx, dy);
    if (!Number.isFinite(magnitude) || magnitude < EPSILON) return;
    const direction = {
        x: dx / magnitude,
        y: dy / magnitude
    };
    const range = tuning?.range ?? DEFAULT_TUNING.range;
    let nearest = Infinity;
    let grip = false;
    for (const surface of surfaces){
        const distance = rayDistance(spider, direction, surface);
        if (distance < nearest - EPSILON) {
            nearest = distance;
            grip = surface.grip === true;
        } else if (Math.abs(distance - nearest) <= EPSILON && !surface.grip) {
            grip = false;
        }
    }
    if (grip && nearest <= range) {
        return {
            x: spider.x + direction.x * nearest,
            y: spider.y + direction.y * nearest
        };
    }
}
export function shoot(spider, surfaces, target, tuning) {
    const hit = aimHit(spider, surfaces, target, tuning);
    if (!hit) return false;
    const minimum = tuning?.minLength ?? DEFAULT_TUNING.minLength;
    spider.rope = {
        ...hit,
        length: Math.max(minimum, Math.hypot(hit.x - spider.x, hit.y - spider.y))
    };
    return true;
}
function approach(value, target, maxDelta) {
    return value < target ? Math.min(target, value + maxDelta) : Math.max(target, value - maxDelta);
}
export function moveAxis(spider, surfaces, axis, delta) {
    if (Math.abs(delta) < EPSILON) return false;
    const horizontal = axis === 'x';
    const across = horizontal ? 'y' : 'x';
    const half = horizontal ? SPIDER_HALF_WIDTH : SPIDER_HALF_HEIGHT;
    const acrossHalf = horizontal ? SPIDER_HALF_HEIGHT : SPIDER_HALF_WIDTH;
    const bodyMin = spider[across] - acrossHalf;
    const bodyMax = spider[across] + acrossHalf;
    const forward = delta > 0;
    const start = spider[axis];
    let travel = delta;
    let blocked = false;
    for (const surface of surfaces){
        if (bodyMax <= surface[across] + EPSILON || bodyMin >= surface[across] + (horizontal ? surface.h : surface.w) - EPSILON) continue;
        const face = surface[axis] + (forward ? -half : (horizontal ? surface.w : surface.h) + half);
        const distance = face - start;
        if (forward && distance >= -EPSILON && distance <= travel) {
            travel = Math.max(0, distance);
            blocked = true;
        } else if (!forward && distance <= EPSILON && distance >= travel) {
            travel = Math.min(0, distance);
            blocked = true;
        }
    }
    spider[axis] += travel;
    if (blocked) {
        const velocity = horizontal ? 'vx' : 'vy';
        if (spider[velocity] * delta > 0) spider[velocity] = 0;
    }
    return blocked;
}
function constrainRope(spider, surfaces, rope) {
    for(let pass = 0; pass < 3; pass++){
        const dx = spider.x - rope.x;
        const dy = spider.y - rope.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= rope.length + EPSILON) break;
        const excess = (distance - rope.length) / distance;
        const xBlocked = moveAxis(spider, surfaces, 'x', -dx * excess);
        const yBlocked = moveAxis(spider, surfaces, 'y', -dy * excess);
        if (xBlocked && yBlocked) break;
    }
    const dx = spider.x - rope.x;
    const dy = spider.y - rope.y;
    const distance = Math.hypot(dx, dy);
    if (distance < rope.length - EPSILON || distance < EPSILON) return;
    const nx = dx / distance;
    const ny = dy / distance;
    const outward = Math.max(0, spider.vx * nx + spider.vy * ny);
    spider.vx -= outward * nx;
    spider.vy -= outward * ny;
}
export function threadFloor(line, x, margin = 0) {
    const { from, to } = line;
    if (Math.abs(to.x - from.x) < 4 || x < Math.min(from.x, to.x) - margin || x > Math.max(from.x, to.x) + margin) return;
    const low = from.y >= to.y ? from : to;
    const high = low === from ? to : from;
    const width = Math.abs(high.x - low.x);
    const progress = Math.max(0, (x - low.x) * Math.sign(high.x - low.x));
    const lead = Math.min(SPIDER_HALF_WIDTH + 1, 4 * width / Math.max(1, Math.abs(high.y - low.y)));
    const t = Math.min(1, (progress + Math.min(progress * .5, lead)) / width);
    return low.y + (high.y - low.y) * t;
}
function walkThread(spider, surfaces, threads, dx) {
    if (!spider.grounded || spider.rope) return;
    const feet = spider.y + SPIDER_HALF_HEIGHT;
    const nextX = spider.x + dx;
    let support;
    for (const line of threads){
        const old = threadFloor(line, spider.x, .75);
        const height = threadFloor(line, nextX);
        if (old === undefined || height === undefined || Math.abs(feet - old) > 1.1) continue;
        if (!support || line.bearing && !support.line.bearing || line.bearing === support.line.bearing && height < support.height) support = {
            line,
            height
        };
    }
    if (!support) return;
    moveAxis(spider, surfaces, 'y', Math.min(0, support.height - feet));
    return support.line;
}
function step(spider, surfaces, input, dt, tuning, threads) {
    const move = Math.max(-1, Math.min(1, input.move));
    const direction = move < 0 ? -1 : 1;
    if (move) spider.facing = direction;
    if (spider.grounded && !spider.rope) {
        spider.vx = approach(spider.vx, move * tuning.walkSpeed, tuning.acceleration * dt);
    } else if (move) {
        const acceleration = spider.rope ? tuning.acceleration : tuning.airAcceleration;
        spider.vx += direction * Math.min(Math.abs(move) * acceleration * dt, Math.max(0, MAX_SWING_SPEED - direction * spider.vx));
    }
    spider.groundGrace = spider.grounded && !spider.rope ? GROUND_GRACE : Math.max(0, spider.groundGrace - dt);
    const jumped = spider.jumpBuffer > 0 && spider.groundGrace > 0 && !spider.rope;
    if (jumped) {
        spider.vy = -tuning.jumpSpeed;
        spider.jumpRising = true;
        spider.grounded = false;
        spider.groundGrace = 0;
        spider.jumpBuffer = 0;
    } else {
        spider.jumpBuffer = Math.max(0, spider.jumpBuffer - dt);
    }
    if (spider.jumpRising && input.jumpHeld === false && spider.vy < -52) {
        spider.vy = -52;
        spider.jumpRising = false;
    }
    if (spider.vy >= 0 || spider.rope) spider.jumpRising = false;
    spider.vy = Math.min(320, spider.vy + tuning.gravity * dt);
    const dx = spider.vx * dt;
    const follow = walkThread(spider, surfaces, threads, dx);
    moveAxis(spider, surfaces, 'x', dx);
    const feet = spider.y + SPIDER_HALF_HEIGHT;
    let thread;
    let travel = spider.vy * dt;
    if (!spider.rope && travel >= 0) {
        for (const line of threads){
            const y = threadFloor(line, spider.x);
            if (y === undefined || y < feet - EPSILON || line !== follow && y > feet + travel) continue;
            if (!thread || y - feet < travel) {
                thread = line;
                travel = Math.max(0, y - feet);
            }
        }
    }
    const floor = travel > 0 && moveAxis(spider, surfaces, 'y', travel);
    if (travel < 0) moveAxis(spider, surfaces, 'y', travel);
    if (input.gripThread && !floor && !thread && !jumped && !spider.rope) {
        const feetNow = spider.y + SPIDER_HALF_HEIGHT;
        for (const line of threads){
            const height = threadFloor(line, spider.x);
            if (height !== undefined && Math.abs(feetNow - height) <= 3) {
                const desired = height - spider.y - SPIDER_HALF_HEIGHT;
                if (!moveAxis(spider, surfaces, 'y', desired)) thread = line;
                if (thread) break;
            } else if (height === undefined && Math.abs(line.to.x - line.from.x) < 4 && Math.abs(spider.x - line.from.x) <= 3 && feetNow >= Math.min(line.from.y, line.to.y) && feetNow <= Math.max(line.from.y, line.to.y)) {
                thread = line;
                break;
            }
        }
    }
    if (thread && !floor) spider.vy = 0;
    spider.thread = floor ? undefined : thread;
    const rope = spider.rope;
    if (rope) {
        const originalLength = rope.length;
        if (input.reel) rope.length = Math.max(tuning.minLength, rope.length - tuning.reelSpeed * dt);
        constrainRope(spider, surfaces, rope);
        if (input.reel) {
            const distance = Math.hypot(spider.x - rope.x, spider.y - rope.y);
            rope.length = Math.max(rope.length, Math.min(originalLength, distance));
        }
    }
    spider.grounded = !!spider.thread || floor && surfaces.some((surface)=>Math.abs(spider.y + SPIDER_HALF_HEIGHT - surface.y) < EPSILON && spider.x + SPIDER_HALF_WIDTH > surface.x + EPSILON && spider.x - SPIDER_HALF_WIDTH < surface.x + surface.w - EPSILON);
    return jumped;
}
export function tickSpider(spider, surfaces, input, dtSeconds, overrides, threads = []) {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return false;
    const tuning = overrides ? {
        ...DEFAULT_TUNING,
        ...overrides
    } : DEFAULT_TUNING;
    const elapsed = Math.min(dtSeconds, 0.05);
    const steps = Math.ceil(elapsed / STEP);
    const usableThreads = input.gripThread === false ? [] : threads;
    let jumped = false;
    for(let index = 0; index < steps; index++){
        if (step(spider, surfaces, input, elapsed / steps, tuning, usableThreads)) jumped = true;
    }
    return jumped;
}
