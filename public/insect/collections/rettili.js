import { disk, line, rect } from "../art.js";

const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const hypot=Math.hypot;
const approach=(a,b,k,dt)=>a+(b-a)*(-Math.expm1(-k*dt));
const rad=(x,y)=>(x*x+y*y)**.5;
const aimTo=(s,i)=>{
  const {x,y}=i.aim&&hypot(i.aim.x,i.aim.y)>.2?i.aim:i;
  if(hypot(x??0,y??0)>.16)s.heading=Math.atan2(y,x);
};
const world=(init,tick,draw,preview=undefined)=>{
  const create=()=>{
    const s={t:0,x:66,y:108,heading:0,walk:0,held:false,leftHeld:false,...init()};
    return {state:s,step(dt,input={}){
      let rem=clamp(dt,0,.05);
      while(rem>1e-8){
        const d=Math.min(rem,1/120), x=clamp(input.x??0,-1,1),y=clamp(input.y??0,-1,1);
        const r=clamp(input.pressure??Number(!!input.action),0,1),l=clamp(input.secondary??Number(!!input.fix),0,1);
        const i={...input,x,y,r,l,press:r>.16&&!s.held,release:r<=.16&&s.held,
          pressL:l>.16&&!s.leftHeld,releaseL:l<=.16&&s.leftHeld};
        s.t+=d;tick(s,d,i);s.held=r>.16;s.leftHeld=l>.16;rem-=d;
      }
    },draw:(g,t)=>draw(g,s,t??s.t)};
  };
  return {create,preview(g,t=0){const w=create();preview?.(w,t);w.draw(g,t);}};
};
const shades={
  sand:["#483d32","#ae916b","#9f825e","#c1a47a","#6d7652"],
  cave:["#302f37","#666575","#5b5869","#858593","#4e6664"],
  wood:["#414c3c","#929772","#818967","#a4a682","#607451"],
  water:["#304b54","#648784","#587679","#7fa299","#547d69"],
  basalt:["#3b3d42","#83817d","#706f6f","#96948c","#647558"],
  green:["#394b3c","#84986a","#74885d","#a0ae7d","#56794f"],
};
function scene(g,t,kind,seed=1){
  const [ink,base,shade,light,fern]=shades[kind];
  rect(g,0,0,320,180,ink);rect(g,5,5,310,170,base);
  for(let i=0;i<136;i++){
    const x=9+(seed*89+i*73)%299,y=9+(i*37+i*i*7+seed*23)%160;
    const shimmer=kind==="water"?Math.sin(t*1.6+i*.7)*3:0;
    rect(g,clamp(x+shimmer,6,311),y,1+i%4,1,i%3?shade:light);
  }
  for(const [x,y,r] of [[19,24,7],[37,152,12],[297,29,12],[293,151,14]]){
    disk(g,x+1,y+1,r,shade);disk(g,x-1,y-2,r-2,kind==="water"?fern:light);
    line(g,x-r*.35,y-r*.55,x+r*.48,y-r*.56,ink);
  }
  for(let i=0;i<8;i++){
    const x=16+i*42,y=i%2?163:24,dy=i%2?-1:1;
    const sway=Math.sin(t*.72+i+seed)*2;
    line(g,x,y,x+sway-4,y+dy*10,fern);
    line(g,x,y,x+sway+4,y+dy*12,fern);
  }
  rect(g,5,5,310,1,light);rect(g,5,174,310,1,light);
}
function moving(s,i,dt,speed,limits=[14,306,14,165], horizontal=false){
  const dx=i.x,dy=horizontal?0:i.y,m=Math.max(1,hypot(dx,dy));
  s.x=clamp(s.x+speed*dx/m*dt,limits[0],limits[1]);
  s.y=clamp(s.y+speed*dy/m*dt,limits[2],limits[3]);
  if(hypot(dx,dy)>.14){
    s.heading=Math.atan2(dy,dx);s.walk+=hypot(dx,dy)*speed*dt*.19;
  }
}
function p(s,u,v){
  const c=Math.cos(s.heading),q=Math.sin(s.heading);
  return [s.x+c*u-q*v,s.y+q*u+c*v];
}
function reptile(g,s,t,{body="#758958",back="#a0ab73",ink="#414d3d",length=13,tail=19,breadth=4,legs=true}={}){
  for(let k=tail;k>=0;k--){
    const q=p(s,-length*.5-k,Math.sin(k*.21+s.walk)*k*.13);
    const r=Math.max(0,Math.round((1-k/(tail+1))*breadth*.63));
    if(r)disk(g,...q,r,k%6>2?body:back);else rect(g,...q,1,1,body);
  }
  if(legs)for(const sign of [-1,1])for(const u of [-5,5]){
    const f=Math.sin(s.walk+u*Math.PI/10+(sign<0?Math.PI:0))*2;
    const a=p(s,u,sign*2),b=p(s,u-4+f,sign*(breadth+2)),c=p(s,u-5+f*.8,sign*(breadth+5));
    line(g,...a,...b,ink);line(g,...b,...c,body);rect(g,...c,2,1,back);
  }
  for(let u=-length*.5;u<length*.5;u++){
    const b=Math.max(2,Math.round(Math.sin((u+length*.5)/length*Math.PI)*breadth));
    disk(g,...p(s,u,0),b,ink);
    disk(g,...p(s,u,-.8),b-1,u%4===0?back:body);
  }
  disk(g,...p(s,length*.5,0),Math.max(2,Math.round(breadth*.7)),body);
  for(const v of [-1,1])rect(g,...p(s,length*.5+1,v*1.5),1,1,"#e3ce94");
}
function ledge(g,a,b,y,h,ink="#6f5c46",top="#bca17c"){
  rect(g,a,y,b-a,h,ink);rect(g,a,y,b-a,2,top);
  for(let x=a+4;x<b-5;x+=9)rect(g,x,y+3+x%Math.max(1,h-3),4,1,top);
}

const branches=[[108,112,38],[197,211,79],[234,296,121]];
const drago=world(()=>({y:70,left:0,right:0,vx:0,vy:0,bank:0,contact:0}), (s,d,i)=>{
  s.left=approach(s.left,i.l,9,d);s.right=approach(s.right,i.r,9,d);
  s.bank=approach(s.bank,(s.right-s.left)*.91+i.y*.58,6,d);
  const spread=(s.left+s.right)/2;
  s.vx=approach(s.vx,26+i.x*47+spread*22,2.4,d);
  s.vy=approach(s.vy,18-spread*39+i.y*39,2.8,d);
  const X=clamp(s.x+s.vx*d,18,302),Y=clamp(s.y+s.vy*d,23,156);
  s.contact=Math.max(0,s.contact-d);
  const half=2+spread*8*(1-Math.min(.8,Math.abs(s.bank)*.84));
  if(branches.some(([a,b,y])=>X+half>a&&X-half<b&&Math.abs(Y-y)<7+half*.27)){
    s.vx=-s.vx*.48;s.vy=-s.vy*.44;s.contact=.25;
  } else{s.x=X;s.y=Y;}
  if(s.x>=301&&i.x>=0){s.x=24;s.y=70;}
  if(s.y>=155 && spread<.25)s.y=154;
  s.heading=s.bank*.5;s.walk+=d*2;
},(g,s,t)=>{
  scene(g,t,"wood",1);
  for(const [a,b,y] of branches){
    ledge(g,a,b,y,11,"#63543f","#a68c61");
    for(let x=a+4;x<b;x+=14){
      line(g,x,y,x+7,y-14,"#7d7954");disk(g,x+8,y-15,4,"#77875b");
    }
  }
  for(const [sign,spread] of [[-1,s.left],[1,s.right]]){
    const width=3+spread*(16-Math.abs(s.bank)*7.5);
    for(let k=0;k<8;k++)
      line(g,...p(s,-4+k,sign*2),...p(s,-10+k*1.1,sign*width*(1-k/11)),k%2?"#cb9a63":"#a67659");
    line(g,...p(s,3,sign*2),...p(s,-10,sign*width),"#d9b581");
  }
  reptile(g,s,t,{body:s.contact?"#b09363":"#827e52",back:"#b1a56f",tail:14,breadth:3});
},(w,t)=>{w.state.left=.36;w.state.right=.9;w.state.bank=.35;w.state.x=150+Math.sin(t)*32;});

const points=Array.from({length:11},(_,i)=>i);
const sabbie=world(()=>({nodes:[0,0],phase:0,frontNodes:1,rearNodes:1,slip:0}), (s,d,i)=>{
  s.nodes[0]=approach(s.nodes[0],i.l,10,d);s.nodes[1]=approach(s.nodes[1],i.r,10,d);
  const [l,r]=s.nodes;
  s.frontNodes=1-r;s.rearNodes=1-l;
  const anchor=(r*(1-l)+l*(1-r));
  const moveX=i.x*(8+anchor*45),moveY=i.y*(8+anchor*42);
  s.slip=rad(i.x,i.y)*(1-anchor);
  s.x=clamp(s.x+moveX*d,29,289);s.y=clamp(s.y+moveY*d,22,157);
  if(rad(i.x,i.y)>.11)s.phase+=d*(2+anchor*6);
  aimTo(s,{x:i.x,y:i.y});
},(g,s,t)=>{
  scene(g,t,"sand",2);
  for(let i=0;i<8;i++){
    const x=22+i*38,y=39+i*21%100;
    for(let j=0;j<20;j++)rect(g,x+j,y-j*(j-20)*.012,1,1,"#bca17c");
  }
  for(const k of points.toReversed()){
    const X=17-k*4.2,sway=Math.sin(s.phase+k*.59)*6.8;
    const elevation=(k<5?s.nodes[1]:s.nodes[0])*(3.5+Math.sin(k*1.3)*2.1);
    const spot=p(s,X,sway);
    if(elevation<2)rect(g,spot[0]-2,spot[1]+3,5,1,s.slip>.4?"#c3a583":"#9d805e");
    if(elevation>2)rect(g,spot[0]-2,spot[1]+2,5,1,"#987e5e");
    disk(g,spot[0],spot[1]-elevation,Math.max(1,3-Math.floor(k/5)),k%3?"#8b724f":"#b9a16c");
    rect(g,spot[0],spot[1]-elevation-1,2,1,k%2?"#c4ab76":"#725b46");
  }
  const h=p(s,19,Math.sin(s.phase)*6.8);
  rect(g,h[0],h[1]-s.nodes[1]*3-1,2,1,"#4f4638");
},(w,t)=>{w.state.x=140;w.state.nodes=[.85,.1];w.state.phase=t*2;});

const scatola=world(()=>({front:0,rear:0,twig:13,brace:false,wedge:false}), (s,d,i)=>{
  s.front=approach(s.front,i.r,13,d);s.rear=approach(s.rear,i.l,13,d);
  const front=i.r>.55,rear=i.l>.55;
  s.brace=rear&&!front&&s.x>=105&&s.x<=143;
  if(s.brace&&i.x>.15){
    s.twig=Math.min(34,s.twig+d*(44+50*i.x));
    if(s.twig>30)s.wedge=true;
  }else if(!s.wedge||s.x<117||s.x>170){
    s.wedge=false;s.twig=approach(s.twig,13,4.7,d);
  }
  const factor=front&&rear?0:rear?.13:front?.4:1;
  const last=s.x;
  moving(s,i,d,35*factor,[22,289,108,108],true);
  if(last<147&&s.x>145&&s.twig<26)s.x=145;
  if(last>168&&s.x<167&&s.twig<26)s.x=168;
},(g,s,t)=>{
  scene(g,t,"green",3);ledge(g,6,121,119,53,"#737451","#a5aa75");
  for(let x=28;x<295;x+=22)disk(g,x,127+x%9,3,"#939164");
  for(let k=0;k<37;k++){
    const x=145+k,y=121-s.twig-k*.11;
    rect(g,x,y,1,5,k%4?"#7b664a":"#ac9067");
  }
  line(g,177,106-s.twig,187,86-s.twig,"#768153");
  const X=s.x,Y=s.y;
  for(let j=0;j<7;j++){
    const dx=Math.cos(j*.79)*9;
    if((dx>=0?s.front:s.rear)<.58)rect(g,X+dx,Y+7+j%2,3,2,"#7f8e57");
  }
  disk(g,X,Y-2,11,"#475342");disk(g,X,Y-3,9,"#7e8256");disk(g,X-1,Y-5,6,"#aaa06c");
  for(const [sign,close] of [[-1,s.rear],[1,s.front]]){
    rect(g,X+sign*(8-4*close)-1,Y+3-2*close,4,4,"#aca272");
    if(close<.55)disk(g,X+sign*13,Y+3,sign>0?3:2,"#869962");
    else line(g,X,Y+4,X+sign*7,Y+2,"#524f3f");
  }
},(w)=>{w.state.x=130;w.state.twig=30;w.state.rear=1;w.state.brace=true;});

const scinco=world(()=>({y:92,vx:0,vy:0,tail:null,regrow:0}), (s,d,i)=>{
  if(i.press&&!s.tail&&s.regrow<=0){
    const [x,y]=p(s,-13,0);s.tail={x,y,heading:s.heading,age:0};
    s.regrow=9;
  }
  s.regrow=Math.max(0,s.regrow-d);
  if(s.tail){s.tail.age+=d;if(s.tail.age>6)s.tail=null;}
  const lost=s.regrow>0;
  const agility=lost?13:5.8, pace=lost?63:48;
  s.vx=approach(s.vx,i.x*pace,agility,d);s.vy=approach(s.vy,i.y*pace,agility,d);
  if(hypot(s.vx,s.vy)>3)s.heading=Math.atan2(s.vy,s.vx);
  s.x=clamp(s.x+s.vx*d,16,304);s.y=clamp(s.y+s.vy*d,17,163);
  s.walk+=hypot(s.vx,s.vy)*d*.3;
},(g,s,t)=>{
  scene(g,t,"basalt",4);
  for(const [x,y,r] of [[96,63,18],[127,132,17],[215,75,27],[260,127,13]]){
    disk(g,x+2,y+2,r,"#686765");disk(g,x,y,r-2,"#99938b");
    line(g,x-r*.6,y-r*.55,x+r*.4,y-r*.53,"#a9a092");
  }
  if(s.tail){
    const a=s.tail, n=Math.max(0,1-a.age/6);
    for(let k=17;k>=0;k--){
      const c=p(a,-k,Math.sin(k*.43+t*18)*n*k*.21);
      disk(g,...c,k<9?2:1,k%4?"#8e6691":"#b38aad");
    }
  }
  reptile(g,s,t,{body:"#857367",back:"#b49c78",tail:s.regrow>0?2:21});
},(w,t)=>{w.state.x=182+Math.sin(t)*25;w.state.tail={x:148,y:107,heading:0,age:2};w.state.regrow=7;});

const basilisco=world(()=>({x:77,y:97,last:-1,left:0,right:0,sink:0,vx:0,splash:0,strokes:0}), (s,d,i)=>{
  const water=s.x>90&&s.x<262;
  s.left=i.l>.17?s.left+d:0;s.right=i.r>.17?s.right+d:0;
  const speed=water?13:39;
  if(i.pressL&&s.last!==0||i.press&&s.last!==1){
    const side=i.pressL&&s.last!==0?0:1;
    s.last=side;
    s.vx=(i.x<-.14?-1:1)*(water?64:55);
    s.y=clamp(s.y+(side===0?-1:1)*(water?2.9:1),25,158);
    s.sink=Math.max(0,s.sink-.26);s.splash=.26;s.strokes++;
  }
  const paddling=water&&(s.left>.27||s.right>.27);
  if(water)s.sink=clamp(s.sink+(paddling?1.7:.39)*d-(s.splash>0?.49*d:0),0,1);
  else s.sink=Math.max(0,s.sink-3*d);
  const target=i.x*speed*(1-s.sink*.59);
  s.vx=approach(s.vx,target,paddling?5:3.2,d);
  s.x=clamp(s.x+s.vx*d,17,301);s.y=clamp(s.y+i.y*d*(26-13*s.sink),23,159);
  s.splash=Math.max(0,s.splash-d);
  s.heading=s.vx<0?Math.PI:0;
  s.walk+=Math.abs(s.vx)*d*.26;
},(g,s,t)=>{
  scene(g,t,"water",5);
  ledge(g,7,90,8,165,"#aa986f","#c1ad81");ledge(g,263,313,8,165,"#9f906a","#b7a577");
  for(const x of [89,262])for(let y=13;y<173;y+=9)rect(g,x+Math.sin(y*.19+t*1.2)*2,y,2,4,"#92a986");
  for(let i=0;i<17;i++)line(g,104+i*43%141,19+i*67%147,111+i*43%141,19+i*67%147,"#739792");
  if(s.splash>0){
    const d=(.26-s.splash)*36;
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;rect(g,s.x-5+Math.cos(a)*d,s.y+Math.sin(a)*d*.6,2,1,"#a8b7a1");
    }
  }
  if(s.sink<.6)reptile(g,s,t,{body:"#68864f",back:"#abaf67",tail:22});
  else {
    reptile(g,s,t,{body:"#668b73",back:"#849b76",ink:"#587c6c",tail:17,breadth:3});
    line(g,s.x-13,s.y+3,s.x+12,s.y+3,"#7e9f94");
  }
},(w,t)=>{w.state.x=145+Math.sin(t)*26;w.state.splash=.16;w.state.walk=t*12;});
const cornuta=world(()=>({y:93,leftSand:0,rightSand:0,leftShake:0,rightShake:0,hidden:false}), (s,d,i)=>{
  const movingNow=hypot(i.x,i.y)>.19;
  moving(s,i,d,34*(1-Math.min(s.leftSand,s.rightSand)*.61));
  const soft=s.x>41&&s.x<247&&s.y>37&&s.y<140;
  s.leftShake=i.l>.17?s.leftShake+d:0;s.rightShake=i.r>.17?s.rightShake+d:0;
  if(soft&&!movingNow){
    s.leftSand=clamp(s.leftSand+(s.leftShake<.49?i.l*.86:0)*d,0,1);
    s.rightSand=clamp(s.rightSand+(s.rightShake<.49?i.r*.86:0)*d,0,1);
    if(Math.abs(s.leftSand-s.rightSand)>.39){
      if(s.leftSand>s.rightSand)s.leftSand=Math.max(0,s.leftSand-d*.31);
      else s.rightSand=Math.max(0,s.rightSand-d*.31);
    }
  }else if(movingNow){
    s.leftSand=Math.max(0,s.leftSand-d*1.67);s.rightSand=Math.max(0,s.rightSand-d*1.67);
  }
  s.hidden=Math.min(s.leftSand,s.rightSand)>.67&&Math.abs(s.leftSand-s.rightSand)<.21;
},(g,s,t)=>{
  scene(g,t,"sand",6);
  for(let i=0;i<100;i++){
    const x=42+i*121%205,y=37+i*59%102;
    rect(g,x,y,1+i%3,1,"#b79b71");
  }
  reptile(g,s,t,{body:"#9d875a",back:"#b49c6b",breadth:7,tail:8});
  for(const [sign,amount,wiggle] of [[-1,s.leftSand,s.leftShake],[1,s.rightSand,s.rightShake]]){
    const horn=p(s,7,sign*4),tip=p(s,13,sign*7);
    line(g,...horn,...tip,"#795f4b");
    for(let i=0;i<amount*39;i++){
      const q=p(s,-7+i*19%16,sign*(1+i*31%7));
      rect(g,...q,2,1,i%3?"#ae916b":"#b79b71");
    }
    if(wiggle>0&&wiggle<.49)for(let i=0;i<7;i++){
      const q=p(s,-5+i*3,sign*(10+Math.sin(t*35+i)*3.1));
      rect(g,...q,1,1,"#d1b081");
    }
  }
  if(s.hidden)line(g,...p(s,-5,0),...p(s,5,0),"#b39a70");
},(w)=>{w.state.x=164;w.state.leftSand=.8;w.state.rightSand=.61;w.state.rightShake=.31;});

const leafs=[[109,57,-1.02],[197,98,-.45],[230,145,.7]];
const foglia=world(()=>({x:77,y:77,tail:.3,leafAngle:0,blend:0,cover:false}), (s,d,i)=>{
  moving(s,i,d,36);
  const a=i.aim;
  if(a&&hypot(a.x,a.y)>.24){
    const target=Math.atan2(a.y,a.x), turn=Math.atan2(Math.sin(target-s.tail),Math.cos(target-s.tail));
    s.tail+=turn*(-Math.expm1(-10*d));
  }
  let match=false;
  for(const [x,y,a] of leafs){
    const wag=a+Math.sin(s.t*1.32+x*.07)*.28;
    if(hypot(s.x-x,s.y-y)<17){
      s.leafAngle=wag;
      if(Math.abs(Math.atan2(Math.sin(s.tail-wag),Math.cos(s.tail-wag)))<.34)match=true;
    }
  }
  s.blend=approach(s.blend,match&&hypot(i.x,i.y)<.2?1:0,4,d);
  s.cover=s.blend>.75;
},(g,s,t)=>{
  scene(g,t,"green",7);
  for(const [x,y,a] of leafs){
    const wag=a+Math.sin(t*1.32+x*.07)*.28;
    line(g,x-18,y+21,x,y,"#6b7350");
    const q={x,y,heading:wag};
    for(let j=2;j<19;j++)
      line(g,...p(q,j,-Math.sin(j*.16)*7),...p(q,j,Math.sin(j*.16)*4),j%3?"#697d50":"#819361");
    line(g,...p(q,1,0),...p(q,20,0),"#a5a86b");
  }
  const q={x:s.x,y:s.y,heading:s.tail};
  for(let i=1;i<20;i++){
    const reach=Math.sin(i/20*Math.PI)*5.4;
    line(g,...p(q,i,-reach),...p(q,i,reach),s.cover?"#6a7e50":i%3?"#8b7e5d":"#a99a6c");
  }
  line(g,...p(q,1,0),...p(q,19,0),s.cover?"#9da568":"#bbab79");
  reptile(g,s,t,{body:s.cover?"#697d50":"#89825f",back:s.cover?"#879963":"#a89c70",tail:1,breadth:4});
},(w,t)=>{const a=leafs[1];w.state.x=a[0]+8;w.state.y=a[1];w.state.tail=a[2]+Math.sin(t*1.32+a[0]*.07)*.28;});

const droplets=[{x:105,z:31,y:86},{x:171,z:74,y:77},{x:244,z:47,y:103}];
const chama=world(()=>({x:68,charge:0,peak:0,tongue:0,extension:0,drink:0,hits:0,taken:[0,0,0],target:0}), (s,d,i)=>{
  moving(s,i,d,26,[25,284,109,109],true);
  s.heading=0;
  if(i.aim&&Math.abs(i.aim.x)>.18)s.target=clamp(Math.round((i.aim.x+1)*1.0),0,2);
  else if(Math.abs(i.x)>.18){const distances=droplets.map(p=>Math.abs(p.x-s.x));s.target=distances.indexOf(Math.min(...distances));}
  for(let j=0;j<3;j++)s.taken[j]=Math.max(0,s.taken[j]-d);
  if(i.r>.12){
    s.charge=approach(s.charge,i.r,6,d);s.peak=Math.max(s.charge,s.peak);
  }
  if(i.release&&s.peak>.095){
    const mark=droplets[s.target], desired=hypot((mark.x-s.x)*.53,mark.z);
    const reach=12+77*s.peak;
    s.extension=reach;s.tongue=.29;
    if(Math.abs(reach-desired)<11&&Math.abs(s.x-mark.x)<95&&s.taken[s.target]===0){
      s.hits++;s.drink=.47;s.taken[s.target]=3.4;
    }
    s.peak=0;s.charge=0;
  }
  s.tongue=Math.max(0,s.tongue-d);s.drink=Math.max(0,s.drink-d);
},(g,s,t)=>{
  scene(g,t,"wood",8);
  const branch=(x,z)=>x-(s.x-120)*(.15+z*.0033);
  for(const [j,m] of droplets.entries()){
    const x=branch(m.x,m.z),y=m.y;
    line(g,x-24,y-12,x+16,y-10,"#6f7553");
    disk(g,x+14,y-12,7,"#7f9360");line(g,x+6,y-11,x+20,y-14,"#a4a874");
    if(s.taken[j]>0)continue;
    disk(g,x,y,Math.round(4-m.z*.023),"#83a99b");
    rect(g,x-1,y-1,1,1,"#d1dbb2");
    if(s.target===j)rect(g,x-2,y+5,4,1,"#a8b487");
  }
  ledge(g,9,306,117,6,"#71674b","#a3976b");
  const X=130+(s.x-120)*.68;
  reptile(g,{...s,x:X,y:111},t,{body:"#819456",back:"#abb16b",tail:13,breadth:5});
  const m=droplets[s.target], tx=branch(m.x,m.z);
  if(s.tongue>0){
    const travel=s.drink>0?1:Math.min(1.09,s.extension/hypot((m.x-s.x)*.53,m.z));
    const stretch=Math.sin((1-s.tongue/.29)*Math.PI)*travel;
    line(g,X+10,107,X+10+(tx-X-10)*stretch,107+(m.y-107)*stretch,"#b87e77");
    rect(g,X+10+(tx-X-10)*stretch,107+(m.y-107)*stretch,2,2,"#d69989");
  }
  if(s.charge>.1)rect(g,X+5,112-s.charge*3,4,1,"#c0be81");
},(w,t)=>{w.state.x=120+Math.sin(t)*21;w.state.extension=47;w.state.tongue=.12;});

const reflected=(t)=>Math.sin(t*1.15);
const iguana=world(()=>({x:118,y:105,grip:0,tail:0,tide:0,vx:0,attached:false,wet:false}), (s,d,i)=>{
  s.tide=reflected(s.t);
  const wet=s.wet=s.x>86&&s.x<241;
  const rock=(s.x<119&&s.x>93&&s.y>60&&s.y<128)||(s.x>205&&s.x<239&&s.y>=60&&s.y<139);
  s.grip=approach(s.grip,i.r,8,d);s.attached=rock&&s.grip>.52;
  if(i.aim&&hypot(i.aim.x,i.aim.y)>.17){
    const a=Math.atan2(i.aim.y,i.aim.x)-s.heading;
    s.tail=approach(s.tail,Math.atan2(Math.sin(a),Math.cos(a)),7,d);
  }
  const water=wet?s.tide*39:0,steer=wet?s.tail*3:0;
  s.vx=approach(s.vx,s.attached?0:i.x*(wet?18:35)-water,5,d);
  s.x=clamp(s.x+s.vx*d,19,300);s.y=clamp(s.y+(s.attached?0:(i.y*27+steer-(wet?s.tide*s.tail*1.8:0))*d),18,162);
  if(hypot(i.x,i.y)>.15)s.heading=Math.atan2(i.y,i.x);
  s.walk+=(Math.abs(s.vx)+Math.abs(i.y)*12)*d*.18;
},(g,s,t)=>{
  scene(g,t,"water",9);
  for(let y=10;y<173;y++){
    const x=92+Math.sin(y*.08)*10+s.tide*19;
    rect(g,6,y,x-5,1,"#8a8775");
    if(y%3===0)rect(g,x-1,y,5,2,"#a3b6a4");
    if(y%3===1)rect(g,246+Math.sin(y*.1)*7,y,55,1,"#827f72");
  }
  for(const [x,y] of [[105,91],[221,99]]){
    for(let j=-13;j<=13;j++){
      const w=Math.sqrt(1-(j/14)**2)*17;
      rect(g,x-w,y+j,2*w+1,1,j<0?"#a09c85":"#77796c");
    }
  }
  for(let i=0;i<15;i++){
    const x=110+(i*49+s.tide*36+319)%126,y=14+i*37%145;
    rect(g,x,y,5+i%5,1,"#91a89b");
  }
  reptile(g,s,t,{body:s.attached?"#6e7463":"#7a806f",back:"#979b78",tail:1,breadth:6});
  const from=p(s,-6,0),q={x:from[0],y:from[1],heading:s.heading+s.tail*.51};
  for(let i=1;i<24;i++)disk(g,...p(q,-i,Math.sin(i*.27+s.walk)*i*.12),i<10?2:1,i%4?"#606f60":"#8a9777");
},(w,t)=>{w.state.x=219;w.state.y=98;w.state.tide=reflected(t);w.state.tail=Math.sin(t);});

const trees=[{x:58,y:114},{x:143,y:79},{x:234,y:114},{x:283,y:58}];
const alberi=world(()=>({x:81,y:105,anchor:0,coil:0,span:0,swing:0,next:-1}), (s,d,i)=>{
  const a=trees[s.anchor],aMag=hypot(i.aim?.x??0,i.aim?.y??0);
  s.coil=approach(s.coil,Math.min(1,aMag),8,d);
  if(aMag>.2)s.swing=Math.atan2(i.aim.y,i.aim.x);
  const limit=35+s.coil*60;
  const X=clamp(s.x+i.x*(32+s.coil*23)*d,20,299),Y=clamp(s.y+i.y*(32+s.coil*23)*d,23,156);
  const dist=hypot(X-a.x,Y-a.y),ratio=Math.min(1,limit/Math.max(1,dist));
  s.x=a.x+(X-a.x)*ratio;s.y=a.y+(Y-a.y)*ratio;
  s.span=hypot(s.x-a.x,s.y-a.y);
  s.next=trees.findIndex((b,j)=>j!==s.anchor&&hypot(s.x-b.x,s.y-b.y)<10.3);
  if(s.next>=0 && s.coil>.58){
    s.anchor=s.next;s.next=-1;s.span=0;
  }
  s.heading=Math.atan2(s.y-a.y,s.x-a.x);
  s.walk+=hypot(i.x,i.y)*d*10;
},(g,s,t)=>{
  scene(g,t,"wood",10);
  for(const [j,b] of trees.entries()){
    ledge(g,b.x-20,b.x+23,b.y,10,j===s.anchor?"#66563e":"#76664c","#a58d61");
    line(g,b.x,b.y+2,b.x+9,b.y-23,"#6f7651");
    disk(g,b.x+10,b.y-24,5,"#7e8d59");
    if(j===s.anchor)rect(g,b.x-2,b.y,5,1,"#c6af74");
  }
  const a=trees[s.anchor];
  for(let j=0;j<30;j++){
    const f=j/30,x=a.x+(s.x-a.x)*f,y=a.y+(s.y-a.y)*f+
      Math.sin(f*3.1)*12*(1-s.coil)+Math.sin(f*5+s.walk)*1.45;
    disk(g,x,y,j<8?2:3,j%4?"#758859":"#a3ae77");
  }
  const radius=9-s.coil*5;
  for(let j=0;j<24;j++){
    const a0=j/24*6.283+s.swing;
    disk(g,a.x+Math.cos(a0)*radius,a.y+Math.sin(a0)*radius*.67,1,j%3?"#677c50":"#adb376");
  }
  disk(g,s.x,s.y,4,"#718454");disk(g,s.x,s.y-1,3,"#8e9c69");
  for(const v of [-1,1])rect(g,...p(s,2,v*2),1,1,"#e3ce94");
},(w,t)=>{w.state.x=120+Math.sin(t)*15;w.state.y=83;w.state.coil=.78;});

const move="Levetta sinistra / WASD / touch";
const pair="L2 / Q (sinistra), R2 / E (destra); su touch usa i due grilletti.";
const entriesRaw=[
  [drago,["Drago volante","Lucertola che plana usando una membrana ai lati del corpo.",
    "Tendi entrambe le metà per frenare la caduta; chiudine una per metterti di taglio vicino a un ramo.",
    move+" per dirigere la planata. "+pair+" tendono in modo indipendente i due lati."],
    {shade:"#9f8c64",secondary:"MEMBRANA SX",pressure:"MEMBRANA DX",movePad:true,view:"Vista laterale"}],
  [sabbie,["Serpente delle sabbie","Striscia lasciando contatti alternati nella sabbia.",
    "Solleva un tratto alla volta. Se stacchi entrambi, manca un punto d’appoggio e scivoli.",
    move+" per spostare il corpo. L2 / Q solleva la coda, R2 / E solleva la parte anteriore; su touch usa i due grilletti."],
    {shade:"#ae936a",secondary:"SOLLEVA CODA",pressure:"SOLLEVA TESTA",movePad:true}],
  [scatola,["Tartaruga scatola","Il carapace ha sezioni che in questo gioco puoi chiudere separatamente.",
    "Entra sotto il ramoscello e blocca il guscio dietro mentre spingi col davanti. Chiudendo tutto invece ti fermi.",
    move+" in orizzontale. L2 / Q chiude dietro per fare leva; R2 / E chiude davanti. Su touch usa i due grilletti."],
    {shade:"#869260",secondary:"DIETRO",pressure:"DAVANTI",horizontal:true,view:"Vista laterale"}],
  [scinco,["Scinco","Può staccare la coda, che continua a muoversi per un po’.",
    "Lascia la coda tra le pietre. Il corpo alleggerito cambia ritmo e gira più stretto.",
    move+" per correre. R2 / E / Stacca coda la lascia sul terreno."],
    {shade:"#8b7b76",action:"STACCA CODA",tapAction:true,movePad:true}],
  [basilisco,["Basilisco","Attraversa l’acqua con rapide battute alternate delle zampe.",
    "Corri tra due sponde. Sull’acqua alterna i piedi: un colpo tenuto a lungo diventa una remata che affonda.",
    move+" per dirigerti. "+pair+" Alterna le pressioni brevi per correre sull’acqua."],
    {shade:"#6f8e71",secondary:"PIEDE SX",pressure:"PIEDE DX",movePad:true}],
  [cornuta,["Lucertola cornuta","La forma compatta e le tinte sabbiose la rendono poco vistosa.",
    "Scuoti i due fianchi sotto la sabbia. Se insisti su un lato solo, ti sbilanci e quel lato si scopre.",
    move+" per uscire dalla sabbia. "+pair+" Usa pressioni brevi per coprire entrambi i lati."],
    {shade:"#ac8d61",secondary:"SCUOTI SX",pressure:"SCUOTI DX",movePad:true}],
  [foglia,["Geco dalla coda a foglia","La coda piatta spezza il contorno del corpo tra foglie e rametti.",
    "Allinea la coda con la venatura interrotta. Quando ti fermi, segui la foglia mentre ondeggia.",
    move+" per muoverti. Levetta destra / frecce / Coda touch gira la coda indipendentemente."],
    {shade:"#829466",aim:"CODA",noAction:true,movePad:true}],
  [chama,["Camaleonte nano","Estende rapidamente la lingua per raggiungere piccole prede o gocce.",
    "Muoviti per leggere la profondità dai diversi spostamenti di rami e gocce. Dosa la lunghezza della lingua.",
    move+" in orizzontale. Levetta destra / frecce / Mira seleziona la goccia. R2 / E / Lingua: dosa e rilascia."],
    {shade:"#879460",aim:"MIRA",pressure:"LINGUA",horizontal:true,view:"Vista in prospettiva"}],
  [iguana,["Iguana marina","Si tiene alla roccia mentre il moto dell’acqua cambia direzione.",
    "Aggrappati sul fondo, poi sfrutta l’onda di ritorno per raggiungere un’altra roccia.",
    move+" per nuotare. R2 / E / Presa tiene la roccia; levetta destra / frecce / Coda orienta la coda."],
    {shade:"#718f85",pressure:"PRESA",aim:"CODA",movePad:true}],
  [alberi,["Serpente arboricolo","Fa leva con una spira avvolta saldamente mentre estende la parte anteriore.",
    "Stringi la spira su un ramo e allunga la testa verso il prossimo. Vicino a un appoggio la spira si trasferisce.",
    "Levetta sinistra / WASD / SX guida la testa. Inclina la destra / frecce / DX per stringere la spira orientandola."],
    {shade:"#8a9b70",dual:true,noAction:true,view:"Vista laterale"}],
];
export const entries=entriesRaw.map(([sim,specimen,options],i)=>({
  id:120+i,specimen,animal:{...sim,...options},
}));
