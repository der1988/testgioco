import { disk, line, rect } from "./art.js";

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const TAU = Math.PI * 2;
const reach = 40;
// Continuous rocky rim; normals point into the water. Submerged branches form shortcuts.
const surfaces = [
  [24,139,49,157, .58,-.82], [49,157,272,157, 0,-1],
  [272,157,300,134, -.64,-.77], [300,134,300,49, -1,0],
  [300,49,273,24, -.68,.73], [273,24,44,24, 0,1],
  [44,24,23,45, .71,.71], [23,45,23,139, 1,0],
  [204,156,214,129, -.94,-.35], [214,129,203,106, -.9,.43],
  [203,106,184,99, -.34,.94], [214,129,232,114, .64,.77],
  [111,24,119,53, .96,-.27], [119,53,106,70, .8,.6],
  [119,53,143,65, -.45,.89],
];

function nearSurface(x,y,base) {
  let nearest, limit=7;
  for (const [ax,ay,bx,by,nx,ny] of surfaces) {
    const dx=bx-ax,dy=by-ay;
    const u=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);
    const px=ax+dx*u,py=ay+dy*u;
    const d=Math.hypot(x-px,y-py);
    const span=Math.hypot(px-base.x,py-base.y);
    if(d<limit && span>=10 && span<=reach+3) {
      nearest={x:px,y:py,nx,ny};
      limit=d;
    }
  }
  return nearest;
}
const angleDiff = (a,b) => Math.atan2(Math.sin(b-a), Math.cos(b-a));
const init = () => ({
  base:{x:109,y:157,nx:0,ny:-1},
  free:{x:109,y:134},
  anchor:0, t:0, candidate:undefined, flip:undefined, rings:[],
});

export function createIdra() {
  const state=init();
  let held=false;
  function step(dt,{x=0,y=0,action=false}={}) {
    dt=clamp(dt,0,.05);
    const press=action&&!held;
    held=action;
    state.t+=dt;
    state.rings=state.rings.filter(p=>(p.age+=dt)<.5);
    const base=state.base;
    if(state.flip) {
      const turn=state.flip;
      turn.elapsed+=dt;
      const p=clamp(turn.elapsed/.32,0,1);
      const ease=p*p*(3-2*p);
      const r=turn.span+(23-turn.span)*ease;
      const a=turn.angle+turn.rotation*ease;
      state.free={x:base.x+Math.cos(a)*r,y:base.y+Math.sin(a)*r};
      if(p===1) state.flip=undefined;
      return;
    }
    const a=Math.hypot(x,y);
    let dx=base.nx,dy=base.ny,d=23;
    if(a>.16) { dx=x/a;dy=y/a;d=18+reach*.55*Math.min(1,a); }
    const tx=base.x+dx*d,ty=base.y+dy*d;
    const spring=Math.min(1,dt*19);
    state.free.x += (tx-state.free.x)*spring;
    state.free.y += (ty-state.free.y)*spring;
    state.candidate=nearSurface(state.free.x,state.free.y,base);
    if(press && state.candidate) {
      const next=state.candidate;
      const angle=Math.atan2(base.y-next.y,base.x-next.x);
      const normal=Math.atan2(next.ny,next.nx);
      state.flip={elapsed:0,angle,rotation:angleDiff(angle,normal),
        span:Math.hypot(base.x-next.x,base.y-next.y)};
      state.free={x:base.x,y:base.y};
      state.base=next;
      state.anchor=1-state.anchor;
      state.candidate=undefined;
      state.rings.push({x:next.x,y:next.y,age:0});
    }
  }
  return {state,step,draw:(g,t)=>paint(g,state,t)};
}

function limbPath(g,a,b,t,phase,dir) {
  const end={x:a.x+Math.cos(dir)*b,y:a.y+Math.sin(dir)*b};
  const elbow={x:a.x+Math.cos(dir+.2*Math.sin(t*3+phase))*b*.5,
    y:a.y+Math.sin(dir+.35*Math.cos(t*2+phase))*b*.5};
  line(g,a.x,a.y,elbow.x,elbow.y,"#a7c594");
  line(g,elbow.x,elbow.y,end.x,end.y,"#90ad7a");
  rect(g,end.x,end.y,1,1,"#d1dca0");
}
function paint(g,s,t=s.t) {
  rect(g,0,0,320,180,"#315854");
  for(let y=8;y<173;y+=3){
    const shift=4*Math.sin(y*.08+t*.45);
    rect(g,9,y,302,1,y<74?"#3b625b":"#365b57");
    if(y%2===0) rect(g,101+shift,y,119,1,"#416761");
  }
  for(let i=0;i<34;i++) {
    const x=29+(i*79+t*(3+i%3))%264,y=26+(i*31+t*.9)%128;
    rect(g,x,y,1+i%3,1,i%4?"#56796a":"#779183");
  }
  rect(g,0,0,320,24,"#495044");
  rect(g,0,157,320,23,"#53584b");
  rect(g,0,24,23,133,"#444e43");
  rect(g,300,24,20,133,"#444e43");
  for(let i=0;i<80;i++) {
    const x=(i*89)%315,y=(i*29)%21;
    rect(g,x,y,2+i%8,1,i%4?"#606252":"#77745e");
    rect(g,x,159+y*.75,2+i%8,1,i%4?"#656659":"#7b765e");
  }
  for(const [i,[a,b,c,d]] of surfaces.entries()) {
    if(i<8) {
      line(g,a,b,c,d,"#9d9672");
      line(g,a,b+1,c,d+1,"#65735b");
    } else {
      line(g,a+1,b,c+1,d,"#526848");
      line(g,a,b,c,d,"#a3af74");
      if(i%2===0) line(g,(a+c)*.5,(b+d)*.5,(a+c)*.5-10,(b+d)*.5-5,"#82975c");
    }
  }
  const p=s.base, q=s.candidate||s.free;
  const deltaX=q.x-p.x, deltaY=q.y-p.y;
  const bow=s.candidate?9:5;
  let last;
  for(let i=0;i<=22;i++) {
    const u=i/22,wave=Math.sin(Math.PI*u)*bow;
    const v={x:p.x+deltaX*u+p.nx*wave,y:p.y+deltaY*u+p.ny*wave};
    const radius=1.6+Math.sin(Math.PI*u)*.8;
    disk(g,v.x+1,v.y+1,radius,"#466341");
    disk(g,v.x,v.y,radius,"#b6cd93");
    if(i%3===0) rect(g,v.x,v.y,1,1,"#dee3ad");
    if(i===21) last=v;
  }
  const head=s.anchor===1?p:q;
  const foot=s.anchor===1?q:p;
  const angle=s.anchor===1?Math.atan2(-deltaY,-deltaX):Math.atan2(q.y-last.y,q.x-last.x);
  for(let j=0;j<6;j++) limbPath(g,head,7+2*Math.cos(j+t),t,j,angle+(j-2.5)*.49);
  disk(g,head.x,head.y,2.4,"#d4daa0");
  disk(g,foot.x,foot.y,2.4,"#91aa6c");
  rect(g,p.x-2,p.y-1,4,2,"#d7c58c");
  if(s.candidate) {
    const o=s.candidate;
    for(const phase of [0,.25,.5,.75]) {
      const a=phase*TAU,r=5+Math.sin(t*6)*.8;
      rect(g,o.x+Math.cos(a)*r,o.y+Math.sin(a)*r,1,1,"#f7e096");
    }
  }
  for(const ring of s.rings) {
    for(let i=0;i<10;i++) {
      const a=i/10*TAU,r=2+ring.age*12;
      rect(g,ring.x+Math.cos(a)*r,ring.y+Math.sin(a)*r,1,1,"#a6bd8b");
    }
  }
}
export function drawIdraPreview(ctx,t=0) {
  const s=init(); s.t=t;
  s.base.x=136;
  s.candidate={x:173,y:157,nx:0,ny:-1};
  paint(ctx,s,t);
}
