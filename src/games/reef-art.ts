import type { Point } from "../kit";
type Canvas = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Prey = Point & { angle: number; crab: boolean; fear: number; cool: number };
const roomCache = new WeakMap<Canvas, OffscreenCanvas>();
const W = 320, H = 180, TAU = Math.PI * 2;

function oval(c: Canvas, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient, angle = 0) {
  c.fillStyle = color; c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,TAU); c.fill();
}
function curve(c: Canvas, a: Point, b: Point, end: Point, color: string, width: number) {
  c.beginPath(); c.moveTo(a.x,a.y); c.quadraticCurveTo(b.x,b.y,end.x,end.y);
  c.strokeStyle=color;c.lineWidth=width;c.lineCap="round";c.stroke();
}
function rock(c: Canvas, x: number, y: number, size: number, angle: number) {
  const gradient=c.createLinearGradient(x-size,y-size,x+size,y+3);
  gradient.addColorStop(0,"#a3aa8b");gradient.addColorStop(.55,"#5b746b");gradient.addColorStop(1,"#304d4f");
  oval(c,x+2,y+2,size*1.04,size*.39,"#102d3757",angle);
  oval(c,x,y,size,size*.46,gradient,angle);
  curve(c,{x:x-size*.65,y:y-1},{x,y:y-size*.4},{x:x+size*.7,y:y-1},"#add0ad48",.47);
}
function room(c: Canvas) {
  const water=c.createLinearGradient(0,0,W,H);
  water.addColorStop(0,"#133747");water.addColorStop(.59,"#5d9292");water.addColorStop(1,"#31545b");
  c.fillStyle=water;c.fillRect(0,0,W,H);
  const fall=c.createRadialGradient(199,7,3,179,47,159);
  fall.addColorStop(0,"#d6ebbb77");fall.addColorStop(.68,"#bfd9ac19");fall.addColorStop(1,"#d6ebbb00");
  c.fillStyle=fall;c.fillRect(0,0,W,H);
  for (const [a,b] of [[70,98],[147,174],[218,238]]) {
    c.save();c.filter="blur(2.4px)";
    const light=c.createLinearGradient(0,0,0,152);
    light.addColorStop(0,"#cfebbc33");light.addColorStop(1,"#dcebc300");
    c.beginPath();c.moveTo(a,0);c.lineTo(b,0);c.lineTo(b+36,155);c.lineTo(a+4,155);c.closePath();
    c.fillStyle=light;c.fill();c.restore();
  }
  const bank=c.createLinearGradient(0,155,0,H);
  bank.addColorStop(0,"#8caa91");bank.addColorStop(.35,"#6e8b7b");bank.addColorStop(1,"#315554");
  c.beginPath();c.moveTo(0,155);c.bezierCurveTo(87,153,190,157,320,154);c.lineTo(320,180);c.lineTo(0,180);c.closePath();
  c.fillStyle=bank;c.fill();
  for(let i=0;i<24;i++) rock(c,5+i*14.1,161+i*7%16,1.3+(i*3%7)*.71,(i%3-1)*.19);
  c.strokeStyle="#193c4678";c.lineWidth=1.6;c.strokeRect(1,1,318,178);
}
function backdrop(c: Canvas) {
  const w=c.canvas.width,h=c.canvas.height;
  let layer=roomCache.get(c);
  if (typeof OffscreenCanvas!=="undefined"&&(!layer||layer.width!==w||layer.height!==h)) {
    const next=new OffscreenCanvas(w,h), ctx=next.getContext("2d");
    if (ctx) {ctx.scale(w/W,h/H);room(ctx);layer=next;roomCache.set(c,next);}
  }
  if(layer)c.drawImage(layer,0,0,W,H);
  else room(c);
}
function seaGrass(c: Canvas,time: number) {
  for(const [x,h] of [[11,15],[17,22],[131,13],[140,23],[152,17],[257,24],[266,30],[274,18],[302,20],[308,28]]) {
    const dx=Math.sin(time*.85+x*.16)*(2+h*.08);
    for(let i=0;i<3;i++){
      const sign=i===0?-1:1, tall=h*(.62+i*.17);
      curve(c,{x:x+i,y:160},{x:x+sign*3,y:160-tall*.75},{x:x+sign*5+dx,y:160-tall},
        i%2?"#719d83":"#4d7e76",i===0?1.05:.73);
    }
  }
}
function drawPrey(c: Canvas,v: Prey,t: number) {
  c.save();c.translate(v.x,v.y);c.rotate(v.angle);
  if(v.crab){
    const step=Math.sin(t*7+v.x)*.42;
    for(const s of [-1,1])for(let i=0;i<4;i++)
      curve(c,{x:i-1.6,y:s*.8},{x:i-2.6+step,y:s*3},{x:i-3.1+step,y:s*4.2},"#daab89",.49);
    oval(c,0,0,3.8,2.4,"#9f775f");oval(c,.34,-.6,2.74,1.33,"#dfb893");
    for(const s of [-1,1])oval(c,3.4,s*1.55,1.05,.72,"#c49b81",s*.43);
  } else {
    const wag=Math.sin(t*(v.fear>0?22:7)+v.x)*.7;
    c.beginPath();c.moveTo(-2.3,0);c.lineTo(-5.4,-1.7+wag);c.lineTo(-5.15,1.78+wag);c.closePath();c.fillStyle="#c6c1a790";c.fill();
    oval(c,.4,0,4.14,1.58,"#d2d3ac");
    oval(c,1,-.38,3.1,.69,"#e8e4c4");
    oval(c,2.78,-.2,.38,.38,"#365c5b");
  }
  c.restore();
}
export function reefScene(c: Canvas, home: Point, prey: readonly Prey[], time: number) {
  backdrop(c);
  seaGrass(c,time);
  for(let j=0;j<12;j++){
    const x=(j*67+11)%310+Math.sin(j+time)*1.5,y=153-(time*(5+j%3)+j*13)%127;
    c.strokeStyle="#d2e8d65d";c.lineWidth=.42;c.beginPath();c.ellipse(x,y,.4+j%3*.2,.63+j%3*.18,0,0,TAU);c.stroke();
  }
  oval(c,home.x-9,148,25,11,"#345651");
  oval(c,home.x-4,145,13.2,8.35,"#122e3c");
  for(const [ox,oy,r] of [[-24,149,8],[-18,140,11],[-8,135,9],[3,136,7],[-13,155,10]])
    rock(c,home.x+ox,oy,r,-.12);
  for(const v of prey) if(v.cool<=0)drawPrey(c,v,time);
}
export function reefBody(c: Canvas, joints: readonly Point[], t: number) {
  const passes = [[3.5,"#29473c"],[2.26,"#73947c"],[.53,"#ccca9ca0"]] as const;
  for (const [width,color] of passes) {
    c.beginPath();c.moveTo(joints[0].x,joints[0].y);
    for(let j=1;j<joints.length-1;j++){
      const a=joints[j],b=joints[j+1];
      c.quadraticCurveTo(a.x,a.y,(a.x+b.x)*.5,(a.y+b.y)*.5);
    }
    const tip=joints.at(-1)!;c.lineTo(tip.x,tip.y);
    c.strokeStyle=color;c.lineWidth=width;c.lineCap="round";c.lineJoin="round";c.stroke();
  }
  for(let j=2;j<joints.length-1;j+=3){
    const {x,y}=joints[j];
    oval(c,x,y-.54,.55,.31,j%2?"#dde0ac91":"#223a5266",Math.sin(t*.8+j)*.2);
  }
}
export function reefClaw(c: Canvas, tip: Point, angle: number, jaw: number, carry: boolean) {
  c.save();c.translate(tip.x,tip.y);c.rotate(angle);
  oval(c,-.25,0,1.95,1.52,"#77846a");
  for(const s of [-1,1]){
    const x=Math.cos(jaw)*3.5,y=s*Math.sin(jaw)*3.5;
    const end={x:x+Math.cos(.65)*2.7,y:y-s*Math.sin(.65)*2.7};
    curve(c,{x:0,y:s*.35},{x:x*.48,y:y*.38},{x,y},"#b5c29a",1.3);
    curve(c,{x,y},{x:x+1.32,y:y+s*.05},end,"#e0d2a7",.92);
  }
  if(carry)oval(c,3,0,1.65,1.17,"#d9b784");
  c.restore();
}
