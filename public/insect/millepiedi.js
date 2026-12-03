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
const rearCount=8;

function pose(s) {
  const part=(i)=>{
    const x=s.x+s.facing*(i-(count-1)/2)*spacing, z=barkY(x);
    return {x,y:z-5+Math.sin(s.wave-i*.46)*.8,z,raised:false};
  };
  const chain=Array.from({length:count},(_,i)=>part(i));
  // Articulate only the plates ahead of the planted hinge. The rest of
  // the chain is identical to the walking pose, including on uneven bark.
  if(s.frontAngle>.005) {
    for(let i=rearCount;i<count;i++) {
      const parent=chain[i-1], base=chain[i];
      const bend=s.frontAngle*(.48+.52*(i-rearCount+1)/(count-rearCount));
      const x=parent.x+s.facing*spacing*Math.cos(bend);
      const y=Math.min(parent.y-spacing*Math.sin(bend),base.y);
      chain[i]={x,y,z:barkY(x),raised:true};
    }
  }
  return chain;
}

export function createMillepiedi() {
  const state={x:49,facing:1,wave:0,pin:0,speed:0,frontAngle:0};
  function step(dt,{x=0,y=0,action=false}={}) {
    dt=clamp(dt,0,.05);
    const intent=Math.abs(x)>.1 ? clamp(x,-1,1) : 0;
    const vert=Math.abs(y)>.1 ? clamp(y,-1,1) : 0;
    if(!action && state.frontAngle<.07) state.facing=Math.sign(intent)||state.facing;
    const reach=state.facing*intent;
    const target=action ? clamp(.78-vert*.97-reach*.38,0,1.98) : 0;
    state.frontAngle+=(target-state.frontAngle)*(1-Math.exp(-(action?15:18)*dt));
    if(state.frontAngle<.005 && !target) state.frontAngle=0;
    // The front can curl backwards while held without flipping the feet
    // that are holding the bark. Push forward to inch across with those feet.
    const crawl=action ? state.facing*Math.max(0,reach)*.42 : intent;
    state.speed+=(crawl-state.speed)*Math.min(1,dt*11);
    const head=state.x+state.facing*radius;
    const forward=head+state.speed*55*dt;
    const gap=!beneath(head)||!beneath(forward);
    const rear=state.x-state.facing*radius;
    const slipping=gap && Math.abs(state.speed)>.61 && beneath(rear);
    state.pin+=((slipping?1:0)-state.pin)*Math.min(1,dt*16);
    state.x=clamp(state.x+(slipping?0:1)*state.speed*(gap?28:55)*dt,29,290);
    state.wave+=Math.abs(crawl)*dt*(gap?13:24);
  }
  return {state,step,pose:()=>pose(state),draw:(g,t)=>paint(g,state,t)};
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
  const chain=pose(s);
  for(let i=0;i<chain.length;i++) {
    const {x,y,z,raised}=chain[i];
    const kick=Math.sin(s.wave-i*.75);
    if(raised) {
      line(g,x,y+1,x-s.facing*(1+kick*.8),y+3,"#342c25");
      rect(g,x+s.facing,y+1,1,1,"#805743");
    } else if(beneath(x)) line(g,x,y+1,x+kick*2,z-1,"#332b22");
    else line(g,x,y+1,x+kick*2,y+2,"#41352a");
    disk(g,x,y,2.7,raised?"#664436":"#583c30");
    rect(g,x,y-2,1,2,raised?"#c18a61":"#ad7856");
  }
  const tip=chain.at(-1), {x,y}=tip, f=s.facing;
  const tilt=tip.raised ? Math.min(1,s.frontAngle)*3 : 0;
  disk(g,x,y,3,"#493329");
  line(g,x+f,y-1,x+f*6,y-5-s.pin-tilt,"#392e24");
  line(g,x+f*2,y,x+f*6,y-1-tilt+(tip.raised?Math.sin(t*7):0),"#392e24");
}
export function drawMillepiediPreview(g,t=0) {
  paint(g,{x:107+Math.sin(t)*5,facing:1,wave:t*9,pin:0,frontAngle:.69+Math.sin(t*2)*.55},t);
}
