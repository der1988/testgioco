import { disk, line, rect } from "./art.js";

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const shape = y => 182 + Math.sin(y * .037) * 18;
const tide = (x, y) => clamp((x - shape(y)) / 54, 0, 1);
const weeds = [[109,55],[141,104],[226,49],[258,131],[284,93],[233,148],[294,59]];
const initial = () => ({
  x:81,y:83,vx:0,vy:0,angle:0,stride:0,t:0,held:false,
  wet:0,current:0,camouflaged:false,near:-1,load:[],
  swimmer:{x:265,y:59,vx:-12,vy:0,angle:Math.PI},
  pieces:[
    {type:"alga",x:93,y:83,salt:0}, {type:"pietra",x:111,y:69,salt:1},
    {type:"alga",x:131,y:96,salt:2}, {type:"alga",x:148,y:114,salt:3},
    {type:"pietra",x:163,y:60,salt:4}, {type:"pietra",x:198,y:125,salt:5},
    {type:"alga",x:219,y:62,salt:6}, {type:"alga",x:255,y:125,salt:7},
    {type:"pietra",x:277,y:98,salt:8},
  ],
});

function updateFish(s, dt) {
  const f=s.swimmer,d=Math.hypot(s.x-f.x,s.y-f.y);
  const flee=!s.camouflaged&&d<44;
  const targetX=flee?f.x+(f.x-s.x)*4:246+55*Math.cos(s.t*.56);
  const targetY=flee?f.y+(f.y-s.y)*4:87+42*Math.sin(s.t*.87);
  const x=targetX-f.x,y=targetY-f.y,h=Math.max(9,Math.hypot(x,y));
  const k=1-Math.exp(-4.3*dt),speed=flee?55:23;
  f.vx+=(x/h*speed-f.vx)*k;f.vy+=(y/h*speed-f.vy)*k;
  f.x=clamp(f.x+f.vx*dt,224,303);f.y=clamp(f.y+f.vy*dt,22,157);
  f.angle=Math.atan2(f.vy,f.vx);
}

export function createGranchioDecoratore() {
  const state=initial(),s=state;
  return {state,step(dt,{x=0,y=0,action=false}={}){
    dt=clamp(dt,0,.05);
    s.t+=dt;
    const wet=s.wet=tide(s.x,s.y);
    s.current=Math.sin(s.t*.79)*21;
    const algae=s.load.filter(i=>s.pieces[i].type==="alga").length;
    const stones=s.load.length-algae;
    const mag=Math.hypot(x,y), speed=50-algae*(3+6*wet)-stones*(5-3*wet);
    const scale=mag>.03?Math.min(1,mag)/mag:0;
    const mixed=1-Math.exp(-15*dt);
    s.vx+=(x*scale*speed-s.vx)*mixed;
    s.vy+=(y*scale*speed + s.current*wet*(1+algae*.26)/(1+stones*.88) - s.vy)*mixed;
    if(mag>.09){
      // A sidestepping crab faces a little ahead of its direction of travel.
      const turn=Math.atan2(y,x)-Math.PI/2-s.angle;
      s.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-8*dt));
    }
    s.x=clamp(s.x+s.vx*dt,17,303);s.y=clamp(s.y+s.vy*dt,16,164);
    s.stride+=mag>.03?Math.hypot(s.vx,s.vy)*dt*.42:0;
    s.camouflaged=algae>0&&mag<.18&&weeds.some(([x,y])=>Math.hypot(s.x-x,s.y-y)<14+algae*6);
    let distance=13;s.near=-1;
    for(const [i,p] of s.pieces.entries()){
      if(s.load.includes(i))continue;
      const d=Math.hypot(s.x-p.x,s.y-p.y);
      if(d<distance){s.near=i;distance=d;}
    }
    if(action&&!s.held){
      if(s.near>=0&&s.load.length<3)s.load.push(s.near);
      else if(s.load.length){
        const p=s.pieces[s.load.pop()],a=s.angle+Math.PI;
        p.x=clamp(s.x+Math.cos(a)*15,9,311);p.y=clamp(s.y+Math.sin(a)*15,10,170);
      }
    }
    s.held=action;
    updateFish(s,dt);
  }, draw:(g,t)=>draw(g,t,s)};
}

function around(s,u,v){const c=Math.cos(s.angle),q=Math.sin(s.angle);
  return [s.x+u*c-v*q,s.y+u*q+v*c];}
function piece(g,p,x,y,attached=false,t=0){
  if(p.type==="pietra"){
    const r=attached?2:3;
    disk(g,x+1,y+1,r,"#6b624f");disk(g,x,y,r,"#93938a");
    line(g,x-1,y-1,x+1,y-1,"#b8b39d");
  } else {
    const n=p.salt%2?1:-1,w=Math.sin(t*1.35+p.salt)*1.5;
    for(const z of [-1,0,1]){
      const hx=x+z*2+w,hy=y-4-Math.abs(z);
      line(g,x,y,hx,hy,"#405f47");
      line(g,hx,hy,hx+n,hy-2,z?"#638653":"#8e9b64");
    }
  }
}

function fish(g,s,t){
  const f=s.swimmer;
  const at=(u,v)=>around(f,u,v);
  disk(g,...at(0,0),3,"#45645d");
  disk(g,...at(2,-1),2,"#a3af8b");
  line(g,...at(-2,0),...at(-6,Math.sin(t*17)*2),"#829d7b");
  rect(g,...at(3,-1),1,1,"#314e49");
}
function crab(g,s,t){
  const main=s.camouflaged?"#75815a":"#ad765c", edge="#473c39";
  const tint=s.camouflaged?"#84956a":"#c88a6b";
  for(const sign of [-1,1])for(let i=0;i<4;i++){
    const u=3-i*2.35,v=Math.sin(s.stride+i*Math.PI+(sign<0?Math.PI:0));
    const joint=around(s,u-1.6,sign*6.6),foot=around(s,u-3+v*1.5,sign*(8.8+i%2));
    line(g,...around(s,u,sign*3.1),...joint,edge);line(g,...joint,...foot,main);
  }
  for(const sign of [-1,1]){
    const elbow=around(s,7,sign*6);
    line(g,...around(s,3,sign*3),...elbow,main);
    disk(g,...elbow,2,tint);
    line(g,...elbow,...around(s,10,sign*5.4),edge);
    line(g,...elbow,...around(s,9.5,sign*7.7),tint);
  }
  disk(g,s.x,s.y,6,edge);
  disk(g,s.x,s.y-1,5,main);
  line(g,...around(s,-2,-2.1),...around(s,2.7,-2.1),tint);
  for(const sign of [-1,1]){
    line(g,...around(s,3,sign*2),...around(s,5,sign*2.8),edge);
    rect(g,...around(s,5,sign*2.8),1,1,"#e2cb9b");
  }
  for(const [n,i] of s.load.entries()){
    const [x,y]=around(s,-2.8+(n===2?-2:1),n===0?-2.4:n===1?2.4:0);
    piece(g,s.pieces[i],x,y,true,t);
  }
}
function draw(g,t=0,s){
  rect(g,0,0,320,180,"#536353");rect(g,6,6,308,168,"#a3916b");
  for(let y=6;y<174;y++){
    const b=shape(y)+Math.sin(y*.19+t*1.1)*2;
    rect(g,b-3,y,314-b+3,1,"#b2aa81");
    rect(g,b,y,314-b,1,"#698d82");
    rect(g,b+18,y,296-b,1,"#577e76");
  }
  for(let j=0;j<133;j++){
    const x=9+j*147%293,y=9+(j*j*17+j*73)%159,water=x>shape(y);
    if(water){
      if(j%3===0)rect(g,clamp(x+Math.sin(t+j*.6)*4,8,303),y,3+j%7,1,j%2?"#70938a":"#648c83");
    } else rect(g,x,y,j%4+1,1,j%2?"#aa9b76":"#938462");
  }
  for(const [x,y,r] of [[35,48,13],[71,136,18],[166,40,11],[24,99,10],[212,157,8],[295,151,12],[274,23,10]]){
    disk(g,x+1,y+2,r,"#657363");disk(g,x,y,r-1,"#80897a");
    line(g,x-r*.4,y-r*.56,x+r*.41,y-r*.52,"#a3a696");
  }
  fish(g,s,t);
  for(const [i,[x,y]] of weeds.entries())for(let j=-2;j<=2;j++){
    const a=6+((i*7+j*j*2)%9),w=Math.sin(t*1.2+i+j*.8)*2;
    line(g,x+j,y,x+j*2+w,y-a,"#4f7055");
    line(g,x+j*2+w,y-a,x+j*2+w+(j%2?2:-2),y-a-3,"#829867");
  }
  for(const [i,p] of s.pieces.entries())if(!s.load.includes(i)){
    if(i===s.near){
      const y=p.y+3+Math.sin(t*4)*.7;
      rect(g,p.x-7,y,3,1,"#ded2a6");rect(g,p.x+4,y,3,1,"#ded2a6");
    }
    piece(g,p,p.x,p.y,false,t);
  }
  crab(g,s,t);
  rect(g,5,5,310,1,"#819780");rect(g,5,173,310,1,"#819780");
}
export function drawGranchioDecoratorePreview(g,t=0){
  const s=initial();s.x=169+Math.sin(t*.7)*8;s.y=86;s.angle=-.21;
  s.stride=t*6;s.load=[0,1,2];draw(g,t,s);
}
