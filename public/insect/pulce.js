import { rect, line, disk } from "./art.js";

const blades = [
  [30, 104, 0.3 ], [79, 83, 2.4], [129, 113, 4], [177, 80, 1.65],
  [227, 108, 3.2], [278, 85, 5.3],
];
const floor = 155;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function pose(i, t, u = 0.82) {
  const [base, height, phase] = blades[i];
  return { x: base + u*u*(7*Math.sin(t*1.6)+15*Math.sin(t*1.6+phase)), y: floor-height*u };
}

export function createPulce() {
  const state = { t:0, anchor:0, ...pose(0,0), vx:0, vy:0, facing:1, ground:false, recovery:0 };
  let held = false;
  function step(dt,{x=0,action=false}={}) {
    dt=clamp(dt,0,0.05);
    const press = action && !held;
    held=action;
    const previousT=state.t; state.t+=dt;
    if(Math.abs(x)>0.18) state.facing=Math.sign(x);
    if(state.anchor>=0) Object.assign(state,pose(state.anchor,state.t));
    if(state.ground) {
      // Walk to a root and climb back up after a missed landing.
      if(Math.abs(x)>.18) state.x=clamp(state.x+x*23*dt,6,314);
      const nearest=blades.reduce((best,[base],i)=>
        Math.abs(base-state.x)<Math.abs(blades[best][0]-state.x)?i:best,0);
      const root=blades[nearest][0];
      if(!x || Math.abs(root-state.x)<7) {
        state.recovery=Math.min(1,state.recovery+dt*1.35);
        const point=pose(nearest,state.t,state.recovery*.82);
        if(state.recovery >= 1) {
          Object.assign(state,point,{anchor:nearest,ground:false});
        } else {
          state.x+=(point.x-state.x)*Math.min(1,dt*12);
          state.y=point.y-1;
        }
      } else {
        state.recovery=0;
        state.y=floor-2;
      }
    }
    if(press && state.anchor>=0) {
      state.anchor=-1;
      state.ground=false;
      state.vx=state.facing*(60+10*Math.abs(x));
      state.vy=-104;
    }
    if(state.anchor>=0 || state.ground) return;
    const ox=state.x, oy=state.y;
    state.vx+=x*16*dt; state.vy+=358*dt;
    state.x=clamp(state.x+state.vx*dt,6,314); state.y+=state.vy*dt;
    if(state.vy>0) for(let i=0;i<blades.length;i++) {
      const now=pose(i,state.t), old=pose(i,previousT);
      const oldGap=oy-old.y;
      if(oldGap > 0 || state.y<now.y) continue;
      const f=clamp(-oldGap/(state.y-now.y-oldGap || 1),0,1);
      const offset=ox+(state.x-ox)*f-(old.x+(now.x-old.x)*f);
      if(Math.abs(offset)>7) continue;
      state.anchor=i; Object.assign(state,now,{vx:0,vy:0}); break;
    }
    if(state.anchor < 0 && state.y>=floor-2) Object.assign(state,{y:floor-2,ground:true,recovery:0,vx:0,vy:0});
  }
  return {state,step,draw:(g,t)=>paint(g,state,t)};
}
function paint(g,s,t=s.t) {
  rect(g,0,0,320,180,"#b5bd91");
  rect(g,0,80,320,78,"#a4ae80");
  for(let i=0;i<38;i++) {
    const x=(i*41+8)%320, y=113+(i*29)%44;
    line(g,x,y+34,x+Math.sin(t*0.9+i)*8,y,"#8a9b70");
  }
  const movingT=s.t ?? t;
  for(let i=0;i<blades.length;i++) {
    let a=pose(i,movingT,0);
    for(let n=1;n<=13;n++) {
      const b=pose(i,movingT,n/13);
      line(g,a.x,a.y,b.x,b.y,"#456c4b");
      if(n<11) line(g,a.x+2,a.y,b.x+2,b.y,"#678654");
      a=b;
    }
    const p=pose(i,movingT);
    line(g,p.x-3,p.y,p.x+3,p.y-2,"#a1a964");
  }
  rect(g,0,floor,320,25,"#69674c");
  for(let i=0;i<55;i++) rect(g,(i*17)%318,157+(i*11)%23,2,1,i%2?"#857c5d":"#565b43");
  const x=s.x,y=s.y;
  for(let i=0;i<3;i++) {
    const p=x-2+i*2, k=p-s.facing*(i+2);
    line(g,p,y-4,k,y-1,"#483d32"); line(g,k,y-1,p+s.facing,y,"#483d32");
  }
  disk(g,x-s.facing*2,y-6,4,"#37352d");
  disk(g,x+s.facing*2,y-7,3,"#583f34");
  rect(g,x-2,y-8,3,1,"#ab805b");
  rect(g,x+s.facing*3,y-8,1,1,"#e7d5a5");
}
export function drawPulcePreview(ctx,t=0) {
  const s={t,anchor:2,...pose(2,t),facing:1};
  paint(ctx,s,t);
}
