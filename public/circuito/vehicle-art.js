import {bikeTrail,heliPads,boatIslands,boatDocks,boatWater} from "./vehicles.js";
const TAU=Math.PI*2;
const r=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);};
function oval(c,color,x,y,rx,ry){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();
}
function poly(c,color,points){
  c.fillStyle=color;c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
}
function stroke(c,color,lineWidth,points,close=false){
  c.strokeStyle=color;c.lineWidth=lineWidth;c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(close)c.closePath();c.stroke();
}
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function tree(c,x,y,size,style=0){
  oval(c,"#172b2e68",x+size*.46,y+size*.72,size*1.17,size*.66);
  r(c,"#554334",x-1,y,2,size);
  const a=style?"#426651":"#3f5d44",b=style?"#5c8560":"#5d7852";
  oval(c,a,x,y-2,size,size*.89);
  oval(c,b,x-size*.19,y-size*.29,size*.79,size*.57);
  oval(c,style?"#729669":"#7d905e",x-size*.30,y-size*.48,size*.46,size*.27);
}
function post(c,x,y){r(c,"#392f31ad",x,y,4,3);r(c,"#cdc0a0",x,y-8,2,9);r(c,"#66534c",x,y-7,1,6);}
function bikeMap(c,m){
  const rand=random(8);
  r(c,"#6b8054",0,0,m.width,m.height);
  for(let i=0;i<5700;i++){
    const x=rand()*m.width,y=rand()*m.height;
    const color=["#5e754d","#738759","#7c8e58","#657a4e","#85935f"][i%5];
    r(c,color,x,y,1+Math.floor(rand()*11),1+Math.floor(rand()*4));
  }
  c.lineCap=c.lineJoin="round";
  stroke(c,"#5b6350",66,bikeTrail);
  stroke(c,"#ae9b72",59,bikeTrail);
  stroke(c,"#4a504e",50,bikeTrail);
  stroke(c,"#666764",45,bikeTrail);
  for(let i=1;i<bikeTrail.length;i++){
    const [x,y]=bikeTrail[i-1],[u,v]=bikeTrail[i],len=Math.hypot(u-x,v-y);
    for(let d=11;d<len-10;d+=22)stroke(c,"#e0c995",1,[[x+(u-x)*d/len,y+(v-y)*d/len],[x+(u-x)*(d+8)/len,y+(v-y)*(d+8)/len]]);
  }
  for(let i=0;i<78;i++){
    const x=25+rand()*(m.width-50), y=29+rand()*(m.height-60);
    if(bikeTrail.some(([cx,cy],j)=>{
      if(j===0)return false;const [px,py]=bikeTrail[j-1];const dx=cx-px,dy=cy-py;
      const t=Math.max(0,Math.min(1,((x-px)*dx+(y-py)*dy)/(dx*dx+dy*dy)));
      return Math.hypot(x-px-t*dx,y-py-t*dy)<53;
    }))continue;
    tree(c,x,y,7+rand()*11,i%2);
  }
  for(let i=0;i<8;i++){post(c,180+i*9,408+i*.32);post(c,664+i*10,132+i*.48);}
  r(c,"#333d43",139,428,36,13);r(c,"#bbb183",140,429,33,10);
  c.fillStyle="#3c4849";c.font="7px monospace";c.fillText("PISTA",145,437);
}
function heliMap(c,m){
  const rand=random(18);
  r(c,"#80917a",0,0,m.width,m.height);
  const stream=[[0,128],[175,180],[277,239],[360,244],[458,291],[601,426],[688,450],[762,552],[876,602],[1081,715]];
  c.lineJoin="round";c.lineCap="round";
  stroke(c,"#a4a488",80,stream);stroke(c,"#688b80",74,stream);stroke(c,"#4c7477",63,stream);
  for(let i=0;i<4200;i++){
    const x=rand()*m.width,y=rand()*m.height;
    const color=i%4===0?"#e1e9aa31":i%3===0?"#283e3534":"#69766469";
    r(c,color,x,y,2+Math.floor(rand()*7),1+Math.floor(rand()*2));
  }
  stroke(c,"#777665",8,[[137,444],[235,418],[320,419],[500,450],[553,519],[652,626]]);
  stroke(c,"#b6ad89",5,[[137,444],[235,418],[320,419],[500,450],[553,519],[652,626]]);
  for(let i=0;i<78;i++){
    const x=40+rand()*(m.width-80),y=45+rand()*(m.height-85);
    if(heliPads.some(([px,py])=>Math.hypot(px-x,py-y)<87))continue;
    const px=c.getImageData(x|0,y|0,1,1).data;
    if(px[2]>px[0]+8)continue;
    tree(c,x,y,8+rand()*8,true);
  }
  for(let i=0;i<heliPads.length;i++){
    const [x,y]=heliPads[i];
    oval(c,"#3e5b54",x+4,y+4,27,24);
    oval(c,"#ab9b78",x,y,27,25);
    oval(c,"#626d67",x,y,23,21);
    r(c,"#e0d0a6",x-7,y-8,2,15);r(c,"#e0d0a6",x+5,y-8,2,15);r(c,"#e0d0a6",x-7,y-1,13,2);
    r(c,"#4c5550",x-25,y+32,25,11);r(c,"#b59d71",x-26,y+31,24,7);
    c.font="7px monospace";c.fillStyle="#394b42";c.fillText("0"+(i+1),x-22,y+37);
    for(const dir of [-1,1])r(c,"#e9b87f",x+dir*22,y-1,2,3);
  }
  r(c,"#53665b",236,377,24,19);r(c,"#8d674e",234,375,24,17);r(c,"#b78d65",234,375,24,3);r(c,"#5a6e66",237,384,13,4);
  post(c,308,397);
  poly(c,"#db895f",[[309,388],[322,386],[323,390],[310,390]]);
}
function boatMap(c,m){
  const rand=random(37);
  r(c,"#4f8582",0,0,m.width,m.height);
  for(let i=0;i<4700;i++){
    const x=rand()*m.width,y=rand()*m.height;
    const color=["#527e7d","#6c9895","#4f807d","#427574","#487f7e"][i%5];
    r(c,color,x,y,1+Math.floor(rand()*14),1+(i%13===0));
  }
  for(const [x,y,rx,ry] of boatIslands){
    oval(c,"#8eaa8b",x,y,rx+13,ry+9);
    oval(c,"#c0bd8e",x,y,rx+2,ry+2);
    oval(c,"#788b5d",x-1,y-2,rx-8,ry-8);
    oval(c,"#8e9c67",x-3,y-5,rx-18,ry-12);
    for(let i=0;i<11;i++){
      const a=rand()*TAU,d=.75*Math.sqrt(rand());tree(c,x+Math.cos(a)*rx*d,y+Math.sin(a)*ry*d,5+rand()*6,true);
    }
  }
  for(const [x,y,rx,ry] of boatDocks){
    r(c,"#2f5357",x-rx+2,y-ry+3,rx*2,ry*2);r(c,"#937e5e",x-rx,y-ry,rx*2,ry*2);
    if(rx>ry)for(let i=-rx;i<rx;i+=4)r(c,"#baa175",x+i,y-ry,1,ry*2);
    else for(let i=-ry;i<ry;i+=4)r(c,"#baa175",x-rx,y+i,rx*2,1);
    post(c,x+rx,y-ry);post(c,x+rx,y+ry);
  }
  for(let i=0;i<15;i++){
    const x=101+i*65,y=i%2?287:491;
    oval(c,"#394f5470",x+2,y+2,5,2);
    oval(c,i%2?"#db9567":"#e6d09b",x,y,2,2);
    r(c,"#ece4b7",x-1,y-2,2,1);
  }
  const bank=[[0,0],[m.width,0],[m.width,m.height],[0,m.height]];
  stroke(c,"#b0a984",44,bank,true);stroke(c,"#71895d",30,bank,true);
}
const scenes=new Map();
function map(mode){
  if(!scenes.has(mode.key)){
    const canvas=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(mode.width,mode.height):Object.assign(document.createElement("canvas"),{width:mode.width,height:mode.height});
    const p=canvas.getContext("2d",{willReadFrequently:true});
    ({moto:bikeMap,elicottero:heliMap,motoscafo:boatMap})[mode.key](p,mode);
    scenes.set(mode.key,canvas);
  }
  return scenes.get(mode.key);
}
function bike(c,s){
  c.save();c.translate(Math.round(s.x),Math.round(s.y));c.rotate(s.angle);
  oval(c,"#252f2c99",3,3,12,4.2);
  r(c,"#23292b",-12,-2,7,5);r(c,"#757a71",-11,-1,5,1);
  c.save();c.translate(8,0);c.rotate(s.steering*.65);r(c,"#242b2c",-3,-2,7,4);r(c,"#828880",0,-1,3,1);c.restore();
  c.save();c.translate(0,-s.lean*4);c.scale(1,1-.34*Math.abs(s.lean));
  r(c,"#411f22",-7,-3,13,6);r(c,"#e18a62",-6,-3,10,5);r(c,"#efb879",-3,-2,7,2);
  r(c,"#293238",-7,-2,4,4);
  const rider=-2+s.transfer*2;
  r(c,"#3d4d55",rider-2,-4,5,8);r(c,"#7f9392",rider-1,-3,2,6);
  oval(c,"#ddce92",rider+3,-.25,2.4,2.2);r(c,"#302e36",rider+3,0,2,1);
  stroke(c,"#313d41",1,[[3,-5],[4,0],[3,5]]);
  r(c,"#ffe1a1",5,-1,2,2);
  c.restore();r(c,s.transfer>.22?"#f3a277":"#aa5949",-9,-1,2,2);
  c.restore();
}
function helicopter(c,s){
  const z=s.z, scale=1+z*.0039, ox=-z*.23,oy=-z*.34;
  oval(c,"#2c454b62",s.x+4+z*.16,s.y+4+z*.09,12+z*.045,6+z*.035);
  if(z<49){
    for(let i=0;i<26;i++){
      const phase=(i*.397+s.time*(.45+(i%4)*.06))%1;
      const a=i*2.399+s.time*.24, radius=8+phase*29+z*.22;
      const x=s.x+Math.cos(a)*radius,y=s.y+Math.sin(a)*radius*.56;
      c.globalAlpha=(1-z/49)*(1-phase)*.48;
      r(c,"#dbe1bf",x,y,1+(i%3===0),1);
    }
  }
  c.globalAlpha=1;
  c.save();c.translate(Math.round(s.x+ox),Math.round(s.y+oy));c.scale(scale,scale);c.rotate(s.angle);
  r(c,"#473d3a",-17,-2,15,4);r(c,"#c78561",-15,-1,12,2);r(c,"#f7bf83",-15,-4,3,8);
  r(c,"#343c42",-6,-6,16,2);r(c,"#343c42",-6,5,16,2);
  poly(c,"#3e4b46",[[-6,-5],[4,-6],[11,-4],[14,0],[11,4],[4,6],[-6,5]]);
  poly(c,"#ddaa6d",[[-5,-4],[4,-5],[10,-3],[12,0],[10,3],[4,5],[-5,4]]);
  poly(c,"#597c83",[[4,-4],[10,-2],[12,0],[10,2],[4,4],[5,0]]);
  r(c,"#a7c3bb",7,-2,2,4);r(c,"#eee0a6",-3,-2,2,4);
  r(c,"#e09676",-3,-5,2,1);r(c,"#a2cbb0",-3,5,2,1);
  c.save();c.rotate(s.rotorAngle);
  oval(c,"#ddd9be22",0,0,22,22);
  for(let blade=0;blade<3;blade++){
    c.rotate(TAU/3);
    poly(c,"#263b4a9a",[[1,-1],[17,-1],[22,0],[21,2],[5,1]]);
    r(c,"#efdeaa9a",18,0,3,1);
  }
  c.restore();r(c,"#525957",-1,-1,3,3);
  c.restore();
}
function boat(c,s){
  const lift=Math.min(1,(Math.hypot(s.vx,s.vy)/112)**2);
  c.save();c.translate(Math.round(s.x),Math.round(s.y));c.rotate(s.angle);
  oval(c,"#284f5777",0,2,13,7);
  poly(c,"#354d50",[[-12,-5],[-7,-6],[1,-6],[7,-4],[14,0],[7,4],[1,6],[-7,6],[-12,5]]);
  poly(c,"#e4d7af",[[-11,-4],[-7,-5],[2,-5],[7,-3],[13,0],[7,3],[2,5],[-7,5],[-11,4]]);
  poly(c,"#b47055",[[-7,-4],[1,-4],[8,-1],[10,0],[8,1],[1,4],[-7,4]]);
  r(c,"#2b4248",-6,-3,7,6);r(c,"#739d99",0,-3,2,6);
  r(c,"#efbf8d",-4,-1,2,2);r(c,"#bc9d76",-10,-2,3,4);
  c.globalAlpha=lift*.58;
  stroke(c,"#d2d7b4",1,[[4,-4],[8,-2],[10,0],[8,2],[4,4]]);
  c.globalAlpha=1;c.restore();
}
function trail(c,g){
  const boat=g.mode.key==="motoscafo",t=g.state.time;
  for(const p of g.trace){
    const age=t-p.t;
    if(boat){
      const width=3+age*(10+p.speed*.075);
      c.globalAlpha=Math.max(0,1-age/3.1)*(.36+p.speed*.002);
      for(const k of [-1,1]){
        const x=p.x-Math.sin(p.angle)*width*k,y=p.y+Math.cos(p.angle)*width*k;
        if(boatWater(x,y,2))r(c,k<0?"#c0cec0":"#d6d8bc",x,y,age<.48?3:2,age>.5?1:2);
      }
      if(age<1.6)r(c,"#a7c2ae",p.x,p.y,3,1);
    }else if(p.slip>.14 || p.surface!=="asfalto"){
      const dust=p.surface!=="asfalto";
      c.globalAlpha=Math.max(0,1-age/(dust?.9:4))*(dust?.73:.45);
      const n=(Math.sin(p.t*71)-.3)*age*13;
      r(c,dust?"#d1b785":"#353d3a",p.x+n,p.y+n*.44,dust?2+age*3:2,dust?2:1);
    }
  }
  c.globalAlpha=1;
}
export function drawVehicle(c,g,look){
  const s=g.state,m=g.mode;
  const w=c.canvas.width,h=c.canvas.height;
  const x=Math.round(Math.max(0,Math.min(m.width-w,look.x-w/2)));
  const y=Math.round(Math.max(0,Math.min(m.height-h,look.y-h/2)));
  c.save();
  c.imageSmoothingEnabled=false;
  c.drawImage(map(m),x,y,w,h,0,0,w,h);
  c.translate(-x,-y);
  if(m.key==="motoscafo"){
    for(let i=0;i<31;i++){
      const u=x+(i*91.71+s.time*(1.9+i%3))%w;const v=y+(i*53.7+Math.sin(s.time*.48+i)*2)%h;
      const q=.12+Math.sin(s.time*.65+i)*.10;
      c.globalAlpha=q;if(boatWater(u,v,4))r(c,"#d3d4a9",u,v,2+(i%7),1);
    }
    c.globalAlpha=1;
  }
  trail(c,g);
  ({moto:bike,elicottero:helicopter,motoscafo:boat})[m.key](c,s);
  c.restore();
}
