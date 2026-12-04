import { rect,line,disk } from "./art.js";

const W=320,H=180, count=14, spacing=3.45, length=(count-1)*spacing;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const wrap=(v,m)=>((v%m)+m)%m;
const limits=[-600,777];
const ground=x=>148+9*Math.sin((x-46)*.031)+6*Math.sin((x-48)*.061)+3*Math.sin((x-52)*.13);
// Y is the walkable top of each leaf or twig; IDs are used for coherent transfers.
const shelves=[
  [-541,-420,112,-4,"twig"],[-489,-353,78,6,"leaf"],[-392,-248,48,-12,"twig"],[-323,-207,83,0,"leaf"],
  [-269,-125,114,10,"twig"],[-224,-74,76,-4,"leaf"],[-152,14,109,4,"twig"],
  [60,182,115,3,"leaf"],[92,228,86,-6,"twig"],[144,292,56,4,"leaf"],[187,340,26,-8,"twig"],
  [244,399,4,0,"leaf"],[329,448,-25,-6,"twig"],[379,522,5,0,"leaf"],[448,587,33,9,"twig"],
  [509,658,58,-6,"leaf"],[577,729,89,6,"twig"],[634,754,116,-7,"leaf"],
  [294,433,120,7,"twig"],[421,550,100,3,"leaf"],
].map(([l,r,y,rise,type],id)=>({l,r,y,rise,type,id}));
const floor={l:limits[0],r:limits[1],type:"floor",id:-1};
const surfaces=[floor,...shelves];
function top(surface,x){
  if(surface===floor)return ground(x);
  const u=clamp((x-surface.l)/(surface.r-surface.l),0,1);
  return surface.y+surface.rise*u-(surface.type==="leaf"?5:1.5)*Math.sin(u*Math.PI);
}
const foot=(surface,x)=>top(surface,x)-4;
function rest(s){
  const chain=[];
  let x=s.x,y=foot(s.surface,x);
  chain.push({x,y,z:y+4,raised:false});
  for(let i=1;i<count;i++){
    const dx=.6*(foot(s.surface,x+1)-foot(s.surface,x-1));
    x+=s.facing*spacing/Math.hypot(1,dx);y=foot(s.surface,x);
    chain.push({x,y,z:y+4,raised:false});
  }
  return chain;
}
function pose(s){
  if(s.transfer)return s.transfer.chain.map(p=>({...p}));
  const chain=rest(s);
  // A fractional lift moves the next plate progressively. The last three
  // retain the exact rest coordinates even at maximum pressure.
  for(let i=3;i<count;i++){
    const w=clamp(s.lift-(count-1-i),0,1);
    if(w<.002)continue;
    const p=chain[i-1], base=chain[i];
    const bend=s.pitch*mix(.58,1,i/(count-1));
    const aim=Math.atan2(-Math.sin(bend),s.facing*Math.cos(bend));
    const along=Math.atan2(base.y-p.y,base.x-p.x);
    const diff=Math.atan2(Math.sin(aim-along),Math.cos(aim-along));
    const a=along+diff*w;
    chain[i]={x:p.x+Math.cos(a)*spacing,y:p.y+Math.sin(a)*spacing,z:base.z,raised:true};
  }
  return chain;
}
function sample(path,d){
  for(let j=path.length-1;j>0;j--){
    const b=path[j],a=path[j-1],len=Math.hypot(b.x-a.x,b.y-a.y);
    if(len>=d&&len>.0001)return {x:mix(b.x,a.x,d/len),y:mix(b.y,a.y,d/len)};
    d-=len;
  }
  return {...path[0]};
}
function edgeAt(s,tip){
  let nearest=null,best=9.4;
  for(const surface of surfaces){
    if(surface===s.surface)continue;
    const x=clamp(tip.x,surface.l+2,surface.r-2), y=foot(surface,x);
    const d=Math.hypot(tip.x-x,tip.y-y);
    if(d<best){best=d;nearest={surface,x,y};}
  }
  return nearest;
}
function beginTransfer(s,target,chain){
  const p=chain.at(-1),delta=target.x-(target.surface.l+target.surface.r)*.5;
  const facing=target.x+length*s.facing>target.surface.r-2||target.x+length*s.facing<target.surface.l+2?
    (delta>0?-1:1):s.facing;
  s.transfer={target,head:{x:p.x,y:p.y},path:chain.map(({x,y})=>({x,y})),chain,facing,join:true,travel:0};
  s.lift=0;s.velocity=0;s.candidate=null;
}
function migrate(s,dt){
  const t=s.transfer,p=t.head,q=t.target,dx=q.x-p.x,dy=q.y-p.y;
  if(t.join){
    const d=Math.hypot(dx,dy),v=62*dt;
    if(d<=v){p.x=q.x;p.y=q.y;t.join=false;}
    else{p.x+=dx*v/d;p.y+=dy*v/d;}
  }else{
    const x=p.x;p.x=clamp(p.x+62*t.facing*dt,q.surface.l+1,q.surface.r-1);
    p.y=foot(q.surface,p.x);t.travel+=Math.abs(p.x-x);
  }
  t.path.push({...p});
  t.chain=Array.from({length:count},(_,i)=>{
    const part=sample(t.path,(count-1-i)*spacing);
    const on=part.x>=q.surface.l&&part.x<=q.surface.r&&Math.abs(part.y-foot(q.surface,part.x))<1.6;
    return {...part,raised:!on,z:on?part.y+4:part.y+3};
  });
  const tail=t.chain[0];
  if(t.travel>=length+1||(!t.join&&Math.abs(p.x-(t.facing>0?q.surface.r-1:q.surface.l+1))<.01)){
    s.surface=q.surface;s.facing=t.facing;s.x=tail.x;
    s.transfer=null;
  }
}
function createState(){
  return {x:46,surface:floor,facing:1,wave:0,lift:0,pitch:.8,velocity:0,held:false,candidate:null,transfer:null,camX:0,camY:12};
}
export function createMillepiedi(){
  const state=createState();
  function step(raw,{x=0,y=0,pressure=0,action=false}={}){
    const dt=clamp(raw,0,.05);
    const p=pressure>0?clamp(pressure,0,1):action?1:0;
    const up=clamp(-y,-1,1);
    if(state.transfer)migrate(state,dt);
    else if(p>.065){
      const targetLift=clamp(p*11+.85*up,0,11);
      state.lift=mix(state.lift,targetLift,1-Math.exp(-11*dt));
      state.pitch=mix(state.pitch,clamp(.78+up*(up<0?1.90:.82)-x*state.facing*.56,state.surface===floor?.07:-1.22,2.63),1-Math.exp(-15*dt));
      state.velocity=0;
      state.candidate=edgeAt(state,pose(state).at(-1));
    }else{
      if(state.held&&state.candidate)beginTransfer(state,state.candidate,pose(state));
      else{
        state.candidate=null;
        state.lift=mix(state.lift,0,1-Math.exp(-17*dt));
        if(state.lift<.006)state.lift=0;
        const axis=Math.abs(x)>.105?clamp(x,-1,1):0;
        if(axis&&state.lift<.03&&Math.sign(axis)!==state.facing){
          state.x=rest(state).at(-1).x;
          state.facing=Math.sign(axis);
        }
        state.velocity=mix(state.velocity,axis*53,1-Math.exp(-12*dt));
        if(state.lift<.2){
          const lo=state.surface.l+(state.facing<0?length-7:1);
          const hi=state.surface.r-(state.facing>0?length-7:1);
          state.x=clamp(state.x+state.velocity*dt,lo,hi);
          state.wave+=Math.abs(state.velocity)*dt*.42;
        }
      }
    }
    state.held=p>.065;
    if(state.transfer)state.wave+=dt*14;
    const ps=pose(state), tip=ps.at(-1), tail=ps[0];
    const targetX=clamp((tip.x+tail.x)*.5-120,limits[0]-15,limits[1]-W+15);
    const targetY=clamp((tip.y+tail.y)*.5-110,-123,32);
    state.camX=mix(state.camX,targetX,1-Math.exp(-3.2*dt));
    state.camY=mix(state.camY,targetY,1-Math.exp(-3.8*dt));
  }
  return {state,step,pose:()=>pose(state),draw:(g,t)=>paint(g,state,t)};
}

function paint(g,s,t=0){
  const cx=s.camX,cy=s.camY;
  const r=(x,y,w,h,c)=>rect(g,x-cx,y-cy,w,h,c);
  const l=(x,y,X,Y,c)=>line(g,x-cx,y-cy,X-cx,Y-cy,c);
  const diskW=(x,y,a,c)=>disk(g,x-cx,y-cy,a,c);
  rect(g,0,0,W,H,"#494e3b");
  for(let j=0;j<9;j++)
    rect(g,0,j*20,W,20,["#3f5143","#485f49","#50654b","#596b4b","#5f6946","#626847","#606344","#5a593f","#50513b"][j]);
  for(let i=0;i<34;i++){
    const x=wrap(i*89-cx*.24,390)-40,y=wrap(68+i*29-cy*.38,190);
    const w=8+(i*29)%40;
    line(g,x,y,x+w,y-8,i%3?"#667050":"#73815b");
    if(i%4===0)disk(g,x+w,y-8,3,"#6e7954");
  }
  for(let x=Math.floor(cx/3)*3;x<=cx+W+3;x+=3){
    const y=ground(x);
    r(x,y,3,200,"#655039");
    r(x,y,3,1,"#b09a66");
    r(x,y+1,3,5,"#7f7850");
    if(wrap(x,5)<3)r(x,y+8+wrap(x*7,33),4,1,"#8c7351");
    if(wrap(x,19)<3)r(x,y+38+wrap(x,11),5,2,"#473d31");
  }
  for(let i=Math.floor((cx-20)/15);i<Math.ceil((cx+W+20)/15);i++){
    const x=i*15+wrap(i*17,8),y=ground(x);
    const h=wrap(i*29,13)+3;
    l(x,y,x-5,y-h,"#4d633f");l(x+1,y,x+4,y-h*.7,"#819356");
    if(wrap(i,4)===1){diskW(x+7,y-1,4,"#615f54");r(x+6,y-3,3,1,"#98947a");}
  }
  for(const b of shelves){
    if(b.r<cx-8||b.l>cx+W+8)continue;
    const leafy=b.type==="leaf", n=leafy?7:5;
    for(let x=Math.max(b.l,Math.floor(cx)-2);x<=Math.min(b.r,cx+W+2);x++){
      const u=(x-b.l)/(b.r-b.l), y=top(b,x), thick=leafy?2+16*Math.sin(u*Math.PI)**.8:5+3*Math.sin(u*Math.PI);
      r(x,y,1,thick,leafy?"#687c48":"#8a6c4a");
      r(x,y,1,1,leafy?"#b0a96a":"#c29965");
      r(x,y+thick-1,1,2,leafy?"#455d3e":"#4e4831");
      if(wrap(x,4)===0)r(x,y+2,1,Math.max(1,thick-4),leafy?"#78884e":"#71583d");
    }
    const mid=(b.l+b.r)*.5;
    if(leafy){
      l(b.l,top(b,b.l)+3,b.r,top(b,b.r)+5,"#98a762");
      for(let j=1;j<=n;j++){
        const x=mix(b.l,b.r,j/(n+1)), y=top(b,x);
        l(x-6,y+14,x+1,y+5,"#879456");
      }
    }else{
      for(let j=1;j<n;j++){
        const x=mix(b.l,b.r,j/n),y=top(b,x);
        l(x,y+2,x+10,y+4,"#a78555");
      }
      l(mid,top(b,mid)+4,mid+23,top(b,mid)+20,"#6b583c");
    }
  }
  const chain=pose(s),f=s.transfer?.facing??s.facing;
  for(let i=0;i<chain.length;i++){
    const {x,y,z,raised}=chain[i], kick=Math.sin(s.wave-i*.77);
    const legY=raised?y+3:z;
    l(x-1,y+1,x+kick*1.6-f,legY,"#42352b");
    r(x+kick*1.6-f,legY,2,1,raised?"#a97851":"#5f4832");
    if(i>0)l(chain[i-1].x,chain[i-1].y,x,y,"#50352c");
    diskW(x,y,2.65,i%2?"#8e5e46":"#9d694b");
    r(x,y-2,2,1,i%2?"#cb9a67":"#d6a26b");
    r(x-1,y+2,2,1,"#643d32");
  }
  const tip=chain.at(-1);
  const theta=chain.length?Math.atan2(tip.y-chain.at(-2).y,tip.x-chain.at(-2).x):0;
  diskW(tip.x,tip.y,3,"#754a36");
  r(tip.x+f,tip.y-1,1,1,"#dec383");
  const flutter=Math.sin(t*7)*.7;
  l(tip.x+f,tip.y-1,tip.x+Math.cos(theta-.41*f)*8,tip.y+Math.sin(theta-.41*f)*8+flutter,"#463a26");
  l(tip.x+f,tip.y,tip.x+Math.cos(theta+.28*f)*7,tip.y+Math.sin(theta+.28*f)*7-flutter,"#463a26");
  if(s.candidate){
    const {x,y}=s.candidate,pulse=Math.sin(t*9)*.5+.5;
    r(x-3,y+3,7,1,pulse>.5?"#eee0a1":"#d3c28a");
    r(x,y+1,1,2,"#e7d79c");
  }
}
export function drawMillepiediPreview(g,t=0){
  const s=createState();
  s.lift=5.5+4*Math.sin(t*.9);s.pitch=1.30;s.wave=t*7;
  paint(g,s,t);
}
