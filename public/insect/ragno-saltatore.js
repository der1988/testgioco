import { disk, line, rect } from "./art.js";

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const W=280,D=150;
const steps=[
  {x:23,y:84,w:67,d:33,h:6,light:"#ba9470",dark:"#766150",edge:"#d0ab81"},
  {x:119,y:81,w:49,d:38,h:17,light:"#a5977c",dark:"#665f4e",edge:"#c1b093"},
  {x:191,y:55,w:52,d:39,h:26,light:"#89917b",dark:"#585e52",edge:"#a6aa90"},
  {x:113,y:27,w:49,d:26,h:10,light:"#b2a288",dark:"#746b57",edge:"#c5b495"},
  {x:207,y:104,w:50,d:29,h:9,light:"#ac8a68",dark:"#765c4d",edge:"#c49f77"},
];
const floor={x:0,y:0,w:W,d:D,h:0};
const elevation=(x,y)=>steps.find(p=>x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.d)??floor;
const initial=()=>({x:57,y:102,z:6,angle:0,aimX:1,aimY:0,lastX:1,lastY:0,
  aimed:false,vx:0,vy:0,vz:0,grounded:true,charge:0,peak:0,held:false,
  stride:0,anchor:null,dust:0,look:0,depthLook:0,surface:0});

export function createRagnoSaltatore(){
  const state=initial(),s=state;
  function tick(dt,input){
    const {x=0,y=0,aim,action=false,pressure}=input;
    const trigger=clamp(pressure??Number(action),0,1), held=trigger>.12;
    const mag=Math.hypot(x,y), dx=mag>.11?x/Math.max(1,mag):0,dy=mag>.11?y/Math.max(1,mag):0;
    const look=Math.hypot(aim?.x??0,aim?.y??0);
    if(look>.21){s.aimX=aim.x/look;s.aimY=aim.y/look;s.aimed=true;}
    if(mag>.11){s.lastX=x/mag;s.lastY=y/mag;}
    if(!s.aimed){s.aimX=s.lastX;s.aimY=s.lastY;}
    if(s.grounded&&held){
      // Low trigger pressure leaves some speed and prepares a short jump.
      s.charge+=(trigger-s.charge)*(1-Math.exp(-4.9*dt));
      s.peak=Math.max(s.peak,s.charge);
    }
    const turn=Math.atan2(
      Math.sin(Math.atan2(s.aimY,s.aimX)-s.angle),
      Math.cos(Math.atan2(s.aimY,s.aimX)-s.angle)
    );
    s.angle+=turn*(1-Math.exp(-12*dt));
    if(s.grounded && s.held && !held){
      if(s.peak>.095){
        const strength=s.peak;
        s.anchor={x:s.x,y:s.y,z:s.z};
        s.vx=s.aimX*(29+81*strength);
        s.vy=s.aimY*(29+81*strength);
        s.vz=55+59*strength;
        s.grounded=false;s.surface=-1;
      }
      s.peak=0;s.charge=0;
    }
    // A held input while airborne never pulls into another jump until grounded
    // and charged. Leaving a ledge without charge simply falls.
    s.held=held;
    const beforeZ=s.z;
    if(s.grounded){
      const speed=45*(1-Math.min(.86,trigger*.65+s.charge*.31));
      const f=1-Math.exp(-16*dt);
      s.vx+=(dx*speed-s.vx)*f;s.vy+=(dy*speed-s.vy)*f;
      const X=clamp(s.x+s.vx*dt,8,W-8),Y=clamp(s.y+s.vy*dt,11,D-8);
      const next=elevation(X,Y);
      if(next.h<=s.z+.5){s.x=X;s.y=Y;}
      else if(elevation(X,s.y).h<=s.z+.5)s.x=X;
      else if(elevation(s.x,Y).h<=s.z+.5)s.y=Y;
      else {s.vx=0;s.vy=0;}
      const support=elevation(s.x,s.y);
      if(s.z>support.h+.55){
        s.grounded=false;s.vz=0;s.anchor={x:s.x,y:s.y,z:s.z};
        s.surface=-1;s.charge=0;s.peak=0;
      } else {
        s.z=support.h;s.surface=steps.indexOf(support);
        s.stride+=Math.hypot(s.vx,s.vy)*dt*.42;
      }
    } else {
      const f=1-Math.exp(-2*dt);
      s.vx+=dx*f*8;s.vy+=dy*f*8; // No replacement of momentum by steering.
      let X=clamp(s.x+s.vx*dt,8,W-8),Y=clamp(s.y+s.vy*dt,11,D-8);
      s.vz-=191*dt;
      s.z+=s.vz*dt;
      const support=elevation(X,Y);
      if(s.vz<0&&s.z<=support.h&&beforeZ>=support.h){
        s.z=support.h;s.vz=s.vx=s.vy=0;s.grounded=true;s.dust=.37;
        s.surface=steps.indexOf(support);s.peak=s.charge=0;
      } else if(support.h>s.z&&support.h>beforeZ&&support!==floor){
        // Solid ledge faces stop a low leap instead of teleporting to the top.
        if(elevation(X,s.y).h>s.z){X=s.x;s.vx=0;}
        if(elevation(s.x,Y).h>s.z){Y=s.y;s.vy=0;}
        if(elevation(X,Y).h>s.z){X=s.x;Y=s.y;s.vx=s.vy=0;}
      }
      s.x=X;s.y=Y;
    }
    if(s.dust>0){s.dust-=dt;if(s.dust<=0)s.anchor=null;}
    s.look+=(clamp((s.x-140)*.07+s.aimX*6,-15,15)-s.look)*(1-Math.exp(-4.2*dt));
    s.depthLook+=(s.aimY*3-s.depthLook)*(1-Math.exp(-4.2*dt));
  }
  return {state,step(dt,input={}){
    let rest=clamp(dt,0,.08);
    while(rest>1e-8){const slice=Math.min(rest,1/120);rest-=slice;tick(slice,input);}
  },draw:(ctx,t)=>paint(ctx,state,t)};
}

const view=(s,x,y,z=0)=>{
  const k=.58+y/350;
  return {x:160+(x-140)*k-s.look*(.36+y/175),
    y:38+y*.79-z*k-s.depthLook*(.4+y/186),k};
};
function stroke(g,a,b,c){line(g,a.x,a.y,b.x,b.y,c);}
function stamp(g,p,w,h,c){rect(g,p.x,p.y,w,h,c);}
function poly(g,points,color){
  const lo=Math.max(0,Math.ceil(Math.min(...points.map(p=>p.y))));
  const hi=Math.min(179,Math.floor(Math.max(...points.map(p=>p.y))));
  for(let y=lo;y<=hi;y++){
    const hits=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      if((a.y<=y&&b.y>y)||(b.y<=y&&a.y>y))hits.push(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y));
    }
    hits.sort((a,b)=>a-b);
    for(let i=1;i<hits.length;i+=2){
      const x=Math.max(0,Math.round(hits[i-1])),end=Math.min(319,Math.round(hits[i]));
      if(end>=x)rect(g,x,y,end-x+1,1,color);
    }
  }
}
function ledge(g,s,p){
  const Q=(u,v,h)=>view(s,p.x+p.w*u,p.y+p.d*v,h);
  const a=Q(0,0,p.h),b=Q(1,0,p.h),c=Q(1,1,p.h),d=Q(0,1,p.h);
  const C=Q(1,1,0),D=Q(0,1,0);
  poly(g,[d,c,C,D],p.dark);
  const e=Q(0,0,0),f=Q(1,0,0);
  if(p.x<140)poly(g,[b,c,C,f],p.dark);
  if(p.x+p.w>141)poly(g,[a,d,D,e],p.dark);
  poly(g,[a,b,c,d],p.light);
  stroke(g,d,c,p.edge);stroke(g,d,a,p.edge);
  for(let i=1;i<25;i++){
    const q=Q((i*41%91+4)/100,(i*53%85+5)/100,p.h+.1);
    stamp(g,q,1+i%3,1,i%3?p.edge:p.dark);
  }
  for(let i=1;i<5;i++){
    const u=i*.17,j=Q(u,1,p.h*.35),k=Q(u+.12,1,p.h*.41);
    stroke(g,j,k,"#81745e");
  }
}
function reed(g,s,x,y,h,t){
  const root=view(s,x,y), phase=Math.sin(t*.85+x*.08)*3;
  for(let i=-1;i<=1;i++){
    const kink=view(s,x+i*4+phase,y,h*.52),top=view(s,x+i*7+phase*1.6,y,h-i*i*3);
    stroke(g,root,kink,"#677655");stroke(g,kink,top,"#7e8964");
    if(i===0)stamp(g,top,2,3,"#a0a076");
  }
}
function spider(g,s,t){
  const c=Math.cos(s.angle),si=Math.sin(s.angle);
  const P=(u,v,dz=0)=>view(s,s.x+c*u-si*v,s.y+si*u+c*v,s.z+dz);
  const shadow=view(s,s.x,s.y,elevation(s.x,s.y).h+.25);
  for(let j=0;j<3;j++)rect(g,shadow.x-5+j,shadow.y-1+j,10-j*2,1,"#766956");
  if(s.anchor&&!s.grounded){
    const a=view(s,s.anchor.x,s.anchor.y,s.anchor.z+.8), b=P(-4,0,2);
    stroke(g,a,b,"#c6ba98");
  }
  const flex=s.grounded?s.charge:0;
  for(const sign of [-1,1])for(let i=0;i<4;i++){
    const u=3-i*2.25, gait=s.grounded?Math.sin(s.stride+i*Math.PI+(sign>0?Math.PI:0)):0;
    const root=P(u,sign*1.4,3);
    const knee=P(u+(1.5-i)*.8,sign*(5.2-flex*2),3.2);
    const foot=P(u+(1.5-i)*2.5+gait*1.55,sign*((s.grounded?9:7)-flex*3),s.grounded?Math.max(0,gait)*1.3:2);
    stroke(g,root,knee,"#3d3b31");stroke(g,knee,foot,i%2?"#665e49":"#534737");
    stamp(g,knee,1,1,"#a18c67");
  }
  const tail=P(-3.25,0,3.8-flex),head=P(2.4,0,3.9-flex*.8);
  const k=head.k;
  disk(g,tail.x,tail.y,Math.max(2,Math.round(4.5*k)),"#493c32");
  disk(g,tail.x-1,tail.y-1,Math.max(1,Math.round(2.4*k)),"#8d6c50");
  disk(g,head.x,head.y,Math.max(2,Math.round(3.9*k)),"#514332");
  if(Math.abs(s.aimX)>.3 || s.aimY>=0){
    for(const v of [-1.6,1.6])stamp(g,P(4.5,v,4.7-flex),1,1,"#e0c599");
  }
  if(s.dust>0)for(let i=0;i<6;i++){
    const a=i*2.391, r=(1-s.dust/.37)*13;
    stamp(g,view(s,s.x+Math.cos(a)*r,s.y+Math.sin(a)*r,s.z+.5),i%2+1,1,"#c9b387");
  }
}
function paint(g,s,t=0){
  rect(g,0,0,320,180,"#514b3d");rect(g,5,5,310,170,"#9f9b7c");
  const Project=(x,y,z)=>view(s,x,y,z);
  for(let i=0;i<7;i++){
    const x=18+i*47-(s.look*.2), y=17+(i*19%16);
    disk(g,x,y,10+i%6,"#a7a181");
  }
  poly(g,[Project(-20,0,1),Project(297,0,1),Project(303,166,0),Project(-24,166,0)],"#b19973");
  // The seams physically converge toward the far edge. None tracks the aim.
  for(let y=13;y<155;y+=18){
    const a=Project(-10,y),b=Project(293,y);
    stroke(g,a,b,y%3?"#a8906b":"#b9a17c");
  }
  for(let x=14;x<290;x+=34)stroke(g,Project(x,3),Project(x,155),"#a9936e");
  for(let i=0;i<148;i++){
    const x=4+i*59%272,y=4+(i*41+i*i*13)%143,p=Project(x,y);
    stamp(g,p,1+i%4,1,i%4?"#a38c69":"#c4ac87");
  }
  const queue=[];
  for(const [x,y,h] of [[24,44,13],[78,26,17],[168,21,17],[261,48,18],[254,138,20],[14,136,18],[287,145,22],[96,137,15],[174,129,12]])
    queue.push([y,()=>reed(g,s,x,y,h,t)]);
  for(const p of steps)queue.push([p.y+p.d,()=>ledge(g,s,p)]);
  const land=elevation(s.x,s.y);
  queue.push([Math.max(s.y+.1,land!==floor?land.y+land.d+.1:0),()=>spider(g,s,t)]);
  queue.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
  rect(g,5,5,310,1,"#888772");rect(g,5,174,310,1,"#77735e");
  for(let i=0;i<4;i++){
    const x=i%2?309:7,y=i>1?169:7;
    rect(g,x,y,4,3,"#665f4d");rect(g,x+1,y+1,2,1,"#a39779");
  }
}
export function drawRagnoSaltatorePreview(g,t=0){
  const s=initial();
  s.x=105+Math.sin(t*1.5)*7;s.y=107;s.z=27+Math.sin(t*2.1)*9;s.grounded=false;
  s.anchor={x:66,y:102,z:6};s.look=3;
  paint(g,s,t);
}
