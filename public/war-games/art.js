import {forestFloor,understory,paintTreeShadow,paintTree} from "./jungle.js?v=chioma1";
import {soldier} from "./soldiers.js?v=3";
import {width,height,entry,beacon,exit,river,riverHalf,bridges,cabins,rocks,trees,rng} from "./mission.js?v=3";
const W=384,H=216;
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),w,h);};
const oval=(c,x,y,w,h,color)=>{
  c.fillStyle=color;
  for(let k=-h;k<=h;k++){const a=Math.floor(w*Math.sqrt(1-k*k/(h*h)));c.fillRect(Math.floor(x)-a,Math.floor(y)+k,2*a+1,1);}
};
const segment=(c,x,y,toX,toY,color)=>{
  c.strokeStyle=color;c.beginPath();c.moveTo(Math.round(x)+.5,Math.round(y)+.5);c.lineTo(Math.round(toX)+.5,Math.round(toY)+.5);c.stroke();
};
function cabin(c,o){
  const {x,y,w,h}=o,roof=Math.round(h*.49);
  rect(c,x+6,y+3,w+12,h+10,"#293e31a0");
  rect(c,x+w-2,y+7,9,h,"#3d4d39");
  rect(c,x+w+3,y+8,3,h-2,"#313f34");
  rect(c,x,y+roof-4,w,h-roof+4,"#756445");rect(c,x+1,y+h-6,w-2,6,"#544734");
  for(let i=1;i<w;i+=8)rect(c,x+i,y+roof,1,h-roof-2,"#685338");
  rect(c,x+w-24,y+h-19,15,19,"#2e3027");
  rect(c,x+w-23,y+h-18,2,16,"#4d412e");
  rect(c,x+9,y+h-23,19,13,"#3e4531");rect(c,x+11,y+h-21,15,3,"#a2955e");
  rect(c,x+32,y+h-22,19,11,"#3e4531");rect(c,x+34,y+h-21,15,2,"#8b8b57");
  rect(c,x-3,y,w+6,roof,"#3e4c40");
  for(let i=0;i<roof-1;i+=3)rect(c,x-2,y+i,w+4,2,i<roof/2?"#8b9165":"#586653");
  rect(c,x-2,y+Math.round(roof*.45),w+4,2,"#b5a978");rect(c,x-3,y+roof-2,w+6,3,"#283c32");
  for(let i=8;i<w-8;i+=9)rect(c,x+i,y+2,1,roof-4,i%2?"#667258":"#787358");
  for(let i=0;i<5;i++){
    rect(c,x+6+i*11,y+roof+1,2,h-roof-6,"#826c49");
    rect(c,x+7+i*11,y+roof+2,1,h-roof-9,"#a18c61");
  }
  rect(c,x+w-24,y+h,19,3,"#8b7b62");rect(c,x+w-22,y+h+3,17,1,"#575a4a");
}
function stone(c,{x,y,s}){
  oval(c,x+3,y+4,s+3,Math.max(3,Math.round(s*.29)),"#303f36");
  oval(c,x,y-2,s,Math.round(s*.49),"#4c635b");
  oval(c,x-3,y-4,s-3,Math.round(s*.39),"#738076");
  oval(c,x-5,y-7,Math.round(s*.69),Math.round(s*.27),"#8a9481");
  for(let i=0;i<6;i++)rect(c,x-10+i*3,y-5+i%3,3+i%2,1,i%2?"#aaa685":"#63786b");
  rect(c,x+2,y,Math.round(s*.44),2,"#5a754f");rect(c,x+4,y-2,9,2,"#6e8955");
}
export function makeGround(){
  const cn=document.createElement("canvas");cn.width=width;cn.height=height;
  const c=cn.getContext("2d");const R=rng(63);
  forestFloor(c,width,height);
  const trackY=x=>1.6*(228+33*Math.sin(x*.022/1.6)+7*Math.cos(x*.055/1.6))+3*Math.sin(x*.14);
  for(let x=14;x<width-10;x+=2){
    const y=trackY(x), variation=2*Math.sin(x*.077)+Math.sin(x*.29)*1.5;
    rect(c,x,y-11-variation,2,23+variation*2,"#676c4e");
    rect(c,x,y-8-variation,2,16+variation*2,"#807b5b");
    rect(c,x,y-4+Math.sin(x*.16)*2,2,1,"#94896a");
    if(R()>.52)rect(c,x,y+R()*14-7,1+Math.floor(R()*2),1,R()>.51?"#a99d79":"#66664f");
  }
  for(let x=82;x<991;x+=2){
    const y=150+35*Math.sin(x*.009)+12*Math.cos(x*.019);
    if(Math.abs(x-river(y))>riverHalf+8){
      rect(c,x,y-6,2,12,"#717555");
      rect(c,x,y-3,2,7,"#797a5a");
      if(R()>.7)rect(c,x,y+R()*6-3,1,1,"#a29878");
    }
  }
  for(let y=0;y<height;y++){
    const x=river(y);
    const bank=2*Math.sin(y*.14),glow=Math.sin(y*.048)*5;
    rect(c,x-riverHalf-8-bank,y,(riverHalf+8)*2+bank*2,1,"#636b4e");
    rect(c,x-riverHalf-4-bank,y,(riverHalf+4)*2+bank*2,1,"#8b8666");
    rect(c,x-riverHalf,y,riverHalf*2,1,"#53766a");
    rect(c,x-riverHalf+4,y,riverHalf*2-8,1,"#356865");
    rect(c,x-15+glow*.42,y,34,1,"#2d5a5a");
    rect(c,x+3+glow,y,12,1,"#3a726e");
    if(y%5===1)rect(c,x-riverHalf+1,y,4+Math.floor(R()*4),1,"#6e9782");
    if(y%5===0)rect(c,x+Math.floor(R()*36)-18,y,3+R()*6,1,"#68a090");
    if(y%7===0)rect(c,x-riverHalf-3,y,4,1,"#a2a27b");
  }
  for(const b of bridges){
    const x=river(b.y)-55;
    rect(c,x,b.y-b.h/2+3,114,b.h,"#34453d");
    rect(c,x,b.y-b.h/2,111,b.h,"#a0875c");
    for(let i=2;i<111;i+=6){rect(c,x+i,b.y-b.h/2,1,b.h,"#746144");rect(c,x+i+1,b.y-b.h/2+2,1,b.h-4,"#b39867");}
    for(const dy of [-b.h/2,b.h/2-2]){
      rect(c,x-2,b.y+dy,115,2,"#4b4734");
      for(let z=0;z<115;z+=16)rect(c,x-1+z,b.y+dy-1,2,4,"#5d5038");
    }
  }
  understory(c,width,height,trackY);
  for(const t of trees)paintTreeShadow(c,t);
  oval(c,entry.x,entry.y+5,23,11,"#777959");oval(c,entry.x,entry.y+5,19,9,"#74785a");
  for(let i=0;i<14;i++){const a=i*Math.PI/7;rect(c,exit.x+Math.cos(a)*15,exit.y+Math.sin(a)*8,3,2,"#c4bf83");}
  return cn;
}
export function draw(c,ground,m,seeAll=false){
  const p=m.player;
  const camX=seeAll?0:Math.min(width-W,Math.max(0,Math.round(p.x-W*.5)));
  const camY=seeAll?0:Math.min(height-H,Math.max(0,Math.round(p.y-H*.5)));
  c.save();
  c.imageSmoothingEnabled=false;
  if(seeAll){c.scale(W/width,H/height);c.drawImage(ground,0,0);}
  else{c.drawImage(ground,camX,camY,W,H,0,0,W,H);c.translate(-camX,-camY);}
  for(let i=0;i<48;i++){
    const y=(i*17+Math.floor(m.time*7))%height,x=river(y)+i%17-8;
    if(!bridges.some(b=>Math.abs(y-b.y)<b.h*.5))rect(c,x,y,2+i%4,1,"#6b9985");
  }
  if(!m.radio){
    oval(c,beacon.x,beacon.y+2,7,3,"#314535");
    rect(c,beacon.x-4,beacon.y-6,9,7,"#bd9754");rect(c,beacon.x-3,beacon.y-5,6,4,"#343c37");
    rect(c,beacon.x+2,beacon.y-11,1,7,"#d4c38b");
  }
  const goal=m.radio?exit:beacon;
  const pulse=Math.floor(m.time*7)%7;
  if(!seeAll){for(let i=0;i<4;i++){const a=i*Math.PI/2;rect(c,goal.x+Math.cos(a)*(9+pulse)-1,goal.y+Math.sin(a)*(5+pulse)-1,2,2,"#f7d67b");}}
  const visible=(a,margin=35)=>seeAll||a.x>=camX-margin&&a.y>=camY-margin&&a.x<=camX+W+margin&&a.y<=camY+H+margin;
  const objects=[
    ...trees.filter(a=>visible(a,95)).map(a=>[a.y,()=>paintTree(c,a,seeAll?null:p)]),
    ...rocks.filter(a=>visible(a)).map(a=>[a.y,()=>stone(c,a)]),
    ...cabins.filter(a=>visible(a,105)).map(a=>[a.y+a.h,()=>cabin(c,a)]),
    ...m.allies.filter(a=>visible(a)).map(a=>[a.y,()=>soldier(c,a,a.kit.portrait,m.time)]),
    ...m.bots.filter(a=>visible(a)).map(a=>[a.y,()=>a.health>0?soldier(c,a,3,m.time):rect(c,a.x-3,a.y,7,3,"#48453c")]),
    [p.y,()=>soldier(c,p,p.kit.portrait,m.time,!seeAll)]
  ];
  objects.sort((a,b)=>a[0]-b[0]);for(const [,paint] of objects)paint();
  for(const s of m.shots){
    segment(c,s.x-s.dx*.012,s.y-s.dy*.012,s.x,s.y,s.color??"#fff0a1");
    rect(c,s.x,s.y,s.blast?4:2,s.blast?2:1,s.color??"#fff8d5");
  }
  for(const f of m.fx){
    if(f.kind==="ripple"){c.strokeStyle="#99c3a9";c.beginPath();c.ellipse(f.x,f.y,(.4-f.t)*23+1,(.4-f.t)*9+1,0,0,Math.PI*2);c.stroke();}
    else if(f.kind==="burst"){
      const r=Math.max(2,Math.round(f.r*(1-f.t/.4)));
      for(let i=0;i<16;i++){const a=i*Math.PI/8;rect(c,f.x+Math.cos(a)*r,f.y+Math.sin(a)*r,2,2,i%2?"#ffc482":"#ffeea1");}
    }
    else if(f.kind==="spark")for(let i=0;i<5;i++){const a=f.n+i*.95,d=(.38-f.t)*(21+i*4);rect(c,f.x+Math.cos(a)*d,f.y+Math.sin(a)*d,2,1,i%2?"#f5c27e":"#edd59f");}
    else rect(c,f.x-1,f.y-3,4,3,f.kind==="red"?"#ee9757":"#faeabb");
  }
  if(!seeAll){
    const tx=p.x+Math.cos(m.aim)*23,ty=p.y-3+Math.sin(m.aim)*23;
    for(const [dx,dy] of [[-4,0],[3,0],[0,-4],[0,3]])rect(c,tx+dx,ty+dy,dy?1:2,dy?2:1,"#fbefc2");
  }
  c.restore();
  if(!seeAll){
    const mx=333,my=9;
    rect(c,mx-3,my-3,46,29,"#203228");
    c.drawImage(ground,0,0,width,height,mx,my,40,23);
    rect(c,mx+goal.x*40/width,my+goal.y*23/height,2,2,"#e8c976");
    rect(c,mx+p.x*40/width,my+p.y*23/height,2,2,"#f9f2d6");
  }
}
