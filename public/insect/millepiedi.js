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
const radius=(count-1)*spacing*.5;
function supportHeight(x) {
  const under=strips.filter(([left,right])=>x+radius>=left && x-radius<=right);
  return under.length ? Math.min(...under.map(([, , height])=>height)) : undefined;
}
export function createMillepiedi() {
  const state={
    x:49,y:barkY(49),facing:1,wave:0,pin:0,speed:0,
    grounded:true,actionHeld:false,vx:0,vy:0,fold:0,
  };
  function step(dt,{x=0,y=0,action=false}={}) {
    dt=clamp(dt,0,.05);
    const intent=Math.abs(x)>.1 ? clamp(x,-1,1) : 0;
    const vert=Math.abs(y)>.1 ? clamp(y,-1,1) : 0;
    if(dt===0) return;
    if(state.grounded && action && !state.actionHeld){
      state.grounded=false;
      state.vx=state.speed*51;
      state.vy=-63;
      state.pin=0;
    }
    state.actionHeld=action;
    state.facing=Math.sign(intent)||state.facing;
    if(state.grounded){
      state.speed+=(intent-state.speed)*Math.min(1,dt*11);
      const head=state.x+state.facing*radius;
      const forward=head+state.speed*55*dt;
      const gap=!beneath(head)||!beneath(forward);
      const rear=state.x-state.facing*radius;
      // The short gaps still support a body stretched between two bits of
      // bark. A slower crawl can cross; lifting with R2 clears them directly.
      const slipping=gap && Math.abs(state.speed)>.61 && beneath(rear);
      state.pin+=((slipping?1:0)-state.pin)*Math.min(1,dt*16);
      state.x=clamp(state.x+(slipping?0:1)*state.speed*(gap?28:55)*dt,29,290);
      state.y=barkY(state.x);
      state.wave+=Math.abs(intent)*dt*(gap?13:24);
      state.fold*=Math.exp(-14*dt);
      return;
    }
    state.vx+=(intent*(action?82:59)-state.vx)*(1-Math.exp(-11*dt));
    if(action){
      // Held R2 supports weight but does not choose the direction; the left
      // stick maps directly to planar steering, including down to settle.
      state.vy+=(vert*72-state.vy)*(1-Math.exp(-(vert?12:5.1)*dt));
    }else{
      state.vy=Math.min(142,state.vy+(260+(vert>0?vert*60:vert*35))*dt);
    }
    const lastHeight=supportHeight(state.x);
    state.x=clamp(state.x+state.vx*dt,29,290);
    const beforeY=state.y;
    state.y=Math.max(26,state.y+state.vy*dt);
    if(state.y===26 && state.vy<0)state.vy=0;
    const surface=supportHeight(state.x);
    // Compare the unraised points of contact, not the body pixels. Keep
    // gravity active on release and do not auto-launch after a held landing.
    if(surface!==undefined && state.vy>=0 && state.y>=surface &&
       (beforeY<=surface+1 || lastHeight===undefined || lastHeight>surface || !action || vert>0)){
      state.grounded=true;
      state.y=barkY(state.x);
      state.speed=clamp(state.vx/55,-1,1);
      state.vy=0;
    }
    state.fold+=(1-state.fold)*(1-Math.exp(-11*dt));
    state.wave+=Math.abs(intent)*dt*6;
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
  const center=barkY(s.x), air=s.grounded===false;
  const fold=s.fold??0;
  if(air){
    for(let i=0;i<count;i++){
      const x=s.x+(i-(count-1)/2)*spacing, z=beneath(x)?.[2];
      if(z!==undefined) rect(g,x-1,z+1,2+(i%2),1,"#68583f");
    }
  }
  for(let i=0;i<count;i++) {
    const x=s.x+(i-(count-1)/2)*spacing, z=barkY(x);
    const arch=Math.sin(i/(count-1)*Math.PI)*3.3;
    const y=air ? s.y-5-arch+(z-center)*.19+Math.sin(s.wave-i*.46)*.6 :
      z-5+Math.sin(s.wave-i*.46)*.8;
    const kick=Math.sin(s.wave-i*.75);
    if(air){
      // Small paired legs tuck inward; no hovering leg reaches towards bark.
      line(g,x,y+1,x-kick*1.3,y+3-fold,"#342c25");
      rect(g,x+1,y+1,1,1,"#805743");
    } else if(beneath(x)) line(g,x,y+1,x+kick*2,z-1,"#332b22");
    else line(g,x,y+1,x+kick*2,y+2,"#41352a");
    disk(g,x,y,2.7,air?"#664436":"#583c30");
    rect(g,x,y-2,1,2,air?"#c18a61":"#ad7856");
  }
  const x=s.x+s.facing*count*spacing*.49,
    y=air ? s.y-5+(barkY(x)-center)*.19 : barkY(x)-5;
  disk(g,x,y,3,"#493329");
  line(g,x+s.facing,y-1,x+s.facing*6,y-5-s.pin,"#392e24");
  line(g,x+s.facing*2,y,x+s.facing*6,y-1+(air?Math.sin(t*7):0),"#392e24");
}
export function drawMillepiediPreview(g,t=0) {
  const x=107+Math.sin(t)*5, clear=10+Math.sin(t*2)*7;
  paint(g,{x,y:barkY(x)-clear,facing:1,wave:t*9,pin:0,grounded:false,fold:.82},t);
}
