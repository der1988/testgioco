import {defaultSquad,checkSquad,soldierFor} from "./squad.js?v=3";
export const width=1088,height=594, riverHalf=27;
const scale=1.6;
const point=(x,y)=>({x:Math.round(x*scale),y:Math.round(y*scale)});
export const entry=point(56,267), beacon=point(540,69), exit=point(574,271);
export const bridges=[{y:160,h:46},{y:397,h:54},{y:524,h:37}];
export const river=y=>Math.round(scale*(288+23*Math.sin(y/scale*.025)+12*Math.cos(y/scale*.014)));
export const cabins=[
  ...[[391,55,58,32],[490,142,57,35],[152,177,51,34],[452,252,45,28],[342,310,36,23],[72,79,41,26]]
    .map(([x,y,w,h])=>({...point(x,y),w:Math.round(w*scale),h:Math.round(h*scale)})),
];
export const rocks=[{x:171,y:52,s:23},{x:226,y:67,s:12},{x:632,y:347,s:28},{x:651,y:364,s:14},
  {x:263,y:511,s:19},{x:817,y:521,s:23},{x:1000,y:132,s:22},{x:1010,y:150,s:11},{x:704,y:79,s:23}];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}
const random=rng(71);
export const trees=[];
while(trees.length<172){
  const x=13+random()*(width-26),y=18+random()*(height-32);
  if((x>56&&x<width-75&&y>65&&y<height-88&&random()>.43) ||
    Math.abs(x-river(y))<riverHalf+21 || cabins.some(b=>x>b.x-28&&x<b.x+b.w+27&&y>b.y-27&&y<b.y+b.h+21) ||
    rocks.some(p=>dist(p,{x,y})<p.s+8)||[entry,beacon,exit].some(p=>dist(p,{x,y})<51)) continue;
  trees.push({x:Math.floor(x),y:Math.floor(y),s:11+Math.floor(random()*13),v:Math.floor(random()*3)});
}
export const inWater=(x,y)=>Math.abs(x-river(y))<riverHalf && !bridges.some(b=>Math.abs(y-b.y)<b.h*.5);
function wall(x,y,r){
  return x<r||x>width-r||y<r||y>height-r ||
    cabins.some(o=>x+r>o.x&&x-r<o.x+o.w&&y+r>o.y&&y-r<o.y+o.h);
}
function move(a,x,y,dt){
  const dx=x*dt,dy=y*dt;
  if(!wall(a.x+dx,a.y,4))a.x+=dx;
  if(!wall(a.x,a.y+dy,4))a.y+=dy;
}
function clearShot(a,b) {
  for(let i=1;i<9;i++)if(wall(a.x+(b.x-a.x)*i/9,a.y+(b.y-a.y)*i/9,0))return false;
  return true;
}
const corners=cabins.flatMap(o=>[
  {x:o.x-7,y:o.y-7},{x:o.x+o.w+7,y:o.y-7},
  {x:o.x-7,y:o.y+o.h+7},{x:o.x+o.w+7,y:o.y+o.h+7},
]);
function openPath(a,b){
  const count=Math.ceil(dist(a,b)/3);
  for(let i=1;i<=count;i++)if(wall(a.x+(b.x-a.x)*i/count,a.y+(b.y-a.y)*i/count,4))return false;
  return true;
}
function nextWaypoint(a,b){
  if(openPath(a,b))return b;
  const nodes=[a,b,...corners],cost=nodes.map((_,i)=>i===0?0:Infinity),first=nodes.map(()=>null),visited=new Set();
  for(let j=0;j<nodes.length;j++){
    const i=cost.reduce((best,c,k)=>!visited.has(k)&&c<(cost[best]??Infinity)?k:best,-1);
    if(i<0)break;
    if(i===1)return first[i]??b;
    visited.add(i);
    for(let k=1;k<nodes.length;k++){
      if(visited.has(k))continue;
      const n=cost[i]+dist(nodes[i],nodes[k]);
      if(n<cost[k]&&openPath(nodes[i],nodes[k])){cost[k]=n;first[k]=first[i]??nodes[k];}
    }
  }
  return b;
}
export function createMission(ids=defaultSquad){
  const squad=(checkSquad(ids)?ids:defaultSquad).map((id,i)=>({
    x:entry.x-(i?15:0),y:entry.y+(i?(i===1?-10:11):0),health:5,a:0,walk:0,flash:0,cool:i*.09,kit:soldierFor(id)
  }));
  return {
    squadMembers:squad,player:squad[0],allies:squad.slice(1),
    bots:[[124,225],[220,244],[247,123],[355,117],[431,115],[547,102],[579,180],[565,230],[309,304],[436,295],[634,78]].map(([x,y],i)=>{
      const p=point(x,y);return {...p,ox:p.x,oy:p.y,a:i-.25,walk:i,i,health:2,cool:.6+i*.14,flash:0};
    }),
    time:0,squad:true,radio:false,result:null,shots:[],fx:[],aim:0,events:[],
  };
}
const arcadeBolts={
  burst:{speed:285},blast:{speed:164,blast:20},precision:{speed:495},pulse:{speed:256}
};
function shoot(m,a,angle,enemy){
  const kit=a.kit,model=enemy?{speed:146}:arcadeBolts[kit.mode],speed=model.speed;
  const c=Math.cos(angle),s=Math.sin(angle);
  const x=a.x+8*c,y=a.y+8*s,range=enemy?148:kit.range;
  m.shots.push({x,y,dx:speed*c,dy:speed*s,ttl:range/speed,team:enemy?1:0,
    power:enemy?1:kit.power,blast:model.blast??0,color:enemy?"#ff8e52":kit.color});
  m.fx.push({x,y,t:.08,n:angle,kind:enemy?"red":"flash"});
}
function damage(m,p,power){
  p.health=Math.max(0,p.health-power);p.flash=.12;
}
function burst(m,shot){
  const r=shot.blast;
  m.fx.push({x:shot.x,y:shot.y,t:.36,kind:"burst",r});
  for(const bot of m.bots)if(bot.health>0&&dist(shot,bot)<r&&clearShot(shot,bot))damage(m,bot,shot.power);
}
export function update(m,input,dt){
  m.events.length=0;
  if(m.result)return;
  m.time+=dt;
  if(input.swap && m.squadMembers.includes(m.player)){
    const index=m.squadMembers.indexOf(m.player);
    m.player=m.squadMembers[(index+1)%m.squadMembers.length];
    m.allies=m.squadMembers.filter(a=>a!==m.player);
    for(const a of m.squadMembers){a.route=null;a.routeUntil=0;}
    m.events.push("swap");
  }
  const p=m.player;
  if(input.group){m.squad=!m.squad;m.events.push(m.squad?"join":"split");}
  if(Math.hypot(input.ax,input.ay)>.12)m.aim=Math.atan2(input.ay,input.ax);
  p.a=m.aim; p.cool=Math.max(0,p.cool-dt);p.flash=Math.max(0,p.flash-dt);
  const mag=Math.hypot(input.x,input.y);
  if(mag>.04){
    const speed=inWater(p.x,p.y)?p.kit.speed*.48:p.kit.speed,d=speed/Math.max(1,mag);
    move(p,input.x*d,input.y*d,dt);p.walk+=dt*(inWater(p.x,p.y)?8:14);
    if(inWater(p.x,p.y)&&Math.floor(p.walk)!==Math.floor(p.walk-dt*8))m.fx.push({x:p.x,y:p.y,t:.38,kind:"ripple"});
  }
  if(input.fire && !p.cool){shoot(m,p,m.aim,0);p.cool=p.kit.cadence;m.events.push(p.kit.mode);}
  for(const [i,a] of m.allies.entries()){
    if(m.squad){
      const offset=(i===0?-.63:.63),tx=p.x-18*Math.cos(p.a+offset),ty=p.y-18*Math.sin(p.a+offset);
      const target=wall(tx,ty,5)?p:{x:tx,y:ty};
      if(!a.route||m.time>a.routeUntil||dist(a,a.route)<4){
        a.route=nextWaypoint(a,target);a.routeUntil=m.time+.18;
      }
      const dx=a.route.x-a.x,dy=a.route.y-a.y,d=Math.hypot(dx,dy);
      if(d>2){const speed=Math.min(100,d*5.5);move(a,dx/d*speed,dy/d*speed,dt);a.walk+=dt*12;}
    }
    const target=m.bots.filter(b=>b.health>0&&dist(a,b)<a.kit.range*.75&&clearShot(a,b)).sort((l,r)=>dist(a,l)-dist(a,r))[0];
    a.a=target?Math.atan2(target.y-a.y,target.x-a.x):m.aim;
    a.cool-=dt;
    if(target&&a.cool<=0){a.cool=Math.max(.4,a.kit.cadence*1.35)+i*.06;shoot(m,a,a.a,0);}
  }
  for(const b of m.bots){
    if(b.health<=0)continue;
    b.flash=Math.max(0,b.flash-dt);b.cool-=dt;
    const d=dist(b,p);
    if(d<112&&clearShot(b,p)){
      b.a=Math.atan2(p.y-b.y,p.x-b.x);
      if(d>51){move(b,Math.cos(b.a)*24,Math.sin(b.a)*24,dt);b.walk+=dt*9;}
      if(b.cool<=0&&d<93){b.cool=1.38+b.i%3*.19;shoot(m,b,b.a,1);}
    }else{
      const tx=b.ox+Math.cos(m.time*.57+b.i)*13,ty=b.oy+Math.sin(m.time*.63+b.i)*10;
      b.a=Math.atan2(ty-b.y,tx-b.x);move(b,(tx-b.x)*2.1,(ty-b.y)*2.1,dt);b.walk+=dt*6;
    }
  }
  for(const s of m.shots){
    s.x+=s.dx*dt;s.y+=s.dy*dt;s.ttl-=dt;
    if(s.ttl<=0||wall(s.x,s.y,0)){
      if(s.blast){s.x-=s.dx*dt;s.y-=s.dy*dt;burst(m,s);}
      s.ttl=0;continue;
    }
    const victim=s.team?(dist(s,p)<6?p:null):m.bots.find(b=>b.health>0&&dist(s,b)<7);
    if(!victim)continue;
    s.ttl=0;
    if(s.team&&p.flash>0)continue;
    if(s.blast){burst(m,s);continue;}
    damage(m,victim,s.power??1);if(s.team)victim.flash=.85;
    m.fx.push({x:s.x,y:s.y,t:.38,kind:"spark",n:Math.atan2(s.dy,s.dx)});
    if(s.team)m.events.push("hit");
  }
  m.shots=m.shots.filter(s=>s.ttl>0);
  for(const f of m.fx)f.t-=dt;
  m.fx=m.fx.filter(f=>f.t>0);
  if(!m.radio&&dist(p,beacon)<13){m.radio=true;m.events.push("radio");}
  if(p.health<=0){m.result="lost";m.events.push("lost");}
  else if(m.radio&&dist(p,exit)<16&&m.allies.every(a=>dist(a,exit)<35)){
    m.result="won";m.events.push("won");
  }
}
