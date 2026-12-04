const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const sat=v=>clamp(v,0,1);
const exp=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
const blend=(a,b,t)=>a+(b-a)*t;
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const park={w:312,h:179};
const boxes=[
  {x:62,y:48,w:102,h:38,hgt:9,lip:24},
  {x:201,y:125,w:79,h:35,hgt:14,lip:28},
];
const rail={x:180,end:255,y:67,h:10};
function terrain(x,y) {
  let z=0;
  for(const b of boxes){
    if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)
      z=Math.max(z,b.hgt*sat((x-b.x)/b.lip)*sat((b.x+b.w-x)/b.lip)*sat(Math.min(y-b.y,b.y+b.h-y)/3));
  }
  if(y<18) z=Math.max(z,Math.pow(sat((18-y)/18),1.9)*14);
  return z;
}
const p=(x,y,z=0)=>[28+x*.97+y*.19,40+y*.83-z];
const rect=(c,col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));};
function poly(c,col,points){
  c.fillStyle=col;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)));
  c.closePath();c.fill();
}
function stroke(c,col,width,...points){
  c.strokeStyle=col;c.lineWidth=width;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)));c.stroke();
}
function circle(c,col,x,y,rx,ry){c.fillStyle=col;c.beginPath();c.ellipse(Math.round(x),Math.round(y),rx,ry,0,0,Math.PI*2);c.fill();}
const hash=i=>((Math.imul(i+37,2654435761)>>>0)%997)/997;

function background(c){
  rect(c,"#849ba1",0,0,384,216);
  rect(c,"#c0aa8f",0,0,384,32);
  rect(c,"#d4b18b",0,0,384,12);
  rect(c,"#efd098",298,3,14,12);
  rect(c,"#dad0a9",0,27,384,3);
  for(let i=0;i<24;i++){
    const x=i*18-12,h=5+hash(i+803)*24,col=i%2?"#7f9094":"#879a9b";
    rect(c,col,x,35-h,9+hash(i+80)*13,h);
    for(let j=0;j<3;j++)if(h>14&&hash(i+j*40)>.35)rect(c,"#bdac91",x+3+j*4,40-h,2,2);
  }
  poly(c,"#243e45",[[0,38],[343,37],[384,73],[384,216],[0,216]]);
  poly(c,"#52756d",[[0,42],[351,42],[384,82],[384,216],[0,216]]);
  const corners=[p(0,0),p(park.w,0),p(park.w,park.h),p(0,park.h)];
  poly(c,"#314e50",[p(-7,-3),p(319,-3),p(319,184),p(-7,184)]);
  poly(c,"#aeb4a7",corners);
  poly(c,"#858e85",[p(0,174),p(312,174),p(312,179),p(0,179)]);
  for(let j=0;j<5;j++){
    const y=20+j*33;
    stroke(c,j%2?"#929f95":"#9ea89b",1,p(0,y),p(312,y));
    stroke(c,"#c0c3b0",1,p(0,y+1),p(312,y+1));
  }
  for(let j=0;j<7;j++){
    const x=19+j*48;
    stroke(c,"#9ba59a",1,p(x,20),p(x,173));
    stroke(c,"#bac0ae",1,p(x+1,20),p(x+1,173));
  }
  for(let i=0;i<350;i++){
    const x=hash(i)*312,y=hash(i*13+3)*177;
    const [xx,yy]=p(x,y);
    rect(c,i%5?"#a4afa0":"#c3c4b0",xx,yy,i%3+1,1);
  }
  for(let j=0;j<9;j++){
    const [x,y]=p(j*44-4,188);
    circle(c,"#395b53",x,y,18,8);circle(c,"#63856c",x-3,y-3,13,5);
    rect(c,"#86a080",x-7,y-6,9,2);
  }
  for(let i=0;i<9;i++){
    const x=10+i*43;
    stroke(c,"#334a49",2,[x,25],[x,43]);stroke(c,"#607572",1,[x+1,26],[x+1,40]);
  }
  stroke(c,"#65827d",1,[0,29],[355,29]);
  stroke(c,"#385552",1,[0,35],[356,35]);
  for(let x=0;x<356;x+=7)stroke(c,"#718780",1,[x,29],[x+5,35]);
  const top=(x,y)=>p(x,y,terrain(x,y));
  for(let y=0;y<18;y+=3){
    poly(c,["#89998f","#a0aca0","#adb3a6"][y<6?0:y<12?1:2],[top(0,y),top(312,y),top(312,y+3),top(0,y+3)]);
  }
  stroke(c,"#d2d3b9",1,top(0,0),top(312,0));
  for(let j=0;j<8;j++){
    const [x,y]=top(j*42,0);
    stroke(c,"#536b65",1,[x,y-8],[x,y+1]);
    rect(c,"#d2b88b",x-1,y-9,3,2);
  }
  stroke(c,"#6b7e71",1,[top(0,0)[0],top(0,0)[1]-7],[top(312,0)[0],top(312,0)[1]-7]);
  // Old paint on the flat, broken by the concrete's expansion seams.
  const mark=(x,y)=>p(x,y);
  for(const [x,y] of [[43,138],[258,102],[96,105]]){
    const [[ax,ay],[bx,by],[cx,cy]]=[mark(x-7,y+6),mark(x,y),mark(x+7,y-6)];
    stroke(c,"#d2c49c",2,[ax,ay],[bx,by],[cx,cy]);
    stroke(c,"#d2c49c",1,[cx-8,cy],[cx,cy],[cx+1,cy+6]);
  }
  const [stampX,stampY]=mark(19,81);
  rect(c,"#a3aa96",stampX-7,stampY-12,31,12);
  rect(c,"#b7b49b",stampX-6,stampY-11,28,10);
  c.fillStyle="#647970";c.font="bold 7px monospace";c.textAlign="left";c.fillText("LAB",stampX,stampY-3);

  for(const b of boxes){
    const Y=b.y,E=Y+b.h,L=b.x,R=L+b.w,S=L+b.lip,T=R-b.lip,Z=b.hgt;
    poly(c,"#849188",[p(L,Y),p(R,Y),p(R+8,E+8),p(L+8,E+8),p(L,E)]);
    poly(c,"#687e7b",[p(L,E),p(S,E,Z),p(T,E,Z),p(R,E),p(L,E+2)]);
    poly(c,"#94a49a",[p(L,Y),p(S,Y,Z),p(S,E,Z),p(L,E)]);
    poly(c,"#b5bdb0",[p(S,Y,Z),p(T,Y,Z),p(T,E,Z),p(S,E,Z)]);
    poly(c,"#9eada1",[p(T,Y,Z),p(R,Y),p(R,E),p(T,E,Z)]);
    for(let n=0;n<3;n++)stroke(c,"#8d9f95",1,p(S,Y+7+n*9,Z),p(T,Y+7+n*9,Z));
    stroke(c,"#d6d3ad",1,p(S,Y,Z),p(T,Y,Z));
    stroke(c,"#b5bca4",1,p(L,E),p(S,E,Z),p(T,E,Z),p(R,E));
    for(let i=0;i<6;i++)stroke(c,i%2?"#71837d":"#a8a16b",2,p(S+3+i*8,E,Z),p(S+7+i*8,E,Z));
  }
  stroke(c,"#83938a",3,p(rail.x,rail.y+4),p(rail.end,rail.y+4));
  for(const x of [rail.x+7,rail.end-7]){
    stroke(c,"#4c585b",2,p(x,rail.y),p(x,rail.y,rail.h));
    stroke(c,"#a3aea6",1,p(x+1,rail.y),p(x+1,rail.y,rail.h));
  }
  stroke(c,"#55626a",3,p(rail.x,rail.y,rail.h),p(rail.end,rail.y,rail.h));
  stroke(c,"#d1d1b3",1,p(rail.x,rail.y,rail.h+1),p(rail.end,rail.y,rail.h+1));
}
function makeBackdrop(){
  if(typeof OffscreenCanvas!=="undefined"){
    const canv=new OffscreenCanvas(384,216),ctx=canv.getContext("2d");background(ctx);return canv;
  }
  if(typeof document!=="undefined"){
    const canv=document.createElement("canvas");canv.width=384;canv.height=216;background(canv.getContext("2d"));return canv;
  }
}
let backdrop;
function createSkate(){
  const s={x:41,y:118,z:0,v:0,vd:0,a:-.05,grounded:true,t:0,prep:0,gesture:0,wasDown:false,push:0,lean:0,grab:0,air:0,airLimit:0,skid:0,lockout:0,lastTrick:"",trick:"",outcome:"",marks:[],grind:false,landCount:0};
  function jump(trick,strength){
    s.grounded=false;s.grind=false;s.air=0;s.trick=trick;s.lockout=.18;s.gesture=0;
    s.vd=64+strength*22+(trick==="Ollie"?6:0);
    s.airLimit=2*s.vd/219*.93;s.outcome="";
  }
  function step(dt,i){
    s.t+=dt;s.lockout=Math.max(0,s.lockout-dt);s.skid=Math.max(0,s.skid-dt);
    const down=i.ry>.40, low=i.ry>.61;
    s.prep=exp(s.prep,down?sat((i.ry-.3)*1.5):0,down?10:21,dt);
    s.gesture=low?Math.min(.6,s.gesture+dt):Math.max(0,s.gesture-dt*.72);
    if((s.grounded||s.grind)&&s.lockout===0&&s.gesture>.039&&!down){
      if(i.ry<-.52){
        const type=i.rx>.36?"Kickflip":i.rx<-.36?"Heelflip":"Ollie";
        jump(type,sat(s.gesture*3));
      }else if(Math.abs(i.rx)>.63&&i.ry<.29)jump("Pop shuv-it",sat(s.gesture*3));
    }
    const before=s.v;
    s.lean=exp(s.lean,i.x,9,dt);
    if(s.grounded){
      const push=i.a||i.b;
      s.push=push?(s.push+dt*(2.45+s.v*.013))%1:exp(s.push,0,14,dt);
      const drive=push?(Math.sin(s.push*2*Math.PI)>-.15?62:20):Math.max(0,-i.y)*31;
      s.v=clamp(s.v+(drive-(i.y>.15?i.y*77:0)-6-s.v*.09)*dt,0,112);
      s.a+=i.x*dt*(1.16+1.86*sat(s.v/47))*(.25+.75*sat(s.v/10));
    }else{
      s.a+=i.x*dt*.69;
      s.grab=exp(s.grab,i.r2-i.l2,12,dt);
      s.v*=Math.exp(-.029*dt);
    }
    if(s.grounded)s.grab=exp(s.grab,0,15,dt);
    const dist=s.v*dt, px=s.x, py=s.y, floor=terrain(px,py);
    s.x=clamp(px+Math.cos(s.a)*dist,4,308);
    s.y=clamp(py+Math.sin(s.a)*dist,3,175);
    if((s.x===4||s.x===308)&&Math.abs(s.x-px)<dist*.35 || (s.y===3||s.y===175)&&Math.abs(s.y-py)<dist*.35){
      if(before>26)s.skid=.28;
      s.v*=.86;
      if(s.v>5){
        const dir=(s.y<4||s.y>174)?0:Math.PI/2;
        const target=Math.abs(angleDiff(s.a,dir))<Math.PI/2?dir:dir+Math.PI;
        s.a+=angleDiff(s.a,target)*.12;
      }
    }
    const h=terrain(s.x,s.y);
    if(s.grind){
      const leaving=s.x<rail.x-1||s.x>rail.end+1;
      s.y=rail.y;s.z=rail.h;s.a=Math.cos(s.a)>0?0:Math.PI;s.v*=Math.exp(-1.05*dt);
      if(leaving||s.v<7){s.grind=false;s.grounded=false;s.vd=0;s.trick="";s.lockout=.18;}
    }else if(s.grounded){
      const grade=(h-floor)/Math.max(.05,dist);
      s.v=clamp(s.v-grade*34*dt,0,112);
      if(h<floor-.08&&s.v>30&&grade<-.25&&floor>=8){
        jump("Air",.28);s.vd=9+before*.29;s.airLimit=0;
      }else s.z=h;
      if((Math.abs(i.x)>.7||s.skid>0)&&s.v>22&&s.t-(s.marks.at(-1)?.t??-4)>.047){
        s.marks.push({x:s.x,y:s.y,z:h,t:s.t});if(s.marks.length>110)s.marks.shift();
      }
    }else{
      s.air+=dt;s.vd-=219*dt;const old=s.z;s.z+=s.vd*dt;
      if(s.vd<0&&old>=rail.h&&s.z<=rail.h+1.2&&Math.abs(s.y-rail.y)<4&&s.x>rail.x&&s.x<rail.end&&Math.abs(Math.cos(s.a))>.77&&s.v>12){
        s.grind=true;s.z=rail.h;s.y=rail.y;s.lastTrick="Grind";s.outcome="Grind";s.skid=.42;
      }else if(s.z<=h){
        const caught=s.airLimit===0||s.air>s.airLimit*.79||s.trick==="Ollie";
        s.grounded=true;s.z=h;s.vd=0;s.landCount++;
        s.lastTrick=s.trick;
        s.outcome=s.trick&&s.trick!=="Air"?(caught?s.trick:s.trick+" · atterraggio corto"):"";
        if(!caught){s.v*=.61;s.skid=.48;}
        s.trick="";s.air=0;s.lockout=.12;
      }
    }
  }
  function draw(c){
    backdrop??=makeBackdrop();
    if(backdrop)c.drawImage(backdrop,0,0);else background(c);
    for(const m of s.marks){
      const [x,y]=p(m.x,m.y,m.z);
      rect(c,"#83968d",x-1,y,2,1);
    }
    const floor=terrain(s.x,s.y),[sx,sy]=p(s.x,s.y,floor);
    circle(c,"#7e978d",sx+4,sy+3,Math.max(4,12-s.z*.19),2);
    const [x,y]=p(s.x,s.y,s.z+.3);
    const front=p(s.x+Math.cos(s.a)*8,s.y+Math.sin(s.a)*8,s.z);
    const heading=Math.atan2(front[1]-y,front[0]-x), cx=Math.cos(heading),cy=Math.sin(heading);
    const prog=s.airLimit?sat(s.air/s.airLimit):0;
    const roll=(s.trick==="Kickflip"?1:s.trick==="Heelflip"?-1:0)*prog*Math.PI*2;
    const twist=s.trick==="Pop shuv-it"?prog*Math.PI:0;
    const yLift=s.grounded?-s.prep*2:-3*(1-Math.abs(2*prog-1));
    const bx=Math.cos(heading+twist),by=Math.sin(heading+twist);
    const deckWidth=1.5+Math.abs(Math.cos(roll))*1.5;
    const nose=[x+bx*8,y+by*7+yLift-1],tail=[x-bx*8,y-by*7+yLift];
    for(const k of [-5,5])circle(c,"#263638",x+bx*k,y+by*k+yLift+2,1.8,1.4);
    stroke(c,"#3d534e",deckWidth+1,tail,nose);
    stroke(c,Math.cos(roll)<0?"#d9855f":"#344550",deckWidth,tail,nose);
    rect(c,"#e2af77",nose[0]-1,nose[1]-1,2,1);
    const bend=s.prep*5+(s.grounded?0:3*(1-Math.abs(2*prog-1)))+s.skid*4;
    const body=[x+(s.lean*.32-cx*.31)*7,y-18+bend], head=[body[0]+cx*2,body[1]-7];
    const hip=[body[0]-cx*2,body[1]+6];
    const strokePush=s.grounded&&s.push>.12?Math.sin(s.push*Math.PI)*7:0;
    const f1=[x+cx*4,y+cy*3-1],f2=[x-cx*(4+strokePush),y-cy*(3+strokePush)+strokePush*.55];
    if(!s.grounded){f1[1]-=3;f2[1]-=4;}
    const knee1=[blend(hip[0],f1[0],.67)+cx*2,blend(hip[1],f1[1],.55)],knee2=[blend(hip[0],f2[0],.62)-cx*2,blend(hip[1],f2[1],.6)];
    stroke(c,"#405e68",3,hip,knee2,f2);
    stroke(c,"#63808a",3,hip,knee1,f1);
    stroke(c,"#efe0b7",2,f1,[f1[0]+cx*3,f1[1]]);
    stroke(c,"#b9cbbf",2,f2,[f2[0]+cx*3,f2[1]]);
    const leftArm=[body[0]-4-cx*3,body[1]+5+(s.grab<-.18?Math.abs(s.grab)*7:0)];
    const rightArm=[body[0]+4+cx*3,body[1]+2+(s.grab>.18?s.grab*9:0)];
    stroke(c,"#a9634b",2,[body[0],body[1]-1],[leftArm[0]-1,leftArm[1]-3],leftArm);
    stroke(c,"#915948",6,[body[0],body[1]],[hip[0],hip[1]]);
    stroke(c,"#d69062",3,[body[0]+1,body[1]],[hip[0]+1,hip[1]-1]);
    stroke(c,"#db9b74",2,[body[0]+1,body[1]],[rightArm[0]+1,rightArm[1]-2],rightArm);
    rect(c,"#f1bc8a",rightArm[0]-1,rightArm[1],2,2);
    rect(c,"#d5a77c",head[0]-2,head[1]-1,5,5);
    rect(c,"#304b54",head[0]-3,head[1]-3,6,3);
    rect(c,"#62858b",head[0]-3,head[1]-4,5,1);
    rect(c,"#303e44",head[0]+(cx>0?2:-4),head[1]-2,3,1);
    if(s.grind||s.skid>.15)for(let k=0;k<5;k++){
      const n=k+s.t*80, wiggle=Math.sin(n*2)*2;
      rect(c,s.grind&&k<3?"#fbd68b":"#b9bca5",x-cx*(3+k*3)+wiggle,y-cy*k*2+Math.cos(n)*2,k%2+1,1);
    }
  }
  return {state:s,step,draw,status:()=>s.outcome,sensation:()=>s.grind?.8:s.grounded?sat(s.v/112):0};
}
export const skate={
  id:"skate-libero",title:"Skate libero",
  description:"Un park al tramonto. Prendi slancio, carica la tavola e disegna il trick con la levetta, senza punteggio.",
  controls:"LS sterza · ✕/○ spinta · RS giù e scatta ↑ ollie, ↗/↖ flip, ←/→ shuv-it · L2/R2 presa in aria",
  create:createSkate,
};
