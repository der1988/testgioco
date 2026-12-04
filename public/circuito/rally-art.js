/** Native-pixel off-road stadium. The physics layout also defines the course geometry. */
const tau=2*Math.PI;
const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
const z0=(v,d=0)=>Number.isFinite(v)?v:d;
const memo=new WeakMap();
const infield=["#835438","#8f5a3d","#7f5138","#925c3e","#8b583b","#8c593e","#7c5039"];
const tread=["#ad6e3d","#b97844","#bf8049","#c3874c","#c99054","#ce975b"];
const water=["#3b4669","#48597f","#52739a","#648db0","#abbbd0"];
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
function grandstand(g,x,y,w,flip){
  const row=flip?-1:1;
  g.rect(x-4,y-15,w+8,31,"#1d2027");
  g.rect(x,y-14,w,27,"#55515b");
  for(let k=-12;k<13;k+=6){
    g.rect(x+2,y+k,w-4,2,k%4?"#878593":"#afb2ad");
    g.rect(x+2,y+k+2,w-4,3,"#383840");
  }
  for(let i=3;i<w-3;i+=4){
    const idx=seed(i,x,64);
    if(i%42<8)continue;
    for(let j=0;j<4;j++){
      const n=(idx >>> (j*5))&31;
      if(n<7)continue;
      const X=x+i+(n&1),Y=y-10+j*6;
      g.rect(X,Y,2,1,["#ece0b8","#d2aca0","#8eaa9b","#758fac","#dca365","#a9665a"][n%6]);
      g.rect(X,Y+1,2+(n&1),2,["#bd5945","#476b85","#cc994e","#ab8a94","#566781","#c2b3a5"][n%6]);
    }
  }
  for(let i=8;i<w-6;i+=42){
    g.rect(x+i,y-12,5,24,"#666575");
    for(let j=-10;j<13;j+=4)g.rect(x+i,y+j,5,1,"#a4a0a2");
  }
  g.rect(x,y+row*14-1,w,3,"#262731");
  g.rect(x,y+row*14-2,w,1,"#a9a0a0");
}
function arenaWall(g,lot){
  const W=lot.width,H=lot.height;
  g.rect(9,8,W-18,H-16,"#252531");
  g.rect(16,12,W-32,H-24,"#645165");
  g.rect(21,19,W-42,H-38,"#302b36");
  g.rect(27,30,W-54,H-60,"#68422d");
  g.rect(33,34,W-66,H-69,"#a8754c");
  g.rect(38,42,W-76,H-89,"#88553a");
  for(const y of [27,H-27]){
    g.rect(27,y-2,W-54,5,"#302938");
    g.rect(28,y-2,W-56,1,"#b09285");
    for(let x=28;x<W-28;x+=12)g.rect(x,y,5,2,"#816874");
  }
  for(const x of [24,W-30]){
    g.rect(x,32,5,H-64,"#272632");
    g.rect(x+1,32,2,H-64,"#a28a7f");
    for(let y=39;y<H-35;y+=14)g.rect(x,y,6,2,"#69566b");
  }
}
function ground(g,lot){
  g.rect(g.left,g.top,g.w,g.h,"#252531");
  arenaWall(g,lot);
  for(let j=Math.floor(Math.max(32,g.top)/28);j<=Math.floor(Math.min(lot.height-40,g.top+g.h)/28);j++)
    for(let i=Math.floor(Math.max(38,g.left)/36);i<=Math.floor(Math.min(lot.width-46,g.left+g.w)/36);i++){
      const n=seed(i,j,7),x=clamp(i*36+8+n%24,54,lot.width-53),y=clamp(j*28+5+(n>>11&15),53,lot.height-53);
      if(n%7<4)g.oval(x,y,12+(n>>6&7),5+(n>>19&3),infield[n%infield.length]);
    }
}
function arenaDetails(g,lot,d){
  const W=lot.width,H=lot.height;
  const Wstand=Math.max(66,Math.min(190,(W-190)/3));
  for(const y of [22,H-22]){
    for(const f of [.18,.5,.82])grandstand(g,Math.round(W*f-Wstand/2),y,Wstand,y>H/2);
  }
  for(const side of [0,1]){
    const x=side?W-20:20;
    for(const y of [42,H*.5,H-44]){
      g.rect(x-6,y-5,16,10,"#211f29");
      g.rect(x-6,y-6,13,9,"#776574");
      g.rect(x-4,y-9,10,7,"#d1a96a");
      g.rect(x-4,y-9,10,2,"#f8deb4");
      g.rect(x-4,y-5,10,1,"#f4cb82");
    }
  }
  const signs=[
    ["#437486","#a0d4c3"],["#aa5240","#e6bd77"],["#666285","#ccc0c8"],
  ];
  for(const y of [44,H-44]){
    for(let i=0;i<5;i++){
      const x=Math.round(W*(.11+i*.194));
      if(roadAt(d,x,y)<10)continue;
      const [dark,light]=signs[(i+(y>H/2?1:0))%3];
      g.rect(x-15,y,32,8,"#573f36");
      g.rect(x-15,y-2,30,7,dark);
      g.rect(x-15,y-2,30,1,light);
      for(let j=0;j<5;j++)g.rect(x-11+j*5,y+1,3+(j%2),1,light);
    }
  }
}
function infieldPaint(g,lot,d){
  const x=Math.round(lot.arenaLabel?.x??lot.width*.5),y=Math.round(lot.arenaLabel?.y??lot.height*.5);
  // A low-contrast, painted venue mark; never overlap the road on another layout.
  if([[-74,-25],[74,-25],[-74,25],[74,25],[0,0],[-60,0],[60,0]].some(([u,v])=>roadAt(d,x+u,y+v)<15))return;
  const glyphs={
    R:["1110","1001","1110","1010","1001"], A:["0110","1001","1111","1001","1001"],
    L:["1000","1000","1000","1000","1111"], Y:["1001","1001","0110","0010","0010"],
    B:["1110","1001","1110","1001","1110"], F:["1111","1000","1110","1000","1000"],
    O:["0110","1001","1001","1001","0110"], D:["1110","1001","1001","1001","1110"],
  };
  function letters(word,size,Y,c){
    const shift=(word.length*5-1)*size/2;
    for(const [i,char] of [...word].entries())for(const [r,row] of glyphs[char].entries())
      for(let j=0;j<row.length;j++)if(row[j]==="1")g.rect(x-shift+(i*5+j)*size,Y+r*size,size,size,c);
  }
  g.line(x-71,y-22,x+71,y-22,"#aa7252",2);
  letters("OFFROAD",4,y-15,"#a67050");
  letters("LAB",2,y+12,"#b4835a");
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const u=x+s*(23+4*i);
      g.rect(u,y+15+(i&1)*2,3,2,i%2?"#9b664c":"#b77c55");
    }
    g.line(x+s*50,y+25,x+s*70,y+25,"#a76f4c",2);
  }
}
function gridMarks(g,lot){
  for(const c of [lot.spawn,...(lot.obstacles??[]).filter(o=>o.kind==="car")]){
    if(!c)continue;
    const a=finiteAngle(c.angle),co=Math.cos(a),si=Math.sin(a);
    const at=(u,v)=>[c.x+co*u-si*v,c.y+si*u+co*v];
    const l=z0(c.length,22)*.55,w=z0(c.width,12)*.65;
    for(const side of [-1,1]){
      g.line(...at(-l,w*side),...at(-l+6,w*side),"#d9b688");
      g.line(...at(-l,w*side),...at(-l,(w-5)*side),"#d9b688");
      g.line(...at(l,w*side),...at(l-5,w*side),"#e0bc90");
    }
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
  for(const [color,padding] of [["#69432e",9],["#945336",7],["#ac6340",4],["#e2a264",1],["#c2854c",-3]]){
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
      g.line(a.x+nx*f,a.y+ny*f,b.x+nx*f,b.y+ny*f,wet>.46?"#986238":"#ad7142",5);
      if(wet>.62)g.line(a.x+nx*f,a.y+ny*f,b.x+nx*f,b.y+ny*f,"#a97044");
      const berm=f+side*3.1;
      g.line(a.x+nx*berm,a.y+ny*berm,b.x+nx*berm,b.y+ny*berm,"#d19a5e");
      const verge=side*(w-1.6);
      g.line(a.x+nx*verge,a.y+ny*verge,b.x+nx*verge,b.y+ny*verge,"#efb77d");
      const bank=side*(w+5.4), shaded=ny*side>.14;
      g.line(a.x+nx*bank,a.y+ny*bank,b.x+nx*bank,b.y+ny*bank,shaded?"#794831":"#c48151",2);
      if(seed(Math.round(a.x),Math.round(a.y),31)%3){
        g.line(a.x+nx*bank,a.y+ny*bank,a.x+nx*(bank+side*2.7),a.y+ny*(bank+side*2.7),shaded?"#a46143":"#de9d63");
      }
    }
  }
}
function texture(g,d,b,lot){
  const rows=Math.floor(Math.max(0,g.top-3)/5),cols=Math.floor(Math.max(0,g.left-3)/6);
  for(let j=rows;j<Math.ceil(Math.min(lot.height,g.top+g.h+3)/5);j++)
    for(let i=cols;i<Math.ceil(Math.min(lot.width,g.left+g.w+4)/6);i++){
      const n=seed(i,j),x=i*6+(n>>8&3),y=j*5+(n>>13&3),dist=roadAt(d,x,y);
      if(basinAt(b,x,y,1))continue;
      if(x<33||y<38||x>lot.width-33||y>lot.height-37)continue;
      if(dist<-2){
        if(n%7<4)g.rect(x,y,1+(n%4),1,tread[n%tread.length]);
        if(n%21===1){g.rect(x,y,4,2,"#a16038");g.rect(x,y,2,1,"#dda361");}
      } else if(dist>9){
        g.rect(x,y,1+(n%3),1,infield[n%infield.length]);
        if(n%29===4){g.rect(x,y,3,2,"#694c3d");g.rect(x,y-1,2,1,"#aa7551");}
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
function waters(g,lot,t){
  const b=waterList(lot).filter(o=>near(g,o.x,o.y,Math.max(o.rx,o.ry)+14));
  for(const a of b){
    const {x,y,rx,ry,puddle}=a;
    ellipse(g,a,rx+5,ry+4,"#9f5838");
    ellipse(g,a,rx+3,ry+2,"#d09260");
    ellipse(g,a,rx,ry,water[0]);
    ellipse(g,{...a,x:x-.8,y:y+.8},rx*.91,ry*.85,water[2]);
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
      if(i%3===0){g.rect(X,Y,3,1,"#deb180");g.rect(X+1,Y+1,2,1,"#ad6e53");}
    }
  }
  return b;
}
function ramp(g,o){
  const L=z0(o.length,z0(o.w,24)),W=z0(o.width,z0(o.h,31)),a=z0(o.angle);
  const c=Math.cos(a),s=Math.sin(a),l=L/2,w=W/2;
  const at=(u,v)=>[o.x+c*u-s*v,o.y+s*u+c*v];
  const quad=(ink,from,to,side=0)=>g.poly([at(from,-w+side),at(to,-w+side),at(to,w-side),at(from,w-side)],ink);
  quad("#6d3e2d",-l,l+4,0);
  quad("#c4834b",-l,l,.7);
  for(let u=-l+1;u<l;u+=2.5){
    const n=(u+l)/L;
    quad(n<.4?"#ce8f51":n<.72?"#dc9e60":"#ecc185",u,Math.min(l,u+1.62),1);
    if(n>.4)g.line(...at(u,-w+2),...at(u+1,w-2),"#b9794b");
  }
  for(const side of [-1,1]){
    g.line(...at(-l+1,side*(w-1)),...at(l,side*(w-1)),"#e8aa73");
    for(let u=-l+2;u<l;u+=5){const p=at(u,side*(w-1.3));g.rect(...p,1,1,"#ab6a43");}
  }
  g.line(...at(l,-w+1),...at(l,w-1),"#ffe0a4",2);
  g.line(...at(l+2,-w+2),...at(l+2,w-2),"#6e412c",2);
}
function startBand(g,lot,d){
  const a=lot.start??lot.startLine??d.points[0];
  if(!a||!Number.isFinite(a.x)||!Number.isFinite(a.y)||!near(g,a.x,a.y,d.half*1.6))return;
  const forward=(d.edges[0]??{fx:1,fy:0}), f=z0(a.angle,Math.atan2(forward.fy,forward.fx));
  const cx=Math.cos(f),sy=Math.sin(f), w=z0(a.halfWidth,d.half);
  const at=(u,v)=>[a.x+cx*u-sy*v,a.y+sy*u+cx*v];
  for(let k=-w+2,row=0;k+4<=w-2;k+=4,row++)
    for(let j=-1;j<1;j++){
      const u=j*4;
      g.poly([at(u,k),at(u+4,k),at(u+4,k+4),at(u,k+4)],
        (row+j)&1?"#fbe3b6":"#433438");
    }
  for(const side of [-1,1]){
    const [x,y]=at(0,side*(w+6));
    g.oval(x+3,y+1,6,4,"#704735");g.rect(x-2,y-13,4,15,"#342f38");
    g.rect(x-1,y-12,1,12,"#e8c69b");g.rect(x-3,y-17,7,5,"#74435e");
    g.rect(x-3,y-17,7,2,"#e3ad68");
  }
}
export function drawRallyHabitat(g,lot,t){
  const d=geom(lot);
  ground(g,lot);
  // Light edge strata and dark ruts explain the driving line without UI.
  road(g,d);
  const b=waters(g,lot,t);
  texture(g,d,b,lot);
  arenaDetails(g,lot,d);
  infieldPaint(g,lot,d);
  for(const board of lot.boards??[]){
    if(!near(g,board.x,board.y,20)||roadAt(d,board.x,board.y)<8)continue;
    const c=Math.cos(board.angle),s=Math.sin(board.angle);
    const pt=(u,v)=>[board.x+c*u-s*v,board.y+s*u+c*v];
    g.oval(board.x+2,board.y+3,14,5,"#5b3734");
    g.poly([pt(-13,-5),pt(13,-5),pt(13,5),pt(-13,5)],"#3a2a35");
    g.poly([pt(-12,-4),pt(12,-4),pt(12,3),pt(-12,3)],"#a95039");
    for(const u of [-8,-1,6]){
      g.line(...pt(u-2,-2.5),...pt(u+1,0),"#ffcf80",2);
      g.line(...pt(u+1,0),...pt(u-2,2.5),"#ffcf80",2);
    }
  }
  gridMarks(g,lot);
  for(const o of lot.ramps??[])if(near(g,o.x,o.y,Math.max(o.width??32,o.length??32)+4))ramp(g,o);
  startBand(g,lot,d);
  for(const [i,p] of (lot.checkpoints??[]).entries()){
    const a=finiteAngle(p.angle),edge=d.half+2,c=Math.cos(a),q=Math.sin(a);
    for(const side of [-1,1]){
      const x=p.x-q*edge*side,y=p.y+c*edge*side;
      if(!near(g,x,y,10))continue;
      g.line(x,y,x-1,y-5,"#664335");
      g.rect(x-1,y-5,4,3,i%2?"#b77a56":"#bd8760");g.rect(x-1,y-5,4,1,"#db9e68");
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
    g.line(x,y,x-1,y-8,"#763e35",2);
    g.rect(x-2,y-9,8,4,"#f8c36c");
    g.rect(x-2,y-9,8,1,"#fff1c8");
    g.rect(x+1,y-7,3,2,"#d78049");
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
      g.rect(a.x+u*c-v*s+Math.sin(phase)*2,a.y+u*s+v*c,1+n%4,1,a.puddle?"#a9c1d5":"#8ca8c6");
    }
  }
}
export function drawRallyObstacle(g,o){
  const angle=finiteAngle(o.angle),L=z0(o.length,z0(o.r,8)*2),W=z0(o.width,z0(o.r,6)*2);
  if(o.kind==="tires"||o.kind==="tire"||o.kind==="barrier"){
    const c=Math.cos(angle),s=Math.sin(angle),count=Math.max(1,Math.round(L/7)),stride=L/count;
    for(let i=0;i<count;i++){
      const u=(i+.5)*stride-L/2, x=o.x+u*c,y=o.y+u*s, radius=Math.max(3,Math.min(6.7,W*.50));
      g.oval(x+2,y+2,radius+1,radius*.7+1,"#634137");
      g.oval(x,y,radius,radius*.78,"#2f2832");
      g.oval(x,y-2,radius,radius*.75,i%3===0?"#ba6650":"#666075");
      g.oval(x,y-2,radius*.56,radius*.46,"#292631");
      g.line(x-radius*.65,y-3,x-radius*.26,y-4,i%3===0?"#ecb084":"#a8a2ac");
    }
    return true;
  }
  if(o.kind==="rock"||o.kind==="boulder"||o.kind==="stone"){
    const f={x:o.x+1.6,y:o.y+1.1,angle};
    ellipse(g,f,L*.53,W*.58,"#674637");
    ellipse(g,o,L*.5,W*.52,"#8f7360");
    ellipse(g,{x:o.x-1.6,y:o.y-1.2,angle},L*.39,W*.4,"#b39a79");
    g.line(o.x-L*.28,o.y-1.7,o.x+L*.21,o.y-2.7,"#d8b28a");
    g.rect(o.x+W*.15,o.y+W*.15,2,1,"#765e56");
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
      const paint=watery?["#d5e0e9","#aabbd1","#8099b4","#6488a9"]:muddy?["#d99b69","#b78159","#9c6443","#80543c"]:["#d2b88a","#c7a77b","#ab8a63","#a0825a"];
      const c=paint[Math.floor(f*4)],z=Math.max(0,z0(p.z));
      const lifted=z>0?z*.85:Math.max(0,(watery?13:muddy?10:7)*Math.sin(f*Math.PI));
      g.rect(p.x,p.y-lifted,f<.4?2:1,muddy&&f<.55?2:1,c);
      if(f<.25)g.line(p.x-z0(p.vx)*.04,p.y-lifted-z0(p.vy)*.04,p.x,p.y-lifted,paint[1]);
    }
  };
  paintPuffs(state.spray??state.splashes??[]);
  paintPuffs(state.dust??[]);
}
