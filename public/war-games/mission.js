export const width=640,height=344;
export const entry={x:56,y:267}, beacon={x:540,y:69}, exit={x:574,y:271};
export const bridges=[{y:100,h:30},{y:248,h:36}];
export const river=y=>288+Math.round(23*Math.sin(y*.025)+12*Math.cos(y*.014));
export const cabins=[{x:391,y:55,w:58,h:32},{x:490,y:142,w:57,h:35},{x:152,y:177,w:51,h:34},{x:452,y:252,w:45,h:28}];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}
const random=rng(71);
export const trees=[];
while(trees.length<116){
  const x=9+random()*622,y=9+random()*326;
  if((x>32&&x<606&&y>40&&y<292&&random()>.29) ||
    Math.abs(x-river(y))<25 || cabins.some(b=>x>b.x-18&&x<b.x+b.w+18&&y>b.y-15&&y<b.y+b.h+16) ||
    [entry,beacon,exit].some(p=>dist(p,{x,y})<36)) continue;
  trees.push({x:Math.floor(x),y:Math.floor(y),s:7+Math.floor(random()*8),v:Math.floor(random()*3)});
}
export const inWater=(x,y)=>Math.abs(x-river(y))<18 && !bridges.some(b=>Math.abs(y-b.y)<b.h*.5);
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
export function createMission(){
  return {
    player:{...entry,health:5,a:0,walk:0,flash:0,cool:0},
    allies:[{x:40,y:258,a:0,walk:0,cool:0},{x:40,y:276,a:0,walk:0,cool:.32}],
    bots:[[130,222],[222,246],[252,123],[355,117],[436,120],[549,97],[580,180],[560,231]].map(([x,y],i)=>({x,y,ox:x,oy:y,a:i-.25,walk:i,i,health:2,cool:0.6+i*.14,flash:0})),
    time:0,squad:true,radio:false,result:null,shots:[],fx:[],aim:0,events:[],
  };
}
function shoot(m,a,angle,team){
  const speed=team?163:285,c=Math.cos(angle),s=Math.sin(angle);
  m.shots.push({x:a.x+8*c,y:a.y+8*s,dx:speed*c,dy:speed*s,ttl:team?1.12:.66,team});
  m.fx.push({x:a.x+8*c,y:a.y+8*s,t:.08,n:angle,kind:team?"red":"flash"});
}
export function update(m,input,dt){
  m.events.length=0;
  if(m.result)return;
  m.time+=dt;
  const p=m.player;
  if(input.group){m.squad=!m.squad;m.events.push(m.squad?"join":"split");}
  if(Math.hypot(input.ax,input.ay)>.12)m.aim=Math.atan2(input.ay,input.ax);
  p.a=m.aim; p.cool=Math.max(0,p.cool-dt);p.flash=Math.max(0,p.flash-dt);
  const mag=Math.hypot(input.x,input.y);
  if(mag>.04){
    const speed=inWater(p.x,p.y)?39:84,d=speed/Math.max(1,mag);
    move(p,input.x*d,input.y*d,dt);p.walk+=dt*(inWater(p.x,p.y)?8:14);
    if(inWater(p.x,p.y)&&Math.floor(p.walk)!==Math.floor(p.walk-dt*8))m.fx.push({x:p.x,y:p.y,t:.38,kind:"ripple"});
  }
  if(input.fire && !p.cool){shoot(m,p,m.aim,0);p.cool=.17;m.events.push("shot");}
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
    const target=m.bots.filter(b=>b.health>0&&dist(a,b)<68&&clearShot(a,b)).sort((l,r)=>dist(a,l)-dist(a,r))[0];
    a.a=target?Math.atan2(target.y-a.y,target.x-a.x):m.aim;
    a.cool-=dt;
    if(target&&a.cool<=0){a.cool=.67+i*.08;shoot(m,a,a.a,0);}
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
    if(s.ttl<=0||wall(s.x,s.y,0)){s.ttl=0;continue;}
    const victim=s.team?(dist(s,p)<6?p:null):m.bots.find(b=>b.health>0&&dist(s,b)<7);
    if(!victim)continue;
    s.ttl=0;
    if(s.team&&p.flash>0)continue;
    victim.health--;victim.flash=s.team?.75:.11;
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
