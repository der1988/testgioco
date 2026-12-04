import { disk, line, rect } from "./art.js";
import { beetleRace } from "./nature.js";

const W = 320, H = 180, sandLine = 119;
const tau = Math.PI * 2;
const shades = {
  packed: "#b4a57b", sand: "#c5b389", seam: "#bfb088", deep: "#7f694b",
  pit: "#8f7653", heap: "#d9c49a", crumb: "#8d5f3f", shade: "#a18a62",
};

function ellipse(g, x, y, rx, ry, ink) {
  const edge = Math.floor(ry);
  for (let row = -edge; row <= edge; row++) {
    const span = Math.floor(rx * Math.sqrt(1 - (row / ry) ** 2));
    rect(g, x - span, y + row, 2 * span + 1, 1, ink);
  }
}

function sandBed(g, t) {
  rect(g, 0, 0, W, H, shades.packed);
  rect(g, 5, sandLine, W - 10, H - sandLine - 5, shades.sand);
  for (let i = 0; i < 75; i++) {
    const x = 10 + (i * 43) % 292, y = 10 + (i * 51) % 154;
    if (y < sandLine) {
      rect(g, x, y, 2 + i % 4, 1, i % 3 ? "#ad9d73" : "#c2b38b");
      if (i % 7 === 0) rect(g, x + 2, y + 1, 1, 1, "#9d8c65");
    } else {
      const sway = Math.sin(t * (0.32 + (i % 4) * 0.06) + i) * 3;
      rect(g, x + sway, y, 3 + i % 7, 1, i % 3 ? "#bba77d" : "#d3bf91");
      if (i % 5 === 0) rect(g, x + sway + 4, y + 1, 4, 1, "#ba9f73");
    }
  }
  for (let x = 6; x < 314; x += 2) {
    const fringe = Math.round(2 * Math.sin(x / 12) + Math.cos(x / 4));
    rect(g, x, sandLine + fringe - 1, 2, 2, shades.seam);
    if (x % 5 === 0) rect(g, x, sandLine + fringe + 3, 3, 1, "#d4bd90");
  }
  for (const [x, y, n] of [[15, 44, 5], [37, 17, 7], [269, 18, 8], [300, 58, 5], [17, 151, 6], [287, 155, 10]]) {
    ellipse(g, x, y + 1, n + 2, 3, "#a18e66");
    ellipse(g, x - 1, y - 1, n, 3, "#857654");
    line(g, x - n + 2, y - 2, x + n - 3, y - 3, "#b8a985");
    rect(g, x + n + 1, y + 4, 2, 1, "#9c8764");
  }
  for (const [x, y] of [[23, 18], [95, 162], [189, 26], [302, 81], [30, 147], [279, 162]]) {
    for (let j = -2; j <= 2; j++) {
      const h = 4 + (j + 2) * 7 % 8;
      const sway = Math.sin(t * 0.92 + x + j * 0.55) * (h / 6);
      line(g, x + j, y, x + j * 2 + sway, y - h, j % 2 ? "#826e4a" : "#a28c56");
      if (j === 0 || j === 2) rect(g, x + j * 2 + sway, y - h, 2, 1, "#c8ac72");
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = 10 + ((i * 37 + t * (7 + i % 4)) % 300 + 300) % 300;
    const y = 125 + i * 19 % 41 + Math.sin(t + i);
    if (Math.sin(t * 1.14 + i * 3) > 0.52) rect(g, x, y, 2 + i % 4, 1, "#d9c49b");
  }
}

const raceColors=["#749270","#ad785d"];
function pennant(g,x,y,ink,t) {
  rect(g,x-1,y-10,2,12,"#5b4b37");
  rect(g,x-1,y-11,2,1,"#e2cf9a");
  for(let n=0;n<11;n++){
    const sway=Math.round(Math.sin(t*5+n*.45)*n*.16), height=6-Math.floor(n*.31);
    rect(g,x+1+n,y-9+sway,1,Math.max(1,height),ink);
    if(n===0||n===4)rect(g,x+1+n,y-9+sway,1,3,"#d9c897");
  }
  rect(g,x-3,y+1,6,2,"#9f8c64");
}
function raceTrack(g,r,t) {
  for(const [i,y] of r.lanes.entries()){
    rect(g,16,y-20,W-32,40,i===0?"#bcab80":"#b9a67c");
    for(let n=0;n<52;n++){
      const x=18+(n*79)%281, at=y-18+(n*21)%36;
      rect(g,x,at,2+n%4,1,n%3?"#b19e75":"#c7b78d");
    }
    for(const side of [-1,1]) {
      const rail=y+side*20;
      rect(g,15,rail,289,1,"#8e7a57");
      for(let x=19;x<302;x+=11) {
        rect(g,x,rail+(side>0?1:-2),5,1,"#dac598");
        rect(g,x+1,rail,3,1,"#ad986d");
      }
    }
    for(let yp=y-17;yp<y+18;yp+=5)rect(g,r.start,yp,2,3,"#dfc99a");
    for(let n=0;n<10;n++) {
      const yp=y-20+n*4;
      rect(g,r.finish-4,yp,4,4,n%2?"#66513d":"#f2dfad");
      rect(g,r.finish,yp,4,4,n%2?"#f2dfad":"#66513d");
    }
    pennant(g,18,y-7,raceColors[i],t+i*.9);
    const won=r.result==="tie"||r.result===(i===0?"player":"enemy");
    pennant(g,298,y-5,won?"#ecbe65":raceColors[i],t+i*.9);
    if(won){
      for(let n=0;n<14;n++){
        const a=t*(1.4+n%3*.55)+n*2.39, d=6+(n%5)*4;
        const x=296+Math.cos(a)*d,yf=y-15+Math.sin(a*.84)*8;
        rect(g,x,yf,1+n%2,1,n%3?"#e9bd73":"#f8e0a4");
      }
    }
  }
  for(const [x,y,a] of [[37,139,1],[142,151,-1],[249,141,1]]) {
    line(g,x-9,y+7,x+8,y-2,"#9a8055");
    line(g,x-8,y+6,x+9,y-3,"#776241");
    for(let n=0;n<3;n++)line(g,x-3+n*5,y+5-n*3,x-5+n*5,y-1-n, a>0?"#b3a06b":"#9d8b5a");
  }
}

function terrainPatch(g, { x, y, r, type }) {
  const pit = type === "pit";
  // Radius and center here are exactly the simulation's trigger circle.
  disk(g, x, y, r, pit ? "#9a825d" : "#b39a70");
  disk(g, x, y, r - 2, pit ? "#a38960" : "#ccb484");
  disk(g, x + (pit ? 1 : -2), y + (pit ? 1 : -2), r - 5,
    pit ? shades.pit : shades.heap);
  disk(g, x + (pit ? 2 : -4), y + (pit ? 2 : -4), r - 9,
    pit ? shades.deep : "#decaa1");
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4, ray = r * (0.25 + i % 6 * 0.105);
    const px = x + Math.cos(a) * ray, py = y + Math.sin(a) * ray;
    rect(g, px, py, i % 3 + 1, 1, pit ?
      (i % 3 ? "#98815c" : "#b49a70") : (i % 3 ? "#bfa77a" : "#e2d0aa"));
  }
  for (let i = 0; i < 23; i++) {
    const a = (i / 46 + (pit ? 0.065 : 0.52)) * tau;
    if (i % 8 === 4) continue;
    rect(g, x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1), 1, 1,
      pit ? "#c4ab80" : "#e4d1aa");
  }
}

function ballShadow(g, ball) {
  const air = Math.max(0, ball.z ?? 0);
  ellipse(g, ball.x + 2 + air * 0.24, ball.y + 3, ball.radius + 1, ball.radius * 0.49,
    air > 5 ? "#aa946e" : "#9c835c");
}

function ballBody(g, ball, rival) {
  const { x, radius: r } = ball, y = ball.y - (ball.z ?? 0) + (ball.stuck ?? 0) * 3;
  const dark = rival ? "#694938" : "#5c432e";
  const fill = rival ? "#946951" : "#886344";
  const pale = rival ? "#ae8060" : "#a8845a";
  disk(g, x, y, r, dark);
  disk(g, x - 1, y - 1, r - 2, fill);
  disk(g, x - 2, y - 2, r - 5, pale);
  for (let i = 0; i < 15; i++) {
    const a = (ball.roll ?? 0) + i * 2.3999, d = (r - 3) * Math.sqrt((i + 1) / 16);
    const xx = x + Math.cos(a) * d, yy = y + Math.sin(a) * d;
    rect(g, xx, yy, 1 + i % 3, 1, i % 4 === 0 ? "#c3a475" : i % 3 ? dark : pale);
    if (i % 7 === 0) rect(g, xx, yy + 1, 1, 1, fill);
  }
}

function beetle(g, actor, ball, t, rival) {
  const { x, y, stride = 0, pushing } = actor;
  const heading = actor.angle + (pushing ? Math.PI : 0);
  const c = Math.cos(heading), s = Math.sin(heading);
  const P = (u, v) => [x + c * u - s * v, y + s * u + c * v];
  const outline = rival ? "#40302b" : "#29312a";
  const joint = rival ? "#664635" : "#444438";
  const shell = rival ? "#855d48" : "#4d6251";
  const sheen = rival ? "#ac8061" : "#7a8a62";
  const light = rival ? "#d2a67d" : "#a6aa76";
  ellipse(g, x + 1, y + 2, 8, 4, "#99865f");
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const phase = Math.sin(stride * 2.2 + i * Math.PI + (side > 0 ? Math.PI : 0));
      const n = Math.round(phase * (pushing ? 1 : 2));
      const start = i * 3;
      const backContact = pushing && i === -1;
      const bearing = backContact ? -8 : start - 2 + n;
      const [fx, fy] = P(bearing, side * (backContact ? 3 : 7));
      line(g, ...P(start, side * 2), ...P(start + n - 1, side * 5), joint);
      line(g, ...P(start + n - 1, side * 5), fx, fy, outline);
      if (backContact && !(ball.z > 3)) {
        const a = Math.atan2(fy - ball.y, fx - ball.x);
        const rx = ball.x + Math.cos(a) * ball.radius;
        const ry = ball.y + Math.sin(a) * ball.radius;
        const d = Math.hypot(rx - fx, ry - fy);
        if (d < 5) line(g, fx, fy, rx, ry, joint);
      }
    }
    const feeler = Math.sin(t * 3.2 + side * 2) > 0.42 ? 1 : 0;
    line(g, ...P(4, side), ...P(7, side * 2), joint);
    line(g, ...P(7, side * 2), ...P(8, side * (2 + feeler)), "#80734e");
    rect(g, ...P(8, side * (2 + feeler)), 1, 1, "#b4a378");
  }
  disk(g, ...P(-2, 0), 5, outline);
  disk(g, ...P(2, 0), 4, outline);
  disk(g, ...P(5, 0), 2, outline);
  disk(g, ...P(-2, 0), 4, shell);
  line(g, ...P(-6, 0), ...P(2, 0), outline);
  line(g, ...P(-5, -2), ...P(-1, -3), sheen);
  line(g, ...P(0, 2), ...P(-3, 3), sheen);
  line(g, ...P(2, -2), ...P(3, 1), sheen);
  rect(g, ...P(4, -1), 1, 1, light);
}

export function drawBeetleRoom(g, t, world) {
  sandBed(g, t);
  if(world.race)raceTrack(g,world.race,t);
  for (const patch of world.terrain) terrainPatch(g, patch);
  for (const c of world.crumbs) if (!c.collected) {
    rect(g, c.x + 1, c.y + 1, 2, 1, shades.shade);
    rect(g, c.x, c.y, 3, 2, shades.crumb);
    rect(g, c.x, c.y - 1, 2, 1, "#dbc397");
  }
  const actors = [
    { actor: world.state, cargo: world.ball, rival: false },
    { actor: world.enemy.state, cargo: world.enemy.ball, rival: true },
  ];
  for (const { cargo } of actors) ballShadow(g, cargo);
  const sprites = actors.flatMap(({ actor, cargo, rival }) => [
    { depth: actor.y, draw: () => beetle(g, actor, cargo, t, rival) },
    { depth: cargo.y + cargo.radius * 0.2, draw: () => ballBody(g, cargo, rival) },
  ]);
  sprites.sort((a, b) => a.depth - b.depth);
  for (const sprite of sprites) sprite.draw();
  const frame = "#6b5940";
  rect(g, 0, 0, W, 5, frame); rect(g, 0, H - 5, W, 5, frame);
  rect(g, 0, 0, 5, H, frame); rect(g, W - 5, 0, 5, H, frame);
  rect(g, 5, 5, W - 10, 1, "#d5bc8d");
  for (let i = 12; i < W - 10; i += 13) rect(g, i, 2, 4, 1, "#927750");
}

const preview = beetleRace();
export function drawBeetleRoomPreview(g, t) {
  const offset = Math.sin(t * 1.1) * 11;
  const [a,b]=preview.race.lanes;
  const player=132+offset,rival=174-offset*.52;
  drawBeetleRoom(g, t, {
    ...preview,
    state:{x:player-17,y:a,angle:0,stride:t*1.6,pushing:true},
    ball:{...preview.ball,x:player,y:a,roll:offset/11},
    enemy:{
      state:{x:rival-17,y:b,angle:0,stride:t*1.4,pushing:true},
      ball:{...preview.enemy.ball,x:rival,y:b,roll:-offset/16},
    },
  });
}
