// Names verified December 2026 on Lega Serie A club stadium pages; the Barça
// and Madrid editions depict the grounds as they were in 2010/11 and 2016/17.
const lega=slug=>"https://www.legaseriea.it/team/"+slug+"/stadium";
const venues=[
  null,
  [ "San Siro · Giuseppe Meazza", "Milano","oct",3, "full","spirals","milan", "#727776","#b94040", 12,"city",lega("milan") ],
  [ "Allianz Stadium", "Torino","oct",2, "full","masts","juventus", "#9d9a8f","#e7dfc8", 5,"city",lega("juventus") ],
  [ "Stadio Olimpico", "Roma","oval",2, "full","web","roma", "#a49b88","#c8c0ab", 24,"woods",lega("roma") ],
  [ "Diego Armando Maradona", "Napoli","oval",2, "side","truss","napoli", "#84909a","#62b4d7", 19,"city",lega("napoli") ],
  [ "Artemio Franchi", "Firenze","oval",1, "west","maratona","fiorentina", "#a29c85","#87689f", 10,"woods",lega("fiorentina") ],
  [ "Luigi Ferraris", "Genova","square",3, "full","red-towers","genoa", "#a6564b","#ca7560", 5,"city",lega("genoa") ],
  [ "Renato Dall’Ara", "Bologna","oval",1, "west","brick","bologna", "#98604c","#b56f52", 17,"city",lega("bologna") ],
  [ "New Balance Arena", "Bergamo","square",2, "full","wrap","atalanta", "#494858","#5391bd", 6,"hills",lega("atalanta") ],
  [ "Bluenergy Stadium · Friuli", "Udine","oct",1, "full","arch","udinese", "#999a92","#dfddcc", 6,"hills","https://www.udinese.it/stadio/stadio/presentazione" ],
  [ "Giuseppe Sinigaglia", "Como","square",1, "west","lake","como", "#a09c8b","#69add0", 8,"lake",lega("como") ],
  [ "Olimpico Grande Torino", "Torino","oval",2, "full","canopy","torino", "#a08e83","#996052", 13,"city",lega("torino") ],
  [ "Ennio Tardini", "Parma","square",1, "west","gate","parma", "#97907e","#d6b960", 7,"city",lega("parma") ],
  [ "Mapei Stadium · Città del Tricolore", "Reggio Emilia","square",1, "side","panels","sassuolo", "#7d897e","#649d78", 9,"woods",lega("sassuolo") ],
  [ "Camp Nou", "Barcellona","oval",3, "west","deep","barcelona", "#888a8e","#aa5e66", 8,"city","https://www.fcbarcelona.com/en/club/facilities/spotify-camp-nou/history" ],
  [ "Santiago Bernabéu", "Madrid","oct",4, "full","silver","real", "#9d9e9c","#b9c9e2", 7,"city","https://www.realmadrid.com/en-US/bernabeu-stadium/new-stadium/a-legendary-stadium" ],
  [ "Concrete Hall", "Local Grounds","square",1,"full","indoor","none","#978b75","#c77561",4,"city" ],
  [ "Caged Turf", "Local Grounds","square",1,"full","mesh","none","#728a91","#62bb99",5,"city" ],
  [ "Park Grass", "Local Grounds","square",1,"none","park","none","#677758","#9bae65",7,"woods" ],
];
export const stadiumVenues=Object.freeze(venues.map((row,id)=>{
  if(!row)return null;
  const [name,city,shape,tier,roof,feature,club,wall,accent,gap,land,source]=row;
  return Object.freeze({id,name,city,shape,tier,roof,feature,club,wall,accent,gap,land,source});
}));
const clubVenue=Object.freeze({milan:1,inter:1,juventus:2,roma:3,lazio:3,napoli:4,fiorentina:5,genoa:6,bologna:7,atalanta:8,
  udinese:9,como:10,torino:11,parma:12,sassuolo:13,barcelona:14,real:15});
export function stadiumFor(club,ground=0){
  if(ground>=1&&ground<=3)return stadiumVenues[15+Number(ground)];
  const key=(club?.crest??club?.id??"").toLowerCase();
  return stadiumVenues[clubVenue[key]??1];
}

const W=384,H=216, pi=Math.PI;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(v,max));
const mix=(a,b,t)=>a+(b-a)*t;
const curve=t=>t*t*(3-2*t);
const fade=(p,a,b)=>curve(clamp((p-a)/(b-a)));
const color=(p,k)=>{
  const n=Number.parseInt(p.slice(1),16);
  return "#"+[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*k))).toString(16).padStart(2,"0")).join("");
};
const random=i=>{
  i=Math.imul(i^0x7f4a7c15,0x45d9f3b);i=Math.imul(i^(i>>>16),0x45d9f3b);
  return ((i^(i>>>16))>>>0)/4294967296;
};
const setting={pitch:["#46694a","#53764f","#dfe7b2"],city:["#453d48","#585052","#806d73","#a3897e"],
  wooded:["#2c4848","#436055","#526d59"],sky:["#27344f","#45435b","#705369","#a46869","#bd8373"]};
const V=(x,y,z)=>[x,y,z];
function contour(shape,a,b,h){
  if(shape==="square")return [V(-a,h,-b),V(a,h,-b),V(a,h,b),V(-a,h,b)];
  if(shape==="oct"){
    const d=Math.min(a,b)*.16;
    return [V(-a+d,h,-b),V(a-d,h,-b),V(a,h,-b+d),V(a,h,b-d),V(a-d,h,b),V(-a+d,h,b),V(-a,h,b-d),V(-a,h,-b+d)];
  }
  return Array.from({length:24},(_,i)=>{
    const x=Math.sin(2*pi*i/24),z=-Math.cos(2*pi*i/24), s=1/3;
    // Rounded oval, still accommodating the corners of a football pitch.
    return V(a*Math.sign(x)*Math.abs(x)**s,h,b*Math.sign(z)*Math.abs(z)**s);
  });
}
export function stadiumScene(venue,home,away,includePeople=true){
  const faces=[],flat=[],details=[];
  const base=(x0,z0,x1,z1,c,h=0)=>flat.push({points:[V(x0,h,z0),V(x1,h,z0),V(x1,h,z1),V(x0,h,z1)],c});
  const poly=(points,c,bias=0, translucent=false)=>{
    const mx=points.reduce((s,p)=>s+p[0],0)/points.length, mz=points.reduce((s,p)=>s+p[2],0)/points.length;
    faces.push({points,c,mx,mz,bias,translucent});
  };
  const beam=(a,b,width,c)=>{
    poly([a,b,V(b[0],b[1]+width,b[2]),V(a[0],a[1]+width,a[2])],c,.02);
  };
  function block(x,z,dx,dz,b,t,c){
    const L=V(x-dx,b,z-dz),R=V(x+dx,b,z-dz),U=V(x+dx,b,z+dz),D=V(x-dx,b,z+dz);
    const p=V(L[0],t,L[2]),q=V(R[0],t,R[2]),r=V(U[0],t,U[2]),s=V(D[0],t,D[2]);
    poly([L,R,q,p],color(c,.72));poly([R,U,r,q],color(c,.78));poly([U,D,s,r],c);poly([D,L,p,s],color(c,.83));poly([p,q,r,s],color(c,1.14),.025);
  }
  function sector(a,b,c,d,p,c0){
    for(let i=0;i<a.length;i++){
      const n=(i+1)%a.length;
      const middle=(a[i][0]+a[n][0])*.5;
      if(p(i,middle))poly([a[i],a[n],b[n],b[i]],typeof c0==="function"?c0(i,middle):c0);
      if(c&&d&&p(i,middle))poly([b[i],b[n],d[n],d[i]],c);
    }
  }
  const short=venue.id>=16, track=[3,4,7,11].includes(venue.id);
  const a=short?39:45,b=short?61:70;
  const step=venue.tier===1?10:7.8;
  const isLow=venue.feature==="park"||venue.feature==="mesh"||venue.feature==="indoor";
  const ga=a+venue.gap,gb=b+venue.gap;
  const ca=ga+venue.tier*step+6,cb=gb+venue.tier*step+6;
  const colour=(s,fallback)=>/^#[0-9a-f]{6}$/i.test(s??"")?s:fallback;
  const supporters=[colour(home?.color,"#bf6658"),colour(away?.color,"#6e91b4")];
  const land=venue.land==="city"?"#544e58":"#405849";
  base(-410,-225,410,410,land);
  if(venue.land==="lake"){
    base(ca+16,-265,250,265,"#435e7c");base(ca+19,-260,250,260,"#586f87");
    for(let i=0;i<30;i++){
      const x=ca+23+random(i+21)*117,z=-154+random(i+161)*326;
      base(x,z,x+2+random(i)*17,z+.52,i%3?"#78939a":"#516b89",.02);
    }
  }
  const road="#716a68",line="#a08e78";
  base(-240,cb+12,240,cb+25,road);base(-218,-cb-25,220,-cb-12,road);
  if(venue.land!=="lake")base(ca+12,-240,ca+24,240,road);
  base(-ca-24,-240,-ca-12,240,road);
  for(let i=-16;i<=15;i++){
    base(i*12,cb+18,i*12+6,cb+18.47,line,.03);
    base(i*12,-cb-19,i*12+6,-cb-18.53,line,.03);
  }
  for(let i=0;i<58;i++){
    const u=random(i+120*venue.id),v=random(i*6+31),side=i%4;
    const x=side<2?(side?1:-1)*(ca+31+u*87):(v-.5)*318,
          z=side>=2?(side===2?1:-1)*(cb+28+u*68):(v-.5)*313;
    if(venue.land==="lake"&&x>ca+11)continue;
    if(venue.land==="city"&&i%3){
      // A low forecourt in front keeps the facade and towers legible.
      if(side===2&&Math.abs(x)<ca*1.03)continue;
      const size=5+u*12, high=7+random(i+61)*(side===2?14:37);
      block(x,z,size,6+v*11,0,high,setting.city[i%4]);
      for(let j=0;j<Math.ceil(high/9);j++)for(let k=-1;k<=1;k++){
        const w=x+k*size*.48, h=4+j*9;
        poly([V(w-1.6,h,z+6+v*11+.07),V(w+1.6,h,z+6+v*11+.07),V(w+1.6,h+2.5,z+6+v*11+.07),V(w-1.6,h+2.5,z+6+v*11+.07)],j%2?"#a88472":"#766476",.07);
      }
    }else{
      const k=3+u*5;
      block(x,z,.6,.7,0,5,"#584c47");block(x,z,k,k,4,7+v*6,setting.wooded[i%3]);
      block(x,z,k*.72,k*.72,7+v*5,10+v*7,setting.wooded[(i+1)%3]);
    }
  }
  for(let i=-6;i<=6;i++){
    const x=i*26;
    block(x,cb+10,.55,.55,0,10,"#3e3a42");
    block(x,cb+9,1.8,1,9.5,10.5,"#d1a96c");
  }
  const tile=isLow?"#74684f":"#76736c";
  base(-ca-9,-cb-9,ca+9,cb+9,tile,.04);
  const near=contour(venue.shape,ga,gb,0);
  flat.push({points:near,c:track?"#9b6563":"#627655"});
  if(track)for(let y=1;y<=4;y++){
    const inner=Math.max(8,venue.gap*.42);
    const offset=mix(venue.gap,inner,y/5);
    const outline=contour(venue.shape,a+offset,b+offset,0);
    for(let i=0;i<outline.length;i++)flat.push({points:[outline[i],outline[(i+1)%outline.length]],c:"#c4a49a",line:.58});
  }
  base(-a-3,-b-3,a+3,b+3,venue.feature==="indoor"?"#d2a27d":venue.feature==="park"?"#74825a":"#4e7451",.10);
  const tur=venue.feature==="indoor"?["#a97862","#ae7d64"]:venue.feature==="park"?["#70824e","#697b4f"]:setting.pitch;
  for(let i=0;i<12;i++){
    base(-a,-b+2*b*i/12,a,-b+2*b*(i+1)/12,tur[i%2],.15);
  }
  const marking=venue.feature==="indoor"?"#fae1a8":"#d8dfb2";
  const mark=p=>flat.push({points:p.map(([x,z])=>V(x,.22,z)),c:marking,line:1.04});
  mark([[-a,-b],[a,-b],[a,b],[-a,b],[-a,-b]]);mark([[-a,0],[a,0]]);
  mark(Array.from({length:25},(_,i)=>[Math.cos(i*pi/12)*10,Math.sin(i*pi/12)*10]));
  for(const s of [-1,1]){
    mark([[-21,s*b],[-21,s*(b-15)],[21,s*(b-15)],[21,s*b]]);
    mark([[-9,s*b],[-9,s*(b-5)],[9,s*(b-5)],[9,s*b]]);
    beam(V(-6,0,s*b),V(6,0,s*b),.5,"#e8e1c4");
    beam(V(-6,3,s*b),V(6,3,s*b),.65,"#f1e7c9");
    block(-6,s*b,.28,.28,0,3.55,"#e8e1c4");block(6,s*b,.28,.28,0,3.55,"#e8e1c4");
  }
  if(!isLow){
    for(let t=0;t<venue.tier;t++){
      const A=ga+t*step,B=gb+t*step,Y=t*7.2;
      for(let j=0;j<4;j++){
        const row=step/4,AA=A+j*row,BB=B+j*row,hh=Y+j*1.78;
        const lo=contour(venue.shape,AA,BB,hh),hi=contour(venue.shape,AA+row,BB+row,hh+1.78);
        const inside=(i,mid)=>venue.feature!=="lake"||mid<ga*.84||j===0;
        sector(lo,hi,null,null,inside,(i,mid)=>color(j%2?venue.wall:venue.accent,.67+(i%3)*.06));
        if(includePeople)for(let i=0;i<lo.length;i++){
          const n=(i+1)%lo.length;
          if(!inside(i,(lo[i][0]+lo[n][0])*.5))continue;
          const len=Math.hypot(lo[i][0]-lo[n][0],lo[i][2]-lo[n][2]);
          for(let k=2;k<len-2;k+=3.8){
            const r=random(k*231+i*314+j*71+t*17);
            if(r<.20||k>len*.45&&k<len*.54)continue;
            const p=lo[i].map((v,d)=>mix(v,lo[n][d],k/len));
            details.push({p:V(p[0],p[1]+.5,p[2]),c:r<.57?supporters[r<.49?0:1]:r<.82?"#dfbf9a":"#302e3a"});
          }
        }
      }
      const rim=contour(venue.shape,A+step,B+step,Y+7.05);
      const rimUp=contour(venue.shape,A+step,B+step,Y+7.70);
      sector(rim,rimUp,null,null,()=>true,color(venue.wall,1.12));
    }
    const t=venue.tier*7.2;
    const low=contour(venue.shape,ca-5,cb-5,0),high=contour(venue.shape,ca-5,cb-5,t);
    sector(low,high,null,null,()=>true,(i)=>color(venue.wall,i%2?.86:.95));
    for(let h=3;h<t;h+=4.5){
      const a0=contour(venue.shape,ca-4.95,cb-4.95,h),a1=contour(venue.shape,ca-4.95,cb-4.95,h+1.1);
      sector(a0,a1,null,null,()=>true,color(venue.wall,.66));
    }
    const outer=contour(venue.shape,ca,cb,t+1.7),inner=contour(venue.shape,ca-15,cb-16,t+1.8);
    sector(outer,inner,null,null,(i,x)=>venue.roof==="full"||venue.roof==="side"&&Math.abs(x)>ca*.57||venue.roof==="west"&&x<-ca*.59,
      (i)=>color(venue.wall,i%2?1.18:1.31));
    // Roof structures and unmistakable silhouettes.
    const corners=[[-ca,-cb],[ca,-cb],[-ca,cb],[ca,cb]];
    if(["spirals","red-towers","silver"].includes(venue.feature)){
      for(const [x,z] of corners){
        const rounds=venue.feature==="red-towers"?4:10,r=venue.feature==="spirals"?8:5.4;
        const crown=t+(venue.feature==="spirals"?12:4);
        for(let i=0;i<rounds;i++){
          const xx=x+r*Math.cos(i*2*pi/rounds),zz=z+r*Math.sin(i*2*pi/rounds);
          const uu=x+r*Math.cos((i+1)*2*pi/rounds),vv=z+r*Math.sin((i+1)*2*pi/rounds);
          poly([V(xx,0,zz),V(uu,0,vv),V(uu,crown,vv),V(xx,crown,zz)],color(venue.wall,.85+i%3*.15));
          if(venue.feature==="spirals")for(let h=3;h<crown-3;h+=5)beam(V(xx,h+i*.5,zz),V(uu,h+(i+1)*.5,vv),1.1,"#302e36");
        }
        poly(Array.from({length:rounds},(_,i)=>V(x+r*Math.cos(i*2*pi/rounds),crown,z+r*Math.sin(i*2*pi/rounds))),color(venue.wall,1.26),.14);
      }
    }
    if(["spirals","truss","wrap","panels","deep"].includes(venue.feature)){
      for(const s of [-1,1]){
        beam(V(-ca,t+3,cb*s),V(ca,t+3,cb*s),1.6,venue.accent);
        beam(V(s*ca,t+3,-cb),V(s*ca,t+3,cb),1.6,venue.accent);
      }
      for(let x=-ca+9;x<ca;x+=12){
        for(const z of [-cb,cb])beam(V(x,t+3,z),V(x+7,t+8,z),.7,venue.accent);
      }
    }
    if(["masts","web","arch","canopy"].includes(venue.feature)){
      const west=-ca;
      if(venue.feature==="arch"){
        for(let i=0;i<16;i++){
          const v=i/16,n=(i+1)/16,z=mix(-cb,cb,v),zz=mix(-cb,cb,n);
          beam(V(west,t+2+23*Math.sin(v*pi),z),V(west,t+2+23*Math.sin(n*pi),zz),1.8,venue.accent);
        }
      }else if(venue.feature==="masts"){
        for(const s of [-1,1]){
          block(ca*.85,s*(cb+7),1,1,0,t+23,venue.accent);
          beam(V(ca*.85,t+23,s*(cb+7)),V(-ca*.8,t+1,s*(cb-14)),.7,venue.accent);
          beam(V(ca*.85,t+23,s*(cb+7)),V(ca*.8,t+1,s*2),.7,venue.accent);
        }
      }else{
        const perimeter=contour(venue.shape,ca+1,cb+1,t+3),edge=contour(venue.shape,ca-16,cb-15,t+1.5);
        for(let i=0;i<perimeter.length;i++)beam(perimeter[i],edge[i],.8,venue.accent);
      }
    }
    if(["brick","maratona"].includes(venue.feature)){
      const x=-ca-6,z=venue.feature==="brick"?16:-23;
      block(x,z,4.2,5.1,0,t+27,venue.feature==="brick"?"#a36b54":"#c1b09a");
      block(x,z,5.2,6.1,t+25,t+27.1,venue.accent);
      if(venue.feature==="brick")block(x,z,3.4,4.7,t+27,t+34,"#c49170");
      else block(x,z,2.1,2.2,t+27,t+34,"#d2c2a8");
    }
    if(venue.feature==="gate"){
      block(-10,cb+3,1.6,2.4,0,7,"#b48766");block(10,cb+3,1.6,2.4,0,7,"#b48766");
      block(0,cb+3,12,2.4,7,9.4,"#bf9977");
    }
    // Players will emerge on this side in the native walkout.
    block(-ga+1,0,3.5,7.3,0,4.2,"#292732");
    block(-ga+1,0,3.6,7.7,4.2,4.6,venue.accent);
    for(const z of [-15,15])block(-a-3,z,2.3,5.1,0,2.2,"#707d8d");
    for(const [x,z] of corners){
      const h=t+6.5;
      block(x*.92,z*.89,.41,.41,0,h,"#767483");
      block(x*.92,z*.89,3.1,.54,h,h+1.7,"#e9d8b7");
    }
  }else if(venue.feature==="indoor"){
    block(ga+3,0,2,gb,0,11,venue.wall);block(-ga-3,0,2,gb,0,11,venue.wall);
    block(0,gb+2,ga,1.6,0,10,venue.wall);block(0,-gb-2,ga,1.6,0,10,venue.wall);
    for(let z=-gb+4;z<gb;z+=19)beam(V(-ga,11,z),V(ga,11,z),1.1,"#aa7359");
  }else if(venue.feature==="mesh"){
    for(const s of [-1,1])for(let i=-gb;i<=gb;i+=9)block(s*ga,i,.28,.28,0,7,"#879597");
    for(const s of [-1,1])for(let h=1;h<=7;h+=1.2)beam(V(s*ga,h,-gb),V(s*ga,h,gb),.19,"#a4aaa2");
    for(const s of [-1,1])for(let x=-ga;x<=ga;x+=8)block(x,s*gb,.26,.26,0,7.2,"#6d8b85");
  }else{
    block(-ga,11,3.5,6.1,0,2.2,"#8d886e");
    for(const s of [-1,1])for(let i=-gb;i<=gb;i+=9)block(s*ga,i,.3,.3,0,4.5,"#747b61");
  }
  for(let i=0;i<24;i++){
    const s=i<12?-1:1,idx=i%12;
    const x=(random(i*234+17)-.5)*ca*1.8;
    const z=s*(cb+6+random(i*13+2)*7);
    details.push({p:V(x,.04,z),c:i%3?supporters[i%2]:"#e4b38a",walk:true,i,idx});
  }
  return {faces,flat,details,a,b,short,land:venue.land};
}

export function paintStadium(ctx,world,progress,elapsed){
  const p=clamp(progress);
  const till=fade(p,.05,.74), rise=fade(p,.02,.72), push=fade(p,.48,1);
  const yaw=mix(.28,0,till), ca=Math.cos(yaw),sa=Math.sin(yaw);
  const elevation=mix(.10,pi*.5,rise), sin=Math.sin(elevation),cos=Math.cos(elevation);
  const targetX=mix(0,world.short?-17:-27.1,fade(p,.69,1));
  const targetZ=mix(world.b*.82,0,till),targetY=mix(13,0,till);
  const pixels=mix(mix(1.72,1.40,fade(p,0,.60)),2.63,push);
  const squeeze=world.short?1:mix(1,.81,fade(p,.56,1));
  const cy=H*mix(.52,.50,fade(p,0,.64));
  let f=0;
  for(const c of setting.sky){const h=[52,35,41,38,51][f++];const y=[0,52,87,128,166][f-1];ctx.fillStyle=c;ctx.fillRect(0,y,W,h);}
  const sunX=Math.round(mix(320,304,till));
  ctx.fillStyle="#e9a47e";ctx.fillRect(sunX-10,46,22,12);ctx.fillRect(sunX-7,43,16,19);ctx.fillStyle="#f1bb88";ctx.fillRect(sunX-10,47,22,3);
  ctx.fillStyle="#6a5366";
  for(let i=0;i<14;i++){const x=Math.round(i*29-mix(0,19,till));ctx.fillRect(x,88-i%3*3,11+(i*7)%27,2);}
  if(world.land==="hills"||world.land==="lake"){
    for(let i=0;i<2;i++){
      ctx.fillStyle=i?"#586070":"#6a5a71";
      ctx.beginPath();ctx.moveTo(0,H);
      for(let x=0;x<=W;x+=6){
        const ridge=Math.round(87+i*12+Math.sin(x*.021+i*2.7)*12+Math.sin(x*.056+i)*7-mix(3,-9,till));
        ctx.lineTo(x,ridge);
      }
      ctx.lineTo(W,H);ctx.closePath();ctx.fill();
    }
  }
  const project=([x,y,z])=>{
    x-=targetX;y-=targetY;z-=targetZ;
    const depth=-x*sa+z*ca;
    return [Math.round(W*.50+(x*ca+z*sa)*pixels),Math.round(cy+(depth*sin*squeeze-y*cos)*pixels)];
  };
  function draw(record){
    const points=record.points.map(project);
    if(points.every(([x])=>x<-2)||points.every(([x])=>x>W+2)||points.every(([,y])=>y<-2)||points.every(([,y])=>y>H+2))return;
    ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
    if(record.line){ctx.strokeStyle=record.c;ctx.lineWidth=record.line*pixels;ctx.stroke();}
    else{ctx.closePath();ctx.fillStyle=record.c;ctx.fill();}
  }
  for(const record of world.flat)draw(record);
  const depth=record=>-sa*record.mx+ca*record.mz+(record.bias??0);
  const drawing=world.faces.map(record=>({record,depth:depth(record)}));
  for (const detail of world.details){
    const {p:pos,walk,i}=detail;
    drawing.push({detail,depth:-sa*pos[0]+ca*pos[2]-.65,shift:walk?Math.sin((elapsed*1.6+i*.4))*1.6:0});
  }
  drawing.sort((a,b)=>a.depth-b.depth);
  const scale=Math.max(1,Math.round(pixels*.55));
  for(const {record,detail,shift} of drawing){
    if(record){draw(record);continue;}
    const {p:pos,c,walk,i}=detail;
    const [x,y]=project(V(pos[0]+shift,pos[1],pos[2]));
    if(x<-4||x>W+4||y<-4||y>H+6)continue;
    ctx.fillStyle=walk?"#2d2930":c;ctx.fillRect(x-scale,y-scale,scale*2,scale);
    if(walk){
      ctx.fillStyle=c;ctx.fillRect(x-scale,y-scale*4,scale*2,scale*3);
      ctx.fillStyle="#d8ae8a";ctx.fillRect(x,y-scale*5,scale,scale);
      ctx.fillStyle="#283237";ctx.fillRect(x+((Math.floor(elapsed*9+i)%2)?scale:0),y-scale,scale,scale);
    }
  }
}

function crowdFlurry(context){
  if(!context||context.state!=="running")return;
  const rate=context.sampleRate,duration=.92,length=Math.round(rate*duration),sample=context.createBuffer(1,length,rate);
  const data=sample.getChannelData(0);
  let smooth=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate,noise=random(i)-.5;
    smooth=.94*smooth+.06*noise;
    const claps=[.02,.09,.16,.22,.33,.40,.53,.66,.72].reduce((r,s)=>r+(t>s?Math.exp(-(t-s)*70):0),0);
    const cheer=Math.sin(pi*t/duration)**2;
    data[i]=(noise-smooth)*claps*.38+smooth*cheer*.55+cheer*.028*(Math.sin(2*pi*207*t)+Math.sin(2*pi*224*t));
  }
  const player=context.createBufferSource(), gain=context.createGain();
  gain.gain.value=.18;player.buffer=sample;player.connect(gain);gain.connect(context.destination);player.start();
}

const element=(tag,cls,label)=>{
  const node=document.createElement(tag);node.className=cls;
  if(label!=null)node.textContent=label;
  return node;
};
function teamName(team){
  const content=element("span","stadium-team");
  if(team?.badge||team?.crest){
    const art=element("img","stadium-crest");art.alt="";art.src=team.badge??("./football/match/"+team.crest+".svg");content.append(art);
  }
  content.append(element("b","",team?.label??""));return content;
}
/** Original landscape animation, drawn per frame; nothing loaded as video. */
export function createStadiumIntro(nativeCanvas){
  const overlay=element("div","stadium-intro");overlay.hidden=true;
  const camera=element("canvas","stadium-camera");camera.width=W;camera.height=H;camera.setAttribute("aria-hidden","true");
  const caption=element("div","stadium-caption"), hud=element("div","stadium-identity");
  const sub=element("p","stadium-kicker"), title=element("strong","stadium-name");
  const opponents=element("p","stadium-opponents");
  const skip=element("button","pixel-button stadium-skip","SALTA · START / ×");skip.type="button";
  caption.append(sub,title,opponents);
  hud.append(caption,skip);overlay.append(camera,hud);
  nativeCanvas.after(overlay);
  const ctx=camera.getContext("2d",{alpha:false});
  const reduced=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  let frame=0, done=null, timer=0, context, previousFocus=null;
  function cancel(){
    done=null;cancelAnimationFrame(frame);frame=0;timer=0;overlay.hidden=true;
  }
  function finish(skipped=true){
    if(!done)return false;
    const complete=done;cancel();
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    complete(Boolean(skipped));return true;
  }
  skip.addEventListener("click",()=>finish(true));
  function unlockAudio(){
    try{
      const AudioContext=window.AudioContext||window.webkitAudioContext;
      if(typeof AudioContext==="function")context??=new AudioContext();
      if(context?.state==="suspended")context.resume().catch(()=>{});
    }catch{}
  }
  function play({venue,home,away,round},complete){
    cancel();
    if(!ctx||!venue){complete?.();return;}
    done=complete??(()=>{});sub.textContent=venue.city.toUpperCase()+(round?"  ·  "+(typeof round==="number"?"GIORNATA "+round:round):"");
    title.textContent=venue.name;
    opponents.replaceChildren(teamName(home),element("span","stadium-versus","vs"),teamName(away));
    overlay.hidden=false;hud.style.opacity="1";previousFocus=document.activeElement;
    if(document.activeElement===nativeCanvas)skip.focus({preventScroll:true});
    const world=stadiumScene(venue,home,away),start=performance.now(),duration=reduced?.matches?1500:6200;
    ctx.imageSmoothingEnabled=false;
    const tick=now=>{
      if(!done)return;
      const e=Math.max(0,now-start),phase=Math.min(1,e/duration);
      if(timer<=0&&phase>=.72){timer=1;crowdFlurry(context);}
      paintStadium(ctx,world,reduced?.matches?1:phase,e/1000);
      hud.style.opacity=String(1-fade(phase,.85,1));
      if(phase>=1)finish(false);else frame=requestAnimationFrame(tick);
    };
    paintStadium(ctx,world,reduced?.matches?1:0,0);
    frame=requestAnimationFrame(tick);
  }
  return {play,cancel,skip:finish,unlockAudio,get active(){return Boolean(done);}};
}
