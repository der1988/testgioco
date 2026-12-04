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
  const points=[[x+17,y+5],[x+12+sway,y+13],[x+4+sway,y+17],[x-5+sway,y+17],[x-12+sway,y+13],[x-18,y+6]];
  return {id:q.id,kind:"fly",x,y,v,vy,heading:v<0?-1:1,points,wing:Math.sin(t*34+q.phase)};
}

export function ridesAt(t,ground){
  return [...walkers.map(w=>walker(w,t,ground)),...flyers.map(f=>flyer(f,t))];
}

function contact(q,i,u){
  const a=q.points[i],b=q.points[i+1],d=hypot(a,b)||1;
  const [x,y]=mixPoint(a,b,u);
  const tx=(b[0]-a[0])/d,ty=(b[1]-a[1])/d;
  return {id:q.id,kind:q.kind,i,u,x,y,tx,ty,nx:ty,ny:-tx,angle:Math.atan2(ty,tx),length:d,vx:q.v,vy:q.vy};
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

export function rideContact(rides,mount,travel=0){
  const q=rides.find(r=>r.id===mount.id);
  if(!q)return null;
  let i=mount.i;
  let dist=mount.u*hypot(q.points[i],q.points[i+1])+travel*(q.kind==="fly"?-1:1);
  while(dist<0&&i>0){
    i--;dist+=hypot(q.points[i],q.points[i+1]);
  }
  let d=hypot(q.points[i],q.points[i+1]);
  while(dist>d&&i<q.points.length-2){
    dist-=d;i++;d=hypot(q.points[i],q.points[i+1]);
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
  thread(g,q.points,cam,"#5b5540");
  thread(g,q.points.slice(1,-1).map(([x,y])=>[x,y-1]),cam,"#997b53");
  line(g,x+8,y+4,x+5,y+13,"#695941");
  line(g,x-7,y+3,x-5,y+14,"#695941");
  pixOval(g,x-dir*4,y+1,17,7,"#68533d");
  pixOval(g,x-dir*4,y-1,15,5,"#b49a5d");
  for(let i=-1;i<2;i++)line(g,x+i*7,y-4,x+i*7-1,y+5,"#7f633e");
  pixOval(g,x+15*dir,y-2,6,6,"#6b6248");
  rect(g,x+16*dir,y-5,2,2,"#e2cb8e");
  line(g,x+18*dir,y-6,x+23*dir,y-10,"#6e6049");
}

export function drawCollemboloRides(g,rides,cam,hint,mounted){
  for(const q of rides){
    if(q.x-cam< -42||q.x-cam>362)continue;
    if(q.kind==="fly")drawFlyer(g,q,cam);
    else drawWalker(g,q,cam);
  }
  if(hint&&!mounted){
    const x=hint.x-cam,y=hint.y;
    if(x>=0&&x<=320){rect(g,x-1,y,3,1,"#f4db9b");disk(g,x,y-1,1,"#e4be75");}
  }
}
