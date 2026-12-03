import { disk, line, rect } from "./art.js";
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const center = s => ({ x: 158 + s.leanX * 23, y: 96 + s.leanY * 13 });
const tip = (s, c, i) => {
  const a = i * Math.PI / 10 + 0.13, r = (0.32 + s.aperture * 0.68) * (21 + i % 4 * 3);
  return {x:c.x + Math.cos(a)*r + s.flow*0.16 + Math.sin(s.t*2+i)*2,
    y:c.y - Math.sin(a)*r + Math.sin(s.t*2+i+1)*2};
};
const particle = (i, x = i * 59 % 320) => ({x, y:39 + i*37%88, age:0, i});
const initial = () => ({t:0, flow:17, aperture:0, leanX:0, leanY:0, pulse:0,
  particles:Array.from({length:20},(_,i)=>particle(i))});

export function createAnemone(){
  const state = initial(), s=state;
  return {state, step(dt,{aim,pressure,action=false}={}){
    dt=clamp(dt,0,0.05); s.t+=dt; s.flow=24*Math.sin(s.t*0.33+0.8);
    const f=1-Math.exp(-7*dt), x=aim?.x??0, y=aim?.y??0, mag=Math.max(1,Math.hypot(x,y));
    s.leanX+=(x/mag-s.leanX)*f; s.leanY+=(y/mag-s.leanY)*f;
    s.aperture+=(clamp(pressure??Number(action),0,1)-s.aperture)*f;
    s.pulse=Math.max(0,s.pulse-dt);
    const c=center(s), tips=Array.from({length:10},(_,i)=>tip(s,c,i));
    for (const [j,p] of s.particles.entries()) {
      if(p.age>0){
        p.age-=dt; p.x+=(c.x-p.x)*f; p.y+=(c.y-p.y)*f;
        if(p.age<=0){s.pulse=.4;s.particles[j]=particle(p.i,s.flow>0?-7:327);}
        continue;
      }
      p.x+=(s.flow+Math.sin(s.t+p.i)*3)*dt;
      p.y=clamp(p.y+Math.cos(s.t+p.i*2.7)*3.1*dt,12,150);
      if(p.x>328)p.x=-7; if(p.x < -8)p.x=327;
      if(s.aperture>.18&&tips.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<2+s.aperture*4))p.age=.7;
    }
  }, draw:(g,t)=>draw(g,t,s)};
}

function draw(g,t=0,s) {
  rect(g,0,0,320,180,"#263e43");rect(g,6,6,308,168,"#35585a");
  for(let i=0;i<80;i++){
    const x=12+i*89%265+Math.sin(t*.8+i)*5,y=9+i*37%142;
    rect(g,x,y,2+i*11%21,1,i%4?"#3e6260":"#4e7169");
  }
  for(let i=0;i<15;i++){
    const x=12+i*21,y=162-i%4,h=14+i*27%35,wave=Math.sin(t+i)*4+s.flow*.16;
    line(g,x,y,x+wave,y-h,"#537761");rect(g,x+wave-2,y-h,5,2,"#63876a");
    line(g,x+wave/2,y-h*.5,x+wave/2-5,y-h*.71,"#63876a");
  }
  for(const [x,y,r] of [[37,156,15],[67,163,11],[125,159,17],[158,145,20],[181,160,20],[239,163,12],[277,158,17]]){
    disk(g,x,y,r,"#304d48");disk(g,x-1,y-2,r-2,"#597168");
    line(g,x-r*.48,y-r*.56,x+r*.35,y-r*.58,"#708379");
  }
  rect(g,6,166,308,8,"#485e55");
  for(let x=12;x<305;x+=8)rect(g,x,168+x%5,3,1,"#627970");
  const c=center(s);
  for(let i=0;i<=26;i++){
    const p=i/26, x=158+(c.x-158)*p*p,y=140+(c.y-140)*p,r=5+Math.sin(p*Math.PI)*2;
    disk(g,x,y,r,"#705964");disk(g,x-1,y-1,r-2,i%3?"#a57570":"#bc8b80");
  }
  for(let i=0;i<10;i++){
    const q=tip(s,c,i),x=c.x+(q.x-c.x)*.54-s.flow*.14,y=c.y+(q.y-c.y)*.65+2;
    for(const k of [1,0]){
      const color=k?"#79595f":i%2?"#cf9b83":"#ba8d87";
      line(g,c.x+Math.cos(i*.32)*4,c.y+k,x,y+k,color);
      line(g,x,y+k,q.x,q.y+k,color);
    }
    rect(g,q.x,q.y,2,2,"#efbea1");
  }
  disk(g,c.x,c.y,4,s.pulse>0?"#dfa47c":"#b98b84");
  rect(g,c.x-2,c.y,5,2,"#775967");
  for(const p of s.particles)if(p.x>=8&&p.x<311)rect(g,p.x,p.y,p.age>0?2:1,1,p.age>0?"#ffdbab":"#9eb59b");
}

export function drawAnemonePreview(g,t=0){
  const s=initial();s.t=t;s.aperture=.73+Math.sin(t*1.6)*.25;s.leanX=Math.sin(t)*.5;
  draw(g,t,s);
}
