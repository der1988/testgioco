import { HEIGHT, WIDTH, platforms } from "./spider-vs-fly/hunt.js";

const rotations = { floor: 0, left: Math.PI / 2, right: -Math.PI / 2, ceiling: Math.PI };
const cache = new WeakMap();

function oval(ctx, x, y, rx, ry, color, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

function stroke(ctx, points, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function paintRoom(ctx) {
  const shade = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  shade.addColorStop(0, "#272f2b");
  shade.addColorStop(.58, "#76634a");
  shade.addColorStop(1, "#3b3230");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const light = ctx.createRadialGradient(253, 35, 5, 245, 76, 195);
  light.addColorStop(0, "rgba(255,218,156,.65)");
  light.addColorStop(.63, "rgba(235,166,100,.18)");
  light.addColorStop(1, "rgba(235,166,100,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // A soft, off-screen window gives the case depth without adding false ledges.
  ctx.fillStyle = "rgba(53,38,32,.16)";
  ctx.beginPath();
  ctx.moveTo(314, 7); ctx.lineTo(329, 7); ctx.lineTo(149, 197); ctx.lineTo(95, 197);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 980; i++) {
    const x = (i * 73.31) % WIDTH, y = (i * 37.39) % HEIGHT;
    ctx.fillStyle = i % 3 ? "rgba(255,235,192,.042)" : "rgba(10,11,8,.07)";
    ctx.fillRect(x, y, 0.3 + i % 4 * .2, .4);
  }
  for (const { x, y, w, h } of platforms) {
    ctx.fillStyle = "rgba(30,18,14,.30)";
    ctx.fillRect(x + 2, y + 3, w + 3, h + 3);
    const wood = ctx.createLinearGradient(x, y, x + Math.min(w, 18), y + h);
    wood.addColorStop(0, "#604333");
    wood.addColorStop(.42, "#ab7a50");
    wood.addColorStop(1, "#3b2b26");
    ctx.fillStyle = wood;
    ctx.fillRect(x, y, w, h);
    stroke(ctx, [[x, y + .5], [x + w, y + .5]], "#ce9c69", .65);
    for (let i = 2; i < w - 4; i += 5) {
      const row = y + 2 + i % Math.max(1, h - 4);
      stroke(ctx, [[x + i, row], [x + Math.min(w - 1, i + 2 + i % 10), row + .12]],
        i % 2 ? "#704a37" : "#b6835a", .28);
    }
  }
  const shadeEdge = ctx.createRadialGradient(185, 92, 80, 185, 92, 224);
  shadeEdge.addColorStop(0, "rgba(18,15,12,0)");
  shadeEdge.addColorStop(1, "rgba(18,15,12,.54)");
  ctx.fillStyle = shadeEdge;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function room(ctx) {
  // Create the static textures once, at 2x logical resolution.
  let img = cache.get(ctx);
  if (!img && typeof OffscreenCanvas === "function") {
    img = new OffscreenCanvas(WIDTH * 2, HEIGHT * 2);
    const layer = img.getContext("2d");
    if (layer) {
      layer.scale(2, 2);
      paintRoom(layer);
      cache.set(ctx, img);
    } else img = undefined;
  }
  if (img) ctx.drawImage(img, 0, 0, WIDTH, HEIGHT);
  else paintRoom(ctx);
}

function drawAnimal(ctx, spider, time) {
  ctx.save();
  ctx.translate(spider.x, spider.y);
  const sling = spider.rope ? Math.atan2(spider.y - spider.rope.y, spider.x - spider.rope.x) - Math.PI / 2 : 0;
  ctx.rotate(rotations[spider.support] ?? sling);
  ctx.scale(spider.facing, 1);
  const speed = Math.hypot(spider.vx, spider.vy);
  const walk = spider.grounded ? Math.min(1, speed / 35) : 0;
  const airborne = spider.grounded ? 0 : (spider.rope ? .55 : 1);
  const feel = Math.pow(Math.max(0, Math.sin(time * 1.64)), 10) * (1 - walk);
  for (let i = 0; i < 8; i++) {
    const far = i < 4, leg = i % 4;
    // Alternate diagonal groups. Toes stay low through the long support
    // phase, then move quickly forward in a short, lifted recovery.
    const phase = (time * 6.2 + ((leg + Number(far)) % 2) * .5 + leg * .04) % 1;
    const planted = phase < .68;
    const swing = planted ? 0 : (phase - .68) / .32;
    const stride = (planted ? 1 - 2 * phase / .68 : 2 * swing - 1) * walk;
    const lift = Math.sin(Math.PI * swing) * walk * 2.8;
    const explore = (leg === 3 ? (far ? .29 : .65) : .08) * feel;
    const joint = [-2 + leg * 1.8, .2];
    const knee = [-6 + leg * 3.9 + stride * .46, -3.2 + (far ? -1.3 : 0)];
    const ankle = [
      -9 + leg * 6 + stride * 2.25 + explore - airborne * (leg - 1.5) * 1.2,
      (far ? 4.2 : 6) - lift - airborne * (1.7 + leg * .23) - explore,
    ];
    const toe = [ankle[0] + (leg < 2 ? -.6 : .6), ankle[1] + .3];
    stroke(ctx, [joint, knee, ankle, toe], far ? "#2a2420" : "#211b17", far ? .59 : .86);
    stroke(ctx, [knee, ankle], far ? "#8f7357" : "#ad8261", .29);
  }
  ctx.translate(0, Math.sin(time * 2.15) * (1 - walk) * .16);
  oval(ctx, -2.6, -.65, 4.6, 3.34, "#201b19", .09);
  oval(ctx, -3.4, -1.55, 3.2, 1.7, "#5e4837", .12);
  oval(ctx, -3.9, -1.9, 1.6, .68, "#997554", .12);
  oval(ctx, 2.9, -.19, 2.8, 2.3, "#31241e");
  oval(ctx, 4, -1.05, 1.2, .62, "#69473a");
  oval(ctx, 5, -.8, .3, .3, "#e5bd80");
  ctx.restore();
}

function drawFly(ctx, hunt) {
  const { p, v } = hunt.fly;
  const cocoon = hunt.cocoon;
  if (cocoon && hunt.clock >= cocoon.readyAt) {
    const angle = .2 + Math.sin(hunt.clock * 2.8) * .1;
    const y = cocoon.p.y + 3.1;
    stroke(ctx, [[cocoon.p.x, cocoon.p.y], [cocoon.p.x, y - 1]], "#f0d7ae", .45);
    oval(ctx, cocoon.p.x, y, 2.05, 3.05, "#8d7259", angle);
    oval(ctx, cocoon.p.x - .38, y - .42, 1.62, 2.55, "#e5d1b3", angle);
    for (let i = -1; i <= 1; i++)
      stroke(ctx, [[cocoon.p.x - 1.4, y + i], [cocoon.p.x + 1.3, y + i + .8]], "#a8987c", .25);
    return;
  }
  const flutter = Math.sin(hunt.clock * (cocoon ? 70 : 89));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(cocoon ? flutter * .26 : Math.atan2(v.y, v.x));
  oval(ctx, -.25, -1.27, 1.95, .53 + Math.abs(flutter) * .28, "rgba(246,227,188,.73)", .35);
  oval(ctx, -.25, 1.27, 1.95, .53 + Math.abs(flutter) * .28, "rgba(246,227,188,.63)", -.35);
  oval(ctx, 0, 0, 2, .92, "#26211e");
  ctx.restore();
}

export function renderSpiderDiorama(ctx, hunt, spider, aim) {
  room(ctx);
  for (let i = 0; i < 24; i++) {
    const x = 26 + (i * 23.2 + hunt.clock * (1 + i % 3) * .36) % 310;
    const y = 12 + (i * 37.62) % 176 + Math.sin(hunt.clock * .33 + i) * 4;
    if (x + y * .44 > 115 && x + y * .44 < 326)
      oval(ctx, x, y, .38 + i % 3 * .13, .39, "rgba(255,228,175,.32)");
  }
  for (const strand of hunt.strands) {
    const pulse = Math.max(0, strand.shakeUntil - hunt.clock);
    const wobble = Math.sin(hunt.clock * 97) * pulse * 4.5;
    const mid = [(strand.from.x + strand.to.x) / 2, (strand.from.y + strand.to.y) / 2 + wobble];
    const opacity = strand === hunt.cocoon?.strand ? .86 : Math.min(.68, Math.max(.18, (strand.expiresAt ?? Infinity) - hunt.clock));
    ctx.beginPath();
    ctx.moveTo(strand.from.x, strand.from.y);
    ctx.quadraticCurveTo(...mid, strand.to.x, strand.to.y);
    ctx.strokeStyle = `rgba(246,221,183,${opacity})`;
    ctx.lineWidth = .58;
    ctx.stroke();
    if (pulse > .09) oval(ctx, ...mid, .85, .66, "#f5d6a2");
  }
  if (spider.firstAnchor)
    stroke(ctx, [[spider.x, spider.y], [spider.firstAnchor.x, spider.firstAnchor.y]], "#b39b78", .42);
  if (spider.rope)
    stroke(ctx, [[spider.x, spider.y], [spider.rope.x, spider.rope.y]], "#f3dbb7", .68);
  if (hunt.phase !== "resting") drawFly(ctx, hunt);
  drawAnimal(ctx, spider, hunt.clock);
  const x = Math.max(8, Math.min(WIDTH - 8, spider.x + aim.x * 15));
  const y = Math.max(8, Math.min(HEIGHT - 8, spider.y + aim.y * 15));
  oval(ctx, x, y, .8, .8, "#f1d8ae");
}
