import {bikeTrail,boatIslands,boatDocks,boatWater,seaSurface,wakeWidth,wakeHeight} from "./vehicles.js";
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
    ({moto:bikeMap,motoscafo:boatMap})[mode.key](p,mode);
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
const waterTones=["#315d66","#3c6b71","#47797d","#578b88","#6a9c92","#88b19e","#abc9ac","#c9dcc2"];
function swellField(c,t,x,y,w,h){
  // World-space sampling keeps waves moving in the water, not on the camera.
  const pad=17, sx=7, sy=4;
  for(let v=Math.floor((y-pad)/sy)*sy;v<y+h+pad;v+=sy){
    for(let u=Math.floor((x-pad)/sx)*sx;u<x+w+pad;u+=sx){
      if(!boatWater(u+sx*.5,v+sy*.5,5))continue;
      const a=seaSurface(u+sx*.5,v+sy*.5,t);
      const light=a.z*.10-a.dx*2.28+a.dy*.70;
      const bin=Math.max(0,Math.min(waterTones.length-1,Math.floor(3.1+light)));
      c.globalAlpha=.52*a.gain+.25;
      r(c,waterTones[bin],u,v,sx,sy);
      if(a.z>8.7&&a.dx<.15&&bin>=5){
        const ridge=v-a.z*.31;
        c.globalAlpha=.46*a.gain;
        if(!boatWater(u,ridge,4))continue;
        r(c,"#7daaa1",u,ridge,sx,3);
        if(bin>=6){c.globalAlpha=.70*a.gain;r(c,"#d4e4cb",u,ridge-1,sx,1);}
      }
    }
  }
  c.globalAlpha=1;
}
function boat(c,s){
  const lift=Math.min(1,(Math.hypot(s.vx,s.vy)/112)**2);
  oval(c,"#254f5960",s.x+2,s.y+3,14,7);
  c.save();c.translate(Math.round(s.x),Math.round(s.y-s.z*.65));c.rotate(s.angle);
  c.scale(1-Math.abs(s.pitch)*.23,1-Math.abs(s.roll)*.28);
  c.transform(1,s.roll*.23,s.pitch*.14,1,0,0);
  poly(c,"#354d50",[[-12,-5],[-7,-6],[1,-6],[7,-4],[14,0],[7,4],[1,6],[-7,6],[-12,5]]);
  poly(c,"#e4d7af",[[-11,-4],[-7,-5],[2,-5],[7,-3],[13,0],[7,3],[2,5],[-7,5],[-11,4]]);
  poly(c,"#b47055",[[-7,-4],[1,-4],[8,-1],[10,0],[8,1],[1,4],[-7,4]]);
  r(c,"#2b4248",-6,-3,7,6);r(c,"#739d99",0,-3,2,6);
  r(c,"#efbf8d",-4,-1,2,2);r(c,"#bc9d76",-10,-2,3,4);
  c.globalAlpha=lift*.58;
  stroke(c,"#d2d7b4",1,[[4,-4],[8,-2],[10,0],[8,2],[4,4]]);
  const strike=Math.max(s.splash,Math.max(0,lift-.25)*.37);
  for(let k=0;k<15;k++){
    const p=(s.time*(.9+(k%4)*.1)+k*.173)%1;
    const spread=4+p*(5+strike*8);
    c.globalAlpha=strike*(1-p)*.9;
    r(c,k%3?"#dce9d0":"#a8c9bd",12-15*p,spread*(k%2?1:-1),1+(k%4===0),1+(k%5===0));
  }
  c.globalAlpha=1;c.restore();
}
function trail(c,g){
  const boat=g.mode.key==="motoscafo",t=g.state.time;
  for(const p of g.trace){
    const age=t-p.t;
    if(boat){
      const width=wakeWidth(age,p.speed),height=wakeHeight(age,p.speed);
      if(height<.22)continue;
      const opacity=Math.min(.91,height*.16);
      for(const k of [-1,1]){
        const x=p.x-Math.sin(p.angle)*width*k,y=p.y+Math.cos(p.angle)*width*k;
        if(!boatWater(x,y,3))continue;
        const z=seaSurface(x,y,t).z,yTop=y-(height+z)*.64;
        const size=Math.max(2,Math.min(11,p.speed*.066+3-age*2));
        c.globalAlpha=opacity*.60;
        r(c,"#2e626d",x-1,yTop+2,size+2,1+height*.56);
        c.globalAlpha=opacity;
        r(c,"#cfe1c8",x,yTop,size,1+height*.24);
        if(height>3.5)r(c,"#e8ebd1",x+1,yTop-1,size*.64,1);
      }
      if(age<1.6){c.globalAlpha=opacity*.66;r(c,"#bbd2bf",p.x,p.y-seaSurface(p.x,p.y,t).z*.64,3,2);}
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
  if(m.key==="motoscafo")swellField(c,s.time,x,y,w,h);
  trail(c,g);
  ({moto:bike,motoscafo:boat})[m.key](c,s);
  c.restore();
}
