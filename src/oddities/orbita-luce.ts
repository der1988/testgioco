import { ball, clamp, type Ball, type Cartridge, type Controls, type Point, type Services } from "../kit";
import type { Pixels } from "../pixels";

const palette = ["#12242b", "#29434a", "#627f74", "#d0a879", "#f7e3ab"] as const;
const field = {left:15, right:305, top:32, bottom:165};
const walls = [
  {x:100,y:32,w:14,h:76},
  {x:197,y:88,w:14,h:77},
];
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

function moveBody(b: Ball, dt: number, bounce: number) {
  let hit = false;
  const oldX = b.x;
  b.x += b.vx * dt;
  if (b.x < field.left+b.r || b.x > field.right-b.r) {
    b.x=clamp(b.x,field.left+b.r,field.right-b.r);
    b.vx *= -bounce;
    hit = true;
  }
  for(const w of walls) if (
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
  for(const w of walls) if (
    b.x+b.r > w.x && b.x-b.r < w.x+w.w && b.y+b.r>w.y && b.y-b.r<w.y+w.h
  ) {
    b.y=oldY<w.y+w.h/2?w.y-b.r:w.y+w.h+b.r;
    b.vy *= -bounce;
    hit = true;
  }
  return hit;
}

function openLine(a:Point,b:Point,r: number) {
  return walls.every(w => {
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
function follow(from:Ball,to:Ball):Point {
  if(openLine(from,to,from.r))return to;
  const nodes=[from,...turns,to], far=nodes.length-1;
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
      if(scanned.has(v)||!openLine(nodes[u],nodes[v],from.r))continue;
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
  function step(dt:number, input:Controls) {
    if(state.win)return;
    dt=clamp(dt,0,0.038);
    if(!dt)return;
    state.clock+=dt;
    clink=Math.max(0,clink-dt);
    const {core,lamp,moth}=state;
    const scale=limitVector(input.x,input.y);
    core.vx=(input.x/scale)*91;
    core.vy=(input.y/scale)*91;
    moveBody(core,dt,0);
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
    const contact=moveBody(lamp,dt,0.26);
    if(contact&&lampSpeed>52&&!clink){
      clink=0.16;fx.sound("bounce");
    }
    trailElapsed+=dt;
    if(trailElapsed>.043){
      trailElapsed=0;
      flightTrail.push({x:lamp.x,y:lamp.y});
      flightTrail=flightTrail.slice(-7);
    }

    const dest=follow(moth,lamp);
    const dx=dest.x-moth.x,dy=dest.y-moth.y,len=Math.hypot(dx,dy);
    const speed=Math.min(84, gap(lamp,moth)*4.2 + (dest!==lamp?12:0));
    const a=1-Math.exp(-dt*12.5);
    moth.vx+=(dx/(len||1)*speed-moth.vx)*a;
    moth.vy+=(dy/(len||1)*speed-moth.vy)*a;
    moveBody(moth,dt,0.12);
    if(Math.hypot(moth.vx,moth.vy)>3) {
      const turn=Math.atan2(moth.vy,moth.vx)-state.turn;
      state.turn+=Math.atan2(Math.sin(turn),Math.cos(turn))*a;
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
function drawRoom(d:Pixels,s:Scene,trail:Point[]){
  d.rect(0,0,320,180,palette[0]);
  d.rect(12,29,296,140,"#223940");
  d.rect(15,32,290,133,"#1b3037");
  d.rect(15,77,290,46,"#1c3238");
  d.rect(15,123,290,42,"#1e353a");
  for(let i=0;i<100;i++){
    const x=17+(i*59)%285,y=34+(i*37)%128;
    d.rect(x,y,1+i%3,1,i%12===0?"#49605c":"#2b4245");
  }
  for (const [i,w] of walls.entries()){
    d.rect(w.x+2,w.y+2,w.w,w.h,"#12262d");
    d.rect(w.x,w.y,w.w,w.h,"#465e56");
    d.rect(w.x+2,w.y,w.w-4,w.h,"#3d524a");
    d.rect(w.x,w.y,1,w.h,"#839080");
    d.rect(w.x+w.w-1,w.y,1,w.h,"#283e3e");
    if(i===0)d.rect(w.x,w.y+w.h-1,w.w,1,"#283e3e");
    else d.rect(w.x,w.y,w.w,1,"#839080");
    for(let j=5;j<w.h-4;j+=8){
      d.rect(w.x+3,w.y+j,4+j%4,1,"#627665");
      d.rect(w.x+6,w.y+j+1,4,1,"#475e52");
    }
  }
  for(const [j,g] of flowers.entries()){
    const current=s.lit===j, done=s.lit>j;
    const main=done ? "#b3b788" : current ? "#d0a879" : "#6f7f70";
    const glow=done ? "#607d67" : current ? "#715c53" : "#3e5050";
    if(current) {
      ring(d,g.x,g.y,11,glow,true);
      if(s.dwell>0)ring(d,g.x,g.y,work(s.dwell/0.21,6,11),palette[4]);
    }
    disk(d,g.x,g.y,6,glow);
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2+s.clock*0.14;
      disk(d,g.x+Math.cos(a)*4,g.y+Math.sin(a)*4,2,main);
    }
    disk(d,g.x,g.y,2,current?palette[4]:main);
    if(done)d.rect(g.x,g.y,1,1,"#e4d7a2");
  }
  const {core,lamp,moth}=s;
  if(Math.abs(s.net)>0.02) {
    const color=s.net>0?"#648a80":"#91685c";
    ring(d,core.x,core.y,8+Math.abs(s.net)*5+Math.sin(s.clock*6)*0.45,color,true);
    if(openLine(core,lamp,0))pixelsLine(d,core.x,core.y,lamp.x,lamp.y,color,true);
  }
  for(let j=0;j<trail.length;j++){
    const p=trail[j];
    if(gap(p,lamp)>4) d.rect(p.x,p.y,j>4?2:1,1,j<3?"#475855":"#a28b6c");
  }
  ring(d,lamp.x,lamp.y,9.5+Math.sin(s.clock*4)*0.65,"#696451",true);
  disk(d,lamp.x,lamp.y,5,"#766953");
  disk(d,lamp.x,lamp.y,4,"#d1a96e");
  disk(d,lamp.x,lamp.y,2,palette[4]);
  d.rect(lamp.x-1,lamp.y-1,2,1,"#fff3c8");
  d.rect(core.x-4,core.y-4,9,9,"#143236");
  d.rect(core.x-3,core.y-3,7,7,"#76a096");
  d.rect(core.x-2,core.y-2,5,5,"#365a59");
  d.rect(core.x,core.y,1,1,Math.abs(s.net)>0.02?palette[4]:"#a5c4ad");
  const flap=Math.sin(s.clock*24);
  for(const dir of [-1,1]){
    const a=s.turn+dir*1.14;
    const reach=2+Math.abs(flap)*3;
    const x=moth.x+Math.cos(a)*reach,y=moth.y+Math.sin(a)*reach;
    pixelsLine(d,moth.x,moth.y,x,y,"#c0bd94");
    d.rect(x-1,y,2,1,"#e2cb9e");
  }
  disk(d,moth.x,moth.y,1,"#806858");
  d.rect(moth.x+Math.cos(s.turn),moth.y+Math.sin(s.turn),1,1,"#f1d5a5");
}

export const orbitaLuce:Cartridge={
  name:"ORBITA DI LUCE",
  controls:"FRECCE NUCLEO   R2 / A ATTIRA   L2 / S RESPINGI",
  goal:"GUIDA LA FALENA AI TRE FIORI SPOSTANDO SOLO LA LAMPADA",
  palette,
  preview(d,t){
    d.rect(0,0,60,34,palette[0]);
    d.rect(0,3,60,29,"#253d42");
    d.rect(16,3,3,18,"#62786a");
    d.rect(38,15,3,18,"#62786a");
    const x=24+Math.sin(t*2.7)*3, y=18+Math.cos(t*2.7)*3;
    d.rect(10,26,4,4,"#76a096");
    pixelsLine(d,14,26,x,y,"#648a80",true);
    ring(d,x,y,5,"#6f6b56",true);
    disk(d,x,y,3,"#d1a96e");
    d.rect(x-1,y-1,2,1,palette[4]);
    pixelsLine(d,x+6,y-2,x+10,y-5,"#b7b28c");
    pixelsLine(d,x+6,y-2,x+10,y+1,"#d0bea0");
    disk(d,52,22,3,"#a3866d");
    d.rect(52,22,1,1,palette[4]);
  },
  create: createOrbitaLuce,
};
