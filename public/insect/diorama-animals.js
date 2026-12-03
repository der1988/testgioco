import { ellipse, stroke } from "./habitat-dioramas.js";
const TAU=Math.PI*2;
function oval(g,x,y,rx,ry,shadow,light,tilt=0) {
  const gradient=g.createRadialGradient(x-rx*.25,y-ry*.44,.05,x,y,Math.max(rx,ry)*1.12);
  gradient.addColorStop(0,light);gradient.addColorStop(1,shadow);
  ellipse(g,x,y,rx,ry,gradient,tilt);
}
function curve(g,color,w,x,y,kx,ky,ex,ey){
  g.strokeStyle=color;g.lineWidth=w;g.lineCap="round";
  g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(kx,ky,ex,ey);g.stroke();
}
function legs(g,n,stride,reach,shade,light){
  for(const s of [-1,1]) for(let i=0;i<n;i++){
    const x=(i-1)*2.1, a=(i-1)*1.6;
    const gait=Math.sin(stride*4+i*Math.PI+s);
    const knee=[x+a*.8+gait*.64,s*reach*.66];
    const end=[x+a*1.6+gait*1.48,s*reach];
    stroke(g,[[x,s*.7],knee,end],shade,.58);
    stroke(g,[knee,end],light,.26);
  }
}
export function beetle(g,x,y,stride,angle,rival=false) {
  g.save();g.translate(x,y);g.rotate(angle);
  ellipse(g,-1,.6,6.6,4.7,"#232b2e44");
  legs(g,3,stride,6.1,"#292623",rival?"#a58a69":"#827c64");
  oval(g,-1.7,0,4.72,3.8,"#202625",rival?"#807269":"#5d726a");
  oval(g,2.1,0,2.48,2.9,"#222622",rival?"#85705c":"#586753");
  oval(g,4,.02,1.56,1.59,"#252822","#655e46");
  stroke(g,[[-5.7,0],[-.7,0],[.6,.02]],"#202423",.56);
  for(const s of [-1,1])curve(g,"#a08e70",.36,4.5,s*.66,6.1,s*1.05,6.4,s*2.15);
  g.restore();
}
export function stickInsect(g,x,y,stride,angle){
  g.save();g.translate(x,y);g.rotate(angle);
  legs(g,3,stride,8.2,"#343c2c","#a7a772");
  curve(g,"#424631",1.58,-10.7,.1,-4,-1.1,4.6,.02);
  curve(g,"#9f9b68",.61,-10.7,-.15,-3,-1.17,4.65,-.32);
  oval(g,4.8,0,1.32,.81,"#3d4532","#9d9b6c");
  for(const s of [-1,1])curve(g,"#aaa981",.32,5.4,s*.18,7.5,s*.7,10.7,s*1.66);
  g.restore();
}
export function grasshopper(g,hop,stride){
  g.save();g.translate(hop.x,hop.y);g.rotate(hop.angle);g.scale(hop.facing,1);
  const planted=hop.support?4:2.1, crouch=Math.min(1,hop.charge||0);
  const gait=Math.sin(stride*13)*.75;
  for(const s of [-1,1]){
    const foot=s*gait;
    stroke(g,[[1.5,0],[.3+s*.45,1.6],[2+foot,planted]],"#39442c",.48);
    stroke(g,[[2.9,0],[3.6+s*.3,1.7],[4+foot,planted]],"#626d3d",.46);
    stroke(g,[[-2.8,-.4],[-1.4-s*.35,-2.4+crouch],[-5+foot,planted-.23],[-3.9+foot,planted]],"#3a4b2e",.82);
    stroke(g,[[-2.8,-.74],[-1.4-s*.35,-2.3+crouch]],"#aab674",.53);
  }
  oval(g,-2.7,-.55,3.85,1.53,"#3b5133","#9aab65",.08);
  oval(g,-3.1,-.99,3.18,.55,"#596443","#b2b980",.08);
  oval(g,1.15,-.7,1.88,1.56,"#405333","#a9b775",-.32);
  oval(g,3,-1.1,1.3,1.3,"#44553c","#bbc471",-.27);
  for(const s of [-1,1])curve(g,"#aaa777",.32,3.5,-1.6,4.7,-2.8+s*.21,6.6,-4.01+s*.6);
  g.restore();
}
export function birdDiorama(g,bird,time){
  const {x,y,facing,phase}=bird;
  g.save();g.translate(x,y);g.scale(facing||1,1);
  const flap=phase==="alert"?0:Math.sin(time*28)*4.2;
  stroke(g,[[-4,1],[-13,3],[-13,1]],"#596265",1.5);
  oval(g,-1,0,6.6,4,"#5b6661","#c9c798",-.09);
  oval(g,-1.5,1.5,4.9,2.05,"#929467","#dbcd74",-.12);
  oval(g,-2.4,-1.25,4.8,1.55,"#3f5b5b","#829a91",-.29+flap*.12);
  oval(g,4.65,-2.5,3.05,2.74,"#293634","#56645b");
  ellipse(g,5.1,-1.8,1.96,1,"#e0dbbc",-.14);
  stroke(g,[[6.9,-2.55],[8.95,-2.36]],"#3d372a",.64);
  g.restore();
}
export function flyDiorama(g,s,t){
  ellipse(g,s.x,s.y,4+s.z*.035,1.16,"#232a2d42");
  g.save();g.translate(s.x,s.y-s.z);g.rotate(s.angle||0);
  const flap=s.wings?Math.sin(t*56)*.43:0;
  if(!s.wings)legs(g,3,s.grooming?t:Math.hypot(s.vx||0,s.vy||0)*.03,4.3,"#313631","#aa9d73");
  for(const side of [-1,1]){
    const wing=side*(s.wings?.71+flap:.19);
    ellipse(g,-2.35,side*(s.wings?2.45:1.04),3.7,s.wings?1.06:.84,"#f1e7cda5",wing);
    curve(g,"#ebead498",.32,-.1,side*.5,-2.7,side*(s.wings?3:1.95),-5.22,side*(s.wings?3.5:1.4));
  }
  oval(g,-1.4,0,2.95,1.82,"#272824","#6e8873");
  oval(g,1.07,0,1.65,1.53,"#222a25","#8e9780");
  oval(g,2.8,.03,1.17,1.16,"#362928","#82574b");
  g.restore();
}
export function rasbora(g,s){
  g.save();g.translate(s.x,s.y);g.rotate(s.angle);
  const wag=Math.sin(s.stride*6)*1.9;
  for(const side of [-1,1]){
    g.fillStyle="#cda17998";g.beginPath();g.moveTo(-7,0);
    g.quadraticCurveTo(-10,wag*.4,-13,wag+side*3.1);
    g.lineTo(-11.4,wag+side*.56);g.closePath();g.fill();
  }
  oval(g,-.7,0,8.7,3.67,"#a67e66","#e8ba8d",-.035);
  g.fillStyle="#455354";g.beginPath();g.moveTo(-7.3,.15);g.lineTo(1,-2);g.lineTo(-1,2.4);g.closePath();g.fill();
  curve(g,"#f2d5a998",.45,-5,-.96,0,-2.45,4.5,-1.33);
  ellipse(g,5.3,-.67,.67,.67,"#2b3636");
  if(s.mouth)ellipse(g,7.3,.25,.54,.42,"#efd6b9");
  g.restore();
}
