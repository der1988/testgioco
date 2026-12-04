import type { Pixels } from "../pixels";

type Art = Pick<Pixels, "rect">;
export type SkyCamera = { x: number; y: number };
type Span = [number, number, number, string];
type RGB = readonly [number, number, number];
const W = 320, H = 180;
const wrap = (x: number, span: number) => ((x % span) + span) % span;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const hex = (rgb: RGB) => "#" + rgb.map(c => Math.round(c).toString(16).padStart(2, "0")).join("");
function gradient(anchors: readonly [number, RGB][], count: number) {
  return Array.from({ length:count }, (_, i) => {
    const t=i/(count-1), j=anchors.findIndex(([end])=>end>=t);
    if(j<=0)return hex(anchors[0][1]);
    const [a,c]=anchors[j-1], [b,d]=anchors[j], u=(t-a)/(b-a);
    return hex([c[0]+(d[0]-c[0])*u,c[1]+(d[1]-c[1])*u,c[2]+(d[2]-c[2])*u]);
  });
}
const dusk = gradient([
  [0,[44,65,112]], [.37,[102,115,157]], [.64,[177,147,172]],
  [.83,[225,157,150]], [1,[255,190,133]],
], 145);
const water = gradient([
  [0,[151,109,137]], [.22,[114,88,123]], [.62,[75,67,103]], [1,[37,45,79]],
], 55);
const gold = gradient([
  [0,[255,203,144]], [.23,[246,170,125]], [.65,[188,117,129]], [1,[127,88,119]],
], 43);
export function sunsetFrame(camera: SkyCamera) {
  // Distant horizon barely moves when the camera tracks the bird vertically.
  const horizon = 140 - Math.round(Math.atan(camera.y / 340) * 8);
  return {horizon, sunX: 207 - Math.round(Math.atan(camera.x / 440) * 43), sunY:horizon-15};
}

export function paintSunset(d: Art, t: number, camera: SkyCamera) {
  const {horizon, sunX, sunY} = sunsetFrame(camera);
  for(let y=0;y<horizon;y++) d.rect(0,y,W,1,dusk[Math.round(y/(horizon-1)*(dusk.length-1))]);
  // Low amber bloom and a pale solar disc, all on the native pixel grid.
  for(let y=-16;y<=16;y++){
    const base=dusk[Math.round((sunY+y)/(horizon-1)*(dusk.length-1))]??dusk[dusk.length-1];
    const rgb=[1,3,5].map(i=>parseInt(base.slice(i,i+2),16));
    for(let i=0;i<4;i++){
      const radius=23-i*3, h=17-i*2;
      if(Math.abs(y)>=h)continue;
      const span=Math.floor(radius*Math.sqrt(1-(y/h)**2)), a=(i+1)*.095;
      d.rect(sunX-span,sunY+y,2*span+1,1,hex([
        rgb[0]+(255-rgb[0])*a,rgb[1]+(218-rgb[1])*a,rgb[2]+(170-rgb[2])*a,
      ]));
    }
    if(Math.abs(y)>9)continue;
    const r=Math.floor(Math.sqrt(100-y*y));
    d.rect(sunX-r,sunY+y,2*r+1,1,y<2?"#fff0c4":y<7?"#ffdfa4":"#ffd08d");
  }

  for(let y=horizon;y<H;y++){
    const u=(y-horizon)/(H-horizon-1), row=y-horizon;
    d.rect(0,y,W,1,water[Math.round(u*(water.length-1))]);
    // Long, fine distant ripples; shorter strips and more movement in the foreground.
    for(let i=0;i<5;i++){
      const n=row*31.17+i*13.8;
      if(rnd(n+1)<.27)continue;
      const x=wrap(i*64+rnd(n)*120+Math.sin(t*.58+n)* (2+u*5)-camera.x*(.10+u*.44),W+74)-37;
      const w=4+Math.floor(rnd(n+8)*(9+u*35));
      d.rect(x,y,w,1,rnd(n+49)>.40?(u<.55?"#a77b91":"#6c607f"):(u<.55?"#826682":"#4d4d70"));
    }
    const beam = Math.floor(6+u*28), drift=Math.sin(t*1.6+row*.88)*(1+u*6);
    const center = sunX+drift+Math.sin(t*1.1-row*.57)*(1+u*7);
    if(row<4||rnd(row*31+52)>.19){
      const tone=gold[Math.min(gold.length-1,Math.round(u*(gold.length-1)))];
      for(let j=0;j<3;j++){
        const w=Math.round((2+beam*.37)*(.40+rnd(row*3+j)*.92));
        const x=center+(j-1)*beam*.65+(rnd(row*13+j+19)-.5)*beam*.63;
        if(row<4||rnd(row*13+j+9)>.28)d.rect(x-w/2,y,w,1,tone);
      }
    }
  }
  d.rect(0,horizon,W,1,"#e8a58d");
  // Two distant low headlands; their open center leaves a clean path for light.
  for(let x=0;x<W;x++){
    const edge=x<104?(104-x)/104:x>264?(x-264)/56:0;
    if(edge<=0)continue;
    const w=x+camera.x*.025;
    const h=Math.max(0,Math.round(edge*(3+1.5*Math.sin(w*.11)+1.2*Math.sin(w*.29))));
    if(h)d.rect(x,horizon-h,1,h+1,x<104?"#755e79":"#9d7084");
  }
}

function cloud(seed: number, width: number, height: number, colors: readonly string[], breaks: number) {
  const peaks = Array.from({ length: 10 }, (_, i) => ({
    x:.052+i*.101+rnd(seed+i)*.047, y:.43+rnd(seed*2+i)*.17,
    w:.091+rnd(seed+i*3)*.06, h:.19+rnd(seed+i*7)*.23,
  }));
  const spans: Span[]=[];
  for(let y=0;y<height;y++){
    let last="",start=0;
    for(let x=0;x<=width;x++){
      const nx=x/width, ny=y/height;
      let v=-1;
      if(x<width)for(const p of peaks){
        v=Math.max(v,1-((nx-p.x)/p.w)**2-((ny-p.y)/p.h)**2);
      }
      const wear=Math.sin(x*.213+y*.51+seed)*.10+Math.sin(x*.096-y*.25)*.112;
      const edge=v+wear-(1-Math.min(1,nx*9,(1-nx)*9))*1.5;
      const shape=ny>.13+Math.sin(nx*19+seed)*.046&&ny<.81+Math.sin(nx*13)*.062;
      const tone=ny>.63-wear*.23?3:ny>.47-wear*.18?2:ny>.33?1:0;
      const cut=breaks*(.5+.5*Math.sin(nx*27+seed)*Math.cos(ny*14+seed));
      const color=shape&&edge>.035+cut?colors[tone]:"";
      if(color!==last){
        if(last)spans.push([start,y,x-start,last]);
        last=color;start=x;
      }
    }
  }
  return {width,height,spans};
}
export const sunsetClouds = [
  {z:255, x:-80, y:92, motion:.09, drift:.45, art:cloud(99,204,21,["#bd9aaf","#cba0ae","#d9a1a7","#efb1a1"],.28)},
  {z:231, x:151, y:99, motion:.12, drift:.51, art:cloud(81,171,17,["#dcabb3","#e6afb0","#efb8aa","#fbbea1"],.37)},
  {z:195, x:31, y:46, motion:.19, drift:.77, art:cloud(146,205,27,["#8892b4","#9998b9","#ac9ebc","#c5a5bb"],.37)},
  {z:147, x:259, y:63, motion:.28, drift:1, art:cloud(65,151,23,["#a49abd","#b19bbb","#cba3ba","#dfaebb"],.29)},
  {z:82, x:-124, y:9, motion:.43, drift:1.55, art:cloud(26,186,29,["#566c99","#6f7aa5","#8584ac","#a38bb0"],.18)},
  {z:38, x:239, y:-6, motion:.66, drift:2.1, art:cloud(7,193,38,["#495f8c","#546a97","#6978a2","#907fa9"],.17)},
] as const;
type Cloud = typeof sunsetClouds[number];
export function cloudPose(layer: Cloud, t: number, camera: SkyCamera, depth: number) {
  const scale=1+(depth-43)*layer.motion*.0037;
  return {
    scale,
    x:layer.x-camera.x*layer.motion-t*layer.drift+(layer.x-160)*(scale-1),
    y:layer.y-camera.y*layer.motion+(layer.y-89)*(scale-1),
  };
}
export function paintCloud(d: Art, layer: Cloud, t: number, camera: SkyCamera, depth: number) {
  const box=cloudPose(layer,t,camera,depth);
  const x=wrap(box.x+155,515)-155, y=wrap(box.y+65,248)-65;
  const {scale}=box, {width,height,spans}=layer.art;
  const limit=sunsetFrame(camera).horizon-2;
  for(const ox of [x-515,x,x+515])for(const oy of [y-248,y,y+248]){
    if(ox>=W||ox+width*scale<=0||oy>=limit||oy+height*scale<=0)continue;
    for(const [sx,sy,sw,c]of spans){
      const px=Math.max(0,Math.round(ox+sx*scale)), py=Math.max(0,Math.round(oy+sy*scale));
      const right=Math.min(W,Math.round(ox+(sx+sw)*scale)), bottom=Math.min(limit,Math.round(oy+(sy+1)*scale));
      if(right>px&&bottom>py)d.rect(px,py,right-px,bottom-py,c);
    }
  }
}
