import { disk, line, rect } from "./art.js";

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const startAngle=-Math.PI/2;
const stems=[
  {x:100,y:123,rootX:73,rootY:171},
  {x:225,y:96,rootX:247,rootY:173},
  {x:282,y:126,rootX:293,rootY:171},
];
const at=(s,f,z)=>[s.x+Math.cos(s.angle)*f-Math.sin(s.angle)*z,
  s.y+Math.sin(s.angle)*f+Math.cos(s.angle)*z];
function initial(){
  const particles=Array.from({length:43},(_,i)=>({
    x:12+(i*53)%294,y:15+(i*41)%149,vx:0,vy:0,glow:0,seed:i,
  }));
  // A pair of motes sits near the first perch, so the two currents are
  // immediately visible rather than waiting on a random spawn.
  particles.push({x:89,y:91,vx:0,vy:0,glow:0,seed:43},{x:111,y:91,vx:0,vy:0,glow:0,seed:44});
  return {x:100,y:108,vx:0,vy:0,angle:startAngle,angular:0,
    left:0,right:0,leftPhase:0,rightPhase:0,time:0,anchor:-1,near:0,particles};
}
function nearestStem(s) {
  const [x,y]=at(s,-13,0);
  let nearest=-1, d=16;
  for(const [i,stem] of stems.entries()){
    const n=Math.hypot(stem.x-x,stem.y-y);
    if(n<d){nearest=i;d=n;}
  }
  return nearest;
}

export function createRotifero(){
  const state=initial(),s=state;
  let previousFix=false;
  function step(dt,{
    pressure,secondary=0,action=false,fix=false,
  }={}){
    dt=clamp(dt,0,0.05);
    if(!dt)return;
    const edge=fix&&!previousFix;
    previousFix=fix;
    s.time+=dt;
    const smooth=1-Math.exp(-dt*11);
    s.left+=(clamp(secondary,0,1)-s.left)*smooth;
    s.right+=(clamp(pressure??Number(action),0,1)-s.right)*smooth;
    s.leftPhase += dt * (1.8+s.left*15);
    s.rightPhase -= dt * (1.8+s.right*15);
    s.near=nearestStem(s);
    if(edge) {
      if(s.anchor>=0) {
        s.anchor=-1;
        s.vx=s.vy=0;
      } else if(s.near>=0) {
        s.anchor=s.near;
        const stem=stems[s.anchor];
        const riseX=Math.cos(s.angle)*13,riseY=Math.sin(s.angle)*13;
        s.x=stem.x+riseX;
        s.y=stem.y+riseY;
        s.vx=s.vy=s.angular=0;
      }
    }
    if(s.anchor<0){
      const blend=1-Math.exp(-dt*4.8);
      s.angular+=((s.left-s.right)*3.25-s.angular)*blend;
      s.angle+=s.angular*dt;
      const thrust=(s.left+s.right)*24;
      s.vx+=(Math.cos(s.angle)*thrust-s.vx)*blend;
      s.vy+=(Math.sin(s.angle)*thrust-s.vy)*blend;
      const x=s.x+s.vx*dt,y=s.y+s.vy*dt;
      s.x=clamp(x,22,298);if(s.x!==x)s.vx*= -0.22;
      s.y=clamp(y,23,154);if(s.y!==y)s.vy*= -0.22;
    }
    const ends=[{p:at(s,9,-7),strength:s.left,spin:-1},
      {p:at(s,9,7),strength:s.right,spin:1}];
    const nx=Math.cos(s.angle), ny=Math.sin(s.angle);
    for(const p of s.particles){
      let vx=4+Math.sin(s.time*.65+p.seed*2.7)*1.8;
      let vy=Math.cos(s.time*.84+p.seed*.8)*1.25;
      let wake=0;
      for(const {p:[x,y],strength,spin} of ends){
        const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy);
        if(d>22)continue;
        // Two separate torque fields instead of a single pull-to-center.
        // Throughflow and tangential speed remain smooth at the center.
        const f=(1-d/22)**1.4*strength;
        const arm=Math.max(4,d);
        vx+=f*(spin*-dy/arm*52 - nx*8 - dx*0.49);
        vy+=f*(spin*dx/arm*52 - ny*8 - dy*0.49);
        wake=Math.max(wake,f);
      }
      p.vx+=(vx-p.vx)*smooth;p.vy+=(vy-p.vy)*smooth;
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      p.glow+=(wake-p.glow)*smooth;
      if(p.x>311)p.x=8;else if(p.x<8)p.x=311;
      if(p.y>164)p.y=12;else if(p.y<12)p.y=164;
    }
    s.near=nearestStem(s);
  }
  return {state,step,draw:(g,t=0)=>draw(g,t,s)};
}

function oval(g,x,y,rx,ry,c){
  for(let j=-ry;j<=ry;j++){
    const span=Math.floor(rx*Math.sqrt(1-(j/ry)**2));
    rect(g,x-span,y+j,2*span+1,1,c);
  }
}
function drawStem(g,t,{x,y,rootX,rootY},selected){
  let a=rootX,b=rootY;
  for(let j=1;j<=7;j++){
    const f=j/7;
    const u=rootX+(x-rootX)*f*f + Math.sin(t*0.92+j)*(1-f)*3;
    const v=rootY+(y-rootY)*f;
    line(g,a-1,b,u-1,v,"#304f49");
    line(g,a,b,u,v,selected?"#9aa778":"#628773");
    if(j%2){
      const dir=j%4===1?-1:1;
      line(g,u,v,u+dir*(8+5*f),v-5,"#5d856c");
      rect(g,u+dir*(8+5*f)-2,v-5,4,1,"#86a180");
    }
    a=u;b=v;
  }
  oval(g,x,y,4,2,"#385c55");
  rect(g,x-2,y-1,5,1,selected?"#d1c085":"#9fa981");
  rect(g,x-1,y-2,3,1,selected?"#d9d3a9":"#7f9272");
}

function rotifer(g,t,s){
  const world=(f,z)=>at(s,f,z);
  if(s.anchor>=0){
    const p=stems[s.anchor],foot=world(-10,0);
    line(g,p.x,p.y,...foot,"#d4c396");
    rect(g,p.x-1,p.y,3,1,"#b2aa87");
  }
  // Body is a translucent-looking sequence of shaded one-pixel bands.
  for(let f=-10;f<=7;f++){
    const spread=f<-6?2:f<3?4:f<6?3:2;
    for(let v=-spread;v<=spread;v++){
      const c=Math.abs(v)===spread?"#575c57":v<0?"#c5b88f":v===0?"#e2cb9e":"#ad997a";
      rect(g,...world(f,v),1,1,c);
    }
  }
  line(g,...world(-5,0),...world(1,1),"#9c7e70");
  rect(g,...world(3,-1),2,1,"#fbdf99");
  for(const side of [-1,1]){
    const flow=side<0?s.left:s.right;
    const phase=side<0?s.leftPhase:s.rightPhase;
    const [x,y]=world(8,side*5);
    disk(g,x,y,4,"#626b5d");
    disk(g,x,y,3,side<0?"#bfc9a2":"#caac87");
    rect(g,x,y,1,1,"#ededc5");
    for(let i=0;i<10;i++){
      const a=i/10*Math.PI*2+phase;
      const r=4+(i%2?flow*2:0);
      rect(g,x+Math.cos(a)*r,y+Math.sin(a)*r,1,1,i%3?"#b7c8a9":"#ece1bb");
    }
    if(flow<.135)continue;
    const [wx,wy]=world(9,side*7);
    for(let i=0;i<8;i++){
      const fraction=i/8;
      const a=phase+fraction*4.45, r=8+fraction*8*flow;
      rect(g,wx+Math.cos(a)*r,wy+Math.sin(a)*r,1,1,
        i%3===0?(side<0?"#a4bcaa":"#c4b197"):"#708e7f");
    }
  }
  const [tx,ty]=world(-12,0);
  line(g,...world(-8,0),tx,ty,"#b3a68a");
}

function draw(g,t,s){
  rect(g,0,0,320,180,"#29464d");
  rect(g,5,6,310,168,"#52746f");
  rect(g,6,6,308,50,"#5a7c77");
  rect(g,6,57,308,54,"#527670");
  rect(g,6,112,308,45,"#466c69");
  for(let i=0;i<56;i++){
    const y=9+(i*53)%146,x=8+(i*41)%295+Math.sin(t*.65+i)*4;
    rect(g,x,y,2+i%8,1,i%5?"#63837a":"#7d998a");
  }
  for(const v of stems)drawStem(g,t,v,s.anchor===stems.indexOf(v)||s.near===stems.indexOf(v));
  for (let x=6;x<314;x++) {
    const y=164+Math.sin(x*.09)*2.8+Math.sin(x*.032)*2;
    rect(g,x,y,1,173-y,"#46615a");
    rect(g,x,y,1,1,"#708475");
  }
  for(const p of s.particles){
    const c=p.glow>.12?"#e0ca9f":p.seed%3?"#9aab94":"#bac0a2";
    rect(g,p.x,p.y,p.seed%5===0?2:1,1,c);
    if(p.glow>.22&&Math.hypot(p.vx,p.vy)>9)
      rect(g,p.x-p.vx*.085,p.y-p.vy*.085,1,1,"#a4b09a");
  }
  rotifer(g,t,s);
  rect(g,6,6,308,1,"#7f9a8b");rect(g,6,173,308,1,"#65857b");
}

export function drawRotiferoPreview(g,t=0){
  const s=initial();
  s.anchor=0;s.x=100;s.y=110;
  s.left=.74+Math.sin(t*2)*.21;s.right=.56+Math.cos(t*2.2)*.27;
  s.leftPhase=t*10;s.rightPhase=-t*12;
  draw(g,t,s);
}
