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
const raceRasters=new WeakMap();
function raceBed(path){
  let cached=raceRasters.get(path);
  if(cached)return cached;
  const bands=[[18,"#887150"],[16,"#d1b988"],[14,"#bca477"]];
  cached=bands.flatMap(([r,color])=>{
    const scan=Array.from({length:H},()=>[]);
    for(const p of path)for(let dy=-r;dy<=r;dy++){
      const y=Math.round(p.y+dy),span=Math.floor(Math.sqrt(r*r-dy*dy));
      if(y>=0&&y<H)scan[y].push([Math.round(p.x)-span,Math.round(p.x)+span+1]);
    }
    const result=[];
    scan.forEach((runs,y)=>{
      if(!runs.length)return;
      runs.sort((a,b)=>a[0]-b[0]);let [lo,hi]=runs[0];
      for(const [a,b] of runs.slice(1)){
        if(a>hi){result.push([lo,y,hi-lo,color]);lo=a;hi=b;}
        else hi=Math.max(hi,b);
      }
      result.push([lo,y,hi-lo,color]);
    });
    return result;
  });
  raceRasters.set(path,cached);
  return cached;
}
function raceTrack(g,r,t) {
  // Same physical path, rasterized once. Whole bands leave the crossing open.
  for(const [x,y,w,ink] of raceBed(r.path))rect(g,x,y,w,1,ink);
  for(let n=0;n<r.path.length;n++){
    const p=r.path[n],v=r.tangent(n);
    for(const side of [-1,1]){
      const x=p.x-v.y*14*side,y=p.y+v.x*14*side;
      if(Math.hypot(x-160,y-90)<23)continue;
      if(n%2===0)rect(g,x,y,2,1,n%4?"#bc9e6d":"#dfc99a");
    }
    const a=4*Math.sin(n*17.53);
    rect(g,p.x-v.y*a,p.y+v.x*a,2,1,n%3?"#b19b6f":"#c7af81");
  }
  for(const n of [10,20,30,40,52,63,73,84]){
    const p=r.path[n],v=r.tangent(n);
    const x=p.x+v.x*4,y=p.y+v.y*4;
    line(g,x-v.x*7-v.y*4,y-v.y*7+v.x*4,x,y,"#e7d3a3");
    line(g,x-v.x*7+v.y*4,y-v.y*7-v.x*4,x,y,"#e7d3a3");
  }
  const p=r.path[0],v=r.tangent(0);
  for(let side=-16;side<=16;side++){
    for(let depth=-3;depth<=3;depth++){
      const c=(Math.floor((side+16)/4)+Number(depth>=0))%2===0?"#f2dfad":"#66513d";
      rect(g,p.x-v.y*side+v.x*depth,p.y+v.x*side+v.y*depth,2,2,c);
    }
  }
  for(const [i,side] of [-25,24].entries()){
    const won=r.result==="tie"||r.result===(i===0?"player":"enemy");
    pennant(g,p.x-v.y*side,p.y+v.x*side,won?"#ecbe65":raceColors[i],t+i*.9);
  }
  // Two small stones bracket the player's next leg, outside the ball line.
  if(!r.result){
    const j=r.progress[0]%r.gates.length, next=r.gates[j], u=r.tangent(j*4);
    for(const side of [-13,13]){
      const x=next.x-u.y*side,y=next.y+u.x*side;
      disk(g,x,y,3,"#927850");
      disk(g,x-1,y-1,2,"#f3d996");
      rect(g,x-1,y-2,1,1,"#fff0c8");
    }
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
export function drawBeetleRoomPreview(g,t){
  const n=Math.floor(Math.sin(t*.6)*4), r=preview.race;
  function runner(i,world){
    const k=(i+r.path.length)%r.path.length,p=r.path[k],v=r.tangent(k);
    const ball={...world.ball,x:p.x,y:p.y,roll:t*1.1};
    return {ball,state:{x:p.x-v.x*14.5,y:p.y-v.y*14.5,angle:Math.atan2(v.y,v.x),stride:t*1.6,pushing:true}};
  }
  drawBeetleRoom(g,t,{...preview,...runner(13+n,preview),enemy:runner(57+n,preview.enemy)});
}
