import { ball, clamp, type Ball, type Cartridge, type Controls, type Point, type Services } from "../kit";
import type { Pixels } from "../pixels";

const palette = ["#12242b", "#29434a", "#627f74", "#d0a879", "#f7e3ab"] as const;
const field = {left:15, right:305, top:32, bottom:165};
const walls = [
  {x:100,y:32,w:14,h:76},
  {x:197,y:88,w:14,h:77},
];
type Obstacle = typeof walls[number];
function movingLeaves(t:number): Obstacle[] {
  return [
    {x:157+Math.sin(t*1.3)*7,y:148+Math.sin(t*1.71)*3,w:12,h:6},
    {x:265+Math.sin(t*1.61+1)*9,y:54+Math.cos(t*1.36)*3,w:11,h:6},
  ];
}
const flowers = [
  {x:75,y:129},
  {x:153,y:66},
  {x:268,y:125},
];
const noop: Services = { effect() {}, sound() {} };
const lampMass = 1.45;
const limitVector = (x:number,y:number) => Math.max(1,Math.hypot(x,y));
const gap = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);
const work = (x:number,a:number,b:number) => a+(b-a)*clamp(x,0,1);

function moveBody(b: Ball, dt: number, bounce: number, obstacles:Obstacle[]) {
  let hit = false;
  const oldX = b.x;
  b.x += b.vx * dt;
  if (b.x < field.left+b.r || b.x > field.right-b.r) {
    b.x=clamp(b.x,field.left+b.r,field.right-b.r);
    b.vx *= -bounce;
    hit = true;
  }
  for(const w of obstacles) if (
    b.y+b.r > w.y && b.y-b.r < w.y+w.h && b.x+b.r>w.x && b.x-b.r<w.x+w.w
  ) {
    b.x=oldX<w.x+w.w/2?w.x-b.r:w.x+w.w+b.r;
    b.vx *= -bounce;
    hit = true;
  }
  const oldY = b.y;
  b.y += b.vy * dt;
  if (b.y < field.top+b.r || b.y > field.bottom-b.r) {
    b.y=clamp(b.y,field.top+b.r,field.bottom-b.r);
    b.vy *= -bounce;
    hit = true;
  }
  for(const w of obstacles) if (
    b.x+b.r > w.x && b.x-b.r < w.x+w.w && b.y+b.r>w.y && b.y-b.r<w.y+w.h
  ) {
    b.y=oldY<w.y+w.h/2?w.y-b.r:w.y+w.h+b.r;
    b.vy *= -bounce;
    hit = true;
  }
  return hit;
}

function openLine(a:Point,b:Point,r: number,obstacles:Obstacle[]) {
  return obstacles.every(w => {
    let lo = 0, hi = 1;
    const axis = (start:number,end:number,min:number,max:number) => {
      const along=end-start;
      if(Math.abs(along)<1e-8) return start>min&&start<max;
      const t0=(min-start)/along, t1=(max-start)/along;
      lo=Math.max(lo,Math.min(t0,t1));
      hi=Math.min(hi,Math.max(t0,t1));
      return lo < hi;
    };
    return !(axis(a.x,b.x,w.x-r,w.x+w.w+r)&&axis(a.y,b.y,w.y-r,w.y+w.h+r));
  });
}
const turns:Point[] = [
  {x:94,y:114}, {x:120,y:114}, {x:191,y:82}, {x:217,y:82},
];

// Follow the light rather than clipping the floor plan's corners. This simple
// visibility path has only four corner nodes and is consulted only if blocked.
function follow(from:Ball,to:Ball,obstacles:Obstacle[]):Point {
  if(openLine(from,to,from.r,obstacles))return to;
  const clearance=from.r+2;
  const leafTurns=obstacles.slice(walls.length).flatMap(w=>[
    {x:w.x-clearance,y:w.y-clearance},{x:w.x+w.w+clearance,y:w.y-clearance},
    {x:w.x-clearance,y:w.y+w.h+clearance},{x:w.x+w.w+clearance,y:w.y+w.h+clearance},
  ]);
  const nodes=[from,...turns,...leafTurns,to], far=nodes.length-1;
  const totals=nodes.map((_,i)=>i?Infinity:0);
  const firsts=nodes.map(()=>-1);
  const scanned=new Set<number>();
  for(let n=0;n<nodes.length;n++){
    let u=-1,best=Infinity;
    totals.forEach((v,i)=>{if(!scanned.has(i)&&v<best){best=v;u=i;}});
    if(u<0)break;
    if(u===far) return nodes[firsts[u]];
    scanned.add(u);
    for(let v=1;v<nodes.length;v++){
      if(scanned.has(v)||!openLine(nodes[u],nodes[v],from.r,obstacles))continue;
      const next=best+gap(nodes[u],nodes[v]);
      if(next<totals[v]){
        firsts[v]=u===0?v:firsts[u];
        totals[v]=next;
      }
    }
  }
  return to;
}

export function createOrbitaLuce(fx: Services = noop) {
  const state = {
    core: ball(42,122,5),
    lamp: ball(64,106,5),
    moth: ball(47,108,3),
    pull:0, push:0, net:0, clock:0, lit:0, dwell:0,
    turn:0, win:false, lampMass,
  };
  let away = {x:1,y:0};
  let clink = 0;
  let flightTrail: Point[] = [];
  let trailElapsed = 0;
  let flutterAt = .72;
  let nightAt = 2.8;
  function step(dt:number, input:Controls) {
    if(state.win)return;
    dt=clamp(dt,0,0.038);
    if(!dt)return;
    state.clock+=dt;
    clink=Math.max(0,clink-dt);
    const {core,lamp,moth}=state;
    const obstacles=[...walls,...movingLeaves(state.clock)];
    const scale=limitVector(input.x,input.y);
    core.vx=(input.x/scale)*91;
    core.vy=(input.y/scale)*91;
    moveBody(core,dt,0,obstacles);
    state.pull=clamp(input.rightTrigger??Number(input.held("a")),0,1);
    state.push=clamp(input.leftTrigger??Number(input.held("s")),0,1);
    state.net=state.pull**2-state.push**2;
    const distance=gap(core,lamp);
    if(distance>1)away={x:(lamp.x-core.x)/distance,y:(lamp.y-core.y)/distance};
    // Soft center on attract avoids buzzing at zero distance. Repelling still
    // releases a lamp sitting directly over the core, using its latest side.
    const soft = state.net>0 ? clamp(distance/18,0,1) : 1;
    const f = -state.net * 850 * soft / ((1+distance/180) * lampMass);
    lamp.vx += away.x*f*dt;
    lamp.vy += away.y*f*dt;
    // Keep the lamp controlled while the field acts. Let momentum carry it
    // when the triggers are released (or their forces cancel each other).
    const fieldGrip=clamp(Math.abs(state.net)*6,0,1);
    const damping=Math.exp(-dt*work(fieldGrip,.56,2.15+Math.max(0,state.net)*1.3));
    lamp.vx*=damping;
    lamp.vy*=damping;
    const lampSpeed=Math.hypot(lamp.vx,lamp.vy);
    if(lampSpeed>142) {
      lamp.vx *= 142/lampSpeed;
      lamp.vy *= 142/lampSpeed;
    }
    const contact=moveBody(lamp,dt,0.26,obstacles);
    if(contact&&lampSpeed>52&&!clink){
      clink=0.16;fx.sound("bounce");
    }
    trailElapsed+=dt;
    if(trailElapsed>.043){
      trailElapsed=0;
      flightTrail.push({x:lamp.x,y:lamp.y});
      flightTrail=flightTrail.slice(-7);
    }

    const dest=follow(moth,lamp,obstacles);
    const dx=dest.x-moth.x,dy=dest.y-moth.y,len=Math.hypot(dx,dy);
    const speed=Math.min(84, gap(lamp,moth)*4.2 + (dest!==lamp?12:0));
    const a=1-Math.exp(-dt*12.5);
    moth.vx+=(dx/(len||1)*speed-moth.vx)*a;
    moth.vy+=(dy/(len||1)*speed-moth.vy)*a;
    moveBody(moth,dt,0.12,obstacles);
    const flightSpeed=Math.hypot(moth.vx,moth.vy);
    if(flightSpeed>3) {
      const turn=Math.atan2(moth.vy,moth.vx)-state.turn;
      state.turn+=Math.atan2(Math.sin(turn),Math.cos(turn))*a;
    }
    if(state.clock>=flutterAt&&flightSpeed>21){
      flutterAt=state.clock+1.6+(1-flightSpeed/84)*.5;
      fx.sound("flutter",Math.round(flightSpeed/17));
    }
    if(state.clock>=nightAt){
      nightAt=state.clock+5.4+Math.sin(state.clock*.79)*.65;
      fx.sound("night");
    }
    const target=flowers[state.lit];
    if(target&&gap(target,moth)<=15&&gap(target,lamp)<=25) {
      state.dwell+=dt;
      if(state.dwell>=0.21) {
        state.lit++;state.dwell=0;
        state.win=state.lit>=flowers.length;
        fx.effect(target.x,target.y,palette[4],state.win?"win":"power");
      }
    } else state.dwell=Math.max(0,state.dwell-dt*3);
  }
  return {
    state, step,
    draw(d:Pixels){drawRoom(d,state,flightTrail);},
    hud:()=>`FIORI ${state.lit}/${flowers.length} / R2 ${Math.round(state.pull*100)}% / L2 ${Math.round(state.push*100)}%`,
    score:()=>state.lit*100,
    outcome:()=>state.win ? "win" as const : undefined,
  };
}

function pixelsLine(d:Pixels,x:number,y:number,xx:number,yy:number,color:string,dotted=false) {
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(xx-x),Math.abs(yy-y))));
  for(let j=0;j<=n;j++){
    if(dotted&&j%6>=2)continue;
    d.rect(x+(xx-x)*j/n,y+(yy-y)*j/n,1,1,color);
  }
}
function ring(d:Pixels,x:number,y:number,r:number,color:string, skip=false) {
  const n=Math.max(12,Math.ceil(2*Math.PI*r));
  for(let j=0;j<n;j++){
    if(skip&&j%8>3)continue;
    const a=j*2*Math.PI/n;
    d.rect(x+Math.cos(a)*r,y+Math.sin(a)*r,1,1,color);
  }
}
function disk(d:Pixels,x:number,y:number,r:number,c:string) {
  for(let j=-r;j<=r;j++){
    const a=Math.floor(Math.sqrt(r*r-j*j));
    d.rect(x-a,y+j,2*a+1,1,c);
  }
}
type Scene = ReturnType<typeof createOrbitaLuce>["state"];
function ellipse(d:Pixels,x:number,y:number,rx:number,ry:number,color:string) {
  for(let j=-ry;j<=ry;j++){
    const a=Math.floor(rx*Math.sqrt(1-(j/ry)**2));
    d.rect(x-a,y+j,2*a+1,1,color);
  }
}
function drawGrove(d:Pixels,t:number) {
  d.rect(0,0,320,180,palette[0]);
  d.rect(0,0,320,32,"#142630");
  disk(d,267,16,10,"#778983");
  disk(d,272,13,9,"#142630");
  for(let i=0;i<32;i++){
    const x=6+(i*137)%307,y=5+(i*11)%25;
    if(Math.hypot(x-266,y-16)>15)d.rect(x,y,1,1,i%7?"#436368":"#74948b");
  }
  for(const [x,y,r] of [[5,25,12],[26,36,19],[70,32,14],[127,39,19],[285,34,19],[315,25,16]]){
    ellipse(d,x,y,r,9,"#1b3037");
    ellipse(d,x-1,y+1,r-2,7,"#213a3e");
  }
  d.rect(12,29,296,140,"#405650");
  d.rect(15,32,290,133,"#233b3d");
  d.rect(15,75,290,48,"#243e40");
  d.rect(15,123,290,42,"#284443");
  for(let i=0;i<100;i++){
    const x=18+(i*59)%281,y=34+(i*37+i*i*13)%127;
    d.rect(x,y,1+i%3,1,i%12===0?"#49605c":"#304c4b");
  }
  for(const [x,y,r] of [[24,154,9],[45,141,7],[139,144,8],[173,59,9],[235,144,7],[284,147,10],[293,41,7]]){
    ellipse(d,x,y,r,4,"#2b4a47");
    ellipse(d,x-2,y-1,r-2,3,"#385650");
    d.rect(x-1,y-2,3,1,"#4f6b5c");
  }
  for(const [i,x] of [15,30,51,87,122,147,164,188,216,248,281,300].entries()){
    const y=i%3===0?36:173,h=6+i%4*3,sign=y===36?1:-1;
    const wind=Math.sin(t*.85+i)*2;
    pixelsLine(d,x,y,x-3+wind,y+sign*h,"#56705b");
    pixelsLine(d,x-1,y+sign*3,x+4+wind,y+sign*(h-2),"#3e5a52");
    d.rect(x-4+wind,y+sign*h,3,1,"#68806a");
  }
  for(let i=0;i<12;i++){
    const x=20+(i*61)%277,y=34+(i*49)%118;
    const j=Math.sin(i*2+t*.9);
    if(j>.12)d.rect(x+j*3,y+Math.sin(t*.8+i)*2,1,1,i%5?"#4d6a5a":"#637b65");
  }
}
function drawBarrier(d:Pixels,w:typeof walls[number],index:number,t:number) {
  d.rect(w.x+2,w.y+2,w.w,w.h,"#182e34");
  // Moss and bark details stay inside the true collision rectangle.
  d.rect(w.x,w.y,w.w,w.h,"#536354");
  d.rect(w.x+2,w.y,w.w-4,w.h,"#495948");
  d.rect(w.x,w.y,1,w.h,"#84917a");
  d.rect(w.x+w.w-1,w.y,1,w.h,"#304740");
  const cap=index===0?w.y+w.h-1:w.y;
  d.rect(w.x,cap,w.w,1,index===0?"#314740":"#89957b");
  for(let u=2;u<w.w-1;u+=2){
    for(let j=3+u%3;j<w.h-5;j+=7+(u*5)%9){
      const cross=Math.sin(j*.37+u*1.6)>.46?1:0;
      const end=Math.min(w.y+w.h-2,w.y+j+3+(j+u)%5);
      pixelsLine(d,w.x+u,w.y+j,w.x+u+cross,end,u%4?"#63705a":"#3f5043");
    }
  }
  for(const [j,l] of [[4,6],[index===0?w.h-18:9,10],[Math.floor(w.h*.54),12]]){
    const shift=Math.round(Math.sin(t*.91+j)*.87);
    for(let k=0;k<l;k++){
      const n=(j*31+k*17)%7,x=w.x+2+n+shift,y=w.y+j+k%4;
      d.rect(x,y,1+k%2,1,k%3?"#75846a":"#8a9a77");
    }
  }
  for(const off of [0,1,2]){
    d.rect(w.x+2+off,cap+(index===0?-off:off),w.w-4-off*2,1,off%2?"#718065":"#859378");
  }
}
function drawFlower(d:Pixels,s:Scene,g:Point,j:number){
  const current=s.lit===j,done=s.lit>j;
  const petal=done?"#a8b78b":current?"#d8bd90":"#8a9a87";
  const shade=done?"#748e72":current?"#ac8f72":"#648174";
  const glow=done?"#557e68":current?"#757656":"#3f5b52";
  const margin=9.4+Math.sin(s.clock*2.7+j)*.55;
  pixelsLine(d,g.x,g.y,g.x-6,g.y+11,"#587657");
  ellipse(d,g.x-6,g.y+8,4,2,"#718861");
  d.rect(g.x-8,g.y+10,5,1,"#485f51");
  if(current){
    ring(d,g.x,g.y,margin,glow,true);
    if(s.dwell>0)ring(d,g.x,g.y,work(s.dwell/0.21,6,11),palette[4]);
  }
  for(let i=0;i<5;i++){
    const a=i/5*Math.PI*2+s.clock*.16;
    const x=g.x+Math.cos(a)*3.7,y=g.y+Math.sin(a)*3.7;
    ellipse(d,x,y,2,2,shade);
    d.rect(x-1,y-1,2,2,petal);
  }
  disk(d,g.x,g.y,2,current?palette[4]:shade);
  d.rect(g.x,g.y,1,1,done?"#e2d59f":current?"#fff0c7":"#9d9f72");
}
function drawMoth(d:Pixels,x:number,y:number,turn:number,t:number,flying:number,scale=1) {
  const c=Math.cos(turn),s=Math.sin(turn);
  const local=(u:number,v:number)=>({x:x+(u*c-v*s)*scale,y:y+(u*s+v*c)*scale});
  const l=(u:number,v:number,U:number,V:number,ink:string)=>{
    const a=local(u,v),b=local(U,V);
    pixelsLine(d,a.x,a.y,b.x,b.y,ink);
  };
  const cell=(u:number,v:number,w:number,h:number,ink:string)=>{
    const a=local(u,v);d.rect(a.x,a.y,Math.max(1,w*scale),Math.max(1,h*scale),ink);
  };
  const flutter=Math.abs(Math.sin(t*(18+flying*.092)+.35));
  const span=3.1+flutter*(4.4+Math.min(1,flying/30));
  const edge="#89836b",wing="#d7c6a5",silk="#f2dec0";
  for(const side of [-1,1]){
    const distal=span*side;
    // The forewing is long and pointed, with a rounder smaller rear wing.
    for(let i=0;i<=7;i++){
      const f=i/7,tip=distal*(.45+f*.55);
      l(2-f*3.6,side*.6,-.2-f*3.6,tip,i<2?edge:wing);
    }
    for(let i=0;i<=4;i++){
      const f=i/4;
      l(-.9-f*1.6,side*.35,-2-f*3.0,distal*(.56-.14*f),i%2?"#a6a086":"#bbad93");
    }
    l(.3,side,-.5,distal*.83,silk);
    cell(-1.7,distal*.56,1,1,"#a9917e");
    cell(-2.2,distal*.59,1,1,"#a9917e");
    l(2.6,.6*side,5,2.1*side,"#d4c7a6");
    cell(5.1,2.2*side,1,1,"#e3d2ad");
  }
  l(-3,0,2.6,0,"#736658");
  l(-2,-.55,2,-.35,"#c0ab8e");
  cell(2.8,0,1.3,1.3,"#f7e6cb");
}
function drawLamp(d:Pixels,lamp:Point,t:number,mini=false) {
  const {x,y}=lamp;
  if(mini){
    d.rect(x-2,y-2,5,5,"#877258");
    d.rect(x-1,y-1,3,3,"#e1ba7d");
    d.rect(x,y,1,1,"#fff1c6");
    return;
  }
  const swell=Math.sin(t*5.2)*.6;
  ring(d,x,y,9.5+swell,"#b19b73",true);
  ring(d,x,y,13+swell,"#6b7964",true);
  d.rect(x-4,y-4,9,10,"#544e42");
  d.rect(x-3,y-3,7,8,"#a68461");
  d.rect(x-2,y-2,5,6,"#d1a96e");
  d.rect(x-1,y-2,3,4,"#f3d9a1");
  d.rect(x,y-1,1,3,"#fff1c6");
  d.rect(x-4,y-4,9,1,"#c19c6b");
  d.rect(x-4,y+5,9,1,"#968362");
  d.rect(x-2,y-6,5,2,"#9f906a");
  d.rect(x-1,y-6,3,1,"#c3a97a");
}
function drawSwayingLeaf(d:Pixels,w:Obstacle,i:number){
  const {x,y,w:width,h}=w;
  const base=i===0?{x:171,y:163}:{x:299,y:38};
  pixelsLine(d,base.x,base.y,x+width-1,y+h*.5,"#48634e");
  d.rect(x+1,y,width-2,h,"#7f8e63");
  d.rect(x,y+1,width,h-2,"#71845d");
  d.rect(x+2,y+2,width-4,h-3,"#90a071");
  pixelsLine(d,x+1,y+h*.5,x+width-1,y+h*.5,"#b0a984");
  d.rect(x+width/2,y+1,2,1,"#a3ab78");
}
function drawRoom(d:Pixels,s:Scene,trail:Point[]){
  drawGrove(d,s.clock);
  const mobile=movingLeaves(s.clock), obstacles=[...walls,...mobile];
  const {core,lamp,moth}=s;
  for(let i=0;i<32;i++){
    const phase=i*2.399963,t=s.clock;
    const r=7+i*.62+Math.sin(t*1.5+i)*2;
    const mote={x:lamp.x+Math.cos(phase+t*.43)*r,y:lamp.y+Math.sin(phase+t*.43)*r*.77};
    if(mote.x<field.left+1||mote.x>field.right-1||mote.y<field.top+1||mote.y>field.bottom-1)continue;
    if(openLine(lamp,mote,0,obstacles))d.rect(mote.x,mote.y,1,1,i%5===0?"#9d916d":"#536a58");
  }
  for(const [i,w] of walls.entries())drawBarrier(d,w,i,s.clock);
  for(const [i,w] of mobile.entries())drawSwayingLeaf(d,w,i);
  for(const [j,g] of flowers.entries())drawFlower(d,s,g,j);
  if(Math.abs(s.net)>.02){
    const color=s.net>0?"#82a78d":"#b58a75";
    ring(d,core.x,core.y,8+Math.abs(s.net)*5+Math.sin(s.clock*6)*.45,color,true);
    if(openLine(core,lamp,0,obstacles))pixelsLine(d,core.x,core.y,lamp.x,lamp.y,color,true);
  }
  for(let j=0;j<trail.length;j++){
    const p=trail[j];
    if(gap(p,lamp)>5)d.rect(p.x,p.y,j>4?2:1,1,j<3?"#587266":"#a9926b");
  }
  drawLamp(d,lamp,s.clock);
  ellipse(d,core.x,core.y,5,4,"#28454a");
  ring(d,core.x,core.y,4,"#90aa95");
  d.rect(core.x-1,core.y-1,3,3,"#648b83");
  if(Math.abs(s.net)>.02)d.rect(core.x,core.y,1,1,"#e2d6ad");
  ellipse(d,moth.x+2,moth.y+3,4,2,"#253d3d");
  drawMoth(d,moth.x,moth.y,s.turn,s.clock,Math.hypot(moth.vx,moth.vy));
}

export const orbitaLuce:Cartridge={
  name:"ORBITA DI LUCE",
  controls:"FRECCE NUCLEO   R2 / A ATTIRA   L2 / S RESPINGI",
  goal:"GUIDA LA FALENA AI TRE FIORI SPOSTANDO SOLO LA LAMPADA",
  palette,
  preview(d,t){
    d.rect(0,0,60,34,"#203b3e");
    d.rect(0,0,60,7,"#172b33");
    disk(d,52,5,3,"#7c9387");
    disk(d,54,4,2,"#172b33");
    for(let i=0;i<39;i++)d.rect(1+i*29%58,9+i*13%25,1,1,"#3d5b54");
    d.rect(14,7,3,15,"#5e7160");
    d.rect(44,18,3,16,"#5e7160");
    const x=23+Math.sin(t*2.3)*2,y=21+Math.cos(t*2.3)*2;
    ring(d,x,y,6,"#6b745c",true);
    drawLamp(d,{x,y},t,true);
    drawMoth(d,x+11,y-3,-.4,t,37,.7);
    disk(d,54,24,2,"#b3a581");
    d.rect(54,24,1,1,"#efcf9d");
  },
  create: createOrbitaLuce,
};
