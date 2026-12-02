import { session } from "../experiments/common";
import { clamp, distance, type Point, type Palette } from "../kit";
import type { Pixels } from "../pixels";
import { odd, slide } from "./common";

function insect(d: Pixels,x:number,y:number,p:Palette,kind:number,t:number) {
  for(let j=-1;j<=1;j++) {
    const k=Math.sin(t*18+j)*2;
    d.line(x+j*3,y,x+j*5+k,y-6,p[3]);
    d.line(x+j*3,y,x+j*5-k,y+6,p[3]);
  }
  d.disk(x-4,y,kind===2?5:3,p[2]); d.disk(x+1,y,3,p[4]); d.disk(x+5,y,2,p[3]);
  d.line(x+5,y,x+9,y-4,p[4]); d.line(x+5,y,x+9,y+4,p[4]);
  if(kind===1) {d.line(x,y,x-8,y-9,p[3],2);d.line(x,y,x-8,y+9,p[3],2);d.line(x,y,x+7,y-8,p[3],2);d.line(x,y,x+7,y+8,p[3],2);}
}
function cage(d:Pixels,p:Palette) {
  for(let x=12;x<310;x+=18) {d.rect(x,28,1,5,p[2]);d.rect(x,163,1,5,p[2]);}
  d.rect(10,27,300,2,p[3]);d.rect(10,167,300,2,p[3]);
}
export const antTrail=odd("ANT TRAIL","ARROWS MOVE   HOLD A TRAIL   S CLEAR","LAY A TRAIL FROM NEST TO FOOD",3,(fx,p)=>{
 const ant={x:32,y:100}, nest={x:32,y:100}, food={x:280,y:100};
 const trail:Point[]=[]; let delivered=0,progress=0,active=false,energy=100;
 return session(p,75,{
 step(dt,i){slide(ant,i,dt,95);
 if(i.held("a")&&energy>0){
 const last=trail.at(-1);
 if(!last&&distance(ant,nest)<15 || last&&distance(ant,last)>7&&distance(ant,last)<18){trail.push({...ant});energy-=1;}
 }
 if(trail.length&&distance(trail[trail.length-1],food)<15)active=true;
 if(active){progress+=dt*10*(i.power??1);if(progress>=trail.length*2){progress=0;delivered++;fx.effect(nest.x,nest.y,p[4],"power");}}
 if(i.pressed("b")||i.pressed("s")){trail.length=0;active=false;progress=0;energy=100;}
 },
 draw(d,t){cage(d,p);d.ring(nest.x,nest.y,12,p[3]);d.disk(food.x,food.y,8,p[4]);for(const q of trail)d.disk(q.x,q.y,2,p[2]);if(active&&trail.length){const q=trail[Math.min(trail.length-1,Math.floor(Math.abs(progress-trail.length)))];insect(d,q.x,q.y,p,0,t);}insect(d,ant.x,ant.y,p,0,t);},
 hud:()=>`FOOD ${delivered}/3 TRAIL ${energy}`,score:()=>delivered*100,win:()=>delivered>=3
 });
},(d,t,p)=>{d.line(5,25,54,7,p[2]);insect(d,20+t%1*20,19,p,0,t);});
export const dragonfly=odd("DRAGONFLY","ARROWS MOVE   A INTERCEPT","DASH INTO THE PREDICTED PREY POSITION",0,(fx,p)=>{
 const a={x:160,y:100};let n=0,cool=0,dash=0,vx=0,vy=0,tx=240,ty=90;
 return session(p,60,{
 step(dt,i,t){cool=Math.max(0,cool-dt);tx=160+110*Math.sin(t*1.7+n);ty=99+49*Math.sin(t*2.3+n*2);
 if(i.pressed("a")&&cool===0){const px=160+110*Math.sin((t+.25)*1.7+n),py=99+49*Math.sin((t+.25)*2.3+n*2);const l=Math.max(1,Math.hypot(px-a.x,py-a.y));vx=(px-a.x)/l*260*(i.power??1);vy=(py-a.y)/l*260*(i.power??1);dash=.3;cool=.9;}
 if(dash>0){dash-=dt;a.x=clamp(a.x+vx*dt,18,302);a.y=clamp(a.y+vy*dt,35,159);if(distance(a,{x:tx,y:ty})<13){n++;dash=0;fx.effect(tx,ty,p[4],"power");}}else slide(a,i,dt,100);
 },
 draw(d,t){cage(d,p);d.disk(tx,ty,3,p[4]);d.ring(160+110*Math.sin((t+.25)*1.7+n),99+49*Math.sin((t+.25)*2.3+n*2),7,p[2]);insect(d,a.x,a.y,p,1,t);},
 hud:()=>`PREY ${n}/6 DASH ${cool===0?"READY":"WAIT"}`,score:()=>n*100,win:()=>n>=6
 });
},(d,t,p)=>{insect(d,25,16,p,1,t);d.disk(48,10+Math.sin(t*4)*5,2,p[4]);});
export const dungRoll=odd("DUNG ROLL","ARROWS ROLL   HOLD A BRAKE","GROW THE BALL AND DELIVER IT TO THE BURROW",2,(fx,p)=>{
 const a={x:35,y:100};let vx=0,vy=0,n=0;const bits=Array.from({length:8},(_,j)=>({x:65+j*29,y:65+(j%3)*33,used:false}));
 return session(p,65,{
 step(dt,i){const drag=i.held("a")?8:1.5;vx+=(i.x*230*(i.power??1)/(1+n*.22)-vx*drag)*dt;vy+=(i.y*230*(i.power??1)/(1+n*.22)-vy*drag)*dt;const r=5+n*1.3;a.x=clamp(a.x+vx*dt,15+r,305-r);a.y=clamp(a.y+vy*dt,32+r,162-r);
 for(const b of bits)if(!b.used&&distance(a,b)<r+5){b.used=true;n++;fx.effect(b.x,b.y,p[4],"power");}
 },
 draw(d,t){cage(d,p);d.rect(270,115,30,40,p[1]);d.ring(285,135,14,p[3]);for(const b of bits)if(!b.used)d.disk(b.x,b.y,3,p[3]);const r=5+n*1.3;d.disk(a.x,a.y,r,p[2]);d.line(a.x,a.y,a.x+Math.cos(t*5)*r,a.y+Math.sin(t*5)*r,p[4]);insect(d,a.x-r-5,a.y,p,2,t);},
 hud:()=>`MASS ${n}/8`,score:()=>n*100,win:()=>n===8&&distance(a,{x:285,y:135})<20
 });
},(d,t,p)=>{insect(d,17,20,p,2,t);d.disk(34,18,9,p[2]);d.line(34,18,34+Math.cos(t*5)*8,18+Math.sin(t*5)*8,p[4]);});
