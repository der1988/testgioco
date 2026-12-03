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

// 134: the current is the player. Light is a readout of increasing circulation.
const glow=game(()=>({x:151,y:92,vx:0,vy:0,spin:0,particles:motes(59,[90,40,130,105])}),
(s,h,i)=>{
  roam(s,h,i,82);s.spin=blend(s.spin,power(i),1-Math.exp(-h*8));
  for(const p of s.particles){
    const dx=p.x-s.x,dy=p.y-s.y,r=Math.hypot(dx,dy),w=Math.max(0,1-r/58)*s.spin;
    p.vx=blend(p.vx,3+Math.cos(p.j+s.time*.7)*3-dy/Math.max(7,r)*100*w+dx*w*.25,h*7);
    p.vy=blend(p.vy,Math.sin(p.j+s.time*.5)*2+dx/Math.max(7,r)*100*w+dy*w*.25,h*7);
    p.glow=Math.max(p.glow,w);drift(p,h,1.9);
  }
},(g,t,s)=>{
  room(g,t,4);
  for(const p of s.particles){
    const c=p.glow>.38?"#d0edbd":p.glow>.13?"#8fc5a6":"#648c8b";
    rect(g,p.x,p.y,p.glow>.38?2:1,1,c);
    if(p.glow>.24)rect(g,p.x-p.vx*.12,p.y-p.vy*.12,1,1,"#779e95");
  }
  if(s.spin>.1)for(let j=0;j<4;j++)
    arc(g,s.x,s.y,12+j*5,"#62958f",12,t*1.8+j,t*1.8+j+3);
  arc(g,s.x,s.y,5,"#abbca4",12);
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

// 136: choose the cilia sector; side force turns, the droplet constrains slide.
const drop={x:160,y:90,r:71};
const paramecium=game(()=>({x:120,y:51,vx:0,vy:0,a:.1,sector:0,drive:0,rim:false}),
(s,h,i)=>{
  if(valid(i.aim))s.sector=Math.atan2(i.aim.y,i.aim.x);
  const local=angleDiff(s.a,s.sector);
  s.drive=power(i);
  s.a+=Math.sin(local)*s.drive*3.4*h;
  const speed=s.drive*(29+21*Math.max(0,Math.cos(local)));
  s.vx=blend(s.vx,Math.cos(s.a)*speed,h*6);
  s.vy=blend(s.vy,Math.sin(s.a)*speed,h*6);
  s.x+=s.vx*h;s.y+=s.vy*h;
  const d=mag(s,drop),dx=(s.x-drop.x)/(d||1),dy=(s.y-drop.y)/(d||1);
  s.rim=d>drop.r-9;
  if(s.rim){
    s.x=drop.x+dx*(drop.r-9);s.y=drop.y+dy*(drop.r-9);
    const out=s.vx*dx+s.vy*dy;
    if(out>0){
      s.vx-=out*dx;s.vy-=out*dy;
    }
  }
},(g,t,s)=>{
  room(g,t,6);
  disk(g,drop.x,drop.y,drop.r,"#5b8390");
  disk(g,drop.x,drop.y,drop.r-3,"#698d91");
  arc(g,drop.x,drop.y,drop.r,"#b2c7af",105);
  arc(g,drop.x,drop.y,drop.r-4,"#92a9a0",64,-3,-.4);
  for(let j=0;j<14;j++){
    const a=j*2.4,r=7+j*3.7;
    rect(g,drop.x+Math.cos(a)*r,drop.y+Math.sin(a)*r,2,1,"#85a1a0");
  }
  for(let j=0;j<22;j++){
    const a=j/22*Math.PI*2;
    const p=at(s,Math.cos(a)*13,Math.sin(a)*5);
    const v=s.a+a,w=angleDiff(v,s.sector);
    const lit=Math.abs(w)<.93;
    const boost=lit?Math.sin(t*(8+s.drive*22)+j)*s.drive:0;
    line(g,...p,p[0]+Math.cos(v)*(2+boost),p[1]+Math.sin(v)*(2+boost),lit?"#e4d7a4":"#97ae9e");
  }
  capsule(g,s,13,5,"#8eaa99","#587e7f","#c1cba5");
  disk(g,...at(s,-2,0),2,"#688b85");
  arc(g,s.x+Math.cos(s.sector)*19,s.y+Math.sin(s.sector)*19,2,"#f2e3b2",9);
});

// 137: keep mass normalized while the main body deforms to fit a true gate.
const gate={left:151,right:174,upper:83,lower:98};
function amoebaFits(x,y,r){
  return x>=12+r&&x<=308-r&&y>=10+r&&y<=170-r&&
    (!(x+r>gate.left&&x-r<gate.right) || (y-r>=gate.upper&&y+r<=gate.lower));
}
const amoeba=game(()=>({x:117,y:90.5,vx:0,vy:0,a:0,protrusion:0,bodyVolume:1,extensionVolume:0,radius:11}),
(s,h,i)=>{
  if(valid(i.aim))s.a+=angleDiff(s.a,Math.atan2(i.aim.y,i.aim.x))*Math.min(1,h*10);
  const input=power(i);
  const narrow=s.protrusion>.63&&s.x+s.radius>gate.left&&s.x-s.radius<gate.right;
  const target=Math.max(narrow?.82:0,input);
  s.protrusion=blend(s.protrusion,target,1-Math.exp(-h*5.2));
  s.extensionVolume=s.protrusion*.58;s.bodyVolume=1-s.extensionVolume;
  s.radius=11-s.protrusion*5.7;
  const speed=input*(18+s.protrusion*24), v=fwd(s.a);
  s.vx=blend(s.vx,v.x*speed,h*6);s.vy=blend(s.vy,v.y*speed,h*6);
  if(amoebaFits(s.x+s.vx*h,s.y,s.radius))s.x+=s.vx*h;else s.vx*=.4;
  if(amoebaFits(s.x,s.y+s.vy*h,s.radius))s.y+=s.vy*h;else s.vy*=.4;
},(g,t,s)=>{
  room(g,t,7);
  for(const [y,h] of [[6,gate.upper-6],[gate.lower,174-gate.lower]]){
    rect(g,gate.left,y,gate.right-gate.left,h,"#554d5a");
    rect(g,gate.left+3,y+1,gate.right-gate.left-6,h-2,"#6b5b69");
    for(let j=4;j<h-3;j+=6)rect(g,gate.left+4,y+j,8+j%5,1,"#8e7580");
  }
  for(const y of [gate.upper-1,gate.lower])rect(g,gate.left,y,gate.right-gate.left,1,"#b49391");
  const main=Math.max(5,Math.round(s.radius)), tail=2+Math.floor(s.protrusion*17);
  for(let j=0;j<=tail;j++){
    const [x,y]=at(s,j,Math.sin(t*2.7+j*.44)*j*.07);
    const r=Math.max(3,Math.round(main*(1-j/(tail+1))*(1-s.protrusion*.13)));
    disk(g,x,y,r,"#796a77");
    disk(g,x-1,y-1,Math.max(2,r-2),"#ae8890");
  }
  disk(g,s.x,s.y,Math.max(2,Math.floor(main*.39)),"#d4ac9a");
  rect(g,s.x-1,s.y-1,2,1,"#e7c7ac");
  if(s.protrusion>.3){const q=at(s,tail-1);rect(g,q[0],q[1]-1,2,1,"#d3a99a");}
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

// 139: invented bead-and-tail shape. Springs alter its coupling to rotating fluid.
const eddies=[{x:104,y:92,w:1},{x:225,y:91,w:-1}];
function waterFlow(x,y,t){
  let vx=4+3*Math.sin(t*.63),vy=Math.sin(y*.08+t)*3;
  for(const {x:a,y:b,w} of eddies){
    const dx=x-a,dy=y-b,d=Math.hypot(dx,dy),f=Math.max(0,1-d/94)*w*1.5;
    vx-=dy*f;vy+=dx*f;
  }
  return {x:vx,y:vy};
}
const tail=game(()=>({x:99,y:62,vx:0,vy:0,a:1,flex:0,stiff:0,bend:0,particles:motes(37)}),
(s,h,i)=>{
  s.flex=blend(s.flex,power(i),h*6);
  s.stiff=blend(s.stiff,unit(i.secondary),h*7);
  s.bend=s.flex*(1-s.stiff)*.88;
  const current=waterFlow(s.x,s.y,s.time);
  const slip=.64+s.flex*.79-s.stiff*.27;
  s.vx=blend(s.vx,current.x*slip-current.y*s.bend*.31,h*3.7);
  s.vy=blend(s.vy,current.y*slip+current.x*s.bend*.31,h*3.7);
  adv(s,h,19);
  if(Math.hypot(s.vx,s.vy)>1)s.a+=angleDiff(s.a,Math.atan2(s.vy,s.vx))*h*(2+s.flex*3);
  for(const p of s.particles){
    const d=waterFlow(p.x,p.y,s.time);
    p.vx=d.x;p.vy=d.y;drift(p,h);
  }
},(g,t,s)=>{
  room(g,t,9);
  for(const p of s.particles){
    rect(g,p.x,p.y,2,1,"#99a9a8");
    rect(g,p.x-p.vx*.13,p.y-p.vy*.13,1,1,"#8c9da1");
  }
  for(const p of eddies)for(let i=0;i<3;i++)
    arc(g,p.x,p.y,21+i*11,"#82949d",16,p.w*t*.6+i,p.w*t*.6+i+4.4);
  let p=at(s,-4,0);
  for(let i=1;i<=9;i++){
    const wave=Math.sin(t*(3+s.flex*4)-i*.61)*i*(1-s.stiff)*(.27+s.bend*.72);
    const q=at(s,-5-i*2.6,wave+i*i*s.bend*.16);
    line(g,...p,...q,i%2?"#c7babd":"#a5a8b1");
    if(i%3===0)rect(g,q[0]-1,q[1],3,1,"#d3c7c4");
    p=q;
  }
  disk(g,s.x,s.y,6,"#557180");disk(g,s.x-1,s.y-1,5,"#b0adb5");
  rect(g,s.x-2,s.y-2,3,1,"#e0cacc");
});

const variants=[
  ["Batterio magnetico","Orientamento ispirato alla magnetotassi, in un campo virtuale.","Ruota il campo: il piccolo nuotatore si allinea. Poi scegli con quanta forza farlo partire.","Levetta destra / WASD / touch: orienta il campo. R2 / X / Spinta: dosa l’avanzamento.",magnetic,{aim:"CAMPO",pressure:"SPINTA",stationary:true},{aim:{x:.8,y:-.45},pressure:.5}],
  ["Batterio del suolo","Una semplificazione del movimento a tratti e cambi di direzione.","Alterna tratti veloci e rotazioni nella trama del sedimento.","R2 / X / Corsa: avanza sulla direzione attuale. L2 / C / Ruota: dosa la rotazione e rilascia per ripartire.",soil,{pressure:"CORSA",secondary:"RUOTA",stationary:true},{pressure:.65,secondary:.3}],
  ["Batteri dello yogurt","Lo yogurt ispira un plastico astratto: non è una simulazione di fermentazione.","Scolpisci dossi e bolle; il solco rimane finché non lo lisci.","Levetta sinistra / frecce / touch: muovi il pennello. R2 / X / Bolle: alza la trama. L2 / C / Liscia: livellala.",yogurt,{pressure:"BOLLE",secondary:"LISCIA",movePad:true},{pressure:1}],
  ["Cianobatterio","Una risposta alla luce, tradotta in un piccolo filamento illustrato.","Sposta la luce. La punta si avvicina e il filamento si piega lentamente.","Levetta destra / WASD / touch: sposta il punto di luce.",filament,{aim:"LUCE",stationary:true,noAction:true},{aim:{x:.65,y:-.7}}],
  ["Batterio luminoso marino","La bioluminescenza marina ispira particelle che rendono visibile la corrente.","Crea un vortice e trascinalo nell’acqua. Segui il ricciolo quando si spegne.","Levetta sinistra / frecce / touch: muovi il centro. R2 / X / Vortice: aumenta la rotazione.",glow,{pressure:"VORTICE",movePad:true},{pressure:.85}],
  ["Diatomea","Il guscio delle diatomee ispira una piccola slitta traslucida.","Scivola sul fondo, agganciati a uno spigolo e usalo per cambiare direzione.","Levetta sinistra / frecce / touch: inclina e scivola. R2 / X / Presa: tieni vicino a un perno per girargli attorno; rilascia per scivolare.",diatom,{pressure:"PRESA",movePad:true},{x:.48,y:-.62,pressure:.8}],
  ["Paramecio","Le ciglia orientate spingono il corpo nel liquido.","Muovi una corona di ciglia: fai perno o scivola sul bordo della goccia.","Levetta destra / WASD / touch: scegli il settore di ciglia. R2 / X / Ciglia: dosa la spinta.",paramecium,{aim:"SETTORE",pressure:"CIGLIA",stationary:true},{aim:{x:.5,y:.83},pressure:.7}],
  ["Ameba","La forma cambia ma il volume del giocattolo resta sempre lo stesso.","Sposta parte del corpo nella protuberanza e passa tra i due bordi.","Levetta destra / WASD / touch: orienta la protuberanza. R2 / X / Volume: allungala, restringendo il resto.",amoeba,{aim:"ESTENDI",pressure:"VOLUME",stationary:true},{pressure:.8}],
  ["Capside immaginario","Un origami astratto, senza corrispondenza con strutture o comportamenti reali.","Piega le due ali finché le tre tacche della cucitura coincidono.","Levetta sinistra e destra / frecce e WASD / due pad touch: articola i due lati. R1 / Z / Riapri: sciogli la giuntura.",capside,{dual:true,aim:"ALA DX",fix:"RIAPRI",noAction:true},{x:.9,y:-.38,aim:{x:-.9,y:-.38}}],
  ["Particella a coda immaginaria","Una forma astratta composta da un bulbo e una coda fittizia.","Cambia come la forma segue o sfugge ai piccoli vortici.","R2 / X / Piega: incurva la coda. L2 / C / Irrigidisci: tendila e riduci la deriva.",tail,{pressure:"PIEGA",secondary:"IRRIGIDISCI",stationary:true},{pressure:.78}],
];
export const entries=variants.map(([name,bio,what,controls,create,modes,sample],j)=>{
  const pose=create();for(let i=0;i<(j===3?55:33);i++)pose.step(1/45,sample);
  return {id:130+j,specimen:[name,bio,what,controls],animal:{
    create,preview:(g,t=0)=>pose.draw(g,t),shade:themes[j][2],...modes,
  }};
});
