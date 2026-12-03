import { disk, line, rect } from "./art.js";

const surface = 53;
const bank = { x: 82, y: 49 };
const leaf = { x: 218, y: 134 };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const mix = (a,b,t)=>a+(b-a)*t;
const delta = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angleTo = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
const diff = (a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const atBell = s=>Math.hypot((s.x-leaf.x)/18,(s.y-leaf.y)/13)<=1;
const waterAim = s=>Math.abs(diff(s.aim,angleTo(s,leaf)))<.34;
const canCast = s=>s.y<=surface+5 && delta(s,bank)<=38 && waterAim(s);
const nearLine = s=>{
  const {start,end}=s.thread,dx=end.x-start.x,dy=end.y-start.y;
  return clamp(((s.x-start.x)*dx+(s.y-start.y)*dy)/(dx*dx+dy*dy),0,1);
};
const onLine = (s,p)=>({
  x:mix(s.thread.start.x,s.thread.end.x,p),
  y:mix(s.thread.start.y,s.thread.end.y,p),
});

function fresh() {
  return {
    x:72,y:48,vx:0,vy:0,aim:0.64,t:0,air:.78,bellAir:0,
    thread:undefined,gripped:false,progress:0,stride:0,
    puff:0,puffs:[],flow:0,transferring:false,
  };
}
export function createSetaAria() {
  const state=fresh();
  let fixed=false;
  function step(dt,{x=0,y=0,aim,action=false,pressure,fix=false}={}) {
    dt=clamp(dt,0,.05);
    const fire=fix && !fixed; fixed=fix;
    const s=state;
    s.t+=dt;
    if(aim && Math.hypot(aim.x,aim.y)>.2) s.aim=Math.atan2(aim.y,aim.x);
    if(fire) {
      if(s.gripped) s.gripped=false;
      else if(s.thread) {
        const p=nearLine(s),q=onLine(s,p);
        if(delta(s,q)<13) {
          s.gripped=true;s.progress=p;
          Object.assign(s,q);
        } else if(canCast(s)) {
          s.thread=undefined;
        }
      }
      if(!s.thread && canCast(s)) {
        s.thread={start:{x:s.x,y:s.y},end:{...leaf}};
        s.gripped=true;s.progress=0;
      }
    }
    const before={x:s.x,y:s.y};
    if(s.gripped) {
      const rate=y>=0 ? .43 : .65;
      s.progress=clamp(s.progress+y*dt*rate,0,1);
      Object.assign(s,onLine(s,s.progress));
      s.vx=s.vy=0;
    } else {
      const magnitude=Math.max(1,Math.hypot(x,y));
      const drift=Math.sin(s.t*.58+s.y*.08)*3;
      const buoyancy=s.y>surface-1 ? 80*s.air : 0;
      s.vx+=(x/magnitude*62+drift-s.vx)*dt*9;
      s.vy+=(y/magnitude*59-buoyancy-s.vy)*dt*8;
      s.x=clamp(s.x+s.vx*dt,13,307);
      s.y=clamp(s.y+s.vy*dt,48,165);
    }
    s.stride+=delta(s,before)*.16;
    if(s.y<=surface+2) s.air=Math.min(1,s.air+dt*1.35);
    const valve=clamp(pressure??(action?1:0),0,1);
    s.flow=Math.min(s.air,valve*.88*dt);
    s.transferring=atBell(s)&&s.flow>0;
    if(s.flow>0){
      s.air-=s.flow;
      if(s.transferring) s.bellAir=Math.min(1,s.bellAir+s.flow);
      s.puff+=s.flow*29;
      while(s.puff>=1){
        s.puff-=1;
        s.puffs.push({x:s.x,y:s.y-3,age:0,phase:s.t*21,retained:s.transferring});
      }
    }
    s.puffs=s.puffs.filter(p=>(p.age+=dt)<(p.retained ? .44 : 1.75));
  }
  return {state,step,draw:(g,t)=>paint(g,state,t)};
}

function ellipse(g,cx,cy,rx,ry,c) {
  for(let dy=-ry;dy<=ry;dy++) {
    const dx=Math.sqrt(Math.max(0,1-(dy/ry)**2))*rx;
    rect(g,cx-dx,cy+dy,dx*2+1,1,c);
  }
}
function reed(g,x,y,h,t,ink){
  let a={x,y};
  for(let i=1;i<=9;i++){
    const u=i/9,b={x:x+u*u*10*Math.sin(t*.85+x*.043),y:y-u*h};
    line(g,a.x,a.y,b.x,b.y,ink);
    if(i>2 && i%2) line(g,b.x,b.y,b.x+(i%4-2)*7,b.y-7,ink);
    a=b;
  }
}
function paint(g,s,t=s.t) {
  rect(g,0,0,320,180,"#3a6564");
  rect(g,0,0,320,surface,"#798c71");
  rect(g,0,surface,320,5,"#658e80");
  rect(g,0,112,320,63,"#355b59");
  for(let i=0;i<32;i++){
    const x=(i*67+t*(5+i%4))%320;
    const y=61+i*29%102;
    rect(g,x,y,3+i%6,1,i%4?"#4d786e":"#729483");
  }
  for(const [x,w,h] of [[13,30,51],[31,22,44],[53,25,24],[72,33,12]]) {
    rect(g,x-w/2,h,w,55-h,"#515f46");
    rect(g,x-w/2,h,w,1,"#a4a980");
  }
  for(let x=112;x<317;x+=9){
    const y=surface+2*Math.sin(x*.09+t*2);
    rect(g,x,y,5,1,"#afc2a0");
  }
  rect(g,0,166,320,14,"#64604e");
  for(let i=0;i<53;i++){
    const x=(i*61)%319,y=167+(i*29)%12;
    rect(g,x,y,2+i%4,1,i%3?"#786d59":"#444d45");
  }
  for(const [x,h] of [[34,49],[49,38],[131,66],[146,51],[268,67],[288,46],[297,66]])
    reed(g,x,167,h,t,"#426950");
  for(const [x,y,w] of [[96,163,10],[174,161,13],[285,165,11]]) {
    ellipse(g,x,y,w,4,"#4c5449");
    rect(g,x-w*.6,y-2,w*1.2,1,"#7e7d61");
  }
  const cap=leaf.y-9;
  for(let i=-1;i<=1;i++) line(g,230+i,166,227+i,125,"#687b4d");
  ellipse(g,220,cap,25,5,"#6e905e");
  line(g,197,cap,244,cap,"#a5ad6e");
  for(let i=-2;i<=2;i++)
    line(g,220,cap,220+i*9,cap-(i%2?3:2),"#829a60");
  for(let i=-1;i<=1;i++){
    line(g,203+i,cap+3,198+i,143,"#809385");
    line(g,239+i,cap+3,243+i,143,"#809385");
  }
  if(s.bellAir>0){
    const r=4+13*s.bellAir;
    ellipse(g,leaf.x+1,leaf.y-3+s.bellAir*4,r,Math.max(1,Math.round(r*.62)),"#789485");
    rect(g,leaf.x-r*.57,leaf.y-4,r*.9,1,"#ccd2a7");
  }
  if(s.thread){
    const {start,end}=s.thread;
    line(g,start.x,start.y,end.x,end.y,s.gripped?"#d4d7a2":"#95b59a");
    rect(g,start.x-2,start.y-2,4,3,"#a9b992");
  }
  const lit=canCast(s) || atBell(s);
  rect(g,leaf.x-2,leaf.y-1,4,2,lit?"#f1d98b":"#c4c58e");
  rect(g,leaf.x,leaf.y-3,1,1,lit?"#e8e1ae":"#b3c18e");
  if(s.y<=surface+4 && delta(s,bank)<=38 && !s.gripped){
    for(let i=1;i<=7;i++){
      const d=i*8;
      rect(g,s.x+Math.cos(s.aim)*d,s.y+Math.sin(s.aim)*d,2,1,lit?"#ddcd8c":"#a5b993");
    }
  }
  for(const p of s.puffs){
    const x=p.x+(p.retained?0:Math.sin(p.age*4+p.phase)*4);
    const y=p.y-p.age*(p.retained?23:35);
    if(y>=surface) {
      rect(g,x-1,y,3,1,"#b2c5a5");
      rect(g,x,y-1,1,1,"#d4d5a9");
    }
  }
  if(s.air>.025){
    const r=1+s.air*7,ax=s.x-1,ay=s.y-3;
    disk(g,ax,ay,r,"#b0c5a6");
    if (r>2) disk(g,ax,ay,r-1,"#759c8d");
    rect(g,ax-r*.5,ay-r*.6,2,1,"#e1deaf");
  }
  // Body and articulated legs sit under the bubble; feet track the silk as it reels.
  for(let i=0;i<4;i++){
    const wave=Math.sin(s.stride+i*Math.PI)*1.5,x=s.x-4+i*2;
    line(g,x,s.y,x-4+i*2,s.y+3+wave,"#3b4637");
    line(g,x,s.y+1,x+1+i,s.y+4-wave,"#485043");
  }
  disk(g,s.x-2,s.y,3,"#534c3e");
  disk(g,s.x+1,s.y+1,2,"#62513b");
  rect(g,s.x-2,s.y-1,2,1,"#968367");
  rect(g,s.x+2,s.y,1,1,"#edcc91");
}
export function drawSetaAriaPreview(g,t=0) {
  const s=fresh();
  s.thread={start:{x:77,y:48},end:{...leaf}};
  s.gripped=true;s.progress=.53+.13*Math.sin(t);
  Object.assign(s,onLine(s,s.progress));
  s.bellAir=.43;s.stride=t*6;
  paint(g,s,t);
}
