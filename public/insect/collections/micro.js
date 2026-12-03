import { disk, line, rect } from "../art.js";

const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const unit=v=>clamp(v||0,0,1);
const blend=(v,q,s)=>v+(q-v)*s;
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const mag=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const fwd=a=>({x:Math.cos(a),y:Math.sin(a)});
const valid=a=>a&&Math.hypot(a.x,a.y)>.16;
const power=i=>unit(i.pressure??Number(!!i.action));
const seed=(j,k)=>((j*k+j*j*17)%137+137)%137/137;
const at=(s,f,z=0)=>[s.x+Math.cos(s.a)*f-Math.sin(s.a)*z,s.y+Math.sin(s.a)*f+Math.cos(s.a)*z];
function oval(g,x,y,rx,ry,c){
  for(let j=-ry;j<=ry;j++){const v=Math.floor(rx*Math.sqrt(1-(j/ry)**2));rect(g,x-v,y+j,2*v+1,1,c);}
}
function arc(g,x,y,r,c,n=22,a=0,b=2*Math.PI){
  for(let j=0;j<n;j++){const k=a+(b-a)*j/n;rect(g,x+Math.cos(k)*r,y+Math.sin(k)*r,1,1,c);}
}
function adv(s,h,margin=15){
  const x=s.x+s.vx*h,y=s.y+s.vy*h;
  s.x=clamp(x,margin,320-margin);s.y=clamp(y,margin,180-margin);
  if(s.x!==x)s.vx*= -.25;if(s.y!==y)s.vy*= -.25;
}
function roam(s,h,i,speed=66){
  const m=Math.max(1,Math.hypot(i.x||0,i.y||0));
  s.vx=blend(s.vx,speed*(i.x||0)/m,1-Math.exp(-h*12));
  s.vy=blend(s.vy,speed*(i.y||0)/m,1-Math.exp(-h*12));
  adv(s,h);
}
function inertial(s,h,speed,rate=4){
  const b=1-Math.exp(-rate*h);
  s.vx=blend(s.vx,Math.cos(s.a)*speed,b);s.vy=blend(s.vy,Math.sin(s.a)*speed,b);
  adv(s,h);
}
function game(make,physics,paint){
  return ()=>{
    const state={time:0,...make()};
    return {state,step(dt,i={}){
      let rem=clamp(dt,0,.075);
      while(rem>1e-8){const h=Math.min(rem,1/120);rem-=h;state.time+=h;physics(state,h,i);}
    },draw:(g,t=0)=>paint(g,t,state)};
  };
}
const themes=[
  ["#2b4248","#4d6c6d","#638582","#7c9b8b","#b1b898"],["#504436","#7d6a53","#8c775d","#a18d6a","#d8b583"],
  ["#60574c","#a19479","#b9aa89","#cbbc99","#e4d7b4"],["#2f4d45","#557568","#669485","#85a995","#c3c891"],
  ["#243742","#335764","#487782","#5e9d99","#a8d1b3"],["#364e4b","#527673","#6b9080","#92a88e","#cbd39e"],
  ["#314952","#527981","#74949a","#88a7a4","#b5c5a5"],["#514753","#735b6a","#8e7480","#a28b8f","#d7b8a5"],
  ["#333746","#525872","#6c7792","#8a94a5","#c6bdab"],["#354a58","#506978","#687f89","#8f9da3","#c2b9bc"],
];
function room(g,t,k){
  const [ink,water,deep,light,spark]=themes[k];
  rect(g,0,0,320,180,ink);rect(g,6,6,308,168,water);
  rect(g,7,9,306,45,deep);rect(g,8,56,304,1,deep);
  for(let i=0;i<45;i++){
    const x=10+i*43%296+Math.sin(t*.6+i)*2,y=10+i*59%159;
    rect(g,x,y,i%6===0?4:1,1,i%12===0?light:deep);
  }
  rect(g,6,6,308,1,light);rect(g,6,173,308,1,deep);
  for(const x of [3,314])for(const y of [2,175]){
    rect(g,x,y,3,3,deep);rect(g,x+1,y+1,1,1,spark);
  }
}
function capsule(g,s,length,r,skin,shadow,shine){
  for(let f=-length;f<=length;f++){
    const w=Math.max(1,Math.round(r*Math.sqrt(1-(f/(length+1))**2)));
    for(let z=-w;z<=w;z++)rect(g,...at(s,f,z),1,1,
      Math.abs(z)===w?shadow:z<-1?shine:skin);
  }
}
function motes(n,region){
  return Array.from({length:n},(_,j)=>{
    const x=region?region[0]+seed(j,41)*region[2]:12+(j*57)%291;
    const y=region?region[1]+seed(j,83)*region[3]:13+(j*41)%151;
    return {x,y,vx:0,vy:0,glow:0,j};
  });
}
function drift(p,h,m=1){
  p.x+=p.vx*h;p.y+=p.vy*h;
  if(p.x<9)p.x=309;else if(p.x>311)p.x=9;
  if(p.y<9)p.y=169;else if(p.y>171)p.y=9;
  p.glow*=Math.exp(-h*m);
}
function mineral(g,x,y,r,col,shade){
  oval(g,x+2,y+2,r,Math.max(2,r-2),shade);oval(g,x,y,r,Math.max(2,r-3),col);
  line(g,x-r*.62,y-1,x+r*.41,y-r*.38,"#b2b399");
}
function directionArrow(g,x,y,a,scale,c){
  const u=Math.cos(a),v=Math.sin(a);
  line(g,x-u*scale,y-v*scale,x+u*scale,y+v*scale,c);
  line(g,x+u*scale,y+v*scale,x+u*(scale-3)+v*2,y+v*(scale-3)-u*2,c);
}

// 130: an imaginary field rotates a swimmer before its own propulsion moves it.
const magnetic=game(()=>({x:107,y:96,vx:0,vy:0,a:0,field:-.35,drive:0}),
(s,h,i)=>{
  if(valid(i.aim))s.field=Math.atan2(i.aim.y,i.aim.x);
  s.a+=angleDiff(s.a,s.field)*(1-Math.exp(-h*8));s.drive=power(i);
  inertial(s,h,67*s.drive,6);
},(g,t,s)=>{
  room(g,t,0);
  for(let y=33;y<166;y+=27)for(let x=28;x<295;x+=40)
    directionArrow(g,x,y,s.field,6,"#789683");
  for(const [x,y,r] of [[43,142,8],[255,41,12],[272,132,9]])mineral(g,x,y,r,"#71857b","#45635e");
  capsule(g,s,12,4,"#9eac8a","#4a6360","#dbe0ad");
  for(let j=0;j<4;j++)rect(g,...at(s,4-j*3,0),1,1,"#485253");
  let p=at(s,-10,0);
  for(let j=1;j<=6;j++){
    const q=at(s,-11-j*2,Math.sin(t*(5+s.drive*14)-j*.8)*j*.62);
    line(g,...p,...q,"#a7b49b");p=q;
  }
});

// 131: the soil swimmer preserves its heading when the tumble ends.
const soil=game(()=>({x:68,y:91,vx:0,vy:0,a:.08,run:0,tumble:0}),
(s,h,i)=>{
  s.run=power(i);s.tumble=unit(i.secondary);
  s.a+=(3.45+Math.sin(s.time*4)*1.6)*h*s.tumble;
  inertial(s,h,73*s.run*(1-.78*s.tumble),7);
},(g,t,s)=>{
  room(g,t,1);
  for(let x=8;x<312;x++){
    const bed=94+Math.sin(x*.027)*21+Math.sin(x*.073)*8;
    rect(g,x,bed-18,1,36,"#9b8869");
    rect(g,x,bed-14,1,28,"#ab9471");
    if(x%7===0)rect(g,x,bed+12,1,1,"#73624e");
  }
  for(const [x,y,r] of [[36,53,10],[136,136,18],[207,55,14],[273,140,21],[296,73,11]])
    mineral(g,x,y,r,"#8c8269","#5d5547");
  for(let i=0;i<4;i++){
    const p=at(s,-7,i-1.5),q=at(s,-17+Math.sin(t*8+i),Math.sin(t*(6+9*s.run)+i*1.1)*5+i);
    line(g,...p,...q,"#beaa79");
  }
  capsule(g,s,10,5,"#ab896d","#584937","#ebcb9b");
  if(s.tumble>.1)arc(g,s.x,s.y,15,"#d4b992",18,t*4,t*4+4);
});

// 132: a persistent local height field, not a hygiene or fermentation model.
const cols=21,rows=12;
const yogurt=game(()=>({x:160,y:91,vx:0,vy:0,levels:Array.from({length:cols*rows},(_,j)=>seed(j,49)*.12),
  bubble:0,smooth:0}),
(s,h,i)=>{
  roam(s,h,i,71);
  s.bubble=power(i);s.smooth=unit(i.secondary);
  for(let j=0;j<s.levels.length;j++){
    const x=15+(j%cols)*14,y=15+Math.floor(j/cols)*13;
    const distance=Math.hypot(x-s.x,y-s.y);
    const brush=Math.max(0,1-distance/27);
    if(brush)s.levels[j]=clamp(s.levels[j]+h*brush*(s.bubble*1.24-s.smooth*1.68),0,1);
  }
},(g,t,s)=>{
  room(g,t,2);
  for(let j=0;j<s.levels.length;j++){
    const p=s.levels[j],x=15+j%cols*14,y=15+Math.floor(j/cols)*13,r=3+Math.floor(p*6);
    oval(g,x,y+1,r,Math.max(2,r-2),p>.62?"#9e8e75":"#ad9f83");
    oval(g,x-1,y,r-1,Math.max(1,r-3),p>.4?"#d1c5a6":"#b9ad91");
    if(p>.20){rect(g,x-r+3,y-2,Math.min(5,r-2),1,"#e4dabc");rect(g,x+r-4,y+2,2,1,"#bdae8f");}
  }
  arc(g,s.x,s.y,10+s.bubble*8,"#eee0bb",17,t*.7,t*.7+5);
  rect(g,s.x-1,s.y,3,1,"#776d5b");rect(g,s.x,s.y-1,1,3,"#776d5b");
});

// 133: smooth morphing and extension of an entirely illustrative filament.
const filament=game(()=>({sun:{x:183,y:39},points:[{x:155,y:151},{x:155,y:142}],length:9}),
(s,h,i)=>{
  if(valid(i.aim)){
    s.sun.x=blend(s.sun.x,160+clamp(i.aim.x,-1,1)*118,1-Math.exp(-h*12));
    s.sun.y=blend(s.sun.y,84+clamp(i.aim.y,-1,1)*57,1-Math.exp(-h*12));
  }
  if(mag(s.points.at(-1),s.sun)>14)s.length=Math.min(153,s.length+h*12.7);
  const targetN=Math.ceil(s.length/8)+1;
  while(s.points.length<targetN)s.points.push({...s.points.at(-1)});
  for(let j=1;j<s.points.length;j++){
    const p=s.points[j],anchor=s.points[j-1],len=Math.min(8,Math.max(0,s.length-(j-1)*8));
    const a=Math.atan2(s.sun.y-anchor.y,s.sun.x-anchor.x);
    const bias=Math.sin(j*.5+s.time*.53)*.19;
    const x=anchor.x+Math.cos(a+bias)*len,y=anchor.y+Math.sin(a+bias)*len;
    p.x=blend(p.x,x,1-Math.exp(-h*(8-Math.min(4,j*.12))));
    p.y=blend(p.y,y,1-Math.exp(-h*(8-Math.min(4,j*.12))));
  }
},(g,t,s)=>{
  room(g,t,3);
  for(const a of [-.65,-.3,0,.3,.65]){
    const x=155+a*44;
    for(let j=.1;j<.91;j+=.035)
      rect(g,s.sun.x+(x-s.sun.x)*j,s.sun.y+(153-s.sun.y)*j,1,1,"#749384");
  }
  for(let i=0;i<8;i++)mineral(g,24+i*40,158+i%2*4,7+i%4,"#668479","#45685a");
  mineral(g,154,151,15,"#7e9682","#46685f");
  for(let j=1;j<s.points.length;j++){
    const p=s.points[j-1],q=s.points[j];
    line(g,p.x,p.y,q.x,q.y,"#a9b980");
    disk(g,q.x,q.y,2,j%2?"#8fae7b":"#b4c487");
    rect(g,q.x-1,q.y-1,1,1,"#e1d6a0");
  }
  arc(g,s.sun.x,s.sun.y,12+Math.sin(t*4),"#98ad8f");
  disk(g,s.sun.x,s.sun.y,5,"#ccbf92");disk(g,s.sun.x,s.sun.y,3,"#e8dcb1");
});

// 134: bright particles expose a vortex; the whirl left behind fades only slowly.
const glow=game(()=>({x:151,y:92,vx:0,vy:0,spin:0,active:false,trails:[],particles:motes(84,[55,23,214,138])}),
(s,h,i)=>{
  roam(s,h,i,88);
  const target=power(i);
  s.spin=blend(s.spin,target,1-Math.exp(-h*(target>s.spin?12:5.7)));
  const last=s.trails.at(-1),moving=Math.hypot(s.vx,s.vy)>24;
  if(s.active&&last&&(target<.045||moving&&Math.hypot(s.x-last.sx,s.y-last.sy)>30)){
    if(last.life>.58){
      last.life=.58;last.k*=.76;
    }
  }
  if(target>.075){
    let whirl=s.trails.at(-1);
    if(!whirl||whirl.life<.8||moving&&Math.hypot(s.x-whirl.sx,s.y-whirl.sy)>30){
      s.trails.push(whirl={x:s.x,y:s.y,sx:s.x,sy:s.y,k:s.spin*.65,life:1.55});
      if(s.trails.length>6)s.trails.shift();
    }else{
      whirl.x=blend(whirl.x,s.x,h*9);whirl.y=blend(whirl.y,s.y,h*9);
      whirl.k=blend(whirl.k,s.spin,h*12);whirl.life=1.55;
    }
  }
  s.active=target>.075;
  for(const a of s.trails){if(!s.active||a!==s.trails.at(-1))a.life-=h;}
  s.trails=s.trails.filter(a=>a.life>0);
  for(const p of s.particles){
    let vx=3+Math.cos(p.j+s.time*.7)*3,vy=Math.sin(p.j+s.time*.5)*2;
    let lit=0;
    for(const a of s.trails){
      const dx=p.x-a.x,dy=p.y-a.y,r=Math.hypot(dx,dy);
      const w=Math.max(0,1-r/58)*a.k*Math.min(1,a.life*1.6);
      if(!w)continue;
      const arm=Math.max(6,r);
      vx-=dy/arm*134*w+dx*w*.44;
      vy+=dx/arm*134*w-dy*w*.44;
      lit=Math.max(lit,w);
    }
    p.vx=blend(p.vx,vx,h*9);p.vy=blend(p.vy,vy,h*9);
    p.glow=Math.max(p.glow,lit);drift(p,h,0.88);
  }
},(g,t,s)=>{
  room(g,t,4);
  rect(g,7,9,306,39,"#2f5059");
  rect(g,8,121,304,51,"#254654");
  for(let i=0;i<34;i++){
    const x=12+i*83%285,y=14+i*67%150;
    rect(g,x+Math.sin(t*.72+i)*3,y,4+i%7,1,i%3?"#395f68":"#456e72");
  }
  for(const a of s.trails){
    for(let j=0;j<3;j++)
      arc(g,a.x,a.y,9+j*8,"#547e7c",17,t*(1.9+a.k)+j,t*(1.9+a.k)+j+2.7);
  }
  for(const p of s.particles){
    const c=p.glow>.35?"#d2f3bb":p.glow>.13?"#8edaad":"#638f91";
    if(p.glow>.16)
      line(g,p.x,p.y,p.x-p.vx*.12,p.y-p.vy*.12,p.glow>.32?"#679f8e":"#4f817d");
    if(p.glow>.48)rect(g,p.x-1,p.y,3,1,"#e1ebbe");
    else rect(g,p.x,p.y,p.glow>.25?2:1,1,c);
  }
  arc(g,s.x,s.y,5,s.spin>.13?"#b8d5a5":"#a1baa7",15);
  rect(g,s.x,s.y,1,1,s.spin>.38?"#e5eec7":"#759689");
});

// 135: attach at real pegs and bank around them under the stick's tangential input.
const pegs=[{x:149,y:91},{x:225,y:61},{x:74,y:126}];
const diatom=game(()=>({x:126,y:74,vx:0,vy:0,a:-1.2,anchor:-1,near:0,orbit:0,radius:29,grip:0}),
(s,h,i)=>{
  s.grip=power(i);
  const stick={x:i.x||0,y:i.y||0};
  if(s.anchor>=0&&s.grip<.23)s.anchor=-1;
  s.near=pegs.findIndex(p=>mag(p,s)<34);
  if(s.anchor<0&&s.near>=0&&s.grip>.45){
    s.anchor=s.near;
    const o=pegs[s.anchor];s.orbit=Math.atan2(s.y-o.y,s.x-o.x);
    s.radius=clamp(mag(s,o),22,30);
  }
  if(s.anchor>=0){
    const p=pegs[s.anchor];
    const tangent={x:-Math.sin(s.orbit),y:Math.cos(s.orbit)};
    const spin=(stick.x*tangent.x+stick.y*tangent.y)*(1.32+s.grip*.85);
    s.orbit+=spin*h;
    s.x=p.x+Math.cos(s.orbit)*s.radius;s.y=p.y+Math.sin(s.orbit)*s.radius;
    s.a=s.orbit+(spin<0?-1:1)*Math.PI/2;
    s.vx=tangent.x*spin*s.radius;s.vy=tangent.y*spin*s.radius;
  } else {
    s.vx=(s.vx+stick.x*106*h)*Math.exp(-h*2.15);
    s.vy=(s.vy+stick.y*106*h)*Math.exp(-h*2.15);
    adv(s,h,19);
    for(const p of pegs){
      const d=mag(p,s);
      if(d<15){
        const a=Math.atan2(s.y-p.y,s.x-p.x);
        s.x=p.x+Math.cos(a)*15;s.y=p.y+Math.sin(a)*15;
        s.vx*=.45;s.vy*=.45;
      }
    }
    if(Math.hypot(s.vx,s.vy)>3)s.a+=angleDiff(s.a,Math.atan2(s.vy,s.vx))*h*6;
  }
},(g,t,s)=>{
  room(g,t,5);
  for(const [x,y,r] of [[160,91,77],[160,91,72]])arc(g,x,y,r,"#81a291",68);
  for(const [i,p] of pegs.entries()){
    mineral(g,p.x,p.y,11,"#809991","#4d7470");
    if(i===s.near||i===s.anchor)arc(g,p.x,p.y,15,"#cfce9f",19);
  }
  if(s.anchor>=0){
    const p=pegs[s.anchor];line(g,p.x,p.y,s.x,s.y,"#c9c4a0");
  }
  capsule(g,s,14,6,"#a7b68f","#5d7e74","#e1deb0");
  for(let i=-9;i<11;i+=4)line(g,...at(s,i,-3),...at(s,i,3),"#7e9c83");
  rect(g,...at(s,0,0),2,1,"#d9d59c");
});

// 136: choose the cilia sector; along the rim pressure becomes a tangent glide.
const drop={x:160,y:90,r:71};
const paramecium=game(()=>({x:120,y:51,vx:0,vy:0,a:.1,sector:0,drive:0,rim:false,slip:0,wakes:[],phase:0}),
(s,h,i)=>{
  if(valid(i.aim))s.sector=Math.atan2(i.aim.y,i.aim.x);
  const asked=power(i);
  s.drive=blend(s.drive,asked,1-Math.exp(-h*(asked>s.drive?15:7)));
  const local=angleDiff(s.a,s.sector),side=Math.sin(local);
  s.a+=side*s.drive*(3.25+1.3*(1-Math.abs(Math.cos(local))))*h;
  const speed=s.drive*(17+38*Math.max(0,Math.cos(local)));
  s.vx=blend(s.vx,Math.cos(s.a)*speed,h*6);
  s.vy=blend(s.vy,Math.sin(s.a)*speed,h*6);
  s.x+=s.vx*h;s.y+=s.vy*h;
  const d=mag(s,drop),dx=(s.x-drop.x)/(d||1),dy=(s.y-drop.y)/(d||1);
  s.rim=d>drop.r-9;
  if(s.rim){
    s.x=drop.x+dx*(drop.r-9);s.y=drop.y+dy*(drop.r-9);
    const out=s.vx*dx+s.vy*dy;
    if(out>0){
      const tangent=s.vx*(-dy)+s.vy*dx;
      const rate=Math.sign(tangent||side||1)*Math.min(out*.75,8)*s.drive;
      s.vx-=out*dx+dy*rate*h*9;
      s.vy-=out*dy-dx*rate*h*9;
    }
  }
  s.slip=blend(s.slip,s.rim?s.drive:0,h*9);
  s.phase+=h*(5+14*s.drive);
  if(s.drive>.13&&(!s.wakes.length||s.wakes.at(-1).age>.055)){
    const p=at(s,-11,(s.wakes.length%3-1)*2.5);
    s.wakes.push({x:p[0],y:p[1],age:0,dx:-s.vx*.16,dy:-s.vy*.16});
    if(s.wakes.length>20)s.wakes.shift();
  }
  for(const p of s.wakes){p.age+=h;p.x+=p.dx*h;p.y+=p.dy*h;}
  s.wakes=s.wakes.filter(p=>p.age<.49);
},(g,t,s)=>{
  room(g,t,6);
  disk(g,drop.x+1,drop.y+3,drop.r+1,"#365c67");
  disk(g,drop.x,drop.y,drop.r,"#5b8390");
  disk(g,drop.x,drop.y,drop.r-3,"#698d91");
  disk(g,drop.x-6,drop.y-5,drop.r-12,"#6b9194");
  arc(g,drop.x,drop.y,drop.r,"#bad0b8",128);
  arc(g,drop.x-2,drop.y-3,drop.r-5,"#9ab6a9",70,-3.04,-.35);
  arc(g,drop.x,drop.y,drop.r-4,"#526f79",48,.12,2.4);
  for(let j=0;j<22;j++){
    const a=j*2.4,r=7+j*2.34;
    rect(g,drop.x+Math.cos(a)*r+Math.sin(t*.7+j)*1.5,drop.y+Math.sin(a)*r,2,1,j%2?"#82a3a2":"#8aaba5");
  }
  for(const p of s.wakes)
    rect(g,p.x,p.y,p.age<.18?2:1,1,p.age<.2?"#c3d2ac":"#98b7ac");
  if(s.slip>.18){
    const a=Math.atan2(s.y-drop.y,s.x-drop.x);
    arc(g,drop.x,drop.y,drop.r+1,"#dddeaf",18,a-s.slip*.33,a+s.slip*.33);
  }
  for(let j=0;j<33;j++){
    const a=j/33*Math.PI*2;
    const p=at(s,Math.cos(a)*14,Math.sin(a)*6);
    const v=s.a+a,w=angleDiff(v,s.sector);
    const lit=Math.abs(w)<.93;
    const boost=lit?Math.sin(s.phase-j*.24)*s.drive*1.45:0;
    line(g,...p,p[0]+Math.cos(v)*(2.4+boost),p[1]+Math.sin(v)*(2.4+boost),lit?"#eee3b4":"#97ae9e");
  }
  capsule(g,s,14,6,"#9bb39c","#557d7d","#c8d3ad");
  for(const f of [-5,3,8]) {
    const p=at(s,f,Math.sin(t*1.15+f));
    disk(g,...p,f===-5?2:1,"#71958c");
    rect(g,p[0]-1,p[1]-1,1,1,"#c0c8a7");
  }
  const p=at(s,3,-2);line(g,...p,...at(s,10,-1),"#d4d7b1");
  arc(g,s.x+Math.cos(s.sector)*21,s.y+Math.sin(s.sector)*21,2.5,"#f2e3b2",12);
});

// 137: keep mass normalized while an illuminated leading protrusion deforms.
const gate={left:151,right:174,upper:83,lower:98};
function amoebaFits(x,y,r){
  return x>=12+r&&x<=308-r&&y>=10+r&&y<=170-r&&
    (!(x+r>gate.left&&x-r<gate.right) || (y-r>=gate.upper&&y+r<=gate.lower));
}
const amoeba=game(()=>({x:117,y:90.5,vx:0,vy:0,a:0,protrusion:0,bodyVolume:1,extensionVolume:0,
  radius:11,touching:false,phase:0,wakes:[]}),
(s,h,i)=>{
  if(valid(i.aim))s.a+=angleDiff(s.a,Math.atan2(i.aim.y,i.aim.x))*Math.min(1,h*10);
  const input=power(i);
  const narrow=s.protrusion>.63&&s.x+s.radius>gate.left&&s.x-s.radius<gate.right;
  const target=Math.max(narrow?.82:0,input);
  const transfer=blend(s.protrusion,target,1-Math.exp(-h*(target>s.protrusion?5.8:4.7)));
  const radius=11*Math.sqrt(1-transfer*.71);
  // Do not inflate through a wall when the trigger is released in the throat.
  if(radius<s.radius||amoebaFits(s.x,s.y,radius)){
    s.protrusion=transfer;s.radius=radius;
  }
  s.extensionVolume=s.protrusion*.71;s.bodyVolume=1-s.extensionVolume;
  s.phase+=h*(2+3.4*input);
  const speed=input*(13+s.protrusion*31)*(0.91+.09*Math.sin(s.phase)),v=fwd(s.a);
  s.vx=blend(s.vx,v.x*speed,h*6);s.vy=blend(s.vy,v.y*speed,h*6);
  s.touching=false;
  if(amoebaFits(s.x+s.vx*h,s.y,s.radius))s.x+=s.vx*h;
  else {s.vx*=.4;s.touching=true;}
  if(amoebaFits(s.x,s.y+s.vy*h,s.radius))s.y+=s.vy*h;
  else {s.vy*=.4;s.touching=true;}
  if(input>.22&&(!s.wakes.length||s.wakes.at(-1).age>.075)){
    const [x,y]=at(s,-s.radius*.45);
    s.wakes.push({x,y,age:0,r:s.radius*.55});
    if(s.wakes.length>15)s.wakes.shift();
  }
  for(const p of s.wakes)p.age+=h;
  s.wakes=s.wakes.filter(p=>p.age<.61);
},(g,t,s)=>{
  room(g,t,7);
  rect(g,7,9,306,39,"#846e80");
  rect(g,8,121,304,51,"#6e596a");
  for(let i=0;i<30;i++){
    const x=12+i*83%285,y=14+i*67%150;
    oval(g,x+Math.sin(t*.61+i)*1.8,y,2+i%4,2,i%3?"#8b7480":"#a68b91");
  }
  for(const [y,h] of [[6,gate.upper-6],[gate.lower,174-gate.lower]]){
    rect(g,gate.left+3,y+1,gate.right-gate.left,h-1,"#544c5f");
    rect(g,gate.left,y,gate.right-gate.left,h,"#645668");
    rect(g,gate.left+1,y+1,gate.right-gate.left-4,h-2,"#806b7a");
    for(let j=4;j<h-3;j+=6){
      rect(g,gate.left+3,y+j,8+j%5,1,"#9c7e87");
      rect(g,gate.right-7,y+j+2,3,1,"#6e5f71");
    }
  }
  for(const y of [gate.upper-1,gate.lower])rect(g,gate.left,y,gate.right-gate.left,1,"#bd9c98");
  for(const p of s.wakes)arc(g,p.x,p.y,p.r+p.age*8,p.age<.26?"#aa8993":"#8a7181",12);
  const main=Math.max(5,Math.round(s.radius)), tail=2+Math.floor(s.protrusion*20);
  let length=0;
  for(let j=0;j<=tail;j++){
    const [x,y]=at(s,j,Math.sin(s.phase+j*.56)*j*.035);
    const r=Math.max(2,Math.round(main*(1-j/(tail+1))*(1-s.protrusion*.05)));
    if(j&&!amoebaFits(x,y,r-0.18))break;
    length=j;
    disk(g,x,y,r,"#b38494");
    disk(g,x-1,y-1,Math.max(1,r-2),"#bd99a2");
  }
  arc(g,s.x-1,s.y+1,main-1,"#d1a5a8",19,Math.PI,4.7);
  disk(g,s.x,s.y,Math.max(2,Math.floor(main*.39)),"#d8ad9f");
  rect(g,s.x-1,s.y-1,2,1,"#efccae");
  for(let j=0;j<4;j++){
    const a=s.phase*.62+j*1.9;
    rect(g,s.x+Math.cos(a)*main*.58,s.y+Math.sin(a)*main*.51,1,1,"#e1b5b4");
  }
  if(s.protrusion>.22){
    const q=at(s,length-1);rect(g,q[0],q[1]-1,2,1,s.touching?"#f0cfb2":"#d4adab");
  }
});

// 138: invented folding toy. The models are only colored polygons and seams.
const hinges=[{x:106,y:111},{x:214,y:111}];
const capEnd=(j,a)=>({x:hinges[j].x+Math.cos(a)*59,y:hinges[j].y+Math.sin(a)*59});
const capside=game(()=>({angles:[-1.28,-1.92],latched:false,dwell:0,lastFix:false,edges:[]}),
(s,h,i)=>{
  const parts=[{x:i.x||0,y:i.y||0},i.aim];
  const fixing=!!i.fix&&!s.lastFix;s.lastFix=!!i.fix;
  if(fixing){s.latched=false;s.dwell=0;s.angles=[-1.28,-1.92];}
  if(!s.latched)for(let j=0;j<2;j++)
    if(valid(parts[j]))s.angles[j]+=angleDiff(s.angles[j],Math.atan2(parts[j].y,parts[j].x))*h*6;
  s.edges=s.angles.map((a,j)=>capEnd(j,a));
  const tangent=[-.42,Math.PI+.42];
  if(!s.latched&&mag(...s.edges)<4.8&&Math.abs(angleDiff(s.angles[0],tangent[0]))<.18&&
      Math.abs(angleDiff(s.angles[1],tangent[1]))<.18){
    s.dwell+=h;
    if(s.dwell>.12)s.latched=true;
  } else if(!s.latched)s.dwell=0;
},(g,t,s)=>{
  room(g,t,8);
  const et=s.angles.map((a,j)=>capEnd(j,a));
  arc(g,160,87,9,s.latched?"#eee0ac":"#a1a5a9");
  for(let i=0;i<3;i++)rect(g,158+i*2,85,1,5,s.latched?"#dcdfb2":"#757e91");
  for(const [j,end] of et.entries()){
    const root=hinges[j], ang=s.angles[j], c=j?"#bac5b0":"#d2ada3";
    const p=(u,v)=>[root.x+Math.cos(ang)*u-Math.sin(ang)*v,root.y+Math.sin(ang)*u+Math.cos(ang)*v];
    for(let u=0;u<=59;u++){
      const n=Math.floor(Math.sin(u/59*Math.PI)*12);
      for(let v=-n;v<=n;v++)rect(g,...p(u,v),1,1,Math.abs(v)===n?"#53647a":v>3?"#7f8e9f":v<-4?"#9fa0a9":c);
    }
    for(let a=1;a<=3;a++){
      const u=a*14;
      line(g,...p(u,-7),...p(u+2,7),"#687384");
    }
    disk(g,root.x,root.y,5,"#647086");disk(g,root.x,root.y,3,c);
    for(const v of [-2,0,2])rect(g,...p(58,v),2,1,s.latched?"#ece0ab":"#b4b1b6");
    if(!s.latched)directionArrow(g,root.x,root.y+28,j?-2.72:-.42,7,"#adb0ab");
    if(s.latched)arc(g,end.x,end.y,4,"#cccfb3",8,t,t+5);
  }
});

// 139: sperm-like fictional swimmer; pressure sends a wave down its flagellum.
const eddies=[{x:104,y:92,w:1},{x:225,y:91,w:-1}];
function waterFlow(x,y,t){
  let vx=4+3*Math.sin(t*.63),vy=Math.sin(y*.08+t)*3;
  for(const {x:a,y:b,w} of eddies){
    const dx=x-a,dy=y-b,d=Math.hypot(dx,dy),f=Math.max(0,1-d/94)*w*1.5;
    vx-=dy*f;vy+=dx*f;
  }
  return {x:vx,y:vy};
}
const tail=game(()=>({x:99,y:62,vx:0,vy:0,a:1,flex:0,stiff:0,bend:0,beat:0,thrust:0,
  particles:motes(44),wakes:[]}),
(s,h,i)=>{
  s.flex=blend(s.flex,power(i),1-Math.exp(-h*7));
  s.stiff=blend(s.stiff,unit(i.secondary),1-Math.exp(-h*9));
  s.bend=s.flex*(1-s.stiff)*.88;
  s.beat+=h*(4+s.flex*19)*(1-.75*s.stiff);
  const current=waterFlow(s.x,s.y,s.time);
  const slip=.64+s.flex*.52-s.stiff*.27;
  // A traveling wave contributes a small forward impulse; holding L2 nearly
  // removes that impulse while the eddy can still carry the whole shape.
  const beatPulse=.83+Math.sin(s.beat)*.17;
  s.thrust=s.bend*69*beatPulse;
  const fx=Math.cos(s.a),fy=Math.sin(s.a);
  s.vx=blend(s.vx,current.x*slip-current.y*s.bend*.31+fx*s.thrust,h*3.7);
  s.vy=blend(s.vy,current.y*slip+current.x*s.bend*.31+fy*s.thrust,h*3.7);
  adv(s,h,19);
  if(Math.hypot(s.vx,s.vy)>1)s.a+=angleDiff(s.a,Math.atan2(s.vy,s.vx))*h*(2.45+s.flex*1.4);
  if(s.bend>.15&&(!s.wakes.length||s.wakes.at(-1).age>.07)){
    const [x,y]=at(s,-22,Math.sin(s.beat-3.1)*s.bend*3);
    s.wakes.push({x,y,age:0});
    if(s.wakes.length>14)s.wakes.shift();
  }
  for(const p of s.wakes){
    p.age+=h;
    const d=waterFlow(p.x,p.y,s.time);
    p.x+=d.x*h*.35;p.y+=d.y*h*.35;
  }
  s.wakes=s.wakes.filter(p=>p.age<.55);
  for(const p of s.particles){
    const d=waterFlow(p.x,p.y,s.time);
    p.vx=d.x;p.vy=d.y;drift(p,h);
  }
},(g,t,s)=>{
  room(g,t,9);
  rect(g,7,8,306,48,"#677e88");
  rect(g,8,125,304,48,"#496471");
  for(const p of s.particles){
    line(g,p.x,p.y,p.x-p.vx*.12,p.y-p.vy*.12,"#8c9da1");
    rect(g,p.x,p.y,2,1,"#a6b0ac");
  }
  for(const p of eddies)for(let i=0;i<4;i++)
    arc(g,p.x,p.y,16+i*13,"#82949d",16,p.w*t*.6+i,p.w*t*.6+i+4.4);
  for(const p of s.wakes)rect(g,p.x,p.y,p.age<.21?2:1,1,p.age<.22?"#bfc9bf":"#91a7a5");
  let p=at(s,-6,0);
  for(let i=1;i<=16;i++){
    const u=i/16;
    const amplitude=(.42+s.bend*8.9)*Math.pow(u,.74)*(1-s.stiff*.82);
    const wave=Math.sin(s.beat-i*.58)*amplitude;
    const q=at(s,-6-i*(2.18+s.stiff*.14),wave);
    if(i<=5)line(g,p[0],p[1]+1,q[0],q[1]+1,"#8192a3");
    line(g,...p,...q,i<8?"#dfcaba":i<13?"#d0bbb4":"#b9b2b5");
    p=q;
  }
  for(let u=-8;u<=8;u++){
    const radius=u<0?Math.round((u+9)*.59):Math.round(5*Math.sqrt(1-(u/9)**2));
    for(let v=-radius;v<=radius;v++){
      const c=Math.abs(v)===radius?"#8f8b9b":u>4?"#ead8be":v<-1?"#dcc7bc":"#c7afb3";
      rect(g,...at(s,u,v),1,1,c);
    }
  }
  line(g,...at(s,0,-2),...at(s,5,-2),"#ecd2b8");
  rect(g,...at(s,3,0),2,1,"#d3b9b6");
});

const variants=[
  ["Batterio magnetico","Orientamento ispirato alla magnetotassi, in un campo virtuale.","Ruota il campo: il piccolo nuotatore si allinea. Poi scegli con quanta forza farlo partire.","Levetta destra / WASD / touch: orienta il campo. R2 / X / Spinta: dosa l’avanzamento.",magnetic,{aim:"CAMPO",pressure:"SPINTA",stationary:true},{aim:{x:.8,y:-.45},pressure:.5}],
  ["Batterio del suolo","Una semplificazione del movimento a tratti e cambi di direzione.","Alterna tratti veloci e rotazioni nella trama del sedimento.","R2 / X / Corsa: avanza sulla direzione attuale. L2 / C / Ruota: dosa la rotazione e rilascia per ripartire.",soil,{pressure:"CORSA",secondary:"RUOTA",stationary:true},{pressure:.65,secondary:.3}],
  ["Batteri dello yogurt","Lo yogurt ispira un plastico astratto: non è una simulazione di fermentazione.","Scolpisci dossi e bolle; il solco rimane finché non lo lisci.","Levetta sinistra / frecce / touch: muovi il pennello. R2 / X / Bolle: alza la trama. L2 / C / Liscia: livellala.",yogurt,{pressure:"BOLLE",secondary:"LISCIA",movePad:true},{pressure:1}],
  ["Cianobatterio","Una risposta alla luce, tradotta in un piccolo filamento illustrato.","Sposta la luce. La punta si avvicina e il filamento si piega lentamente.","Levetta destra / WASD / touch: sposta il punto di luce.",filament,{aim:"LUCE",stationary:true,noAction:true},{aim:{x:.65,y:-.7}}],
  ["Batterio luminoso marino","La bioluminescenza marina ispira particelle che rendono visibile la corrente.","Trascina un vortice: una scia luminosa resta nell’acqua e si spegne da sola.","Levetta sinistra / frecce / touch: muovi il centro. R2 / X / Vortice: aumenta la rotazione.",glow,{pressure:"VORTICE",movePad:true},{pressure:.85}],
  ["Diatomea","Il guscio delle diatomee ispira una piccola slitta traslucida.","Scivola sul fondo, agganciati a uno spigolo e usalo per cambiare direzione.","Levetta sinistra / frecce / touch: inclina e scivola. R2 / X / Presa: tieni vicino a un perno per girargli attorno; rilascia per scivolare.",diatom,{pressure:"PRESA",movePad:true},{x:.48,y:-.62,pressure:.8}],
  ["Paramecio","Le ciglia orientate spingono il corpo nel liquido.","Muovi una corona di ciglia: fai perno o scivola sul bordo della goccia.","Levetta destra / WASD / touch: scegli il settore di ciglia. R2 / X / Ciglia: dosa la spinta.",paramecium,{aim:"SETTORE",pressure:"CIGLIA",stationary:true},{aim:{x:.5,y:.83},pressure:.7}],
  ["Ameba","La forma cambia ma il volume del giocattolo resta sempre lo stesso.","Sposta parte del corpo nella protuberanza e passa tra i due bordi.","Levetta destra / WASD / touch: orienta la protuberanza. R2 / X / Volume: allungala, restringendo il resto.",amoeba,{aim:"ESTENDI",pressure:"VOLUME",stationary:true},{pressure:.8}],
  ["Capside immaginario","Un origami astratto, senza corrispondenza con strutture o comportamenti reali.","Piega le due ali finché le tre tacche della cucitura coincidono.","Levetta sinistra e destra / frecce e WASD / due pad touch: articola i due lati. R1 / Z / Riapri: sciogli la giuntura.",capside,{dual:true,aim:"ALA DX",fix:"RIAPRI",noAction:true},{x:.9,y:-.38,aim:{x:-.9,y:-.38}}],
  ["Particella a coda immaginaria","Una cellula immaginaria ispirata alla sagoma di uno spermatozoo, in un gioco di fluidi.","Manda un’onda lungo la coda per nuotare e attraversare i piccoli vortici.","R2 / X / Onda: dosa l’onda propulsiva. L2 / C / Irrigidisci: tendi la coda e lasciati portare dalla corrente.",tail,{pressure:"ONDA",secondary:"IRRIGIDISCI",stationary:true},{pressure:.78}],
];
export const entries=variants.map(([name,bio,what,controls,create,modes,sample],j)=>{
  const pose=create();for(let i=0;i<(j===3?55:33);i++)pose.step(1/45,sample);
  return {id:130+j,specimen:[name,bio,what,controls],animal:{
    create,preview:(g,t=0)=>pose.draw(g,t),shade:themes[j][2],...modes,
  }};
});
