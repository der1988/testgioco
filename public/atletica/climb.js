import { FLOOR, TOP, holds, checkpoints, drawMountain, summitPeak } from "./climb-mountain.js?v=bandiera1";
import { summitShot, paintSummit } from "./climb-finale.js?v=bandiera1";
import { createClimbEncounters } from "./climb-encounters.js?v=vetta1";

const W=384,H=216,REACH=55,START=FLOOR-24;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const mixPoint=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rand=n=>{const x=Math.sin(n*36.213+91.17)*43758.5453;return x-Math.floor(x);};
const holdBands=new Map(),bandSize=40;
for(const h of holds){
  const key=Math.floor(h.y/bandSize);
  if(!holdBands.has(key))holdBands.set(key,[]);
  holdBands.get(key).push(h);
}
function* localHolds(y,radius){
  for(let key=Math.floor((y-radius)/bandSize);key<=Math.floor((y+radius)/bandSize);key++){
    yield* holdBands.get(key)??[];
  }
}
function rect(c,color,x,y,w=1,h=1){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
function path(c,p){
  c.beginPath();c.moveTo(Math.round(p[0][0]),Math.round(p[0][1]));
  for(let i=1;i<p.length;i++)c.lineTo(Math.round(p[i][0]),Math.round(p[i][1]));
  c.closePath();
}
function poly(c,color,p){path(c,p);c.fillStyle=color;c.fill();}
function line(c,color,width,...p){
  c.beginPath();c.moveTo(Math.round(p[0]),Math.round(p[1]));
  for(let i=2;i<p.length;i+=2)c.lineTo(Math.round(p[i]),Math.round(p[i+1]));
  c.lineWidth=width;c.lineCap="square";c.lineJoin="bevel";c.strokeStyle=color;c.stroke();
}
function ellipse(c,color,x,y,rx,ry){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function makeState(){
  const hand=x=>({x,y:FLOOR-37,grip:null,pressure:0,want:null,slip:0,stamina:100,strength:0,
    moveSeconds:0,holdSeconds:0,effort:0,gripTime:0,spent:false});
  return {x:192,y:START,vx:0,vy:0,cam:FLOOR-183,time:0,dust:[],
    landed:0,hands:[hand(170),hand(214)],
    feet:[{x:184,y:FLOOR,hold:null},{x:200,y:FLOOR,hold:null}],
    strain:0,turn:0,load:0,checkpoint:0,metres:0,lastGrowth:null,noticeUntil:0,summit:false,finale:null};
}
function nearest(x,y,bx,by,other,side){
  let best=null,score=17;
  for(const h of localHolds(y,26)){
    if(h===other||Math.hypot(h.x-(bx+side*7),h.y-(by-15))>REACH+2)continue;
    const d=Math.hypot(h.x-x,(h.y-y)*1.07);
    if(d<score){score=d;best=h;}
  }
  return best;
}
function footTarget(x,y,old,used,floor){
  if(y>=floor-25)return null;
  let best=null,score=22;
  const wantedY=y+20;
  for(const h of localHolds(y+20,22)){
    if(h===used||h.y<y+5||h.y>y+34)continue;
    const d=Math.hypot((h.x-x)*.87,(h.y-wantedY)*1.18)-(h===old?5:0);
    if(d<score){score=d;best=h;}
  }
  return best;
}
export function createClimb(){
  const s=makeState(), encounters=createClimbEncounters({floor:FLOOR,top:TOP});
  const spentHolds=new Map();
  function unlockCheckpoint(){
    const next=checkpoints[s.checkpoint];
    if(!next||s.y>next.y||!s.hands.some(h=>h.grip))return;
    s.checkpoint++;
    const [left,right]=s.hands, sum=left.effort+right.effort;
    let labels=[];
    if(sum>.12){
      const delta=(left.effort-right.effort)/sum;
      if(Math.abs(delta)<.035){
        for(const h of s.hands)h.strength=Math.min(10,h.strength+.5);
        labels=["SX","DX"];
      }else {
        const winner=delta>0?left:right;
        winner.strength=Math.min(10,winner.strength+.82+Math.min(.18,Math.abs(delta)*.3));
        labels=[delta>0?"SX":"DX"];
      }
    }
    for(const h of s.hands)h.effort=0;
    s.lastGrowth=labels;
    s.noticeUntil=s.time+4;
    s.summit=s.checkpoint===checkpoints.length;
    if(s.summit){
      s.finale={started:s.time,x:s.x,footY:s.y+24};
      s.vx=s.vy=0;
      for(const h of s.hands){h.grip=null;h.pressure=0;}
    }
  }
  function dust(x,y,n){
    for(let i=0;i<n;i++){
      const v=rand(s.time*1000+i*19);
      s.dust.push({x,y,vx:(v-.5)*35,vy:-5-rand(s.time*70+i*11)*24,t:.25+v*.45});
    }
  }
  function step(raw,input){
    const dt=clamp(raw,0,.045);
    s.time+=dt;s.landed=Math.max(0,s.landed-dt);
    if(s.finale){
      const shot=summitShot(s.finale,s.time,summitPeak);
      s.cam=ease(s.cam,shot.y-145,5.6,dt);
      return;
    }
    for(const d of s.dust){d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=65*dt;d.t-=dt;}
    s.dust=s.dust.filter(d=>d.t>0);
    const sticks=[[input.x||0,input.y||0],[input.rx||0,input.ry||0]];
    const pressure=[clamp(input.l2||0,0,1),clamp(input.r2||0,0,1)];
    const ledge=checkpoints[s.checkpoint-1], baseY=ledge?.y??START, floor=baseY+24;
    const activity=sticks.map(([x,y],i)=>({movement:clamp((Math.hypot(x,y)-.12)/.88,0,1),
      hold:Math.max(0,(pressure[i]-.16)/.84)}));
    for(let i=0;i<2;i++){
      const h=s.hands[i],sign=i===0?-1:1, [ix,iy]=sticks[i];
      h.pressure=pressure[i];
      const preX=h.x,preY=h.y,wasAnchored=!!h.grip;
      if(h.spent&&h.stamina>=10)h.spent=false;
      if(h.grip&&h.stamina<=0){h.grip=null;h.spent=true;h.slip=.35;}
      if(h.grip&&h.pressure<.21){h.grip=null;h.gripTime=0;}
      h.slip=Math.max(0,h.slip-dt);
      if(h.grip){
        h.x=h.grip.x;h.y=h.grip.y;h.want=h.grip;h.gripTime+=dt;
        if(h.grip.kind==="loose"&&h.gripTime>2.65+h.strength*.19){
          spentHolds.set(h.grip,s.time+9);
          h.grip=null;h.want=null;h.gripTime=0;h.slip=.32;
          dust(h.x,h.y,10);
        }
      }else{
        let dx=sign*15+ix*39,dy=-18+iy*37;
        const r=Math.max(1,Math.hypot(dx-sign*7,dy+15)/REACH);
        dx=sign*7+(dx-sign*7)/r;dy=-15+(dy+15)/r;
        const x=s.x+dx,y=s.y+dy;
        h.x=ease(h.x,x,18,dt); h.y=ease(h.y,y,18,dt);
        h.want=nearest(h.x,h.y,s.x,s.y,s.hands[1-i].grip,sign);
        if(h.want&&(spentHolds.get(h.want)??0)>s.time)h.want=null;
        if(h.want&&pressure[i]>(h.want.kind==="ice"?.57:.47)&&h.slip===0&&!h.spent){
          h.grip=h.want;h.gripTime=0;h.x=h.grip.x;h.y=h.grip.y;
          dust(h.x,h.y,3);
        }
      }
      const a=activity[i];
      // Count strokes that move the free hand and active pulls from a grip,
      // as well as time on the analogue trigger. Neutral hovering isn't use.
      if(!wasAnchored&&!h.grip)a.movement*=clamp(Math.hypot(h.x-preX,h.y-preY)/Math.max(dt*36,.0001),0,1);
      const gripUse=h.grip?a.hold:0;
      h.moveSeconds+=dt*a.movement;
      h.holdSeconds+=dt*a.hold;
      h.effort+=dt*(a.movement+.84*a.hold);
      const standing=s.y>=baseY-.4&&!h.grip;
      const regen=standing?21:!h.grip&&a.movement<.1&&a.hold<.1?3.6:0;
      const fatigue=(.54*a.hold+1.23*a.movement+(gripUse>0?1.55+gripUse*.68:0)+
        (h.grip?.kind==="ice"?.72:0))/(1+h.strength*.087);
      h.stamina=clamp(h.stamina+(regen-fatigue)*dt,0,100);
      if(h.stamina<=0){h.grip=null;h.gripTime=0;h.spent=true;h.slip=.34;}
    }
    encounters.step(s,dt,activity);
    const contact=[];
    for(let i=0;i<2;i++){
      const f=s.feet[i],x=s.x+(i===0?-12:12)+sticks[i][0]*3;
      f.hold=footTarget(x,s.y,f.hold,i===1?s.feet[0].hold:null,floor);
      f.x=ease(f.x,f.hold?.x??x,15,dt);
      f.y=ease(f.y,f.hold?.y??Math.min(floor,s.y+25+Math.sin(s.time*7+i)*2),15,dt);
      contact.push(f.hold&&dist(f,f.hold)<5?f.hold:null);
    }
    const active=s.hands.map((h,i)=>h.grip?i:-1).filter(i=>i>=0);
    if(active.length){
      let tx=0,ty=0;
      const braced=contact.filter(Boolean).length;
      for(const i of active){
        const h=s.hands[i],a=h.grip,sign=i===0?-1:1,[ix,iy]=sticks[i];
        // An anchored arm transfers the hip toward its stroke, not the hand.
        tx+=a.x-sign*15+ix*35;
        ty+=a.y+27+iy*24;
      }
      tx/=active.length;ty/=active.length;
      s.vx=ease(s.vx,clamp((tx-s.x)*6.5,-95,95),9,dt);
      s.vy=ease(s.vy,clamp((ty-s.y)*7,-99,99)+(active.length===1&&braced===0?8:0),9,dt);
      let strain=0;
      for(const i of active){
        const h=s.hands[i],a=h.grip,sign=i===0?-1:1;
        const b={x:s.x+sign*7,y:s.y-15}, arm=dist(b,a);
        const lateral=Math.abs(a.x-s.x);
        const burden=active.length===1
          ?clamp((lateral-15)/48,0,1)*.86+clamp((arm-24)/35,0,1)*.4+(braced?0:.19)
          :clamp((arm-35)/24,0,1)*.58;
        const traction=a.kind==="ice"?-.13:a.kind==="loose"?-.07:0;
        const capacity=.38+h.pressure*.64+h.strength*.052+traction-Math.max(0,.15-h.stamina/100)*.3;
        strain=Math.max(strain,burden);
        if(burden>capacity || arm>REACH+8){
          h.grip=null;h.gripTime=0;h.slip=.27;s.vy=Math.max(s.vy,35);
          dust(h.x,h.y,6);
        }
      }
      s.strain=ease(s.strain,strain,10,dt);
    }else{
      s.vy=Math.min(179,s.vy+221*dt);
      s.vx=ease(s.vx,(sticks[0][0]+sticks[1][0])*28,3.8,dt);
      s.strain=ease(s.strain,0,9,dt);
    }
    s.x=clamp(s.x+s.vx*dt,98,300);
    s.y=Math.max(TOP,s.y+s.vy*dt);
    if(s.y===TOP&&s.vy<0)s.vy=0;
    if(s.y>=baseY){
      if(s.vy>55){
        s.landed=.27;
        if(ledge&&Math.abs(s.x-ledge.x)>57){s.x=ledge.x;s.vx=0;}
        dust(s.x,floor-4,9);
      }
      s.y=baseY;if(s.vy>0)s.vy=0;
    }
    unlockCheckpoint();
    s.metres=clamp(Math.floor((START-s.y)/3),0,1000);
    const left=s.hands[0].grip,right=s.hands[1].grip;
    const bearing=left&&!right?-1:right&&!left?1:0;
    const supported=(s.feet[1].hold?1:0)-(s.feet[0].hold?1:0);
    s.load=ease(s.load,bearing,8,dt);
    s.turn=ease(s.turn,clamp(-s.vx*.028+s.load*2+supported*.8,-4,4),7,dt);
    s.cam=ease(s.cam,clamp(s.y-132,TOP-147,FLOOR-183),4.3,dt);
  }
  function draw(c){
    const cam=Math.round(s.cam);
    if(s.finale){
      const shot=summitShot(s.finale,s.time,summitPeak);
      const zoom=shot.zoom;
      c.save();
      if(zoom>1.001){
        // Keep the head, fists, and flag in view. Deliberately cut out the knees.
        const fraction=(zoom-1)/3.16;
        const aimX=shot.x+fraction*4, aimY=shot.y-cam-32;
        c.translate(mixPoint(aimX,W*.5,fraction),mixPoint(aimY,H*.63,fraction));
        c.scale(zoom,zoom);
        c.translate(-aimX,-aimY);
      }
      drawMountain(c,cam);
      paintSummit(c,shot,cam,s.hands.map(h=>h.strength));
      c.restore();
      return;
    }
    drawMountain(c,cam);
    if(FLOOR-cam<H+12){
      const y=FLOOR-cam;
      ellipse(c,"#636c64",195,y+4,116,8);
      poly(c,"#485961",[[115,y-5],[276,y-5],[288,y+4],[282,y+10],[110,y+10],[103,y+4]]);
      poly(c,"#d39362",[[115,y-7],[276,y-7],[286,y+1],[106,y+1]]);
      rect(c,"#8a6158",108,y+2,177,6);
      rect(c,"#eab47f",119,y-6,153);
      rect(c,"#60757a",190,y-6,4,8);
      for(const x of [126,257])rect(c,"#5a5a61",x,y+5,18,2);
    }
    for(const h of localHolds(cam+H/2,H/2+8)){
      const y=h.y-cam;
      if(y<-7||y>H+7)continue;
      const w=h.w*.5, cut=h.shape*.68, active=s.hands.find(hand=>hand.grip===h), hover=s.hands.find(hand=>!hand.grip&&hand.want===h);
      poly(c,"#48504f",[[h.x-w-2,y+1],[h.x+w+2,y+1],[h.x+w-cut,y+4],[h.x-w+2,y+5]]);
      const worn=(spentHolds.get(h)??0)>s.time;
      const tone=worn?"#64574b":h.kind==="ice"?"#a2c2d0":h.kind==="loose"?"#b38a64":["#989486","#858579","#a49785"][h.tone];
      poly(c,tone,[[h.x-w,y],[h.x-w+3+cut,y-2],[h.x+w-2,y-2-cut*.3],[h.x+w,y+1],[h.x+w-cut,y+3],[h.x-w+2,y+2]]);
      line(c,active?"#e9d8b7":hover?"#e6d9ba":"#b9ae98",1,h.x-w+3+cut,y-2,h.x+w-2,y-2-cut*.3);
      if(h.shape%2===0)rect(c,"#7f8275",h.x-w,y+1,3,1);
      if(h.kind==="loose")line(c,"#735642",1,h.x-2,y-2,h.x-.5,y,h.x-2,y+2);
      if(h.kind==="ice")rect(c,"#e1eff0",h.x-w+2,y-2,3,1);
      if(active||hover){rect(c,active?"#f1e5ca":"#d4c5a1",h.x-w,y-4,2,1);rect(c,"#e6d5b5",h.x+w-2,y-4,2,1);}
    }
    const x=s.x,y=s.y-cam+Math.sin(s.landed/.27*Math.PI)*4;
    const tilt=clamp((s.hands[0].y-s.hands[1].y)*.095+s.turn*.48,-5,5);
    const torso=x+s.turn, hips=x-s.turn*.44;
    c.save(); c.globalAlpha=.32;
    ellipse(c,"#343c42",torso+5,y-7,11,20);
    for(const h of s.hands)line(c,"#343c42",3,torso+5,y-15,h.x+4,h.y-cam+3);
    c.restore();
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1, f=s.feet[i], fx=f.x,fy=f.y-cam;
      const hx=hips+sign*5,hy=y-3,dx=fx-hx,dy=fy-hy-1,span=Math.max(1,Math.hypot(dx,dy));
      const bend=Math.sqrt(Math.max(0,14*14-Math.min(span,28)**2*.25));
      const kx=(hx+fx)*.5+sign*dy/span*bend,ky=(hy+fy)*.5-sign*dx/span*bend;
      line(c,"#263644",6,hx,hy,kx,ky,fx,fy-2);
      line(c,i===0?"#647989":"#4d667a",3,hx,hy-1,kx,ky-1,fx,fy-3);
      line(c,"#87908c",1,hx-2,hy,kx-2,ky-1);
      const toe=sign*(f.hold?4:2);
      line(c,f.hold||f.y>(checkpoints[s.checkpoint-1]?.y??START)+23?"#c77d58":"#715949",3,fx-1,fy-4,fx+toe,fy-2);
      line(c,"#25353c",2,fx-2,fy,fx+toe+sign,fy);
      if(f.hold)rect(c,"#d4ad80",fx+toe-1,fy-2,3,1);
    }
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1,h=s.hands[i],hx=h.x,hy=h.y-cam;
      const sx=torso+sign*7,sy=y-16+sign*tilt;
      const d=Math.hypot(hx-sx,hy-sy);
      const bend=Math.sqrt(Math.max(0,17*17-Math.min(d,34)**2*.25))*.76;
      const ex=(hx+sx)*.5+sign*bend,ey=(hy+sy)*.5+bend*.66;
      const muscle=h.strength, upper=5+Math.round(muscle*.70), fore=4+Math.round(muscle*.41);
      const bx=sx+(ex-sx)*.43,by=sy+(ey-sy)*.43;
      line(c,"#694c4c",upper,sx,sy,ex,ey);
      line(c,"#694c4c",fore,ex,ey,hx,hy);
      line(c,"#d99c78",upper-2,sx,sy-1,ex,ey-1);
      line(c,"#d99c78",Math.max(2,fore-2),ex,ey-1,hx,hy);
      if(muscle>.45){
        ellipse(c,"#eab28a",bx,by-1,2.1+muscle*.32,1.8+muscle*.22);
        line(c,"#f0bf98",1,sx+(ex-sx)*.23,sy+(ey-sy)*.23-2,bx,by-2);
      }
      rect(c,h.grip?"#eddebd":"#dfa987",hx-2,hy-2,h.grip?5:4,h.grip?4:3);
      if(h.grip){
        for(let finger=0;finger<3;finger++)rect(c,"#b17f65",hx-2+finger*2,hy+1,1,2);
        rect(c,"#fff1c8",hx-2,hy-2,4,1);
      }else rect(c,"#ad7763",hx-1+sign,hy,2,1);
    }
    poly(c,"#51373f",[[torso-10,y-19-tilt],[torso+9,y-19+tilt],[hips+6,y-2],[hips-6,y-2]]);
    poly(c,"#a35750",[[torso-8,y-18-tilt],[torso+7,y-18+tilt],[hips+5,y-5],[hips-5,y-5]]);
    poly(c,"#c37562",[[torso-8,y-18-tilt],[torso-1,y-17],[hips-2,y-6],[hips-5,y-5]]);
    line(c,"#de8264",2,torso-7,y-17-tilt,torso+5,y-17+tilt);
    line(c,"#87505a",1,torso+3,y-14,hips+3,y-7);
    rect(c,"#313d48",hips-6,y-7,12,4);
    rect(c,"#b9a784",hips-3,y-7,4,2);
    const neck=torso+s.load;
    rect(c,"#362f3a",neck-4,y-24,8,8);
    rect(c,"#b58468",neck-3,y-22,6,5);
    rect(c,"#d8a779",neck-5,y-25,10,4);
    rect(c,"#f0bf88",neck-3,y-26,6,2);
    rect(c,"#7d635b",neck-4,y-21,8,1);
    line(c,"#4f5c5b",1,hips+4,y-8,hips+7,y-3);
    rect(c,"#5a6161",hips+5,y-6,5,6);
    rect(c,"#d3bf99",hips+6,y-7,3,2);
    for(const d of s.dust)rect(c,d.t>.25?"#e8dbc1":"#aea795",d.x,d.y-cam,1+d.t,1);
    encounters.draw(c,s,cam);
  }
  function status(){
    if(s.summit)return "Vetta · 1.000 m";
    if(s.time<s.noticeUntil){
      const sides=s.lastGrowth?.join(" + ");
      return sides?"Forza "+sides+" ↑":"Checkpoint raggiunto";
    }
    return "";
  }
  return {state:s,step,draw,status,encounters,sensation:()=>clamp(s.strain*.28+s.dust.length*.016,0,1)};
}

export const climb={
  id:"arrampicata",title:"Arrampicata",
  description:"Scala 1.000 m. Dieci checkpoint, prese fragili e bonus di magnesite per il braccio che li afferra.",
  controls:"LS / RS muovi le mani · L2 / R2 stringi · Levetta con presa: sposta il peso",
  create:createClimb,
};
