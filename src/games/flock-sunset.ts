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
const MIRROR = .47;
const seaTint = "#303b60";
const rgbCache = new Map<string, RGB>();
function rgb(color: string): RGB {
  const cached = rgbCache.get(color);
  if(cached)return cached;
  const n = parseInt(color.slice(1),16);
  const c: RGB=[n>>16,(n>>8)&255,n&255];
  rgbCache.set(color,c);
  return c;
}
function blend(a:string,b:string,opacity:number) {
  const aa=rgb(a), bb=rgb(b), u=1-opacity;
  return hex([aa[0]*u+bb[0]*opacity,aa[1]*u+bb[1]*opacity,aa[2]*u+bb[2]*opacity]);
}
const skyColor = (y:number,horizon:number) =>
  dusk[clamp(Math.round(y/(Math.min(290,horizon)-1)*(dusk.length-1)),0,dusk.length-1)];
export function sunsetFrame(camera: SkyCamera) {
  // The camera follows the bird into open sky, not a backdrop pinned to the screen.
  // Leave the sea in frame at low altitude; on ascent it drops out of view entirely.
  const climb=Math.max(0,-camera.y);
  const horizon = 135 + Math.round(climb*.235) - Math.round(Math.atan(Math.max(0,camera.y)/340)*5);
  return {horizon, sunX: 207 - Math.round(Math.atan(camera.x / 440) * 43), sunY:horizon-21};
}
export function mirrorY(y:number,horizon:number) {
  return horizon+1+Math.round((horizon-1-y)*MIRROR);
}

const rowCache = new Map<number,string[]>();
function waterRows(horizon:number) {
  let rows = rowCache.get(horizon);
  if(!rows){
    rows=Array.from({length:H-horizon},(_,i)=>
      blend(skyColor(horizon-1-Math.max(0,i-1)/MIRROR,horizon),seaTint,.28+i*.0022));
    rowCache.set(horizon,rows);
  }
  return rows;
}
const toneCache = new Map<string,string>();
function reflectedTone(color:string,under:string,opacity:number) {
  const key=color+under+opacity;
  let tone=toneCache.get(key);
  if(!tone){tone=blend(under,color,opacity);toneCache.set(key,tone);}
  return tone;
}
// Draw a compressed, tinted mirror of exactly the visible silhouettes.
export function makeReflection(d:Art,horizon:number,opacity:number,plane=horizon):Art {
  if(horizon>=H)return {rect(){}};
  const rows=waterRows(horizon), line=Math.round(plane);
  return {rect(x,y,w,h,color){
    for(let screenY=mirrorY(Math.min(line-1,y+h-1),line);
      screenY<=mirrorY(y,line)&&screenY<H;screenY++){
      const under=rows[screenY-horizon];
      if(under)d.rect(x,screenY,w,1,reflectedTone(color,under,opacity));
    }
  }};
}

export function paintSunset(d: Art, _time: number, camera: SkyCamera) {
  const {horizon, sunX, sunY} = sunsetFrame(camera);
  for(let y=0;y<Math.min(horizon,H);y++)d.rect(0,y,W,1,skyColor(y,horizon));
  if(sunY-15>=H)return;
  if(horizon<H)for(const [row,color] of waterRows(horizon).entries())d.rect(0,horizon+row,W,1,color);
  const mirror=makeReflection(d,horizon,.62);
  for(let y=-15;y<=15;y++){
    const sy=sunY+y;
    if(sy>=H)break;
    for(let i=0;i<4;i++){
      const radius=23-i*3,h=16-i*2;
      if(Math.abs(y)>=h)continue;
      const span=Math.floor(radius*Math.sqrt(1-(y/h)**2));
      const color=blend(skyColor(sy,horizon),"#ffdaaa",(i+1)*.095);
      d.rect(sunX-span,sy,2*span+1,1,color);
      mirror.rect(sunX-span,sy,2*span+1,1,color);
    }
    if(Math.abs(y)>9)continue;
    const r=Math.floor(Math.sqrt(100-y*y));
    const ink=y<2?"#fff0c4":y<7?"#ffdfa4":"#ffd08d";
    d.rect(sunX-r,sy,2*r+1,1,ink);
    mirror.rect(sunX-r,sy,2*r+1,1,ink);
  }
  if(horizon>=H)return;
  d.rect(0,horizon,W,1,"#e6b29a");
  // Low silhouettes at the ends leave the mirror uninterrupted in the center.
  for(let x=0;x<W;x++){
    const edge=x<104?(104-x)/104:x>264?(x-264)/56:0;
    if(edge<=0)continue;
    const w=x+camera.x*.025;
    const h=Math.max(0,Math.round(edge*(3+1.5*Math.sin(w*.11)+1.2*Math.sin(w*.29))));
    if(h){
      const ink=x<104?"#755e79":"#9d7084";
      d.rect(x,horizon-h,1,h+1,ink);
      mirror.rect(x,horizon-h,1,h,ink);
    }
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
  {z:255, x:-80, y:92, motion:.09, art:cloud(99,204,21,["#bd9aaf","#cba0ae","#d9a1a7","#efb1a1"],.28)},
  {z:231, x:151, y:99, motion:.12, art:cloud(81,171,17,["#dcabb3","#e6afb0","#efb8aa","#fbbea1"],.37)},
  {z:220, x:139, y:-83, motion:.16, art:cloud(244,152,16,["#747fa4","#8891b3","#a3a2bf","#b2a7c0"],.56)},
  {z:195, x:31, y:46, motion:.19, art:cloud(146,205,27,["#8892b4","#9998b9","#ac9ebc","#c5a5bb"],.37)},
  {z:167, x:-75, y:-147, motion:.24, art:cloud(22,197,22,["#6279a5","#7a8ab0","#9196b6","#a9a0be"],.46)},
  {z:147, x:259, y:63, motion:.28, art:cloud(65,151,23,["#a49abd","#b19bbb","#cba3ba","#dfaebb"],.29)},
  {z:103, x:198, y:-258, motion:.38, art:cloud(19,185,26,["#61719f","#7484ac","#8993b8","#a0a1c4"],.52)},
  {z:82, x:-124, y:9, motion:.43, art:cloud(26,186,29,["#566c99","#6f7aa5","#8584ac","#a38bb0"],.18)},
  {z:38, x:239, y:-6, motion:.66, art:cloud(7,193,38,["#495f8c","#546a97","#6978a2","#907fa9"],.17)},
] as const;
type Cloud = typeof sunsetClouds[number];
export function cloudPose(layer: Cloud, _time: number, camera: SkyCamera, depth: number) {
  const scale=1+(depth-43)*layer.motion*.0037;
  return {
    scale,
    x:layer.x-camera.x*layer.motion+(layer.x-160)*(scale-1),
    y:layer.y+Math.max(0,-camera.y)*(.105+layer.motion*.16)
      -Math.atan(Math.max(0,camera.y)/80)*18*layer.motion+(layer.y-36)*(scale-1),
  };
}
export function paintCloud(d: Art, layer: Cloud, t: number, camera: SkyCamera, depth: number) {
  const box=cloudPose(layer,t,camera,depth);
  // Repeat only lateral world patches; never scroll a bank through the sea.
  const x=wrap(box.x+155,515)-155;
  const y=Math.min(box.y,sunsetFrame(camera).horizon-4-layer.art.height*box.scale);
  const {scale}=box, {width,height,spans}=layer.art;
  const limit=Math.min(H,sunsetFrame(camera).horizon-2);
  for(const ox of [x-515,x,x+515]){
    const oy=y;
    if(ox>=W||ox+width*scale<=0||oy>=limit||oy+height*scale<=0)continue;
    for(const [sx,sy,sw,c]of spans){
      const px=Math.max(0,Math.round(ox+sx*scale)), py=Math.max(0,Math.round(oy+sy*scale));
      const right=Math.min(W,Math.round(ox+(sx+sw)*scale)), bottom=Math.min(limit,Math.round(oy+(sy+1)*scale));
      if(right>px&&bottom>py)d.rect(px,py,right-px,bottom-py,c);
    }
  }
}
