import { disk, line, rect } from "./art.js";

const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const hypot=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mixPoint=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
const walkers=[
  {id:"beetle-near",base:102,amp:58,phase:-.76},
  {id:"beetle-east",base:607,amp:89,phase:1.75},
];
const flyers=[
  {id:"hoverfly-near",base:104,amp:78,phase:-.99},
  {id:"hoverfly-west",base:-241,amp:91,phase:.48},
  {id:"hoverfly-east",base:468,amp:76,phase:1.8},
];

function walker(q,t,ground){
  const u=t*.32+q.phase;
  const x=q.base+Math.sin(u)*q.amp, v=Math.cos(u)*q.amp*.32;
  const heading=v<0?-1:1, phase=t*3.55+q.phase*2;
  const y=ground(x)-36+Math.sin(phase*2)*1.1;
  const legs=Array.from({length:6},(_,i)=>{
    const side=i<3?-1:1, n=i%3, a=phase+n*2.08+(side<0?1.95:0);
    const fx=x+side*(22+n*5)+Math.cos(a)*4.5;
    const foot=[fx,ground(fx)-Math.max(0,Math.sin(a))*(3+n*1.4)];
    return [[x+side*(6+n*4),y+5],[x+side*(19+n*3)-Math.sin(a)*3,y+14+n*2],foot];
  });
  // This trace uses the painted outer legs, not an invisible elevator.
  const left=legs[2],right=legs[5];
  const points=[left[2],left[1],left[0],[x-11,y-6],[x+4,y-8],[x+16,y-5],right[0],right[1],right[2]];
  return {id:q.id,kind:"walk",x,y,v,vy:0,heading,points,legs};
}

function flyer(q,t){
  const u=t*.43+q.phase;
  const x=q.base+Math.sin(u)*q.amp,v=Math.cos(u)*q.amp*.43;
  const wave=t*.93+q.phase;
  const y=89+Math.sin(wave)*16+Math.sin(t*2.22+q.phase)*3;
  const vy=Math.cos(wave)*16*.93+Math.cos(t*2.22+q.phase)*3*2.22;
  const sway=Math.sin(t*2.8+q.phase)*2;
  const points=[[x+17,y+5],[x+12+sway,y+13],[x+4+sway,y+17],[x-5+sway,y+17],[x-12+sway,y+13],[x-18,y+6],
    [x-17,y-4],[x-8,y-7],[x+8,y-7],[x+17,y-4],[x+17,y+5]];
  return {id:q.id,kind:"fly",x,y,v,vy,heading:v<0?-1:1,points,wing:Math.sin(t*34+q.phase),loop:true,dorsal:7};
}

const SKY_SPACING=68;
const TAU=Math.PI*2;
function randomLane(key){
  let h=key|0;
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}

function wingAndWind(key,t,rate,phase){
  const u=t*rate+phase,j=Math.floor(u),f=u-j;
  const a=randomLane(key+Math.imul(j,6856717))*2-1;
  const b=randomLane(key+Math.imul(j+1,6856717))*2-1;
  return {value:lerp(a,b,f*f*(3-2*f)),speed:(b-a)*6*f*(1-f)*rate};
}

function bird(q,t,level,seed){
  const key=(seed^Math.imul(q.base,9683191)^Math.imul(level+1,1274126177))|0;
  const rand=(n)=>randomLane(key+Math.imul(n,0x9e3779b1));
  const crossRate=.29+.38*rand(1),span=26+30*rand(2),dx=(rand(3)-.5)*67;
  const u=t*crossRate+rand(4)*TAU;
  const drift=wingAndWind(key+1889,t,.34+rand(5)*.24,rand(6)*8);
  const draft=wingAndWind(key+3577,t,.29+rand(7)*.38,rand(8)*8);
  const yRate=.52+.65*rand(9),vphase=t*yRate+rand(10)*TAU,ySpan=7+rand(11)*5;
  // The lowest bird sometimes shadows a hoverfly's foraging area. Higher
  // birds meander independently within overlapping flight ranges, never a stack.
  const approach=level===0?.61:0;
  const flyPhase=t*.43+q.phase;
  const x=lerp(q.base+dx+Math.sin(u)*span+drift.value*17,q.base+Math.sin(flyPhase)*q.amp,approach);
  const v=lerp(Math.cos(u)*span*crossRate+drift.speed*17,Math.cos(flyPhase)*q.amp*.43,approach);
  const y=-13-level*SKY_SPACING+(rand(12)-.5)*20+Math.sin(vphase)*ySpan+draft.value*8;
  const vy=Math.cos(vphase)*yRate*ySpan+draft.speed*8,dir=v<0?-1:1;
  const foot=(n)=>Math.sin(t*4.4+n+rand(13)*TAU)*2;
  const points=[[x+27,y+4],[x+20,y+10],[x+12,y+17+foot(0)],[x+2,y+20+foot(1)],[x-10,y+17+foot(2)],
    [x-19,y+10],[x-28,y+3],[x-24,y-6],[x-12,y-11],[x+12,y-11],[x+23,y-7],[x+27,y+4]];
  const wing=Math.sin(t*(7.6+rand(14)*3.2)+rand(15)*TAU);
  return {id:q.id+"-bird-"+level,kind:"bird",x,y,v,vy,heading:dir,points,wing,loop:true,dorsal:8,level};
}

export function ridesAt(t,ground,altitude=140,seed=0x5ca7ac){
  const rides=[...walkers.map(w=>walker(w,t,ground)),...flyers.map(f=>flyer(f,t))];
  const low=Math.max(0,Math.floor((-altitude-163)/SKY_SPACING));
  const high=Math.max(1,Math.ceil((-altitude+150)/SKY_SPACING));
  for(let level=low;level<=high;level++)for(const f of flyers)rides.push(bird(f,t,level,seed));
  return rides;
}

function contact(q,i,u){
  const a=q.points[i],b=q.points[i+1],d=hypot(a,b)||1;
  const [x,y]=mixPoint(a,b,u);
  const tx=(b[0]-a[0])/d,ty=(b[1]-a[1])/d;
  return {id:q.id,kind:q.kind,i,u,x,y,tx,ty,nx:ty,ny:-tx,angle:Math.atan2(ty,tx),length:d,vx:q.v,vy:q.vy,top:i===q.dorsal,cx:q.x,level:q.level};
}

export function nearestRide(rides,x,y,max=11){
  let best=null,limit=max;
  for(const q of rides){
    if(Math.abs(q.x-x)>55||Math.abs(q.y-y)>58)continue;
    for(let i=0;i<q.points.length-1;i++){
      const a=q.points[i],b=q.points[i+1],dx=b[0]-a[0],dy=b[1]-a[1];
      const u=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
      const p=contact(q,i,u),gap=Math.hypot(p.x-x,p.y-y);
      if(gap<limit){best=p;limit=gap;}
    }
  }
  return best;
}

export function rideContact(rides,mount,travel=0,climb=0){
  const q=rides.find(r=>r.id===mount.id);
  if(!q)return null;
  let i=mount.i,last=q.points.length-2;
  let dist=mount.u*hypot(q.points[i],q.points[i+1])+ (climb || travel*(q.kind==="walk"?1:(Math.sign(mount.tx)||-1)));
  while(dist<0&&(i>0||q.loop)){
    i=i>0?i-1:last;dist+=hypot(q.points[i],q.points[i+1]);
  }
  let d=hypot(q.points[i],q.points[i+1]);
  while(dist>d&&(i<last||q.loop)){
    dist-=d;i=i<last?i+1:0;d=hypot(q.points[i],q.points[i+1]);
  }
  return contact(q,i,clamp(dist/(d||1),0,1));
}

function pixOval(g,x,y,rx,ry,col){
  for(let dy=-ry;dy<=ry;dy++){
    const dx=Math.round(rx*Math.sqrt(Math.max(0,1-(dy/ry)**2)));
    rect(g,x-dx,y+dy,dx*2+1,1,col);
  }
}
function thread(g,path,cam,col){
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    line(g,a[0]-cam,a[1],b[0]-cam,b[1],col);
  }
}

function drawWalker(g,q,cam){
  const x=q.x-cam,y=q.y,dir=q.heading;
  for(const leg of q.legs){
    thread(g,leg,cam,"#524b3e");
    thread(g,leg.map(([x,y])=>[x,y+1]),cam,"#615642");
    const [kx,ky]=leg[1];rect(g,kx-cam-1,ky,2,2,"#9f8259");
  }
  pixOval(g,x-3*dir,y+1,22,10,"#53473b");
  pixOval(g,x-3*dir,y-1,20,8,"#887457");
  pixOval(g,x-6*dir,y-4,17,5,"#ac9061");
  line(g,x-22,y-1,x+13,y-1,"#685842");
  for(let i=-1;i<2;i++)line(g,x+i*7,y-7,x+i*8,y+5,"#8d7753");
  pixOval(g,x+18*dir,y-1,7,6,"#6b5942");
  rect(g,x+20*dir,y-4,2,2,"#ccb080");
  line(g,x+22*dir,y-4,x+29*dir,y-11,"#63543f");
  line(g,x+22*dir,y,x+29*dir,y-5,"#63543f");
  // Chalk-coloured leg tips carry the tiny sprite's outline without a UI arrow.
  for(const [fx,fy] of [q.legs[2][2],q.legs[5][2]])rect(g,fx-cam-1,fy-1,3,1,"#bdab7c");
}

function drawFlyer(g,q,cam){
  const x=q.x-cam,y=q.y,dir=q.heading;
  const w=Math.round(q.wing*5);
  for(const sign of [-1,1]){
    pixOval(g,x+sign*(9+w),y-6-Math.abs(w),15-Math.abs(w),3,"#9eac92");
    line(g,x+sign*3,y-4,x+sign*(20+w),y-8-Math.abs(w),"#d8dcc1");
    line(g,x+sign*4,y-1,x+sign*(18-w),y-1,"#b7c09d");
  }
  thread(g,q.points.slice(0,6),cam,"#5b5540");
  thread(g,q.points.slice(1,5).map(([x,y])=>[x,y-1]),cam,"#997b53");
  line(g,x+8,y+4,x+5,y+13,"#695941");
  line(g,x-7,y+3,x-5,y+14,"#695941");
  pixOval(g,x-dir*4,y+1,17,7,"#68533d");
  pixOval(g,x-dir*4,y-1,15,5,"#b49a5d");
  for(let i=-1;i<2;i++)line(g,x+i*7,y-4,x+i*7-1,y+5,"#7f633e");
  pixOval(g,x+15*dir,y-2,6,6,"#6b6248");
  rect(g,x+16*dir,y-5,2,2,"#e2cb8e");
  line(g,x+18*dir,y-6,x+23*dir,y-10,"#6e6049");
}

function inkWing(g,points,color){
  const lo=Math.ceil(Math.min(...points.map(p=>p[1]))),hi=Math.floor(Math.max(...points.map(p=>p[1])));
  for(let y=lo;y<=hi;y++){
    const xs=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      if((a[1]<=y&&y<b[1])||(b[1]<=y&&y<a[1]))xs.push(a[0]+(b[0]-a[0])*((y-a[1])/(b[1]-a[1])));
    }
    xs.sort((a,b)=>a-b);
    for(let j=1;j<xs.length;j+=2)rect(g,xs[j-1],y,Math.max(1,xs[j]-xs[j-1]),1,color);
  }
}
function drawBird(g,q,cam){
  const x=q.x-cam,y=q.y,dir=q.heading,w=q.wing;
  const plumage=q.level%2?"#637481":"#526272",light=q.level%2?"#a0adb0":"#929eac";
  const tipX=x-dir*(20+w*6),tipY=y+w*19-9;
  inkWing(g,[[x+2*dir,y-6],[x-dir*10,y-10],[tipX,tipY-2],[tipX-dir*13,tipY+9],
    [tipX-dir*6,tipY+11],[x-dir*14,y+3]],plumage);
  thread(g,q.points.slice(1,6),cam,"#665748");
  for(let i=2;i<=4;i++){
    const [px,py]=q.points[i];
    line(g,x+(i-3)*9,y+6,px-cam,py,"#9c7d60");
    rect(g,px-cam-2,py,4,1,"#d1a878");
  }
  for(let i=0;i<5;i++)line(g,x-18*dir,y+3+i,x-(30+i*2)*dir,y+i*2,plumage);
  pixOval(g,x-dir*3,y,23,10,plumage);pixOval(g,x-dir*5,y-5,17,5,light);
  pixOval(g,x+21*dir,y-6,9,7,"#4f5c69");
  pixOval(g,x+14*dir,y+2,11,6,"#b5aea2");
  rect(g,x+23*dir,y-8,2,2,"#f1dfb8");
  line(g,x+28*dir,y-4,x+36*dir,y-3,"#d2ad71");
  const wingX=x-dir*(16+w*9),wingY=y+8+w*24;
  const root=[x+dir*8,y-6],elbow=[x-dir*13,y-4+w*8],tip=[wingX-dir*14,wingY+7];
  inkWing(g,[root,[x-dir*3,y-9],elbow,[wingX-dir*8,wingY-3],tip,[wingX-dir*7,wingY+11],
    [wingX+dir*2,wingY+8],[x-dir*9,y+7]],plumage);
  inkWing(g,[[root[0]-dir,y-5],[x-dir*4,y-8],[elbow[0],elbow[1]+1],[wingX-dir*4,wingY+1],
    [x-dir*9,y+5]],light);
  for(let i=0;i<5;i++){
    const k=(i+.45)/5,a=mixPoint(elbow,[wingX-dir*8,wingY-3],k);
    const b=mixPoint([x-dir*9,y+7],tip,k);
    line(g,a[0],a[1]+1,b[0],b[1],"#4b5867");
  }
}

export function drawCollemboloRides(g,rides,cam,hint,mounted){
  for(const q of rides){
    if(q.x-cam< -42||q.x-cam>362)continue;
    if(q.kind==="bird")drawBird(g,q,cam);
    else if(q.kind==="fly")drawFlyer(g,q,cam);
    else drawWalker(g,q,cam);
  }
  if(hint&&!mounted){
    const x=hint.x-cam,y=hint.y;
    if(x>=0&&x<=320){rect(g,x-1,y,3,1,"#f4db9b");disk(g,x,y-1,1,"#e4be75");}
  }
}
