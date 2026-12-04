/** Native-pixel forest course. The course data also supplies the physical geometry. */
const tau=2*Math.PI;
const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
const z0=(v,d=0)=>Number.isFinite(v)?v:d;
const memo=new WeakMap();
const grass=["#607b56","#667e59","#526c50","#69815b","#6a815d","#728760","#586f53"];
const tread=["#554538","#635140","#6d5845","#74604c","#826b52","#765d4a"];
const water=["#385e60","#3e6668","#477577","#548281","#6b9590"];
const P=(o)=>Array.isArray(o)?{x:o[0],y:o[1]}:o;
const pathFor=lot=>lot.path??lot.track??lot.centerline??lot.points??[];
function seed(x,y,k=0){return (Math.imul(x+1741,1259914201)^Math.imul(y+71,34057321)^Math.imul(k+37,8332379))>>>0;}
function near(g,x,y,r){return x+r>g.left&&x-r<g.left+g.w&&y+r>g.top&&y-r<g.top+g.h;}
function geom(lot){
  let out=memo.get(lot);
  if(out)return out;
  const source=pathFor(lot), raw=Array.isArray(source)?source:source.points??source.centerline??[];
  const p=raw.map(P).filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y));
  const half=z0(lot.roadHalfWidth,z0(lot.trackHalfWidth,z0(source.halfWidth,z0(lot.roadWidth,z0(lot.trackWidth,56))/2)));
  const edges=[];
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length], dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(len<.1)continue;
    const w=z0(a.halfWidth,z0(a.width,half*2)/2);
    edges.push({a,b,dx,dy,len,fx:dx/len,fy:dy/len,nx:-dy/len,ny:dx/len,w});
  }
  const buckets=new Map(),cell=48;
  for(const s of edges){
    const mound=s.w+17;
    for(let i=Math.floor((Math.min(s.a.x,s.b.x)-mound)/cell);i<=Math.floor((Math.max(s.a.x,s.b.x)+mound)/cell);i++)
      for(let j=Math.floor((Math.min(s.a.y,s.b.y)-mound)/cell);j<=Math.floor((Math.max(s.a.y,s.b.y)+mound)/cell);j++){
        const key=i+":"+j;
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key).push(s);
      }
  }
  out={points:p,edges,buckets,half,cell};memo.set(lot,out);
  return out;
}
function roadAt(d,x,y){
  let n=Infinity;
  for(const s of d.buckets.get(Math.floor(x/d.cell)+":"+Math.floor(y/d.cell))??[]){
    const j=clamp(((x-s.a.x)*s.fx+(y-s.a.y)*s.fy)/s.len,0,1);
    n=Math.min(n,Math.hypot(x-s.a.x-s.dx*j,y-s.a.y-s.dy*j)-s.w);
  }
  return n;
}
function ellipseWithin(a,x,y,extra=0){
  const c=Math.cos(a.angle),s=Math.sin(a.angle),dx=x-a.x,dy=y-a.y;
  return ((dx*c+dy*s)/(a.rx+extra))**2+((-dx*s+dy*c)/(a.ry+extra))**2<1;
}
function shapeFor(o){
  return {...o,rx:z0(o.rx,z0(o.radius,z0(o.length,z0(o.w,28))/2)),
    ry:z0(o.ry,z0(o.radius,z0(o.width,z0(o.h,24))/2)),angle:z0(o.angle)};
}
function basinAt(b,x,y,extra){return b.some(l=>ellipseWithin(l,x,y,extra));}
function ellipse(g,a,rx,ry,c){
  if(Math.abs(Math.sin(a.angle))<.01){g.oval(a.x,a.y,rx,ry,c);return;}
  g.poly(Array.from({length:34},(_,i)=>{
    const t=i*tau/34,u=Math.cos(t)*rx,v=Math.sin(t)*ry;
    return [a.x+u*Math.cos(a.angle)-v*Math.sin(a.angle),a.y+u*Math.sin(a.angle)+v*Math.cos(a.angle)];
  }),c);
}
function blade(g,x,y,r,a,c){
  g.line(x,y,x+Math.cos(a)*r,y+Math.sin(a)*r,c);
}
function tintBlades(g,x,y,h,c){
  g.line(x,y,x-1,y-h,c);
  g.line(x,y,x+2,y-h+1,c);
}
function ground(g,lot){
  g.rect(g.left,g.top,g.w,g.h,"#45604a");
  g.rect(0,0,lot.width,lot.height,"#617956");
  for(let j=Math.floor(Math.max(0,g.top)/33);j<=Math.floor(Math.min(lot.height,g.top+g.h)/33);j++)
    for(let i=Math.floor(Math.max(0,g.left)/45);i<=Math.floor(Math.min(lot.width,g.left+g.w)/45);i++){
      const n=seed(i,j,7),x=i*45+8+n%23,y=j*33+5+(n>>11&15);
      g.oval(x,y,16+(n>>6&15),8+(n>>19&9),n%3===0?"#69815a":n%3===1?"#5b7454":"#687f57");
    }
}
function strip(g,edge,color,expand,offset=0){
  const {a,b,nx,ny,w}=edge, radius=Math.max(1,w+expand);
  g.poly([
    [a.x+nx*(offset-radius),a.y+ny*(offset-radius)],
    [b.x+nx*(offset-radius),b.y+ny*(offset-radius)],
    [b.x+nx*(offset+radius),b.y+ny*(offset+radius)],
    [a.x+nx*(offset+radius),a.y+ny*(offset+radius)],
  ],color);
}
function road(g,d){
  const edges=d.edges.filter(({a,b,w})=>near(g,(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(a.x-b.x,a.y-b.y)/2+w+14));
  for(const [color,padding] of [["#5d5945",6],["#876c50",2],["#6d5644",0]]){
    for(const s of edges)strip(g,s,color,padding);
    for(const p of d.points){
      const w=z0(p.halfWidth,z0(p.width,d.half*2)/2)+padding;
      if(near(g,p.x,p.y,w+1))g.oval(p.x,p.y,w,w,color);
    }
  }
  for(const s of edges){
    const {w,a,b,nx,ny}=s;
    for(const side of [-1,1]){
      const f=side*w*.43;
      const wet=.5+.3*Math.sin(a.x*.041+a.y*.077)+.19*Math.sin(a.y*.11-a.x*.072);
      g.line(a.x+nx*f,a.y+ny*f,b.x+nx*f,b.y+ny*f,wet>.46?"#514337":"#5e493a",5);
      if(wet>.62)g.line(a.x+nx*f,a.y+ny*f,b.x+nx*f,b.y+ny*f,"#7f7961");
      const berm=f+side*3.1;
      g.line(a.x+nx*berm,a.y+ny*berm,b.x+nx*berm,b.y+ny*berm,"#866b50");
      const verge=side*(w-1.6);
      g.line(a.x+nx*verge,a.y+ny*verge,b.x+nx*verge,b.y+ny*verge,"#987c57");
    }
  }
}
function texture(g,d,b,lot,t){
  const rows=Math.floor(Math.max(0,g.top-3)/5),cols=Math.floor(Math.max(0,g.left-3)/6);
  for(let j=rows;j<Math.ceil(Math.min(lot.height,g.top+g.h+3)/5);j++)
    for(let i=cols;i<Math.ceil(Math.min(lot.width,g.left+g.w+4)/6);i++){
      const n=seed(i,j),x=i*6+(n>>8&3),y=j*5+(n>>13&3),dist=roadAt(d,x,y);
      if(basinAt(b,x,y,1))continue;
      if(dist<-1){
        if(n%7<4)g.rect(x,y,1+(n%4),1,tread[n%tread.length]);
        if(n%13===1){g.rect(x,y,4,2,"#4d4036");g.rect(x,y,2,1,"#94826c");}
      } else {
        g.rect(x,y,1+(n%3),1,grass[n%grass.length]);
        if(dist>1 && (n%11===2||dist<7&&n%4===0))tintBlades(g,x,y,n%4+2,dist<15?"#788452":"#4f7050");
        if(dist>12&&n%31===4)g.rect(x,y-2,1,1,["#bdab72","#b4a07c","#d4b68a"][n%3]);
      }
    }
}
function waterList(lot){
  return [
    ...(lot.lakes??[]).map(o=>({...shapeFor(o),puddle:false})),
    ...(lot.puddles??lot.mud??[]).map(o=>({...shapeFor(o),puddle:true})),
    ...(lot.water??[]).map(o=>({...shapeFor(o),puddle:Math.max(o.rx??0,o.ry??0)<27})),
  ];
}
function waters(g,lot,d,t){
  const b=waterList(lot).filter(o=>near(g,o.x,o.y,Math.max(o.rx,o.ry)+14));
  for(const a of b){
    const {x,y,rx,ry,puddle}=a;
    ellipse(g,a,rx+4,ry+3,puddle?"#7e7252":"#7d865d");
    ellipse(g,a,rx+2,ry+1,puddle?"#ada079":"#91a17a");
    ellipse(g,a,rx,ry,puddle?"#64817a":water[1]);
    ellipse(g,{...a,x:x-.8,y:y+.8},rx*.9,ry*.87,puddle?"#58817e":water[2]);
    for(let i=0;i<(puddle?20:66);i++){
      const n=seed(i,Math.floor(x+y),11),r=Math.sqrt((i+.5)/(puddle?20:66));
      const angle=i*2.399963, co=Math.cos(a.angle),si=Math.sin(a.angle);
      const u=Math.cos(angle)*rx*r*.89,v=Math.sin(angle)*ry*r*.89;
      const X=x+u*co-v*si+Math.sin(t*.6+i)*.76,Y=y+u*si+v*co;
      g.rect(X,Y,1+n%5,1,i%10===0?water[4]:i%3?water[3]:water[0]);
    }
    for(let i=0;i<18;i++){
      const side=i*2.399963,u=Math.cos(side)*(rx+1),v=Math.sin(side)*(ry+1);
      const X=x+u*Math.cos(a.angle)-v*Math.sin(a.angle),Y=y+u*Math.sin(a.angle)+v*Math.cos(a.angle);
      if(roadAt(d,X,Y)>3&&i%3===0){tintBlades(g,X,Y,4+(i%3),"#768759");g.rect(X+1,Y-3,1,1,"#b0a575");}
    }
  }
  return b;
}
function ramp(g,o){
  const L=z0(o.length,z0(o.w,24)),W=z0(o.width,z0(o.h,31)),a=z0(o.angle);
  const c=Math.cos(a),s=Math.sin(a),l=L/2,w=W/2;
  const at=(u,v)=>[o.x+c*u-s*v,o.y+s*u+c*v];
  const quad=(ink,from,to,side=0)=>g.poly([at(from,-w+side),at(to,-w+side),at(to,w-side),at(from,w-side)],ink);
  quad("#6a5842",-l,l+2,0);
  quad("#a88a5f",-l,l,.7);
  for(let u=-l+1;u<l;u+=2.5){
    const n=(u+l)/L;
    quad(n<.4?"#af9163":n<.72?"#b69a68":"#c4a873",u,Math.min(l,u+1.62),1);
    if(n>.4)g.line(...at(u,-w+2),...at(u+1,w-2),"#927650");
  }
  for(const side of [-1,1]){
    g.line(...at(-l+1,side*(w-1)),...at(l,side*(w-1)),"#d4b787");
    for(let u=-l+2;u<l;u+=5){const p=at(u,side*(w-1.3));g.rect(...p,1,1,"#71644d");}
  }
  g.line(...at(l,-w+1),...at(l,w-1),"#e2cb94",2);
  g.line(...at(l+2,-w+2),...at(l+2,w-2),"#6b624b",2);
}
function startBand(g,lot,d){
  const a=lot.start??lot.startLine??d.points[0];
  if(!a||!Number.isFinite(a.x)||!Number.isFinite(a.y)||!near(g,a.x,a.y,d.half*1.6))return;
  const forward=(d.edges[0]??{fx:1,fy:0}), f=z0(a.angle,Math.atan2(forward.fy,forward.fx));
  const cx=Math.cos(f),sy=Math.sin(f), w=z0(a.halfWidth,d.half);
  for(let k=-w+2;k<w-2;k+=3)
    for(let j=-1;j<1;j++){
      const X=a.x+cx*j*2-sy*k,Y=a.y+sy*j*2+cx*k;
      g.rect(X,Y,2,2,(Math.round(k/3)+j)%2?"#c8bea0":"#6c634f");
    }
}
export function drawRallyHabitat(g,lot,t){
  const d=geom(lot);
  ground(g,lot);
  // Light edge strata and dark ruts explain the driving line without UI.
  road(g,d);
  const b=waters(g,lot,d,t);
  texture(g,d,b,lot,t);
  for(const o of lot.ramps??[])if(near(g,o.x,o.y,Math.max(o.width??32,o.length??32)+4))ramp(g,o);
  startBand(g,lot,d);
  for(const [i,p] of (lot.checkpoints??[]).entries()){
    const a=finiteAngle(p.angle),edge=d.half+2,c=Math.cos(a),q=Math.sin(a);
    for(const side of [-1,1]){
      const x=p.x-q*edge*side,y=p.y+c*edge*side;
      if(!near(g,x,y,10))continue;
      g.line(x,y,x-1,y-6,"#655647");
      g.rect(x-1,y-6,5,3,i%2?"#b99f71":"#b99761");g.rect(x-1,y-6,4,1,"#e1c387");
      g.rect(x+2,y-5,1,1,"#9e7d52");
    }
  }
}

const finiteAngle=value=>Number.isFinite(value)?value:0;
/** Shorter race-direction stakes, only bright for the player's next gate. */
export function drawRallyGate(g,lot,state){
  const main=state.standings?.find(v=>v.id===state.car?.id);
  if(!main||main.finished)return;
  const p=lot.checkpoints?.[main.checkpoint];
  if(!p||!near(g,p.x,p.y,z0(lot.roadWidth,52)))return;
  const a=finiteAngle(p.angle),edge=z0(lot.roadWidth,52)*.5+2;
  for(const side of [-1,1]){
    const x=p.x-Math.sin(a)*edge*side,y=p.y+Math.cos(a)*edge*side;
    g.line(x,y,x-1,y-7,"#655647");
    g.rect(x-1,y-7,6,3,"#b38356");
    g.rect(x-1,y-7,5,1,"#e8c484");
    g.rect(x+1,y-6,1,1,"#f1dba0");
  }
}

export function drawRallySurface(g,lot,t){
  for(const a of waterList(lot)){
    if(!near(g,a.x,a.y,Math.max(a.rx,a.ry)+8))continue;
    const c=Math.cos(a.angle),s=Math.sin(a.angle);
    for(let i=0;i<(a.puddle?7:22);i++){
      const n=seed(Math.floor(a.x),i,29),phase=i*2.399963+t*.8;
      if(Math.sin(phase)<.42)continue;
      const u=Math.cos(i*2.399963)*a.rx*(.4+(n%17)*.025);
      const v=Math.sin(i*2.399963)*a.ry*(.5+(n%13)*.026);
      g.rect(a.x+u*c-v*s+Math.sin(phase)*2,a.y+u*s+v*c,1+n%4,1,a.puddle?"#85a69a":"#7ba498");
    }
  }
}
export function drawRallyObstacle(g,o){
  const angle=finiteAngle(o.angle),L=z0(o.length,z0(o.r,8)*2),W=z0(o.width,z0(o.r,6)*2);
  if(o.kind==="rock"||o.kind==="boulder"||o.kind==="stone"){
    const f={x:o.x+1.6,y:o.y+1.1,angle};
    ellipse(g,f,L*.53,W*.58,"#405649");
    ellipse(g,o,L*.5,W*.52,"#747b6d");
    ellipse(g,{x:o.x-1.6,y:o.y-1.2,angle},L*.39,W*.4,"#929582");
    g.line(o.x-L*.28,o.y-1.7,o.x+L*.21,o.y-2.7,"#adb097");
    g.rect(o.x+W*.15,o.y+W*.15,2,1,"#5f6b61");
    return true;
  }
  if(o.kind==="log"||o.kind==="wood"){
    const c=Math.cos(angle),s=Math.sin(angle);
    const end=(v,k)=>[o.x+c*v-s*k,o.y+s*v+c*k];
    g.poly([end(-L/2,-W/2),end(L/2,-W/2),end(L/2,W/2),end(-L/2,W/2)],"#71634a");
    for(let i=1;i<W-1;i+=2)g.line(...end(-L/2,-W/2+i),...end(L/2,-W/2+i),i%3?"#8a7753":"#7f6d4d");
    for(const k of [-1,1]){
      const [x,y]=end(k*L/2,0);
      g.oval(x,y,W*.35,W*.5,"#a18c63");g.rect(x,y,1,1,"#665a47");
    }
    return true;
  }
  return false;
}

export function paintRallyMotion(g,state){
  const paintPuffs=motes=>{
    for(const p of motes){
      if(!near(g,p.x,p.y,12))continue;
      const age=z0(p.age),life=Math.max(.01,z0(p.life,.5)),f=clamp(age/life,0,.99);
      const watery=p.kind==="water"||p.kind==="spray";
      const muddy=p.kind==="mud";
      const paint=watery?["#c7dfd0","#9ebeb2","#71998f","#567d79"]:muddy?["#9b795a","#806046","#644d3e","#5c4b38"]:["#d2b88a","#c7a77b","#ab8a63","#a0825a"];
      const c=paint[Math.floor(f*4)],z=Math.max(0,z0(p.z));
      const lifted=z>0?z*.85:Math.max(0,(watery?13:muddy?10:7)*Math.sin(f*Math.PI));
      g.rect(p.x,p.y-lifted,f<.4?2:1,muddy&&f<.55?2:1,c);
      if(f<.25)g.line(p.x-z0(p.vx)*.04,p.y-lifted-z0(p.vy)*.04,p.x,p.y-lifted,paint[1]);
    }
  };
  paintPuffs(state.spray??state.splashes??[]);
  paintPuffs(state.dust??[]);
}
