import { rect,line,disk } from "./art.js";
const strips=[[7,72,126],[83,138,128],[154,217,119],[233,312,124]];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function beneath(x) { return strips.find(([l,r])=>x>=l && x<=r); }
function top(x,b) {
  const [l,r,y]=b, u=(x-l)/(r-l);
  if(l===7) return y+3*Math.sin(u*Math.PI*2);
  if(l===83) return y+9*Math.sin(u*Math.PI);
  if(l===154) return y-15*Math.sin(u*Math.PI)+4*Math.sin(u*Math.PI*2);
  return y-12*Math.sin(u*Math.PI*2)+7*Math.sin(u*Math.PI);
}
function barkY(x) {
  const b=beneath(x);
  if(b) return top(x,b);
  for(let i=0;i<strips.length-1;i++) {
    const [,r,y]=strips[i], [l,,Y]=strips[i+1];
    if(x>r && x<l) return y+(Y-y)*(x-r)/(l-r)+3*Math.sin(Math.PI*(x-r)/(l-r));
  }
  return x<7 ? 126:124;
}
// The curled hull bridges the narrow fissures; their rims still affect the roll.
const shellRadius=9;
function rollingFloor(x) {
  let y=200;
  for(let i=-8;i<=8;i++){
    const b=beneath(x+i);
    if(b) y=Math.min(y,top(x+i,b)+shellRadius-Math.sqrt(shellRadius**2-i*i));
  }
  return y<200?y:barkY(x);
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
  const curl=s.curl||0;
  if(curl>.001) {
    for(let i=0;i<count;i++){
      const part=chain[i];
      const a=s.angular+(i-(count-1)/2)*Math.PI*2/(count+.5);
      const x=s.x+Math.sin(a)*8.2, y=s.rollY+Math.cos(a)*7.5;
      part.x+=(x-part.x)*curl;
      part.y+=(y-part.y)*curl;
      part.rolled=curl;
    }
  }
  return chain;
}

export function createMillepiedi() {
  const state={x:49,facing:1,wave:0,pin:0,speed:0,frontAngle:0,curl:0,velocity:0,angular:0,rollY:barkY(49)-shellRadius,vy:0,air:false};
  function step(dt,{x=0,y=0,action=false,secondary=0}={}) {
    dt=clamp(dt,0,.05);
    const intent=Math.abs(x)>.1 ? clamp(x,-1,1) : 0;
    const vert=Math.abs(y)>.1 ? clamp(y,-1,1) : 0;
    const curling=secondary>.30;
    const was=state.curl;
    state.curl+=((curling?1:0)-state.curl)*(1-Math.exp(-(curling?10:12)*dt));
    if(!curling&&state.curl<.006)state.curl=0;
    if(curling||state.curl>.25) {
      if(was<.05&&curling){
        state.rollY=rollingFloor(state.x)-shellRadius;
        state.velocity=state.speed*55;
        state.vy=0;
        state.air=false;
      }
      const floor=rollingFloor(state.x)-shellRadius;
      const slope=(rollingFloor(state.x+1.5)-rollingFloor(state.x-1.5))/3;
      const dir=Math.sign(intent)||Math.sign(state.velocity);
      // Gravity speeds the shell downhill and takes energy back on climbs.
      const drive=intent*132+clamp(slope,-.85,.85)*86;
      state.velocity=clamp(state.velocity+(drive-state.velocity*(intent?1.18:.82))*dt,-105,105);
      if(!intent&&Math.abs(state.velocity)<.15)state.velocity=0;
      const next=clamp(state.x+state.velocity*dt,18,303);
      const nextFloor=rollingFloor(next)-shellRadius;
      if(next===18||next===303) state.velocity*=-.24;
      if(nextFloor<state.rollY-5&&state.air){
        state.velocity*=-.18; state.vy=0;
      }else{
        const travel=next-state.x;
        state.x=next;
        state.angular-=travel/shellRadius;
        if(!state.air && nextFloor-floor>1.8 && Math.abs(state.velocity)>51) {
          state.air=true;
          state.vy=clamp((nextFloor-floor)*16,0,24);
        }
        if(state.air){
          state.vy+=162*dt;
          state.rollY+=state.vy*dt;
          if(state.rollY>=nextFloor){state.air=false;state.rollY=nextFloor;state.vy=0;}
        }else state.rollY=nextFloor;
      }
      if(dir) state.facing=dir;
      state.speed=clamp(state.velocity/55,-1,1)*.70;
      state.frontAngle*=Math.exp(-dt*15);
      state.pin*=Math.exp(-dt*10);
      return;
    }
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
  for(const slab of strips) {
    const [a,b]=slab;
    for(let x=a;x<=b;x++) {
      const y=top(x,slab);
      const thickness=17+Math.round(4*Math.sin(x*.17));
      rect(g,x,y+thickness-3,1,6,"#39362d");
      rect(g,x,y,1,thickness,"#7e6648");
      rect(g,x,y,1,2,x%8<3?"#8e935e":"#a18a62");
      if(x%4===0) rect(g,x,y+3+x%9,3,1,"#554838");
    }
    for(let x=a+2;x<b-8;x+=18) line(g,x,top(x,slab)+7,x+7,top(x+7,slab)+11,"#aa8761");
  }
  for(let i=0;i<33;i++) {
    const x=(i*103)%318,y=150+(i*17)%28;
    rect(g,x,y,2,1,i%2?"#71634f":"#625342");
  }
  const chain=pose(s), curl=s.curl||0;
  if(curl>.35)disk(g,s.x,s.rollY,8*curl,"#4f3e35");
  for(let i=0;i<chain.length;i++) {
    const {x,y,z,raised}=chain[i];
    const kick=Math.sin(s.wave-i*.75);
    if(curl>.55) {
      disk(g,x,y,3,"#815a4a");
      rect(g,x-1,y-2,2,1,"#bb8d6a");
      continue;
    }
    const fold=clamp(1-curl*1.78,0,1);
    if(raised) {
      line(g,x,y+1,x-s.facing*(1+kick*.8)*fold,y+1+2*fold,"#342c25");
      rect(g,x+s.facing,y+1,1,1,"#805743");
    } else if(beneath(x)) line(g,x,y+1,x+kick*2*fold,y+1+(z-y-2)*fold,"#332b22");
    else line(g,x,y+1,x+kick*2*fold,y+1+fold,"#41352a");
    disk(g,x,y,2.7,raised?"#664436":"#583c30");
    rect(g,x,y-2,1,2,raised?"#c18a61":"#ad7856");
  }
  const tip=chain.at(-1), {x,y}=tip, f=s.facing;
  if(curl>.55) {
    disk(g,x,y,2,"#44352e");
    if(Math.abs(s.velocity)>46) rect(g,s.x-Math.sign(s.velocity)*(11+(t*22)%8),rollingFloor(s.x)-1,4,1,"#aa936d");
    return;
  }
  const tilt=tip.raised ? Math.min(1,s.frontAngle)*3 : 0;
  disk(g,x,y,3,"#493329");
  const flare=1-curl;
  line(g,x+f,y-1,x+f*6*flare,y-(5+s.pin+tilt)*flare,"#392e24");
  line(g,x+f*2,y,x+f*6*flare,y+(-1-tilt+(tip.raised?Math.sin(t*7):0))*flare,"#392e24");
}
export function drawMillepiediPreview(g,t=0) {
  const x=107+Math.sin(t)*11;
  const curl=clamp(Math.sin(t*.94-.85)*1.45+.13,0,1);
  paint(g,{x,facing:1,wave:t*9,pin:0,frontAngle:(.69+Math.sin(t*2)*.55)*(1-curl),
    curl,rollY:rollingFloor(x)-shellRadius,angular:-x/shellRadius,velocity:Math.cos(t)*40},t);
}
