import { rect,line,disk } from "./art.js";
const leaves=[[54,55,18],[88,128,22],[131,73,28],[167,121,26],[207,52,24],[248,111,29],[287,80,18]];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function mouseWorld() {
  return {x:38,y:87,angle:0,stride:0,noise:0,crackle:0,vx:0,vy:0,
    wildlife:[{x:157,y:70,homeX:157,homeY:70},{x:219,y:126,homeX:219,homeY:126},{x:270,y:86,homeX:270,homeY:86}],
    sparks:[], t:0};
}
export function createTopolino() {
  const state=mouseWorld();
  function step(dt,{x=0,y=0,action=false}={}) {
    dt=clamp(dt,0,.05);
    const strength=Math.min(1,Math.hypot(x,y));
    const div=Math.max(1,Math.hypot(x,y)), move=action ? .37 : 1;
    const drive=strength>.08;
    state.vx+=((drive?x/div:0)*90*move-state.vx)*Math.min(1,dt*13);
    state.vy+=((drive?y/div:0)*90*move-state.vy)*Math.min(1,dt*13);
    state.x=clamp(state.x+state.vx*dt,12,307);
    state.y=clamp(state.y+state.vy*dt,16,167);
    const speed=Math.hypot(state.vx,state.vy);
    if(speed>4) state.angle=Math.atan2(state.vy,state.vx);
    state.stride+=speed*dt*.22;
    state.t+=dt;
    const litter=leaves.find(([l,m,r])=>Math.hypot(state.x-l,state.y-m)<r);
    const loudness=litter ? Math.max(0,(speed-39)/51):0;
    state.noise=Math.max(loudness,state.noise-dt*3);
    state.crackle-=dt;
    if(loudness>.18 && state.crackle<=0) {
      state.crackle=.14;
      for(let i=0;i<5;i++) {
        const a=i*Math.PI*.4+state.t*2;
        state.sparks.push({x:state.x,y:state.y,dx:Math.cos(a)*(14+i*4),dy:Math.sin(a)*(14+i*4),age:0});
      }
    }
    state.sparks=state.sparks.filter(p=>(p.age+=dt)<.45);
    for(const n of state.wildlife) {
      const dx=n.x-state.x, dy=n.y-state.y, dist=Math.hypot(dx,dy);
      if(dist<8 || state.noise*75>dist) {
        const d=Math.max(1,dist);
        n.x=clamp(n.x+(dx || .02)/d*66*dt,9,311);
        n.y=clamp(n.y+(dy || .02)/d*62*dt,9,171);
      } else {
        n.x+=(n.homeX-n.x)*dt*.55;
        n.y+=(n.homeY-n.y)*dt*.55;
      }
    }
  }
  return {state,step,draw:(g,t)=>paint(g,state,t)};
}
function paint(g,s,t=s.t) {
  rect(g,0,0,320,180,"#777960");
  for(let i=0;i<115;i++) {
    const x=(i*89)%318,y=(i*47)%180;
    rect(g,x,y,2+i%4,1,i%3?"#818369":"#696b56");
  }
  for(const [x,y,r] of leaves) {
    disk(g,x,y,r,"#7e7256");
    for(let i=0;i<20;i++) {
      const a=i*2.399, d=r*Math.sqrt((i+.5)/20);
      const X=x+d*Math.cos(a),Y=y+d*Math.sin(a);
      const color=["#a18c57","#665844","#b19862","#887848"][i%4];
      line(g,X-2,Y+2,X+3,Y-1,color);
      line(g,X-1,Y+3,X+2,Y,color);
    }
  }
  for(let i=1;i<=4;i++) {
    const x=12+i*60,y=20+(i*113)%158;
    line(g,x-4,y,x+13,y-12,"#4f4e3d");
    line(g,x+3,y-5,x+9,y-1,"#575442");
  }
  for(const p of s.sparks) {
    const l=p.age;
    rect(g,p.x+p.dx*l,p.y+p.dy*l,2,1,l<.2?"#ddbd84":"#ae935f");
  }
  for(const [i,n] of s.wildlife.entries()) {
    const scatter=Math.hypot(n.x-n.homeX,n.y-n.homeY)>3;
    const flutter=Math.sin(t*35+i)*(scatter?2.6:.8);
    line(g,n.x-2,n.y-1,n.x+1,n.y+1,"#494a3b");
    rect(g,n.x-1,n.y-2+flutter,1,1,"#c9b786");
    rect(g,n.x+1,n.y-2-flutter,1,1,"#c9b786");
  }
  const c=Math.cos(s.angle), d=Math.sin(s.angle);
  function pt(u,v) {return [s.x+u*c-v*d,s.y+u*d+v*c];}
  const tail=pt(-6,0), mid=pt(-11,Math.sin(s.stride*.5)*2), end=pt(-16,3);
  line(g,...tail,...mid,"#514838"); line(g,...mid,...end,"#806250");
  disk(g,...pt(-3,1),6,"#585344"); disk(g,...pt(-3,0),5,"#a39981");
  for(const side of [-1,1]) {
    const toe=pt(Math.sin(s.stride+side)*2,side*5);
    rect(g,...toe,2,1,"#514839");
    disk(g,...pt(2,side*3),2,"#735b4b");
    rect(g,...pt(2,side*3),1,1,"#bd9685");
  }
  disk(g,...pt(4,0),3,"#a79a7f");
  rect(g,...pt(5,-1),1,1,"#302b25");
  rect(g,...pt(8,0),1,1,"#604a41");
  for(let i of [-1,1]) line(g,...pt(6,i),...pt(9,3*i),"#cec3a1");
}
export function drawTopolinoPreview(g,t=0) {
  const s=mouseWorld();
  s.x=136+Math.sin(t*2)*9;
  s.y=68+Math.cos(t*2)*4;
  s.stride=t*15;
  paint(g,s,t);
}
