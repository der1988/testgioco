/** Two original single-screen arcade platformers for the Moonybaboon Cover cabinet. */
const W=384,H=216,LO=13,HI=371;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=v=>Number.isFinite(v)?v:0;
const toward=(v,target,rate,dt)=>target+(v-target)*Math.exp(-rate*dt);
const snd=(i,name)=>i?.sfx?.(name);
const inBand=(x,a,b)=>x>=a&&x<=b;
const close=(p,q,dx,dy)=>Math.abs(p.x-q.x)<dx&&Math.abs(p.y-q.y)<dy;
const rect=(c,col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};
const poly=(c,col,ps)=>{c.fillStyle=col;c.beginPath();c.moveTo(...ps[0].map(Math.round));for(const p of ps.slice(1))c.lineTo(...p.map(Math.round));c.closePath();c.fill();};
const TAU=Math.PI*2;
function glyph(c,t,x,y,col,s=1){
  const patterns={0:'111101101101111',1:'010110010010111',2:'111001111100111',3:'111001111001111',4:'101101111001001',5:'111100111001111',6:'111100111101111',7:'111001010010010',8:'111101111101111',9:'111101111001111',M:'101111111101101',V:'101101101101010',I:'111010010010111',T:'111010010010010',A:'010101111101101'};
  for(let i=0;i<t.length;i++){const p=patterns[t[i]];if(!p)continue;for(let j=0;j<p.length;j++)if(p[j]==='1')rect(c,col,x+(j%3+i*4)*s,y+Math.floor(j/3)*s,s,s);}
}
function littleLights(c,t,wet=false){
  for(let i=0;i<32;i++){
    const x=(i*89+11)%379,y=25+(i*29+23)%174;
    if(i%3===0)rect(c,wet?'#34574f':'#384453',x,y,1,1);
    else if(Math.sin(t*2+i)>.46)rect(c,wet?'#a1a46e':'#8a8064',x,y,i%7?1:2,1);
  }
}
function drawHearts(c,n,col='#fab080'){
  for(let i=0;i<3;i++){const x=17+i*11,k=i<n?col:'#3e4655';rect(c,k,x,9,3,3);rect(c,k,x+4,9,3,3);rect(c,k,x,11,7,2);rect(c,k,x+1,13,5,1);rect(c,k,x+2,14,3,1);rect(c,k,x+3,15,1,1);}
}
function pips(c,n,max,x=367,col='#f4dd97'){
  for(let i=0;i<max;i++){
    rect(c,i<n?col:'#414e56',x-i*7,10,5,4);
    if(i<n)rect(c,'#fff0c1',x-i*7,9,3,1);
  }
}
function transition(c,s){
  if(s.phase==='play'&&s.clear<=0)return;
  // A decorative full-width shutter; instructions and restart are handled by the cabinet.
  const k=s.phase==='lost'?'#ad635c':'#ebbc7f',dy=s.phase==='play'?114:118;
  rect(c,'#172431',123,dy-9,138,20);rect(c,k,123,dy-9,138,1);rect(c,k,123,dy+10,138,1);
  for(let i=0;i<14;i++){rect(c,k,137+i*8,dy-1,4,3);if(i%2===0)rect(c,'#f1d9a5',137+i*8,dy-2,2,1);}
}
const levelsM=[
  {name:'Magazzino di notte',holes:[108,268],floors:[192,151,110,69],
    gems:[[55,0],[208,0],[337,1],[176,1],[63,2],[200,2],[322,3],[152,3]],
    doors:[[145,1],[94,2],[222,3]],cats:[[313,0,-1],[332,2,-1],[57,3,1]]},
  {name:'Sala delle bobine',holes:[80,202,313],floors:[192,151,111,72],
    gems:[[40,0],[154,0],[355,0],[246,1],[119,1],[45,2],[267,2],[354,3],[144,3]],
    doors:[[113,0],[244,1],[167,2],[264,3]],cats:[[349,0,-1],[144,1,1],[260,2,-1],[39,3,1]]},
  {name:'Deposito delle comete',holes:[124,254],floors:[192,150,108,66],
    gems:[[50,0],[331,0],[193,1],[338,1],[44,1],[205,2],[346,2],[73,3],[193,3],[340,3]],
    doors:[[285,0],[153,1],[226,2],[109,3],[289,3]],cats:[[353,0,-1],[71,1,1],[328,1,-1],[193,2,-1],[58,3,1]]}
];
const shaftWidth=15;
const floorsM=cfg=>cfg.floors.flatMap((y,j)=>{
  if(j===0)return [[LO,HI,y]];
  let left=LO;const out=[];
  for(const x of cfg.holes){out.push([left,x-shaftWidth,y]);left=x+shaftWidth;}
  out.push([left,HI,y]);return out;
});
function resetM(s){
  const cfg=levelsM[s.stage-1];
  s.cfg=cfg;s.platforms=floorsM(cfg);s.p={x:34,y:cfg.floors[0],vx:0,vy:0,face:1,floor:cfg.floors[0],grace:1.55};
  s.gems=cfg.gems.map(([x,i],n)=>({x,y:cfg.floors[i]-8,kind:n%4,taken:false}));
  s.doors=cfg.doors.map(([x,i])=>({x,y:cfg.floors[i],cool:0}));
  s.cats=cfg.cats.map(([x,i,d],n)=>({x,y:cfg.floors[i],home:i,d,stun:0,n,hop:0,clock:n*.19}));
  s.waves=[];s.bounces=cfg.holes.map(x=>({x,kick:0}));s.left=s.gems.length;s.clear=0;s.elapsed=0;
}
function collisionFloor(p,tops,next,skip){
  if(p.vy<0)return null;
  let best=null;
  for(const [a,b,y] of tops)if(y>=p.y-.055&&y<=next&&inBand(p.x,a,b)&&!(skip&&skip(y))&&(!best||y<best))best=y;
  return best;
}
function stepM(s,dt,i){
  if(s.phase!=='play')return;
  s.t+=dt;
  if(s.clear>0){
    s.clear-=dt;
    if(s.clear<=0){s.stage++;resetM(s);}
    return;
  }
  s.elapsed+=dt;
  const p=s.p,cfg=s.cfg,base=cfg.floors[0];
  const move=clamp(finite(i.x),-1,1);
  if(Math.abs(move)>.08)p.face=Math.sign(move);
  p.vx=toward(p.vx,move*(p.floor===null?107:117),p.floor===null?12:19,dt);
  p.x=clamp(p.x+p.vx*dt,LO+2,HI-2);
  p.grace=Math.max(0,p.grace-dt);
  const spring=s.bounces.find(b=>Math.abs(p.x-b.x)<=shaftWidth);
  for(const b of s.bounces)b.kick=Math.max(0,b.kick-dt*3);
  const floor=p.floor;
  if(floor!==null){
    const support=s.platforms.some(([a,b,y])=>y===p.floor&&inBand(p.x,a,b));
    if(!support || floor===base&&spring || finite(i.y)>.65&&floor!==base&&spring)p.floor=null;
  }
  if(p.floor===null){
    p.vy+=550*dt;
    const next=p.y+p.vy*dt;
    const hit=collisionFloor(p,s.platforms,next, y=>!!spring&&y!==base);
    if(hit===null)p.y=next;
    else if(hit===base&&spring){
      p.y=base-.05;p.vy=-395;spring.kick=1;
      snd(i,'boost');
    }else{
      p.y=hit;p.vy=0;p.floor=hit;
    }
  }
  for(const d of s.doors)d.cool=Math.max(0,d.cool-dt);
  if(i.ap){
    const d=s.doors.filter(d=>d.cool===0&&Math.abs(d.y-p.y)<9&&Math.abs(d.x-p.x)<23).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
    if(d){
      const sign=Math.abs(d.x-p.x)>2?Math.sign(d.x-p.x):p.face;
      d.cool=1.42;s.waves.push({x:d.x,y:d.y,dir:sign,life:.88});snd(i,'boost');
    }
  }
  for(const w of s.waves){w.last=w.x;w.x+=w.dir*226*dt;w.life-=dt;}
  s.waves=s.waves.filter(w=>w.life>0&&inBand(w.x,0,W));
  for(const e of s.cats){
    if(e.stun>0){e.stun-=dt;continue;}
    const v=(30+s.stage*8+e.n*3), ef=cfg.floors[e.home];
    if(Math.abs(p.y-e.y)<9&&Math.abs(p.x-e.x)<123&&p.grace===0)e.d=Math.sign(p.x-e.x)||e.d;
    e.x+=e.d*v*dt;e.clock+=dt;
    const [a,b]=[LO+5,HI-5];
    if(e.x<a||e.x>b){e.x=clamp(e.x,a,b);e.d*=-1;}
    // The keepers have their own vertical service lifts. Their movement leaves the player
    // visibly safe while springing, but not safe forever on a balcony.
    if(e.hop===0&&e.clock>5.6+e.n*.74&&Math.abs(p.y-e.y)>20){
      const dock=cfg.holes.find(h=>Math.abs(e.x-h)<24);
      if(dock!==undefined){e.home=clamp(e.home+(p.y<e.y?1:-1),0,cfg.floors.length-1);e.hop=.7;e.clock=0;}
    }
    if(e.hop>0){e.hop=Math.max(0,e.hop-dt);e.y=toward(e.y,cfg.floors[e.home],11,dt);}
    else if(Math.abs(e.y-ef)<.8)e.y=cfg.floors[e.home];
    const hit=s.waves.some(w=>Math.abs(w.y-e.y)<10&&e.x>=Math.min(w.x,w.last)-9&&e.x<=Math.max(w.x,w.last)+9);
    if(hit){e.stun=2.2;e.d*=-1;s.score+=75;snd(i,'point');continue;}
    if(p.grace<=0&&!(spring&&p.floor===null)&&close(e,p,11,12)){
      s.lives--;snd(i,'hit');
      if(!s.lives){s.phase='lost';snd(i,'lose');return;}
      p.x=33;p.y=base;p.vx=p.vy=0;p.floor=base;p.grace=2.15;
    }
  }
  for(const v of s.gems)if(!v.taken&&Math.abs(p.x-v.x)<11&&Math.abs(p.y-8-v.y)<11){
    v.taken=true;s.left--;s.score+=100;snd(i,'point');
  }
  if(s.left===0){
    s.score+=s.lives*70;
    if(s.stage===levelsM.length){s.phase='won';snd(i,'win');}
    else{s.clear=.8;snd(i,'win');}
  }
}
const gemColors=[['#6fa3ac','#c3e6d9'],['#c37967','#ffd5a1'],['#a186b1','#efd0e6'],['#b69c61','#f8eabd']];
function artifact(c,x,y,n,t){
  const [col,shine]=gemColors[n],bob=Math.sin(t*4+x)*1.1;y+=bob;
  rect(c,'#151c2d',x-6,y-5,12,10);
  if(n===0){rect(c,col,x-5,y-4,10,8);rect(c,'#263845',x-3,y-3,6,6);rect(c,shine,x-3,y-3,3,2);}
  if(n===1){poly(c,col,[[x,y-6],[x+5,y],[x,y+5],[x-5,y]]);rect(c,shine,x-1,y-3,2,3);}
  if(n===2){rect(c,col,x-5,y-4,10,8);rect(c,shine,x-4,y-3,8,2);rect(c,'#3b3451',x-2,y+1,4,2);}
  if(n===3){rect(c,col,x-4,y-5,8,10);rect(c,shine,x-3,y-4,6,2);rect(c,'#67584f',x+1,y+1,2,2);}
}
function mouse(c,x,y,f,t,active){
  const w=Math.sin(t*16)*2;
  rect(c,'#131d2b',x-8,y-10,15,10);rect(c,'#b96859',x-6,y-7,11,6);
  rect(c,'#daa38a',x+f*3-3,y-14,9,8);rect(c,'#e4b294',x+f*2-4,y-16,3,4);
  rect(c,'#383b4c',x+f*2-5,y-16,9,2);rect(c,'#f4c38b',x+f*4,y-14,3,2);
  rect(c,'#293040',x+f*5,y-11,1,1);rect(c,'#f1cda9',x+f*7-1,y-9,3,2);
  rect(c,'#c7a578',x-4-w,y-2,5,2);rect(c,'#d7ad82',x+1+w,y-2,5,2);
  if(active)rect(c,'#efc791',x-f*7,y-7,2,2);
}
function keeper(c,e,t){
  const {x,y,d,stun}=e, a=Math.sin(t*9+e.n)*1.4;
  const main=stun>0?'#697994':['#927a8a','#a58272','#75888b'][e.n%3];
  rect(c,'#1d202f',x-8,y-10,16,10);rect(c,main,x-7,y-9,13,7);
  poly(c,main,[[x-7,y-10],[x-5,y-16],[x-1,y-12],[x+2,y-13],[x+6,y-16],[x+7,y-8]]);
  rect(c,stun>0?'#decfc6':'#f1c88c',x-4,y-10,2,2);rect(c,'#f1c88c',x+3,y-10,2,2);
  rect(c,'#242333',x+d*5,y-8,3,1);
  rect(c,main,x-d*8,y-6+a,3,2);
  rect(c,'#d0a589',x-5+a,y-2,4,2);rect(c,'#c4a78b',x+3-a,y-2,4,2);
  if(stun>0){rect(c,'#9ccfd5',x+a-4,y-19,2,2);rect(c,'#edcc9d',x-a+3,y-21,2,1);}
}
function drawM(c,s){
  rect(c,'#1d2634',0,0,W,H);rect(c,'#252e3d',7,19,370,180);
  for(let j=0;j<4;j++){
    const y=s.cfg.floors[j];
    rect(c,j%2?'#26303f':'#30394a',12,y-35,360,34);
    for(let n=0;n<6;n++){
      const x=18+n*63+(s.stage+j)%3*4;
      rect(c,'#182431',x,y-31,25,26);rect(c,'#414450',x+1,y-30,22,23);
      rect(c,'#2c3a4a',x+3,y-28,18,19);rect(c,'#4e5961',x+3,y-27,18,2);
      rect(c,'#3a4855',x+11,y-27,1,16);rect(c,'#756652',x-1,y-8,27,2);
    }
    rect(c,'#ad845c',16,y-34,4,2);rect(c,'#cfb37a',360,y-32,4,1);
  }
  littleLights(c,s.t);
  for(const b of s.bounces){
    const x=b.x;rect(c,'#192638',x-shaftWidth,33,shaftWidth*2,s.cfg.floors[0]-33);
    rect(c,'#3d515a',x-shaftWidth,34,2,158);rect(c,'#3d515a',x+shaftWidth-2,34,2,158);
    for(let n=0;n<8;n++)rect(c,'#536168',x-7,44+n*18,14,1);
    const y=192+b.kick*3;rect(c,'#a16d69',x-14,y,28,5);rect(c,'#f5c27d',x-12,y-1,24,2);
    for(let n=-10;n<12;n+=6){rect(c,'#7c6373',x+n,y+5,2,5);rect(c,'#da9a7a',x+n+2,y+7,2,2);}
  }
  for(const [x,X,y] of s.platforms){
    rect(c,'#503f43',x,y,X-x+1,5);if(y!==s.cfg.floors[0])rect(c,'#bb956e',x,y,X-x+1,2);
    else {for(const [a,b] of s.cfg.holes.reduce((arr,x)=>{const end=arr.at(-1)?.[1];if(end===undefined)arr.push([LO,x-15]);else arr.push([end+30,x-15]);return arr;},[]).concat([[s.cfg.holes.at(-1)+15,HI]]))rect(c,'#bb956e',a,y,b-a,2);}
    for(let u=x+6;u<X-4;u+=12)rect(c,'#79625e',u,y+3,3,1);
  }
  for(const d of s.doors){
    const {x,y,cool}=d;rect(c,'#172533',x-10,y-23,20,23);rect(c,'#638e97',x-8,y-21,16,20);
    rect(c,cool>1?'#33515d':'#3e6775',x-6,y-19,cool>1?4:12,18);rect(c,'#aed2c8',x-7,y-21,14,2);
    rect(c,'#eec180',x+4,y-10,2,2);rect(c,'#8bbbba',x-8,y-25,16,2);
  }
  for(const a of s.gems)if(!a.taken)artifact(c,a.x,a.y,a.kind,s.t);
  for(const e of s.cats)keeper(c,e,s.t);
  for(const w of s.waves)for(let k=0;k<4;k++){
    const x=w.x-w.dir*k*5, y=w.y-9, q=Math.sin(s.t*28+k)*3;
    poly(c,k%2?'#73acb9':'#c3eee0',[[x-w.dir*3,y-8-q],[x+w.dir*4,y+q],[x-w.dir*3,y+8-q],[x+w.dir*1,y+q]]);
  }
  if(s.p.grace<=0||Math.floor(s.t*15)%3!==0)mouse(c,s.p.x,s.p.y,s.p.face,s.t,Math.abs(s.p.vx)>7);
  rect(c,'#1b2432',0,201,W,15);rect(c,'#a28267',10,204,364,1);
  glyph(c,String(s.stage),190,9,'#f1c38f');drawHearts(c,s.lives);pips(c,s.gems.length-s.left,s.gems.length);
  transition(c,s);
}
function createM(){
  const s={stage:1,phase:'play',lives:3,score:0,t:0};resetM(s);
  function step(dt,i={}){
    dt=clamp(finite(dt),0,.10);
    for(let n=0;dt>1e-6&&n<16;n++){const h=Math.min(dt,1/120);stepM(s,h,n?{...i,ap:false,bp:false}:i);dt-=h;}
  }
  const status=()=>({phase:s.phase,score:s.score,stage:s.stage,objective:s.clear>0?'Deposito sgombro!':`${s.cfg.name} · ${s.left} reperti · ${s.lives} vite`,
    summary:s.phase==='won'?'Tutti i reperti sono tornati al Lab.':s.phase==='lost'?'I custodi hanno ripreso il deposito.':''});
  return {state:s,step,draw:c=>drawM(c,s),status};
}

const levelsF=[
  {name:'Serra dei rovi',exit:[35,193],platforms:[[20,129,151],[172,281,151],[311,365,151],[76,199,109],[241,356,109],[20,108,68],[152,263,68]],
    chicks:[[128,193],[329,193],[76,151],[229,151],[339,109],[188,68]],cats:[[224,193,1],[258,151,-1],[112,109,1]],fruit:[[285,193],[171,109]]},
  {name:'Tetti di rame',exit:[346,193],platforms:[[19,94,152],[133,232,152],[273,371,152],[46,160,111],[201,310,111],[18,87,70],[163,257,70],[303,367,70]],
    chicks:[[50,193],[171,193],[70,152],[154,152],[292,111],[56,70],[220,70]],cats:[[103,193,1],[311,152,-1],[85,111,1],[216,70,1]],fruit:[[190,152],[245,111],[321,70]]},
  {name:'Vivaio delle comete',exit:[41,193],platforms:[[20,114,151],[155,247,151],[286,367,151],[47,143,110],[185,297,110],[17,94,69],[135,224,69],[263,366,69]],
    chicks:[[121,193],[350,193],[194,151],[318,151],[103,110],[271,110],[48,69],[335,69]],cats:[[261,193,-1],[90,151,1],[221,110,-1],[311,69,-1]],fruit:[[242,193],[64,110],[192,69]]}
];
function resetF(s){
  const cfg=levelsF[s.stage-1], base=cfg.exit[1];
  s.cfg=cfg;s.platforms=[[LO,HI,base],...cfg.platforms];s.exit={x:cfg.exit[0],y:base};
  s.p={x:s.exit.x+(s.exit.x>W/2?-14:14),y:base,vx:0,vy:0,face:1,floor:base,grace:1.55,jumpBuffer:0,coyote:.08,drop:0};
  s.chicks=cfg.chicks.map(([x,y],id)=>({x,y,id,mode:'wait',safe:0,home:y,hop:0,vy:0,vx:0,tag:false}));
  s.cats=cfg.cats.map(([x,y,d],n)=>{
    const segment=s.platforms.find(([a,b,fy])=>y===fy&&inBand(x,a,b));
    return {x,y,d,n,segment,vy:0,stun:0,lure:0,cool:2+n*.53};
  });
  s.fruit=cfg.fruit.map(([x,y])=>({x,y,taken:false,time:0}));
  s.chain=[];s.trail=[];s.sample=0;s.orbs=[];s.ammo=1;s.saved=0;s.clear=0;s.elapsed=0;s.flash=0;
}
function scatterF(s,from,dir){
  const left=s.chain.splice(from);
  for(let n=0;n<left.length;n++){
    const v=s.chicks[left[n]];
    v.mode='scatter';v.vx=dir*(25+n*6)*(n%2===0?1:-1);v.vy=-48-n*4;v.safe=1.05+n*.05;
  }
}
function stepF(s,dt,i){
  if(s.phase!=='play')return;
  s.t+=dt;
  if(s.clear>0){
    s.clear-=dt;
    if(s.clear<=0){s.stage++;resetF(s);}
    return;
  }
  s.elapsed+=dt;s.flash=Math.max(0,s.flash-dt);
  const p=s.p, base=s.exit.y, move=clamp(finite(i.x),-1,1);
  p.grace=Math.max(0,p.grace-dt);p.drop=Math.max(0,p.drop-dt);
  if(Math.abs(move)>.08)p.face=Math.sign(move);
  p.vx=toward(p.vx,move*111,p.floor!==null?17:9.5,dt);
  p.x=clamp(p.x+p.vx*dt,LO+2,HI-2);
  p.jumpBuffer=i.ap?.12:Math.max(0,p.jumpBuffer-dt);
  p.coyote=p.floor!==null?.09:Math.max(0,p.coyote-dt);
  if(p.jumpBuffer>0&&p.coyote>0){p.vy=-245;p.floor=null;p.jumpBuffer=0;p.coyote=0;snd(i,'boost');}
  else if(finite(i.y)>.67&&p.floor!==null&&p.floor<base){
    p.floor=null;p.vy=30;p.y+=.12;p.drop=.17;p.coyote=0;
  }
  if(p.floor!==null&&!s.platforms.some(([a,b,y])=>p.floor===y&&inBand(p.x,a,b)))p.floor=null;
  if(p.floor===null){
    p.vy+= (i.a&&p.vy<0?518:688)*dt;
    const next=p.y+p.vy*dt;
    const hit=collisionFloor(p,s.platforms,next,y=>p.drop>0&&y<base);
    if(hit===null)p.y=next;
    else{p.y=hit;p.floor=hit;p.vy=0;}
  }
  if(i.bp&&s.ammo>0){
    s.ammo--;s.orbs.push({x:p.x+p.face*8,y:p.y-9,vx:p.face*168,vy:-32,life:1.9,bounce:1});
    snd(i,'boost');
  }
  for(const a of s.orbs){
    a.life-=dt;a.x+=a.vx*dt;a.vy+=215*dt;const y=a.y+a.vy*dt;
    const hit=collisionFloor(a,s.platforms,y);
    if(hit!==null){a.y=hit-2;a.vy=-Math.abs(a.vy)*.64;if(!a.bounce--)a.life=0;}
    else a.y=y;
  }
  s.orbs=s.orbs.filter(a=>a.life>0&&inBand(a.x,9,375));
  for(const e of s.cats){
    if(e.stun>0){e.stun-=dt;continue;}
    e.cool-=dt;
    if(e.segment){
      const [a,b]=e.segment;
      if(Math.abs(p.y-e.y)<10&&p.grace===0&&Math.abs(p.x-e.x)<94)e.d=Math.sign(p.x-e.x)||e.d;
      e.x+=e.d*(28+s.stage*8+e.n*3)*dt;
      if(e.x<a+4||e.x>b-4){
        if(e.cool<0&&e.segment[2]>57){e.x=clamp(e.x,LO+3,HI-3);e.vy=30;e.segment=null;e.cool=2.3+e.n*.6;}
        else{e.x=clamp(e.x,a+4,b-4);e.d*=-1;}
      }
    }else{
      e.x=clamp(e.x+e.d*(31+s.stage*7)*dt,LO+3,HI-3);e.vy+=400*dt;
      const next=e.y+e.vy*dt, land=collisionFloor(e,s.platforms,next);
      if(land===null)e.y=next;
      else{e.y=land;e.vy=0;e.segment=s.platforms.find(([a,b,y])=>y===land&&inBand(e.x,a,b));}
    }
    const orb=s.orbs.find(a=>a.life>0&&Math.abs(a.x-e.x)<11&&Math.abs(a.y-(e.y-7))<12);
    if(orb){orb.life=0;e.stun=2.55;s.score+=75;snd(i,'point');continue;}
    if(p.grace<=0&&close(e,p,11,11)){
      s.lives--;snd(i,'hit');scatterF(s,0,e.d);
      if(!s.lives){s.phase='lost';snd(i,'lose');return;}
      p.x=s.exit.x;p.y=base;p.vx=p.vy=0;p.floor=base;p.grace=2.25;s.trail=[];
    }else if(p.grace<=0){
      const k=s.chain.findIndex(id=>{
        const chick=s.chicks[id];return chick.safe<=0&&close(chick,e,9,10);
      });
      if(k>=0){scatterF(s,k,e.d);snd(i,'hit');}
    }
  }
  for(const f of s.fruit){
    if(f.taken){
      f.time-=dt;if(f.time<=0)f.taken=false;
    }else if(s.ammo<3&&Math.abs(p.x-f.x)<10&&Math.abs(p.y-f.y)<11){
      s.ammo++;f.taken=true;f.time=6.5;snd(i,'grab');
    }
  }
  s.sample+=dt;
  if(s.sample>=1/55||!s.trail.length){
    s.sample%=1/55;
    s.trail.unshift({x:p.x,y:p.y,dir:p.face});
    if(s.trail.length>140)s.trail.length=140;
  }
  for(const v of s.chicks){
    v.safe=Math.max(0,v.safe-dt);
    if(v.mode==='scatter'){
      v.x=clamp(v.x+v.vx*dt,LO+3,HI-3);v.vy+=390*dt;
      const next=v.y+v.vy*dt, land=collisionFloor(v,s.platforms,next);
      if(land===null)v.y=next;
      else{v.y=land;v.mode='wait';v.vx=v.vy=0;}
    }else if(v.mode==='wait'){
      v.hop+=dt;
      if(v.safe<=0&&close(p,v,12,12)){
        v.mode='follow';v.safe=.55;s.chain.push(v.id);
        if(!v.tag){v.tag=true;s.score+=20;}snd(i,'grab');
      }
    }
  }
  for(let k=0;k<s.chain.length;k++){
    const chick=s.chicks[s.chain[k]], n=Math.min(s.trail.length-1,8+k*7);
    const prev=s.trail[n]??p, dist=Math.hypot(chick.x-prev.x,chick.y-prev.y);
    // Keep a visible tail even while standing still; in flight the exact history
    // of the parent is remembered, including detours and jumps.
    const allHere=dist<9&&Math.abs(prev.x-p.x)<3;
    const targetX=allHere?clamp(prev.x-(prev.dir??p.face)*(6+k*3),LO+3,HI-3):prev.x;
    chick.x=toward(chick.x,targetX,dist>36?15:19,dt);
    chick.y=toward(chick.y,prev.y,17,dt);
  }
  if(s.chain.length&&p.floor===base&&Math.abs(p.x-s.exit.x)<12){
    const chain=s.chain.splice(0), bonus=chain.length;
    for(const id of chain)s.chicks[id].mode='saved';
    s.saved+=bonus;s.score+=bonus*100+Math.max(0,bonus-1)*35;s.flash=.65;snd(i,'point');
    if(s.saved===s.chicks.length){
      s.score+=s.lives*70;
      if(s.stage===levelsF.length){s.phase='won';snd(i,'win');}
      else{s.clear=.8;snd(i,'win');}
    }
  }
}
function drawBird(c,x,y,side,t,small=false,k=0){
  const col=small?['#ecbd75','#eaa084','#dad091'][k%3]:'#80bcc2';
  const hi=small?'#fff0b0':'#bde3d5',d=side||1;
  if(small){
    rect(c,'#3b474a',x-4,y-6,9,6);rect(c,col,x-3,y-6,7,5);rect(c,hi,x+d-2,y-7,4,3);
    rect(c,'#394d51',x+d*2,y-6,1,1);rect(c,'#faaf72',x+d*4,y-5,2,1);rect(c,'#de9d63',x-1,y-1,3,1);
  }else{
    rect(c,'#243846',x-8,y-11,17,11);
    rect(c,col,x-7,y-10,13,8);rect(c,hi,x+d*2-4,y-14,10,7);
    rect(c,'#e3b777',x+d*7-1,y-9,4,2);rect(c,'#334956',x+d*5,y-11,1,2);
    const w=Math.sin(t*20)*1.5;
    poly(c,'#518e9f',[[x-d*1,y-9],[x-d*7,y-8+w],[x-d*8,y-3+w],[x-d*1,y-4]]);
    rect(c,'#f1bc86',x-4,y-1,4,1);rect(c,'#f1bc86',x+2,y-1,4,1);
  }
}
function drawF(c,s){
  rect(c,'#203142',0,0,W,H);
  for(let y=22;y<191;y+=14)rect(c,['#263a48','#304957','#3f5b62','#536d69','#5b766c','#668274','#718977','#778c73','#76896f','#72836b','#687a63','#657660'][Math.min(11,Math.floor((y-22)/14))],0,y,W,14);
  for(let i=0;i<8;i++){
    const x=i*56-33, j=(i*17+s.stage*21)%45;
    poly(c,'#4a6868',[[x-9,193],[x+24,57+j],[x+58,193]]);poly(c,'#5f7771',[[x+2,193],[x+27,62+j],[x+44,193]]);
  }
  for(let x=15;x<W;x+=57){
    rect(c,'#304753',x,23,3,167);rect(c,'#6c8279',x+1,23,1,165);
    rect(c,'#334a53',x-4,38,12,2);rect(c,'#9b9d76',x+1,40,1,21);
    for(let n=0;n<4;n++){
      const j=74+n*31+((x*9)%13),q=(n%2===0?1:-1);
      rect(c,'#587a63',x+q*3-2,j,5,4);rect(c,'#83a27a',x+q*7-2,j-3,6,3);rect(c,'#abac7c',x+q*8-2,j-4,4,1);
    }
  }
  littleLights(c,s.t,true);
  for(const [a,b,y] of s.platforms){
    rect(c,'#354949',a,y,b-a+1,6);rect(c,'#a4a787',a,y,b-a+1,2);
    rect(c,'#6d8d71',a+2,y+2,b-a-3,2);
    for(let x=a+4;x<b-3;x+=13){rect(c,'#708b70',x,y+5,4,1);if((x+y)%3!==0)rect(c,'#415755',x+2,y+6,3,2);}
  }
  const {x,y}=s.exit;
  rect(c,'#273b48',x-14,y-25,28,25);rect(c,'#ba9b69',x-12,y-23,24,22);
  rect(c,s.flash>0?'#aaa973':'#4b675f',x-9,y-20,18,19);rect(c,'#345451',x-7,y-18,14,16);
  rect(c,'#f5cb82',x-11,y-26,22,3);rect(c,'#e9b875',x-2,y-17,4,2);rect(c,'#dbad73',x-10,y-2,20,2);
  if(s.flash>0)for(let k=0;k<6;k++){const a=k/6*TAU+s.t*4;rect(c,'#f4dda9',x+Math.cos(a)*16,y-14+Math.sin(a)*11,2,1);}
  for(const f of s.fruit)if(!f.taken){
    const a=Math.sin(s.t*4+f.x);
    rect(c,'#2d5554',f.x-4,f.y-8+a,8,7);rect(c,'#8dc6ad',f.x-3,f.y-8+a,6,6);rect(c,'#d7eac4',f.x-2,f.y-7+a,2,2);
  }
  for(const e of s.cats)keeper(c,e,s.t);
  for(const v of s.chicks)if(v.mode!=='saved')drawBird(c,v.x,v.y+(v.mode==='wait'?Math.sin(v.hop*7+v.id)*1.3:0),s.p.face,s.t,true,v.id);
  for(const a of s.orbs){rect(c,'#4e8d92',a.x-4,a.y-3,8,6);rect(c,'#a5e0cb',a.x-3,a.y-2,6,4);rect(c,'#edefd4',a.x-2,a.y-2,2,1);}
  if(s.p.grace<=0||Math.floor(s.t*15)%3!==0)drawBird(c,s.p.x,s.p.y,s.p.face,s.t);
  rect(c,'#253743',0,202,W,14);rect(c,'#8ea17f',10,204,364,1);
  glyph(c,String(s.stage),190,9,'#badaaf');drawHearts(c,s.lives,'#ddb48c');pips(c,s.saved,s.chicks.length,366,'#e8c680');
  for(let n=0;n<s.ammo;n++)rect(c,'#a9d0b1',175+n*5,207,3,4);
  transition(c,s);
}
function createF(){
  const s={stage:1,lives:3,score:0,phase:'play',t:0};resetF(s);
  function step(dt,i={}){
    dt=clamp(finite(dt),0,.10);
    for(let n=0;dt>1e-6&&n<16;n++){const h=Math.min(dt,1/120);stepF(s,h,n?{...i,ap:false,bp:false}:i);dt-=h;}
  }
  const status=()=>({phase:s.phase,score:s.score,stage:s.stage,objective:s.clear>0?'Vivaio salvo!':`${s.cfg.name} · ${s.saved}/${s.chicks.length} al nido · ${s.chain.length} in fila · ${s.ammo} bolle`,
    summary:s.phase==='won'?'Tutti i piccoli sono tornati al nido.':s.phase==='lost'?'Il vivaio si è disperso.':''});
  return {state:s,step,draw:c=>drawF(c,s),status};
}
export const mappy={
  id:'mappy',title:'Magazzino a molla',original:'Mappy',year:1983,
  description:'Riprendi i reperti del Lab in tre depositi. I trampolini ti riportano ai piani alti; le porte a risonanza allontanano i custodi.',
  controls:'LS / A-D muovi · ✕ / H apri la porta vicina · Entra nei pozzi per rimbalzare',create:createM
};
export const flicky={
  id:'flicky',title:'Nido notturno',original:'Flicky',year:1984,
  description:'Tre vivai sospesi. Raccogli i piccoli in fila e guidali al nido prima che i guardiani spezzino la coda.',
  controls:'LS / A-D muovi · ✕ / H salta · ↓ / S scendi · ○ / J lancia una bolla',create:createF
};
