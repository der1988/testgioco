export const chamber = [
  [10, 12, 300, 4],
  [10, 165, 300, 4],
  [10, 12, 4, 157],
  [306, 12, 4, 157],
  [41, 118, 63, 5],
  [129, 70, 64, 5],
  [223, 111, 63, 5],
];
const limit = (v, max) => Math.max(-max, Math.min(max, v));
const distanceToThread = (fly, thread) => {
  const dx = thread.b.x - thread.a.x,
    dy = thread.b.y - thread.a.y;
  const at = Math.max(
    0,
    Math.min(
      1,
      ((fly.x - thread.a.x) * dx + (fly.y - thread.a.y) * dy) /
        (dx * dx + dy * dy || 1),
    ),
  );
  return Math.hypot(fly.x - thread.a.x - dx * at, fly.y - thread.a.y - dy * at);
};
const solid = (x, y, margin = 0) =>
  chamber.some(
    ([a, b, w, h]) =>
      x >= a - margin &&
      x <= a + w + margin &&
      y >= b - margin &&
      y <= b + h + margin,
  );

export function spiderWorld() {
  const spider = { x: 55, y: 160, vx: 0, vy: 0, angle: 0 };
  const threads = [];
  const flies = Array.from({ length: 5 }, (_, i) => ({
    x: 93 + i * 41,
    y: 48 + (i % 3) * 36,
    vx: 0,
    vy: 0,
    phase: i * 1.6,
    caught: null,
    cooldown: 0,
  }));
  let tether = null,
    origin = null,
    aim = { x: 0, y: -1 },
    wasHeld = false,
    silk = 100,
    caught = 0;

  function step(dt, input, time) {
    const { x, y, action, jump } = input;
    const contacts = [
      [0, 1],
      [0, -1],
      [-1, 0],
      [1, 0],
    ];
    const surface = contacts.find(([nx, ny]) =>
      solid(spider.x + nx * 6, spider.y + ny * 6),
    );
    if (x || y) {
      const length = Math.hypot(x, y);
      aim = { x: x / length, y: y / length };
    }
    if (action && !wasHeld && silk >= 12) {
      const direction = x || y ? aim : { x: 0, y: -1 };
      for (let r = 9; r < 330; r++) {
        const px = spider.x + direction.x * r,
          py = spider.y + direction.y * r;
        if (!solid(px, py)) continue;
        tether = { x: px, y: py, length: r };
        origin = surface
          ? { x: spider.x + surface[0] * 5, y: spider.y + surface[1] * 5 }
          : null;
        silk -= 12;
        break;
      }
    }
    if (!action && tether) {
      if (origin && Math.hypot(tether.x - origin.x, tether.y - origin.y) > 16) {
        if (threads.length === 9) threads.shift();
        threads.push({ a: { x: tether.x, y: tether.y }, b: origin });
      }
      tether = null;
    }
    wasHeld = action;
    if (!tether) silk = Math.min(100, silk + dt * (surface ? 23 : 8));
    if (surface && !tether) {
      const [nx, ny] = surface;
      spider.vx = ny ? x * 77 : 0;
      spider.vy = nx ? y * 77 : 0;
      if (jump || x * nx + y * ny < -0.5) {
        spider.vx -= nx * 106;
        spider.vy -= ny * 106;
      }
      spider.angle = ny === -1 ? Math.PI : (nx * -Math.PI) / 2;
    } else {
      spider.vx = limit(spider.vx + x * 147 * dt, 170);
      spider.vy = limit(spider.vy + 208 * dt, 230);
      spider.angle = Math.atan2(spider.vy, spider.vx);
    }
    function move(px, py) {
      if (!solid(px, spider.y, 4)) spider.x = px;
      else spider.vx = 0;
      if (!solid(spider.x, py, 4)) spider.y = py;
      else spider.vy = 0;
    }
    move(spider.x + spider.vx * dt, spider.y + spider.vy * dt);
    if (tether) {
      if (y < -0.5) tether.length = Math.max(13, tether.length - dt * 42);
      const dx = spider.x - tether.x,
        dy = spider.y - tether.y,
        len = Math.hypot(dx, dy);
      if (len > tether.length) {
        move(
          tether.x + (dx / len) * tether.length,
          tether.y + (dy / len) * tether.length,
        );
        const radial = (spider.vx * dx + spider.vy * dy) / len;
        if (radial > 0) {
          spider.vx -= (radial * dx) / len;
          spider.vy -= (radial * dy) / len;
        }
      }
    }
    for (const fly of flies) {
      fly.cooldown -= dt;
      const dx = fly.x - spider.x,
        dy = fly.y - spider.y,
        gap = Math.hypot(dx, dy);
      if (gap < 10 && fly.cooldown <= 0) {
        caught++;
        fly.caught = null;
        fly.cooldown = 1;
        fly.x = 45 + ((caught * 61) % 226);
        fly.y = 30 + (caught % 3) * 22;
        continue;
      }
      if (fly.caught && threads.includes(fly.caught)) continue;
      fly.caught = null;
      const evade = gap < 58 ? 76 / Math.max(1, gap) : 0;
      fly.vx +=
        (Math.cos(time * 2.7 + fly.phase) * 32 + dx * evade - fly.vx) * dt * 4;
      fly.vy +=
        (Math.sin(time * 3.2 + fly.phase) * 28 + dy * evade - fly.vy) * dt * 4;
      const px = fly.x + fly.vx * dt,
        py = fly.y + fly.vy * dt;
      if (px > 19 && px < 301 && !solid(px, fly.y, 2)) fly.x = px;
      if (py > 20 && py < 159 && !solid(fly.x, py, 2)) fly.y = py;
      if (fly.cooldown <= 0)
        fly.caught = threads.find(
          (thread) => distanceToThread(fly, thread) < 2,
        );
    }
  }
  return {
    spider,
    flies,
    threads,
    step,
    get tether() {
      return tether;
    },
    get silk() {
      return silk;
    },
    get caught() {
      return caught;
    },
  };
}
