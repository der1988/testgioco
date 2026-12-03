import { rect,line,disk } from "./art.js";
const strips=[[7,72,126],[83,138,128],[154,217,119],[233,312,124]];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function beneath(x) { return strips.find(([l,r])=>x>=l && x<=r); }
function barkY(x) {
  const b=beneath(x);
  if(b) return b[2];
  for(let i=0;i<strips.length-1;i++) {
    const [,r,y]=strips[i], [l,,Y]=strips[i+1];
    if(x>r && x<l) return y+(Y-y)*(x-r)/(l-r)+3*Math.sin(Math.PI*(x-r)/(l-r));
  }
  return x<7 ? 126:124;
}
const count=14, spacing=2.7;
export function createMillepiedi() {
  const state={x:49, facing:1, wave:0, pin:0, speed:0};
  function step(dt,{x=0,action=false}={}) {
    dt=clamp(dt,0,.05);
    let intent=clamp(x,-1,1)*(action ? .4 : 1);
    if(Math.abs(intent)<.1) intent=0;
    state.facing=Math.sign(intent)||state.facing;
    state.speed+=(intent-state.speed)*Math.min(1,dt*11);
    const head=state.x+state.facing*count*spacing*.49;
    const forward=head+state.speed*55*dt;
    const gap=!beneath(head)||!beneath(forward);
    const rear=state.x-state.facing*count*spacing*.49;
    // At a gap, keep the far legs rooted: fast strokes slip, slow waves bridge the gap.
    const slipping=gap && Math.abs(state.speed)>.61 && beneath(rear);
    state.pin+=((slipping?1:0)-state.pin)*Math.min(1,dt*16);
    state.x=clamp(state.x+(slipping?0:1)*state.speed*(gap?28:55)*dt,29,290);
    state.wave+=Math.abs(intent)*dt*(gap?13:24);
  }
  return {state,step,draw:(g,t)=>paint(g,state,t)};
}
function paint(g,s,t=0) {
  rect(g,0,0,320,180,"#685745");
  rect(g,0,106,320,74,"#4f4739");
  for(let i=0;i<32;i++) {
    const x=(i*47)%319, y=12+(i*17)%102;
    line(g,x,y,x+8,y+12,"#726553");
  }
  for(const [a,b,y] of strips) {
    for(let x=a;x<=b;x++) {
      const thickness=14+Math.round(4*Math.sin(x*.17));
      rect(g,x,y,1,thickness,"#7e6648");
      rect(g,x,y,1,2,x%8<3?"#8e935e":"#a18a62");
      if(x%4===0) rect(g,x,y+3+x%9,3,1,"#554838");
    }
    for(let x=a+2;x<b-8;x+=18) line(g,x,y+7,x+7,y+11,"#aa8761");
  }
  for(let i=0;i<33;i++) {
    const x=(i*103)%318,y=150+(i*17)%28;
    rect(g,x,y,2,1,i%2?"#71634f":"#625342");
  }
  for(let i=0;i<count;i++) {
    const x=s.x+(i-(count-1)/2)*spacing, z=barkY(x);
    const y=z-5+Math.sin(s.wave-i*.46)*.8;
    const kick=Math.sin(s.wave-i*.75);
    if(beneath(x)) line(g,x,y+1,x+kick*2,z-1,"#332b22");
    else line(g,x,y+1,x+kick*2,y+2,"#41352a");
    disk(g,x,y,2.7,"#583c30");
    rect(g,x,y-2,1,2,"#ad7856");
  }
  const x=s.x+s.facing*count*spacing*.49,y=barkY(x)-5;
  disk(g,x,y,3,"#493329");
  line(g,x+s.facing,y-1,x+s.facing*6,y-5-s.pin,"#392e24");
  line(g,x+s.facing*2,y,x+s.facing*6,y-1,"#392e24");
}
export function drawMillepiediPreview(g,t=0) {
  paint(g,{x:107+Math.sin(t)*5,facing:1,wave:t*9,pin:0},t);
}
