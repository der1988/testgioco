import {boatIslands,boatDocks,boatWater,seaSurface,wakeWidth,wakeHeight} from "./vehicles.js";
const r=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);};
function post(c,x,y){r(c,"#392f31ad",x,y,4,3);r(c,"#cdc0a0",x,y-8,2,9);r(c,"#66534c",x,y-7,1,6);}
function coast(c,color,x,y,rx,ry){
  // Handheld-era coast shapes: broad patches, with a stepped outline.
  for(let dy=-ry;dy<ry;dy+=3){
    const u=(dy+1)/ry;
    const half=Math.floor(rx*Math.sqrt(Math.max(0,1-u*u))/3)*3;
    if(half>0)r(c,color,x-half,y+dy,half*2,3);
  }
}
function islandPine(c,x,y,size){
  r(c,"#56664e",x-1,y,3,size);
  for(let j=0;j<size;j+=2){
    const half=Math.min(5,Math.round(j*.47));
    r(c,j<size*.55?"#547556":"#3f604f",x-half,y-size+j,1+half*2,2);
  }
}
function boatMap(c,m){
  r(c,"#4e8184",0,0,m.width,m.height);
  for(let i=0;i<boatIslands.length;i++){
    const [x,y,rx,ry]=boatIslands[i];
    coast(c,"#638d86",x+1,y+1,rx+10,ry+8);
    coast(c,"#c6b28a",x,y,rx,ry);
    coast(c,"#7d9165",x-2,y-2,rx-8,ry-8);
    coast(c,"#8a9c6e",x-7,y-7,rx-25,ry-17);
    for(const [ox,oy,size] of [[-.36,-.06,9],[-.2,.12,12],[-.08,-.14,10],[.40,.43,12],[.50,.28,10],[.56,.52,8]]){
      const offset=i%2?-1:1;
      islandPine(c,x+ox*rx*offset,y+oy*ry,size);
    }
    for(const [ox,oy] of [[-.42,.56],[.28,.65],[.76,-.28],[-.66,-.48]]){
      r(c,"#b6a281",x+ox*rx,y+oy*ry,5,3);
      r(c,"#d1ba90",x+ox*rx,y+oy*ry-1,4,1);
    }
  }
  for(const [x,y,rx,ry] of boatDocks){
    r(c,"#355f66",x-rx+2,y-ry+3,rx*2,ry*2);r(c,"#9f865f",x-rx,y-ry,rx*2,ry*2);
    if(rx>ry)for(let i=-rx;i<rx;i+=6)r(c,"#b8a47a",x+i,y-ry,1,ry*2);
    else for(let i=-ry;i<ry;i+=6)r(c,"#b8a47a",x-rx,y+i,rx*2,1);
    post(c,x+rx,y-ry);post(c,x+rx,y+ry);
  }
  for(const [x,y] of [[242,155],[316,205],[386,263],[447,312],[655,305],[757,258],[649,417],[579,500]]){
    r(c,"#375e64",x-2,y+2,6,2);
    r(c,"#c17e62",x-2,y-2,4,4);
    r(c,"#ead1a2",x-1,y-2,2,1);
  }
  r(c,"#b6a783",0,0,m.width,19);r(c,"#b6a783",0,m.height-19,m.width,19);
  r(c,"#b6a783",0,0,19,m.height);r(c,"#b6a783",m.width-19,0,19,m.height);
  r(c,"#71895d",0,0,m.width,12);r(c,"#71895d",0,m.height-12,m.width,12);
  r(c,"#71895d",0,0,12,m.height);r(c,"#71895d",m.width-12,0,12,m.height);
}
const scenes=new Map();
function map(mode){
  if(!scenes.has(mode.key)){
    const canvas=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(mode.width,mode.height):Object.assign(document.createElement("canvas"),{width:mode.width,height:mode.height});
    const p=canvas.getContext("2d",{willReadFrequently:true});
    boatMap(p,mode);
    scenes.set(mode.key,canvas);
  }
  return scenes.get(mode.key);
}
function swellField(c,t,x,y,w,h){
  // One flat palette for the sea. Project each tonal band from the same
  // world-space height field that lifts the hull, then add a narrow crest.
  // Empty middle tones stay flat rather than painting a noisy grid.
  const pad=17, sx=6, sy=4, foam=[];
  for(let v=Math.floor((y-pad)/sy)*sy;v<y+h+pad;v+=sy){
    for(let u=Math.floor((x-pad)/sx)*sx;u<x+w+pad;u+=sx){
      if(!boatWater(u+sx*.5,v+sy*.5,5))continue;
      const a=seaSurface(u+sx*.5,v+sy*.5,t);
      const light=a.z*.13-a.dx*1.6+a.dy*.31;
      const top=v-Math.round(a.z*.25);
      if(light<-.95)r(c,light<-1.95?"#396c77":"#447880",u,top,sx,sy+2);
      else if(light>.88)r(c,light>1.90?"#76a89f":"#609493",u,top,sx,sy+2);
      // Crest width and intensity reveal the height and make breaking
      // water read as short connected lines rather than bright speckles.
      if(a.z>9&&a.dx<.24&&a.dx>-.39&&boatWater(u,top,5))
        foam.push([u,top,a.z]);
    }
  }
  for(const [u,top,z] of foam){
    r(c,"#91b7a7",u,top-1,sx,2);
    if(z>12.2)r(c,"#c5d5ba",u,top-1,sx,1);
  }
}
const boatPixels=[
  "....ooooooo......",
  "ooooooooooooo....",
  "oiiiiiiiiiiiioo..",
  "oisoooooorriiiio.",
  "oisbcbbiirrrriiio",
  "oisoooooorriiiio.",
  "oiiiiiiiiiiiioo..",
  "ooooooooooooo....",
  "....ooooooo......",
];
const boatInk={o:"#293f45",i:"#e1d1a2",s:"#897255",b:"#51767d",c:"#e0a271",r:"#b66752"};
function boat(c,s){
  const lift=Math.min(1,(Math.hypot(s.vx,s.vy)/112)**2);
  r(c,"#345f6860",s.x-10,s.y+2,23,4);
  c.save();c.translate(Math.round(s.x),Math.round(s.y-s.z*.65));c.rotate(s.angle);
  c.scale(1-Math.abs(s.pitch)*.23,1-Math.abs(s.roll)*.28);
  c.transform(1,s.roll*.23,s.pitch*.14,1,0,0);
  for(let y=0;y<boatPixels.length;y++)for(let x=0;x<boatPixels[y].length;x++){
    const color=boatInk[boatPixels[y][x]];
    if(color)r(c,color,Math.round(x*1.5)-12,Math.round(y*1.5)-6,Math.ceil(x*1.5+1.5)-Math.round(x*1.5),Math.ceil(y*1.5+1.5)-Math.round(y*1.5));
  }
  const strike=Math.max(s.splash,Math.max(0,lift-.25)*.37);
  for(let k=0;k<8;k++){
    const p=(s.time*(.9+(k%4)*.1)+k*.173)%1;
    const spread=4+p*(5+strike*8);
    c.globalAlpha=strike*(1-p)*.9;
    r(c,"#d4dfca",12-15*p,spread*(k%2?1:-1),2,1);
  }
  c.globalAlpha=1;c.restore();
}
function trail(c,g){
  const t=g.state.time;
  for(const p of g.trace){
    const age=t-p.t;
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
  swellField(c,s.time,x,y,w,h);
  trail(c,g);
  boat(c,s);
  c.restore();
}
