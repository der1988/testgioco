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
  shade.addColorStop(0, "#20313c");
  shade.addColorStop(.58, "#50646c");
  shade.addColorStop(1, "#304450");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const light = ctx.createRadialGradient(239, 29, 4, 223, 72, 152);
  light.addColorStop(0, "rgba(255,221,162,.55)");
  light.addColorStop(.52, "rgba(242,200,147,.18)");
  light.addColorStop(1, "rgba(242,200,147,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.save();
  ctx.filter = "blur(3px)";
  const beam = ctx.createLinearGradient(270, 7, 115, HEIGHT);
  beam.addColorStop(0, "rgba(255,219,152,.20)");
  beam.addColorStop(1, "rgba(255,219,152,.015)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(238, 6); ctx.lineTo(288, 6); ctx.lineTo(180, 193); ctx.lineTo(105, 193);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  for (const { x, y, w, h } of platforms) {
    const shadow = ctx.createLinearGradient(0, y + h, 0, y + h + 13);
    shadow.addColorStop(0, "rgba(14,22,32,.51)");
    shadow.addColorStop(1, "rgba(14,22,32,0)");
    ctx.fillStyle = shadow;
    ctx.fillRect(x + 2, y + h, w + 4, 13);
    const colorAt = (px) => {
      const along = Math.hypot((px - (253 - y * .53)) / 66, (y - 22) / 154);
      return Math.max(.03, 1 - along);
    };
    const heat = (px, base, gain) => {
      const v = colorAt(px);
      return "rgb(" + base.map((c, i) => Math.round(c + v * gain[i])).join(",") + ")";
    };
    const wood = ctx.createLinearGradient(x, y, x + w, y);
    const rim = ctx.createLinearGradient(x, y, x + w, y);
    for (const f of [0, .25, .5, .75, 1]) {
      wood.addColorStop(f, heat(x + w * f, [46, 45, 46], [81, 35, 18]));
      rim.addColorStop(f, heat(x + w * f, [101, 105, 102], [125, 68, 20]));
    }
    ctx.fillStyle = wood;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = rim;
    ctx.fillRect(x, y, w, .68);
    ctx.fillStyle = "rgba(18,16,19,.4)";
    ctx.fillRect(x, y + h - .8, w, .8);
    for (let i = 2; i < w - 4; i += 5) {
      const row = y + 2 + i % Math.max(1, h - 4);
      stroke(ctx, [[x + i, row], [x + Math.min(w - 1, i + 2 + i % 10), row + .12]],
        i % 2 ? "rgba(16,18,23,.40)" : "rgba(222,177,132,.36)", .24);
    }
  }
  // The sheltered corners of the case catch a little bark and dry moss.
  // Dressing only: none of these silhouettes imply a new climbing surface.
  for (const [x,y,w] of [[22,195,11],[39,195,6],[330,195,13],[316,196,7]]) {
    oval(ctx,x,y+.55,w,.74,"#171f2375",-.055);
    oval(ctx,x,y-.54,w*.85,1.12,"#4d5140",-.1);
    for(let i=0;i<5;i++){
      const dx=(i-2)*w*.26;
      oval(ctx,x+dx,y-1.34-Math.sin(i*1.6)*.47,w*.13,.54,i%2?"#778466":"#59694f",-.17);
    }
  }
  ctx.beginPath();
  ctx.moveTo(20,194);ctx.quadraticCurveTo(32,192,42,194);
  ctx.strokeStyle="#89765b";ctx.lineWidth=.47;ctx.stroke();

  const shadeEdge = ctx.createRadialGradient(185, 92, 80, 185, 92, 224);
  shadeEdge.addColorStop(0, "rgba(16,22,28,0)");
  shadeEdge.addColorStop(1, "rgba(16,22,28,.58)");
  ctx.fillStyle = shadeEdge;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function room(ctx) {
  // Cache the static scene at the canvas' output resolution, not at a
  // smaller size that would be resampled on every frame.
  const width = ctx.canvas?.width || WIDTH * 2;
  const height = ctx.canvas?.height || HEIGHT * 2;
  let img = cache.get(ctx);
  if (typeof OffscreenCanvas === "function" &&
    (!img || img.width !== width || img.height !== height)) {
    img = new OffscreenCanvas(width, height);
    const layer = img.getContext("2d");
    if (layer) {
      layer.scale(width / WIDTH, height / HEIGHT);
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
  ctx.translate(0, .45);
  ctx.scale(.91 * spider.facing, .91);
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
    stroke(ctx, [joint, knee, ankle, toe], far ? "#37383a" : "#292828", far ? .51 : .71);
    stroke(ctx, [knee, ankle], far ? "#a09887" : "#a3876c", .25);
  }
  ctx.translate(0, Math.sin(time * 2.15) * (1 - walk) * .16);
  const body = ctx.createRadialGradient(-4, -2, .16, -2.5, -.8, 4.65);
  body.addColorStop(0, "#87705b");
  body.addColorStop(.55, "#54463f");
  body.addColorStop(1, "#262229");
  oval(ctx, -2.9, -.68, 4.5, 3.2, body, -.11);
  oval(ctx, 3.1, -.06, 2.45, 1.94, "#322a2b", -.08);
  oval(ctx, 2.74, -.72, 1.44, .75, "#5e4d44", -.16);
  for (let i = 0; i < 44; i++) {
    const th = i * 2.399963;
    const ring = i % 4 === 0 ? .98 : .42 + (i % 7) * .081;
    const fx = -2.9 + Math.cos(th) * 4.32 * ring;
    const fy = -.68 + Math.sin(th) * 2.98 * ring;
    const reach = i % 4 === 0 ? .53 : .32;
    stroke(ctx, [[fx, fy], [fx + Math.cos(th) * reach, fy + Math.sin(th) * reach]],
      i % 3 ? "rgba(217,180,139,.42)" : "rgba(13,16,22,.53)", .14);
  }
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
  oval(ctx, -.25, -1.27, 1.95, .53 + Math.abs(flutter) * .28, "rgba(250,239,214,.96)", .35);
  oval(ctx, -.25, 1.27, 1.95, .53 + Math.abs(flutter) * .28, "rgba(231,239,214,.82)", -.35);
  oval(ctx, 0, 0, 2.02, .94, "#101a23");
  oval(ctx, .4, -.26, 1.1, .34, "#b0c9bd");
  ctx.restore();
}

export function renderSpiderDiorama(ctx, hunt, spider, aim) {
  room(ctx);
  for (let i = 0; i < 7; i++) {
    const x = 26 + (i * 23.2 + hunt.clock * (1 + i % 3) * .36) % 310;
    const y = 12 + (i * 37.62) % 176 + Math.sin(hunt.clock * .33 + i) * 4;
    if (x + y * .44 > 115 && x + y * .44 < 326)
      oval(ctx, x, y, .38 + i % 3 * .13, .39, "rgba(255,228,175,.24)");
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
