import { grassPatches } from "./jump.js";

const W = 320, H = 180;
const palette = {
  1: ["#263b3b", "#9aa780", "#57684d", "#738951", "#d0ca94"],
  4: ["#454649", "#bd9970", "#78664e", "#8e9368", "#e7c89a"],
  5: ["#203e3e", "#83a58b", "#496450", "#6a8961", "#c5d5a5"],
  10: ["#314753", "#a9b0a1", "#747564", "#718068", "#e5d7ac"],
  11: ["#153744", "#6e9a98", "#396563", "#64957a", "#cfdbc0"],
};
const cache = new WeakMap();
const rand = (i) => ((Math.sin(i * 83.417 + .32) * 41142.41) % 1 + 1) % 1;
const mix = (a,b,t) => a+(b-a)*t;

export function ellipse(g,x,y,rx,ry,c,angle=0) {
  g.fillStyle=c; g.beginPath(); g.ellipse(x,y,rx,ry,angle,0,Math.PI*2); g.fill();
}
function shape(g, c, start, curves) {
  g.fillStyle=c;g.beginPath();g.moveTo(...start);
  for (const q of curves) q.length===2 ? g.lineTo(...q) : g.bezierCurveTo(...q);
  g.closePath();g.fill();
}
export function stroke(g, points, c, width=.7) {
  g.strokeStyle=c;g.lineWidth=width;g.lineCap="round";g.lineJoin="round";
  g.beginPath();g.moveTo(...points[0]);points.slice(1).forEach(p=>g.lineTo(...p));g.stroke();
}
function bend(g,x,y,dx,h,c,w=.7) {
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);
  g.quadraticCurveTo(x + dx*.22,y-h*.69,x+dx,y-h);g.stroke();
}
function glow(g,x,y,r,c) {
  const rad=g.createRadialGradient(x,y,1,x,y,r);
  rad.addColorStop(0,c);rad.addColorStop(1,"rgba(255,230,182,0)");
  return rad;
}
function pebble(g,x,y,r,k) {
  const [ink,mid, ,moss, light]=palette[k];
  ellipse(g,x+1,y+1.6,r*1.07,r*.37,"#1b242443");
  const stone=glow(g,x-r*.23,y-r*.55,r*1.43,light);
  ellipse(g,x,y,r,r*.49,ink,-.13);
  ellipse(g,x,y-.5,r*.92,r*.46,mid,-.13);
  ellipse(g,x,y-.65,r*.9,r*.44,stone,-.13);
  if(k===1||k===5) {
    for(let i=0;i<5;i++) ellipse(g,x+(i-2)*r*.23,y-r*.31,r*.16,r*.075,moss,-.15);
  }
}
function leaf(g,x,y,s,a,c) {
  g.save();g.translate(x,y);g.rotate(a);
  shape(g,c,[0,0],[[-s*.16,-s*.55,s*.13,-s*.78,s*.87,-s*.5],[s*.55,-s*.12,s*.22,s*.12,0,0]]);
  stroke(g,[[0,0],[s*.63,-s*.36]],"#e4d8b151",.42);
  g.restore();
}
function paint(g,k) {
  const [dark,mid,ground,green,light]=palette[k];
  const base=g.createLinearGradient(0,0,W,H);
  base.addColorStop(0,dark);base.addColorStop(.64,mid);base.addColorStop(1,ground);
  g.fillStyle=base;g.fillRect(0,0,W,H);
  g.fillStyle=glow(g,k===5 ? 66 : 215,k===11 ? 2 : 27,151,k===11 ? "#d4ecc991" : "#ffddb579");
  g.fillRect(0,0,W,H);
  if(k===1||k===11){
    const floor=k===1 ? 165 : 161;
    const bank=g.createLinearGradient(0,floor-7,0,H);
    bank.addColorStop(0,k===1?"#6a805a":"#759886");
    bank.addColorStop(1,k===1?"#2d3e32":"#1c414a");
    shape(g,bank,[0,floor],[[90,floor-2,193,floor+1,320,floor-1],[320,180],[0,180]]);
    for(let i=0;i<(k===1?10:21);i++) pebble(g,10+rand(i+41)*300,floor+4+rand(i+49)*9,1.3+rand(i+54)*4,k);
  } else {
    const n=k===5?16:k===4?15:9;
    for(let i=0;i<n;i++){
      const side=i%4, x=side===0?12+rand(i)*34:side===1?277+rand(i)*33:20+rand(i)*280;
      const y=side===2?12+rand(i+21)*18:side===3?153+rand(i+23)*21:15+rand(i+29)*145;
      if(k===5) leaf(g,x,y,4+rand(i+11)*9,i*.7,i%3 ? "#556f57" : "#aaa47a");
      else if(k===4) pebble(g,x,y,1.3+rand(i+12)*3,k);
      else leaf(g,x,y,3+rand(i+9)*5,i*.82,i%2 ? "#917f63" : "#75836c");
    }
    if(k===10){
      // A pane and a shaded sill, not a platform or a collision surface.
      const pane=g.createLinearGradient(205,0,320,0);
      pane.addColorStop(0,"#d4ecdf00");pane.addColorStop(1,"#d4ecdf4e");
      g.fillStyle=pane;g.fillRect(205,5,110,107);
      stroke(g,[[315,5],[315,113],[250,113]],"#e0e5c76d",1.3);
      stroke(g,[[314,114],[249,114]],"#352e3256",2);
    }
  }
  g.strokeStyle="#15272869";g.lineWidth=1.6;g.strokeRect(1,1,W-2,H-2);
}
export function dioramaBackdrop(g,k) {
  const w=g.canvas?.width||W*3, h=g.canvas?.height||H*3;
  let entry=cache.get(g);
  if(typeof OffscreenCanvas==="function" && (!entry||entry.k!==k||entry.layer.width!==w||entry.layer.height!==h)){
    const layer=new OffscreenCanvas(w,h), ctx=layer.getContext("2d");
    if(ctx){ctx.scale(w/W,h/H); paint(ctx,k);entry={layer,k};cache.set(g,entry);}
  }
  if(entry?.k===k)g.drawImage(entry.layer,0,0,W,H);
  else paint(g,k);
}
export function meadowGrass(g,t,front=false){
  for(const [a,b] of grassPatches) for(let x=a;x<=b;x+=2.75){
    const d=Math.round((x-a)/2.75);
    if((d%2===0)!==front) continue;
    const h=7+rand(x)*19, u=Math.sin(t*1.35+x*.12)*(1+h*.065);
    const y=165+(front?1:-1);
    bend(g,x,y,u-2,h,front?"#566c43":"#9ea976",front?.85:.57);
    bend(g,x,y,u+2,h*.75,front?"#839962":"#778d5d",.53);
    if(d%7===0)ellipse(g,x+u-2,y-h,.7,1.95,"#c6bc83",-.18);
  }
}
export function shelf(g,x,y,w,h){
  g.fillStyle="#23392c45";g.fillRect(x+1.3,y+1.5,w,h+1.5);
  const wood=g.createLinearGradient(x,y,x+w,y+h);
  wood.addColorStop(0,"#756449");wood.addColorStop(.54,"#a18d60");wood.addColorStop(1,"#5a5844");
  g.fillStyle=wood;g.fillRect(x,y,w,h);
  stroke(g,[[x,y+.28],[x+w,y+.28]],"#cab787",.56);
  for(let i=4;i<w-3;i+=8)stroke(g,[[x+i,y+2],[x+i+3,y+2.35]],"#493d32aa",.33);
}
export function branch(g,a,b,c,d,t){
  stroke(g,[[a+1,b+2],[c+1,d+2]],"#21353088",3.1);
  stroke(g,[[a,b],[c,d]],"#685e45",2.5);
  stroke(g,[[a,b-.66],[c,d-.63]],"#b19c71",.73);
  for(let i=1;i<8;i++){
    const x=mix(a,c,i/8),y=mix(b,d,i/8),sgn=i%2?1:-1;
    const tip=x+sgn*(5+rand(i+a)*8), end=y-5-rand(i+b)*6;
    stroke(g,[[x,y],[tip,end]],"#796d4c",.7);
    leaf(g,tip,end,3+rand(i+c)*3,sgn*(.25+Math.sin(t*1.35+i)*.10),"#93a066");
  }
}
export function material(g,{x,y,r,type}){
  const pit=type==="pit";
  ellipse(g,x,y,r+1.2,r+1.2,pit?"#594d43":"#806b52");
  ellipse(g,x-.4,y-.6,r-.3,r-.3,pit?"#77634f":"#b9a17c");
  ellipse(g,x-.5,y+.2,r*.76,r*.75,pit?"#685646":"#ae8e69");
  for(let i=0;i<8;i++){const a=i*2.39;ellipse(g,x+Math.cos(a)*r*.68,y+Math.sin(a)*r*.64,.43,.33,pit?"#bb9b72":"#dcc29b");}
}
export function rollingBall(g,ball){
  const {x,y,radius,roll,z,stuck}=ball, cy=y-(z||0)+(stuck||0)*3;
  ellipse(g,x+1.4,y+2.5,radius*.92,radius*.55,"#322e2b64");
  ellipse(g,x,cy,radius,radius,"#40352d");
  ellipse(g,x-.45,cy-.4,radius*.93,radius*.92,glow(g,x-radius*.4,cy-radius*.52,radius*1.62,"#d1a26d"));
  for(let i=0;i<7;i++){
    const a=roll+i*2.39,f=.22+rand(i+6)*.52;
    ellipse(g,x+Math.cos(a)*radius*f,cy+Math.sin(a)*radius*f,radius*.065,radius*.04,i%2?"#33292077":"#c89b6977");
  }
}
export function aquariumPlants(g,t){
  for(let i=0;i<8;i++){
    const x=22+i*39,y=164, sway=Math.sin(t*.84+i)*3.2;
    const tall=33+i%3*13;
    bend(g,x,y,sway,tall,i%2?"#729f7a":"#567f66",.88);
    for(let j=1;j<=4;j++){
      const at=j/5, side=j%2?1:-1;
      leaf(g,x+sway*at*at,y-tall*at,8+rand(i*5+j)*4,side<0?2.45:-.43,i%2?"#a5b88a":"#79a38b");
    }
  }
  for(let i=0;i<10;i++){
    const x=18+i*47%280+Math.sin(t+i)*1.8,y=161-(t*(7+i%4)+i*17)%147;
    g.strokeStyle="#cde3da74";g.lineWidth=.48;g.beginPath();g.ellipse(x,y,.75+i%3*.2,1.05+i%3*.16,0,0,Math.PI*2);g.stroke();
  }
}
