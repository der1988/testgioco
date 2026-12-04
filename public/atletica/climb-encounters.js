const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const tau=2*Math.PI;
const ease=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
const reach=(x,y,p)=>Math.hypot(p.x-x,p.y-y);
const number=n=>Number.isFinite(n)?n:0;

function box(c,color,x,y,w=1,h=1) {
  c.fillStyle=color;
  c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
}
function shape(c,color,points) {
  c.beginPath();c.moveTo(...points[0].map(Math.round));
  for (const point of points.slice(1))c.lineTo(...point.map(Math.round));
  c.closePath();c.fillStyle=color;c.fill();
}
function dots(c,color,x,y,rx,ry,t,count=8) {
  for(let i=0;i<count;i++){
    const a=i/count*tau+t;
    box(c,color,x+Math.cos(a)*rx,y+Math.sin(a)*ry,1+(i%3===0),1);
  }
}

/** World encounters use the real hand coordinates; their renderer owns no simulation. */
export function createClimbEncounters({floor,top}) {
  const state={bonus:null,bird:null,stone:null,lastEvent:null,bonusIndex:0,birdIndex:0,stoneIndex:0};
  let nextBonus=5,nextBird=8,nextStone=13,previous=[];
  function reset(s) {
    Object.assign(state,{bonus:null,bird:null,stone:null,lastEvent:null,bonusIndex:0,birdIndex:0,stoneIndex:0});
    const t=number(s?.time);
    nextBonus=t+5;nextBird=t+8;nextStone=t+13;previous=[];
  }
  function event(kind,t,x,y,side,amount) {
    state.lastEvent={kind,t,x,y,side,amount};
  }
  function refillStep(s,dt,t) {
    const hands=s.hands;
    if(!state.bonus&&t>=nextBonus) {
      // Prefer the tired hand, alternating when their fatigue is much the same.
      const disparity=number(hands[1].stamina)-number(hands[0].stamina);
      const side=Math.abs(disparity)>9?(disparity>0?0:1):state.bonusIndex%2;
      state.bonusIndex++;
      state.bonus={x:clamp(s.x+(side?1:-1)*36,91,293),y:s.y-34,spawned:t,side,baseY:s.y-34,lean:side?1:-1};
    }
    const p=state.bonus;
    if(!p)return;
    const age=t-p.spawned;
    if(age>8.5){
      state.bonus=null;nextBonus=t+4;
      return;
    }
    // A fallen or very fast climber can still recover it: it glides back to
    // arm's reach only after leaving the nearby rock face, not on every move.
    if(Math.hypot(p.x-s.x,p.baseY-(s.y-16))>79){
      p.x=ease(p.x,clamp(s.x+p.lean*31,91,293),4.6,dt);
      p.baseY=ease(p.baseY,s.y-33,4.6,dt);
    }
    p.y=p.baseY+Math.sin(age*3.1)*1.6;
    if(age<.32)return;
    const choices=hands.map((h,i)=>({i,h,d:reach(p.x,p.y,h)})).filter(({i,h,d})=>{
      const startedGrip=Boolean(h.grip)&&!previous[i]?.grip;
      return (!h.grip||startedGrip)&&number(h.pressure)>.37&&d<13;
    }).sort((a,b)=>a.d-b.d);
    if(!choices.length)return;
    const {h,i}=choices[0];
    const before=clamp(number(h.stamina),0,100);
    h.stamina=clamp(before+36,0,100);
    event("bonus",t,p.x,p.y,i,h.stamina-before);
    state.bonus=null;nextBonus=t+10.5;
  }
  function birdStep(s,dt,t,activity,altitude) {
    if(!state.bird&&t>=nextBird&&s.y<floor-57&&!state.stone) {
      const side=state.birdIndex%2;
      state.birdIndex++;
      const sign=side?1:-1;
      state.bird={x:s.x+sign*114,y:s.y-47,side,sign,spawned:t,phase:"approach",departed:-1};
    }
    const b=state.bird;
    if(!b)return;
    if(b.phase==="leave"){
      b.x+=b.sign*106*dt;b.y-=45*dt;
      if(t-b.departed>1.3)state.bird=null;
      return;
    }
    const age=t-b.spawned;
    const h=s.hands[b.side];
    const tx=clamp(s.x+b.sign*(age<1.6?40:32),57,327);
    const ty=s.y-27+Math.sin(age*5.7)*6;
    b.x=ease(b.x,tx,age<1?2.1:3.3,dt);
    b.y=ease(b.y,ty,3.8,dt);
    b.phase=age<.8?"approach":"hover";
    const actor=s.hands.findIndex((hand,i)=>{
      const prev=previous[i]??hand;
      const sweep=Math.hypot(hand.x-prev.x,hand.y-prev.y);
      return !hand.grip&&number(activity[i]?.movement)>.32&&sweep>11*dt&&reach(b.x,b.y,hand)<21;
    });
    if(actor>=0&&age>.35){
      event("shoo",t,b.x,b.y,actor,0);
      b.phase="leave";b.departed=t;nextBird=t+10.5-altitude*2;
    }else if(age>2.65){
      // A quick nudge ends the encounter and never auto-releases
      // your only support; the player keeps their chance to recover.
      const drained=Math.min(number(h.stamina),6+altitude*3);
      if(reach(b.x,b.y,{x:s.x+b.sign*13,y:s.y-23})<26){
        h.stamina=Math.max(0,number(h.stamina)-drained);
        s.vx-=b.sign*14;
        event("bird",t,b.x,b.y,b.side,drained);
      }
      b.phase="leave";b.departed=t;nextBird=t+12-altitude*2;
    }
  }
  function stoneStep(s,dt,t,altitude) {
    if(!state.stone&&!state.bird&&t>=nextStone&&altitude>=.28) {
      const n=state.stoneIndex++;
      const offset=[9,-12,16,-7][n%4];
      state.stone={x:clamp(s.x+offset,105,279),y:s.y-80,spawned:t,phase:"warning",vx:-Math.sign(offset)*5,vy:0,hit:false};
    }
    const r=state.stone;
    if(!r)return;
    const age=t-r.spawned;
    if(age<1.12)return;
    r.phase="fall";
    r.vy=Math.min(190,r.vy+157*dt);
    r.y+=r.vy*dt;r.x+=r.vx*dt;
    if(!r.hit&&Math.abs(r.x-s.x)<14&&r.y>=s.y-23&&r.y<=s.y+11){
      r.hit=true;
      s.vx+=(r.x<s.x?1:-1)*35;
      s.vy=Math.max(number(s.vy),21);
      const side=r.x<s.x?0:1,h=s.hands[side];
      const drained=Math.min(number(h.stamina),8);
      h.stamina=Math.max(0,number(h.stamina)-drained);
      event("stone",t,r.x,r.y,side,drained);
    }
    if(age>3.1||r.y>s.y+78){
      state.stone=null;nextStone=t+15-altitude*4;
    }
  }
  function step(s,dt,activity=[]) {
    if(!s?.hands||!(dt>0)||s.checkpoint>=10)return;
    const t=number(s.time),altitude=clamp((floor-24-s.y)/Math.max(1,floor-24-top),0,1);
    refillStep(s,dt,t);birdStep(s,dt,t,activity,altitude);stoneStep(s,dt,t,altitude);
    previous=s.hands.map(h=>({x:h.x,y:h.y,grip:h.grip}));
  }
  function draw(c,s,cam) {
    if(s.checkpoint>=10)return;
    const t=number(s.time),p=state.bonus,b=state.bird,r=state.stone;
    if(p){
      const y=p.y-cam;
      dots(c,"#f1cb83",p.x,y,10,8,t*2,8);
      box(c,"#433e4d",p.x-6,y-3,13,9);
      box(c,"#8a6158",p.x-5,y-3,11,7);
      box(c,"#ebbc79",p.x-4,y-5,9,6);
      box(c,"#f1dec0",p.x-1,y-4,2,6);box(c,"#f1dec0",p.x-3,y-2,6,2);
      box(c,"#8d574e",p.x-6,y+2,12,2);
    }
    if(b){
      const y=b.y-cam,x=b.x,flip=b.phase==="leave"?b.sign:-b.sign;
      const flap=Math.sin(t*(b.phase==="hover"?29:21))*8;
      if(b.phase==="hover"&&t-b.spawned<2.2)dots(c,"#e2cb92",x,y,15,12,t*3,5);
      shape(c,"#413e46",[[x-3,y+1],[x-11,y-flap-4],[x-7,y-flap+3],[x-4,y+6],[x+5,y+5],[x+9,y+flap+3],[x+13,y+flap-4],[x+4,y-1]]);
      shape(c,"#625565",[[x-7,y-flap-2],[x-2,y+2],[x-4,y+3],[x-7,y-flap+1]]);
      shape(c,"#7f6a67",[[x+2,y],[x+10,y+flap-2],[x+6,y+flap+1],[x+3,y+3]]);
      box(c,"#564957",x-3,y-2,7,5);box(c,"#bca085",x+flip*4-1,y-3,4,4);
      box(c,"#ffc783",x+flip*7-1,y-2,3,1);box(c,"#322d3b",x+flip*5,y-3);
    }
    if(r){
      const x=r.x,y=r.y-cam;
      if(r.phase==="warning"){
        const pulse=Math.floor(t*8)%2;
        for(let i=0;i<6;i++)box(c,pulse?"#db9266":"#edc28b",x-1,y+7+i*10,3,4);
        for(let i=0;i<5;i++)box(c,"#e4b480",x+Math.sin(i*12+t*8)*10,y+((t*32+i*6)%20),2);
        // Brief rockfall sign exactly over the threatened lane.
        shape(c,"#553d49",[[x-8,y-7],[x+8,y-7],[x,y+3]]);
        box(c,"#ffcf84",x-1,y-6,2,4);box(c,"#ffcf84",x-1,y-1,2);
      }else{
        shape(c,"#4c4652",[[x-5,y],[x-2,y-6],[x+5,y-5],[x+7,y-1],[x+4,y+4],[x-3,y+3]]);
        shape(c,"#c6a491",[[x-3,y-3],[x-1,y-6],[x+5,y-4],[x+2,y-2]]);
        for(let i=1;i<=5;i++)box(c,"#be9c8b",x+Math.sin(t*7+i*31)*6,y-i*5,1+(i%2));
      }
    }
    const e=state.lastEvent,age=e?t-e.t:2;
    if(age<.73&&age>=0){
      const yy=e.y-cam-age*10;
      const color=e.kind==="bonus"?"#ffe6a8":e.kind==="shoo"?"#ece0ba":"#e6a079";
      dots(c,color,e.x,yy,7+age*10,4+age*8,age*7,8);
    }
  }
  return {state,step,draw,reset};
}
