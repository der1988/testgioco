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

// Two submerged groves overlap with separate hanging roots. The curved green veins
// are grip surfaces; both ends of a grip follow the same animated geometry we paint.
const plantShapes = [
  { phase:.25, points:[[109,157],[106,132],[112,106],[108,82],[113,58],[112,39],[89,113],[131,99],[89,83],[131,61]],
    edges:[[0,1],[1,2],[2,3],[3,4],[4,5],[1,6,1],[2,7,1],[3,8,1],[4,9,1]] },
  { phase:1.75, points:[[229,157],[231,132],[225,107],[230,82],[222,57],[228,39],[248,119],[204,104],[252,79],[204,59]],
    edges:[[0,1],[1,2],[2,3],[3,4],[4,5],[1,6,1],[2,7,1],[3,8,1],[4,9,1]] },
  { phase:2.5, points:[[82,24],[86,42],[95,63],[76,77],[100,45]],
    edges:[[0,1],[1,2],[2,3,1],[1,4,1]] },
  { phase:3.85, points:[[255,24],[247,42],[244,63],[261,85],[231,49]],
    edges:[[0,1],[1,2],[2,3,1],[1,4,1]] },
];
function growthAt(t) {
  return plantShapes.flatMap(({ phase, points,edges })=>{
    const root=points[0][1];
    const moved=points.map(([x,y])=>{
      const flex=Math.abs(y-root)/130;
      return [x+Math.sin(t*1.04+phase+y*.012)*flex*3.4,y+Math.cos(t*1.18+phase+x*.01)*flex*1.5];
    });
    return edges.map(([a,b,leaf])=>[...moved[a],...moved[b],leaf]);
  });
}
function plantGrip(segments,index,u,side) {
  const [ax,ay,bx,by]=segments[index];
  const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy);
  return {x:ax+dx*u,y:ay+dy*u,nx:dy/d*side,ny:-dx/d*side,plant:{index,u,side}};
}
function nearSurface(x,y,base,segments) {
  let nearest, limit=7;
  function sample(ax,ay,bx,by,nx,ny,i=-1) {
    const dx=bx-ax,dy=by-ay;
    const u=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);
    const px=ax+dx*u,py=ay+dy*u;
    const d=Math.hypot(x-px,y-py);
    const span=Math.hypot(px-base.x,py-base.y);
    if(d<limit && span>=10 && span<=reach+3) {
      nearest=i<0?{x:px,y:py,nx,ny}:plantGrip(segments,i,u,
        (dy*(base.x-px)-dx*(base.y-py))>=0?1:-1);
      limit=d;
    }
  }
  for(const s of surfaces) sample(...s);
  for(const [i,[ax,ay,bx,by]] of segments.entries()) sample(ax,ay,bx,by,0,0,i);
  if(nearest) return nearest;
  // A full stick aimed past rock still finds contact along the reach, so digital
  // arrows can catch the underside when a shoot has grown close to it.
  const dx=x-base.x,dy=y-base.y,d=Math.hypot(dx,dy);
  let edgeDistance=d;
  for(const [ax,ay,bx,by,nx,ny] of surfaces.slice(0,8)) {
    const length=(ax-base.x)*nx+(ay-base.y)*ny;
    const approach=dx*nx+dy*ny;
    if(approach>=0) continue;
    const u=length/approach,px=base.x+dx*u,py=base.y+dy*u;
    const edge=(px-ax)*(bx-ax)+(py-ay)*(by-ay);
    if(u*d>=10 && u*d<edgeDistance && edge>=0 && edge<=(bx-ax)**2+(by-ay)**2) {
      nearest={x:px,y:py,nx,ny};edgeDistance=u*d;
    }
  }
  return nearest;
}
const angleDiff = (a,b) => Math.atan2(Math.sin(b-a), Math.cos(b-a));
const makeMote=i=>({
  x:i<4?[96,117,127,103][i]:31+(i*61)%259,
  y:i<4?[116,111,126,126][i]:30+(i*37)%120,
  vx:0,vy:0,phase:i*2.39,cool:0,fresh:1,pulled:0,
});
function mouth(s) {
  const q=s.candidate||s.free,p=s.base;
  const {x,y}=s.anchor?p:q;
  const angle=s.anchor?Math.atan2(p.ny,p.nx):Math.atan2(q.y-p.y,q.x-p.x);
  return {x,y,angle,cx:x+2*Math.cos(angle),cy:y+2*Math.sin(angle)};
}
function driftMotes(s,dt) {
  const head=mouth(s), reach=12+40*s.aperture;
  for(const [i,p] of s.motes.entries()) {
    if(p.cool>0) {
      p.cool=Math.max(0,p.cool-dt);
      if(p.cool>0) continue;
      const at=s.t+i*11;
      p.x=32+(at*57.17)%254;p.y=33+(at*29.49)%111;
      p.vx=0;p.vy=0;p.fresh=0;
    }
    p.fresh=Math.min(1,p.fresh+dt*1.6);
    const dx=head.cx-p.x,dy=head.cy-p.y,d=Math.hypot(dx,dy);
    const proximity=1-clamp(d/reach,0,1);
    const flow=s.aperture>.12?proximity*s.aperture:0;
    p.pulled=flow;
    const wave=s.t*1.32+p.phase;
    const den=Math.max(2,d);
    const suction=flow*(36+49*proximity);
    const curl=flow*17;
    const vx=3+4*Math.sin(wave)+dx/den*suction-dy/den*curl;
    const vy=2.7*Math.cos(wave*.79)+dy/den*suction+dx/den*curl;
    const mix=1-Math.exp(-dt*11);
    p.vx+=(vx-p.vx)*mix;p.vy+=(vy-p.vy)*mix;
    p.x+=dt*p.vx;p.y+=dt*p.vy;
    if(flow<.04){
      if(p.x>297)p.x=27;
      if(p.x<25)p.x=296;
      if(p.y>153)p.y=29;
      if(p.y<27)p.y=151;
    }
    if(s.aperture>.27&&d<2.1+s.aperture*2.4) {
      p.cool=2.05+(i%5)*.24;
      p.pulled=0;
      s.swallow=1;
    }
  }
}
const init = () => ({
  base:{x:109,y:157,nx:0,ny:-1},
  free:{x:109,y:134},
  anchor:0, t:0, candidate:undefined, flip:undefined, rings:[],
  aperture:0, swallow:0, motes:Array.from({length:27},(_,i)=>makeMote(i)),
});

export function createIdra() {
  const state=init();
  let held=false;
  function step(dt,input={}) {
    const {x=0,y=0,action=false,fix=false}=input;
    dt=clamp(dt,0,.05);
    const press=fix&&!held;
    held=fix;
    const feeding=clamp(input.pressure??Number(action),0,1);
    state.aperture+=(feeding-state.aperture)*(1-Math.exp(-dt*(feeding>state.aperture?12:19)));
    state.swallow=Math.max(0,state.swallow-dt*3.4);
    state.t+=dt;
    state.rings=state.rings.filter(p=>(p.age+=dt)<.5);
    const growth=growthAt(state.t);
    const pin=state.base.plant;
    if(pin) Object.assign(state.base,plantGrip(growth,pin.index,pin.u,pin.side));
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
      driftMotes(state,dt);
      return;
    }
    const a=Math.hypot(x,y);
    let dx=base.nx,dy=base.ny,d=23;
    if(a>.16) { dx=x/a;dy=y/a;d=18+reach*.55*Math.min(1,a); }
    const tx=base.x+dx*d,ty=base.y+dy*d;
    const spring=Math.min(1,dt*19);
    state.free.x += (tx-state.free.x)*spring;
    state.free.y += (ty-state.free.y)*spring;
    state.candidate=a>.16?nearSurface(state.free.x,state.free.y,base,growth):undefined;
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
    driftMotes(state,dt);
  }
  return {state,step,draw:(g,t)=>paint(g,state,t)};
}

function limbPath(g,a,b,t,phase,dir,open) {
  const curl=.18*Math.sin(t*4+phase)+.35*open*Math.cos(t*2.1+phase);
  const end={x:a.x+Math.cos(dir+curl)*b,y:a.y+Math.sin(dir+curl)*b};
  const elbow={x:a.x+Math.cos(dir+.2*Math.sin(t*3+phase))*b*.55,
    y:a.y+Math.sin(dir+.35*Math.cos(t*2+phase))*b*.55};
  const wrist={x:(elbow.x+end.x)*.5+Math.cos(dir+1.6)*open,y:(elbow.y+end.y)*.5+Math.sin(dir+1.6)*open};
  line(g,a.x,a.y,elbow.x,elbow.y,"#a7c594");
  line(g,elbow.x,elbow.y,wrist.x,wrist.y,"#aac88c");
  line(g,wrist.x,wrist.y,end.x,end.y,"#90ad7a");
  rect(g,end.x,end.y,1,1,"#d1dca0");
}
function paintMotes(g,s) {
  for(const [i,p] of s.motes.entries()){
    if(p.cool>0||p.fresh<.2) continue;
    if(p.pulled>.13) {
      const streak=Math.min(.09,.048+.045*p.pulled);
      line(g,p.x-p.vx*streak,p.y-p.vy*streak,p.x,p.y,p.pulled>.43?"#9ac594":"#6da184");
    }
    rect(g,p.x,p.y,i%7===0?2:1,1,p.pulled>.27?"#e0de9f":i%3?"#8cad84":"#b3c58f");
  }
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
  for(const [ax,ay,bx,by,leaf] of growthAt(s.t)) {
    const length=Math.hypot(bx-ax,by-ay),nx=(by-ay)/length,ny=(ax-bx)/length;
    if(leaf) {
      for(let i=1;i<length;i++) {
        const u=i/length,w=2+Math.sin(u*Math.PI)*4;
        const x=ax+(bx-ax)*u,y=ay+(by-ay)*u;
        line(g,x-nx*w,y-ny*w,x+nx*w,y+ny*w,"#496d50");
        line(g,x,y,x+nx*w,y+ny*w,"#729560");
      }
    } else {
      line(g,ax+nx,ay+ny,bx+nx,by+ny,"#50734f");
      line(g,ax-nx,ay-ny,bx-nx,by-ny,"#689263");
    }
    line(g,ax,ay,bx,by,leaf?"#98b176":"#abc487");
  }
  paintMotes(g,s);
  const p=s.base, q=s.candidate||s.free;
  const deltaX=q.x-p.x, deltaY=q.y-p.y;
  const bow=s.candidate?9:5;
  for(let i=0;i<=22;i++) {
    const u=i/22,wave=Math.sin(Math.PI*u)*bow;
    const v={x:p.x+deltaX*u+p.nx*wave,y:p.y+deltaY*u+p.ny*wave};
    const radius=1.6+Math.sin(Math.PI*u)*.8;
    disk(g,v.x+1,v.y+1,radius,"#466341");
    disk(g,v.x,v.y,radius,"#b6cd93");
    if(i%3===0) rect(g,v.x,v.y,1,1,"#dee3ad");
  }
  const head=mouth(s),foot=s.anchor===1?q:p,o=s.aperture;
  const crown=6+Math.round(o*2),spread=.45+o*.26;
  for(let j=0;j<crown;j++) {
    const dir=head.angle+(j-(crown-1)*.5)*spread;
    limbPath(g,head,7+2*Math.cos(j+t)+o*(3+1.5*Math.sin(j*3+t*4)),t,j,dir,o);
  }
  disk(g,head.x,head.y,2.4+o*1.1,"#b5cc90");
  disk(g,head.cx,head.cy,1.15+o*2.2,s.swallow>.48?"#eff2ac":"#d4daa0");
  if(o>.13) disk(g,head.cx,head.cy,.64+o*1.45,s.swallow>.3?"#758356":"#2d4d40");
  disk(g,foot.x,foot.y,2.4,"#91aa6c");
  if(!s.anchor) rect(g,p.x-2,p.y-1,4,2,"#d7c58c");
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
  s.candidate={x:164,y:135,nx:0,ny:-1};
  s.aperture=.31+.55*(.5+.5*Math.sin(t*2.1));
  for(let i=0;i<5;i++){
    const p=s.motes[i],a=4.15+i*.39;
    const r=6+((i*8-t*18+32000)%32);
    p.x=s.candidate.x+r*Math.cos(a);p.y=s.candidate.y+r*Math.sin(a);
    p.vx=-20*Math.cos(a);p.vy=-20*Math.sin(a);p.pulled=.42;
  }
  paint(ctx,s,t);
}
