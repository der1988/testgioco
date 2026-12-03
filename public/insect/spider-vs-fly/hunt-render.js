// Lab palette and pixel art for the original Spider vs Fly hunt geometry.
import { HEIGHT, LIMIT, platforms, WIDTH } from "./hunt.js";
import { SPIDER_HALF_HEIGHT, SPIDER_HALF_WIDTH } from "./spider.js";
const ink = '#243c2d';
const cream = '#eff3c8';
export function block(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
export function line(ctx, a, b, color, dotted = false) {
    const span = Math.ceil(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)));
    for (let i = 0; i <= span; i++) {
        if (dotted && i % 4 >= 2)
            continue;
        const t = span ? i / span : 0;
        block(ctx, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 1, 1, color);
    }
}
const room = {
    dusk: '#44514c',
    beam: '#6d7b6e', beamEdge: '#69766b', shadow: '#4b5a53',
    dust: '#899183',
};
const shelfWarm = ['#493e38', '#8d745e', '#b69b79', '#9d8166', '#655347'];
const shelfCool = ['#3b3e39', '#70685a', '#9b8e73', '#887966', '#514a42'];
const shelfDusk = ['#3f3c38', '#746456', '#9c836a', '#8b7661', '#554b43'];
const motes = [
    [30, 22], [51, 76], [67, 117], [85, 32], [102, 78], [114, 139],
    [129, 68], [157, 42], [173, 131], [203, 54], [220, 81], [246, 94],
    [273, 34], [285, 139], [303, 74], [327, 113],
];

export function drawBackground(ctx, beat = 0, details = 1, time = 0) {
    block(ctx, 0, 0, WIDTH, HEIGHT, room.dusk);
    for (let y = 7; y < HEIGHT - 7; y += 5) {
        const color = y < 47 ? '#667168' : y < 81 ? '#606c63' :
            y < 114 ? '#5a675e' : y < 147 ? '#556259' : y < 172 ? '#505d55' : room.shadow;
        block(ctx, 7, y, WIDTH - 14, Math.min(5, HEIGHT - 7 - y), color);
        const first = 36 + Math.floor(y * 0.43);
        const w = 81 + Math.floor(y * 0.15);
        block(ctx, first, y, w, Math.min(5, HEIGHT - 7 - y), y < 112 ? room.beam : '#626f63');
        block(ctx, first - 5, y, 5, Math.min(5, HEIGHT - 7 - y), y < 112 ? room.beamEdge : '#5a685f');
    }
    // The lines belong to a backboard, not to the collision layer.
    for (const x of [38, 118, 224, 301]) {
        block(ctx, x, 7, 1, HEIGHT - 14, '#536159');
        block(ctx, x + 1, 7, 1, HEIGHT - 14, '#68766a');
        for (let i = 0; i < 10; i++) {
            const y = 17 + (x * 3 + i * 19) % 166;
            const a = x + 4 + (i * 21) % 18;
            block(ctx, a, y, 1, 6 + (i * 7) % 18, i % 4 === 1 ? '#626f65' : '#59675e');
        }
    }
    if (details <= 0) return;
    // At the very edge, dried stems lie behind the shelf rather than on it.
    for (const [x, y, sign] of [[17, 179, 1], [29, 196, -1], [341, 196, -1], [327, 196, 1]]) {
        const tip = x + Math.round(Math.sin(time * 0.87 + x + beat) * 2);
        line(ctx, {x, y}, {x:tip + sign * 11, y:y-26}, '#526654');
        line(ctx, {x:x+sign*5, y:y-12}, {x:x+sign*12, y:y-17}, '#697c62');
        line(ctx, {x:x+sign*8, y:y-18}, {x:tip+sign*17, y:y-24}, '#637762');
        block(ctx, tip + sign * 11 - 1, y - 28, 3, 2, '#7b8264');
    }
    motes.forEach(([x, y], i) => {
        if (details < 0.75 && i % 2) return;
        const cy = y - Math.round(Math.sin(time * 0.64 + i) * 3);
        const cx = x + Math.round(Math.sin(time * 0.52 + i * 2) * 4);
        block(ctx, cx, cy, 1, 1, i % 4 === 0 ? room.dust : '#768477');
    });
}
function shelfShadow(ctx, r) {
    const {x,y,w,h} = r;
    if (w >= WIDTH || h > 10) return;
    block(ctx, x + 4, y + h, w - 3, 1, '#4d5a50');
    block(ctx, x + 7, y + h + 1, w - 2, 2, '#566256');
    block(ctx, x + 13, y + h + 3, w - 7, 1, '#5e695d');
}
function drawShelf(ctx, r) {
    const {x,y,w,h} = r;
    const [edge, face, noon, grain, low] = x < 200 && y < 125 ? shelfWarm :
        y >= 149 ? shelfDusk : shelfCool;
    // The painted rim starts and ends at the physical support boundary.
    block(ctx, x, y, w, h, edge);
    if (w <= 7 && h > 10) {
        const inset = x === 0 ? x + w - 2 : x + 1;
        block(ctx, inset, y, 1, h, noon);
        block(ctx, x + 2, y + 1, 2, h - 2, face);
        for (let i = 14; i < h - 8; i += 28)
            block(ctx, x + 2 + i % 3, y + i, 1, 7, low);
        return;
    }
    block(ctx, x + 1, y + 1, w - 2, h - 2, face);
    block(ctx, x, y, w, 1, noon);
    block(ctx, x + 1, y + h - 1, w - 2, 1, low);
    for (let n = 4; n < w - 6; n += 13) {
        const y0 = y + 2 + (n * 7 + x) % Math.max(1, h - 4);
        block(ctx, x + n, y0, Math.min(5 + (n * 3) % 6, w - n - 2), 1, grain);
        if (n % 3 === 1)
            block(ctx, x + n + 4, Math.min(y + h - 2, y0 + 1), 2, 1, low);
    }
    if (w < WIDTH) {
        block(ctx, x + 3, y + 2, 1, 1, edge);
        block(ctx, x + w - 4, y + 2, 1, 1, edge);
    } else {
        for (const n of [19, 112, 218, 325]) {
            block(ctx, n, y + 2, 2, 2, low);
            block(ctx, n, y + 2, 1, 1, grain);
        }
    }
}
function drawSilk(ctx, a, b, color, time, seed = 0, dotted = false) {
    line(ctx, a, b, color, dotted);
    if (dotted) return;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 7) return;
    // A very small glint travels along the existing strand; its footprint never sags.
    const u = 0.14 + ((time * (0.13 + seed * 0.012) + seed * 0.23) % 0.68);
    const v = Math.min(0.9, u + Math.min(0.04, 4 / length));
    line(ctx, {x:a.x + (b.x-a.x)*u,y:a.y + (b.y-a.y)*u},
        {x:a.x + (b.x-a.x)*v,y:a.y + (b.y-a.y)*v}, '#cbd2b9');
}
export function drawPlatform(ctx, r, beat) {
    block(ctx, r.x, r.y, r.w, r.h, ink);
    block(ctx, r.x + 1, r.y + 2, r.w - 2, 2, '#638155');
    for (let n = 8; n < r.w - 4; n += 13)
        block(ctx, r.x + n, r.y + 2, 3, 1, beat > .38 ? cream : '#d6e3ab');
    if (r.w > 40 && r.w < WIDTH) {
        for (let dx = 6; dx < r.w - 5; dx += 12) {
            const lift = beat > .42 ? 2 : 0;
            block(ctx, r.x + dx, r.y - 2 - lift, 1, 2 + lift, '#638155');
            block(ctx, r.x + dx + 1, r.y - 3 - lift, 2, 1, '#82945f');
        }
    }
}
export function renderHunt(ctx, hunt, spider, direction, music) {
    const { time, beat, shot } = music;
    ctx.save();
    if (shot && shot.zoom > 1) {
        const target = shot.subject === 'spider' ? spider : hunt.fly.p;
        const focus = (position, size) => Math.max(size / 2 / shot.zoom, Math.min(size - size / 2 / shot.zoom, position));
        ctx.translate(WIDTH / 2, HEIGHT / 2);
        ctx.scale(shot.zoom, shot.zoom);
        ctx.translate(-focus(target.x, WIDTH), -focus(target.y, HEIGHT));
    }
    drawBackground(ctx, beat, 1, time);
    for (const r of platforms) shelfShadow(ctx, r);
    for (const r of platforms) drawShelf(ctx, r);
    hunt.strands.forEach((strand, index) => {
        const shake = Math.max(0, strand.shakeUntil - hunt.clock);
        const fading = strand !== hunt.cocoon?.strand && (strand.expiresAt ?? Infinity) - hunt.clock < 1;
        const dotted = (index === 0 && hunt.strands.length === LIMIT) || fading;
        const shade = fading ? (Math.floor(hunt.clock * 9) % 2 ? '#829281' : '#b0bda6') : '#9da996';
        if (shake) {
            const mid = {
                x: (strand.from.x + strand.to.x) / 2,
                y: (strand.from.y + strand.to.y) / 2 + Math.sin(hunt.clock * 105) * shake * 8,
            };
            drawSilk(ctx, strand.from, mid, '#b7c4a8', time, index);
            drawSilk(ctx, mid, strand.to, '#b7c4a8', time, index);
        } else drawSilk(ctx, strand.from, strand.to, shade, time, index, dotted);
    });
    if (hunt.retired && hunt.retired.until > hunt.clock && Math.floor(hunt.clock * 24) % 2)
        line(ctx, hunt.retired.strand.from, hunt.retired.strand.to, '#bdc8b0', true);
    for (const loose of hunt.loose)
        line(ctx, loose.from, spider, '#a0ad95', true);
    if (spider.firstAnchor)
        line(ctx, spider, spider.firstAnchor, '#b2bd9b', true);
    if (spider.rope)
        drawSilk(ctx, spider, spider.rope, '#dad9ba', time);
    // Keep the direction marker just outside the body, regardless of the ray hit.
    if (!shot && Math.hypot(direction.x, direction.y) > 0) {
        const edgeX = direction.x > 0 ? WIDTH - 3 - spider.x : spider.x - 2;
        const edgeY = direction.y > 0 ? HEIGHT - 3 - spider.y : spider.y - 2;
        const reach = Math.max(0, Math.min(16, edgeX / Math.abs(direction.x), edgeY / Math.abs(direction.y)));
        const tip = { x: spider.x + direction.x * reach, y: spider.y + direction.y * reach };
        block(ctx, tip.x - 1, tip.y - 1, 3, 3, cream);
        block(ctx, tip.x, tip.y, 1, 1, ink);
    }
    if (hunt.cocoon && hunt.clock >= hunt.cocoon.readyAt) {
        const {x,y} = hunt.cocoon.p;
        const drift = Math.round(Math.sin(time * 1.8) * 0.75);
        line(ctx, {x,y}, {x:x+drift,y:y+3}, '#e1dcca');
        block(ctx, x + drift - 2, y + 2, 5, 5, '#39443d');
        block(ctx, x + drift - 1, y + 2, 3, 5, '#dfddc3');
        block(ctx, x + drift - 1, y + 4, 3, 1, '#aeb49b');
        block(ctx, x + drift, y + 5, 1, 1, '#f7eed1');
    } else if (hunt.phase !== 'over' && hunt.phase !== 'resting') {
        const { p, v, turn } = hunt.fly;
        const twitch = Math.floor((hunt.phase === 'caught' ? hunt.clock : time) * (hunt.phase === 'caught' ? 34 : 27)) % 2;
        if (turn > 0 && hunt.phase === 'hunting') {
            block(ctx, p.x - v.x * .085, p.y - v.y * .085, 1, 1, '#a7ad95');
            block(ctx, p.x - v.x * .16, p.y - v.y * .16, 1, 1, '#818e82');
        }
        const wings = beat > .42 && hunt.phase !== 'caught' ? '#f5eace' : '#d6d3bc';
        block(ctx, p.x - 3, p.y - 2 - twitch, 3, 2, '#8b9890');
        block(ctx, p.x + 1, p.y - 2 + twitch, 3, 2, '#8b9890');
        block(ctx, p.x - 2, p.y - 2 - twitch, 2, 1, wings);
        block(ctx, p.x + 1, p.y - 2 + twitch, 2, 1, wings);
        block(ctx, p.x - 1, p.y - 1, 3, 3, '#343636');
        block(ctx, p.x, p.y - 1, 1, 1, '#be9678');
        if (hunt.phase === 'caught') {
            block(ctx, p.x - 6, p.y - 3, 2, 1, wings);
            block(ctx, p.x + 5, p.y + 3, 2, 1, wings);
        }
    }
    drawSpider(ctx, spider, hunt.clock, music);
    ctx.restore();
}
const matrix = {
    floor: [1, 0, 0, 1], left: [0, 1, -1, 0], right: [0, -1, 1, 0], ceiling: [-1, 0, 0, -1],
};
export function drawSpider(ctx, spider, time, music, pose = 'normal', acting) {
    ctx.save();
    ctx.transform(...matrix[spider.support ?? 'floor'], Math.round(spider.x), Math.round(spider.y));
    const moving = Math.hypot(spider.vx, spider.vy) > 4;
    const idle = spider.grounded && !moving && !spider.rope;
    const facing = (acting?.look ?? spider.facing) < 0 ? -1 : 1;
    const braced = pose === 'aim' || pose === 'take';
    const tuck = spider.rope ? 2 : pose === 'aim' ? 1 : 0;
    const stretch = pose === 'take' ? Math.round(Math.sin(music.time * 13) * 1.6) : 0;
    const supportEdge = spider.support === 'left' || spider.support === 'right' ?
        SPIDER_HALF_WIDTH : SPIDER_HALF_HEIGHT;
    const legInk = '#303834';
    const torsoInk = '#292f30';
    const bent = Math.floor(time * 0.94) % 12;
    const step = Math.floor(time * 15);
    const grounded = Boolean(spider.support);
    const footPlane = grounded ? supportEdge - 1 : 6;
    for (let leg = 0; leg < 8; leg++) {
        const x = -5.5 + leg * 1.55;
        const front = x * facing > 2;
        const curl = front ? (acting?.curl ?? 0) : 0;
        const group = (leg + step) % 2;
        const standby = idle && leg === bent && Math.sin(time * 2.4 + leg) > 0.66;
        const lift = grounded && moving ? group : standby ? 1 : 0;
        const gather = !grounded ? (Math.sin(time * 5 + leg * 1.3) > 0.35 ? 1 : 0) : 0;
        const stride = moving ? (group ? -1 : 1) * facing : 0;
        const splay = leg < 4 ? -1 : 1;
        const knee = { x: x + splay + stride, y: 3 - gather - tuck };
        const tip = {
            x: x + splay * 2 + stride + (front ? (stretch - curl) * facing : 0),
            y: footPlane - tuck - lift - curl - gather,
        };
        line(ctx, { x, y: 1 }, knee, legInk);
        line(ctx, knee, tip, legInk);
        if (leg % 3 === 0) block(ctx, knee.x, knee.y, 1, 1, '#585b4c');
        if (front && acting?.accent) block(ctx, tip.x, tip.y, 1, 1, acting.accent);
    }
    const crouch = braced || pose === 'yield' || (idle && music.beat > .58);
    ctx.translate(Math.round((acting?.lean ?? 0) * facing), crouch ? 1 : 0);
    // Same compact pixel silhouette; inside it, a low-contrast abdomen catches the room light.
    block(ctx, -5, -3, 9, 6, torsoInk);
    block(ctx, -4, -2, 5, 4, '#514f43');
    block(ctx, -4, -2, 4, 1, '#666252');
    block(ctx, -1, 1, 2, 1, '#3e413b');
    if (idle && Math.sin(time * 2.3) > 0.45) block(ctx, -3, -1, 2, 1, '#5c584a');
    block(ctx, facing * 3, -2, 3, 4, torsoInk);
    block(ctx, facing * 4, -1, 1, 1, acting?.accent ?? '#baab8d');
    ctx.restore();
}
