/** World-space granite faces and handholds. A higher altitude has a lower y. */
export const FLOOR=354, TOP=FLOOR-24-10*300;
const W=384,H=216,BASE=FLOOR-24,STEP=300,SUMMIT=TOP-54;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const rand=n=>{const x=Math.sin(n*36.213+91.17)*43758.5453;return x-Math.floor(x);};
const center=y=>{
  const a=Math.max(0,259-y);
  return 192+Math.sin(a/147)*35+Math.sin(a/63)*8;
};
const sectors=[
  "Lo zoccolo","La fessura","Il traverso","Pietra friabile","La cengia",
  "Le placche","Il camino","Ghiaccio vivo","La cresta","Vetta",
];
export const checkpoints=Object.freeze(sectors.map((sector,i)=>{
  const y=BASE-(i+1)*STEP;
  return Object.freeze({x:Math.round(center(y)),y,m:(i+1)*100,sector});
}));
const openingRows=[
  [335,[132,165,202,229,264]],[311,[118,149,185,217,248,283]],[285,[110,137,171,205,234,265,299]],
  [259,[124,153,184,218,250,283]],
];
const handhold=(x,y,r,j,kind,route)=>Object.freeze({
  x,y,w:8+Math.floor(rand(r*73+j)*10),tone:(r+j)%3,shape:(r*3+j)%5,
  ...(kind?{kind}:{}),...(route?{route}:{}),
});
const opening=openingRows.flatMap(([y,row],r)=>row.map((x,j)=>handhold(
  x,y+Math.round((rand(r*29+j)-.5)*7),r,j)));
const climbRows=[];
for(let r=0,y=237;y>=TOP-37;r++,y-=22){
  const c=center(y),zone=clamp(Math.floor((BASE-y)/STEP),0,9), j=r+4;
  const left=Math.round(c-18+Math.sin(r*.58)*2),right=Math.round(c+18+Math.cos(r*.47)*2);
  climbRows.push(handhold(left,y-1,j,0,null,"left"),handhold(right,y+1,j,1,null,"right"));
  // Extending beyond the reliable central cracks gives a shorter but riskier route in places.
  const exposed=(zone===2||zone===5||zone===8)&&r%8<3;
  const gap=r%9===5||r%9===6;
  if(!exposed&&(!gap||r%2===0)){
    climbRows.push(handhold(Math.round(c-45-Math.cos(r*.32)*7),y-6,j,2,
      zone>=7&&r%3!==0?"ice":zone>=3&&r%4===0?"loose":null));
  }
  if(!gap&&(!exposed||r%2===0)){
    climbRows.push(handhold(Math.round(c+46+Math.sin(r*.34)*8),y+5,j,3,
      zone>=7&&r%3!==1?"ice":zone>=2&&r%4===1?"loose":null));
  }
  if(zone!==6&&r%4===1){
    const side=r%8===1?-1:1;
    climbRows.push(handhold(Math.round(c+side*(64+Math.sin(r)*3)),y-10,j,4,
      zone>=7?"ice":zone>=3?"loose":null));
  }
}
export const holds=Object.freeze([...opening,...climbRows].sort((a,b)=>b.y-a.y));

const rect=(c,color,x,y,w=1,h=1)=>{
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
};
function route(c,points){
  c.beginPath();c.moveTo(Math.round(points[0][0]),Math.round(points[0][1]));
  for(let i=1;i<points.length;i++)c.lineTo(Math.round(points[i][0]),Math.round(points[i][1]));
  c.closePath();
}
function poly(c,color,points){route(c,points);c.fillStyle=color;c.fill();}
function line(c,color,w,...p){
  c.beginPath();c.moveTo(Math.round(p[0]),Math.round(p[1]));
  for(let i=2;i<p.length;i+=2)c.lineTo(Math.round(p[i]),Math.round(p[i+1]));
  c.strokeStyle=color;c.lineWidth=w;c.lineJoin="bevel";c.lineCap="square";c.stroke();
}
const mix=(a,b,t)=>{
  if(t===0)return a;if(t===1)return b;
  const u=parseInt(a.slice(1),16),v=parseInt(b.slice(1),16);
  return "#"+[16,8,0].map(shift=>
    Math.round(((u>>shift)&255)*(1-t)+((v>>shift)&255)*t).toString(16).padStart(2,"0")).join("");
};
const haze=[
  ["#637c93","#c3c4a4","#b5baa7","#798e92","#96a5a1"],
  ["#506e91","#91aeb2","#94afb2","#6b879b","#9eb4b6"],
  ["#42678f","#92a9c2","#acbac7","#6888a9","#aabdd2"],
  ["#314c79","#748faf","#acbccf","#536f95","#acc5db"],
];
const palettes=[
  ["#55585b","#898779","#a59a80","#74766d","#666965","#4a5254","#b2a488"],
  ["#574f52","#8f7a6a","#ae9379","#82766d","#726161","#534a52","#b09b82"],
  ["#495766","#778791","#9b9e9b","#717a80","#5d6876","#4b5261","#b2afa6"],
  ["#4c6077","#8395a3","#b2babd","#7c8f9b","#657990","#4f6079","#d3dbd7"],
];
function hill(c,x,y,rx,h,low,hi,snow){
  poly(c,low,[[x-rx,y+h],[x-rx*.59,y+h*.68],[x-rx*.31,y+h*.30],[x-rx*.03,y],[x+rx*.21,y+h*.17],[x+rx*.54,y+h*.69],[x+rx,y+h],[x+rx,H],[x-rx,H]]);
  poly(c,hi,[[x-rx*.03,y],[x-rx*.31,y+h*.30],[x-rx*.59,y+h*.68],[x-rx*.16,y+h*.52],[x+rx*.12,y+h*.71],[x+rx*.04,y+h*.36]]);
  if(snow)poly(c,snow,[[x-rx*.03,y],[x-rx*.31,y+h*.30],[x-rx*.18,y+h*.24],[x-rx*.07,y+h*.30],[x,y+h*.20],
    [x+rx*.20,y+h*.27],[x+rx*.16,y+h*.15]]);
}
function scenery(c,cam){
  const high=clamp((155-cam)/2820,0,1), stage=Math.min(2,Math.floor(high*3)),t=high*3-stage;
  const [zenith,nearHorizon,mist,shale,snow]=haze[stage].map((col,i)=>mix(col,haze[stage+1][i],t));
  for(let y=0;y<H;y+=16)rect(c,mix(zenith,nearHorizon,y/H),0,y,W,16);
  rect(c,mix("#f2d594","#c7dae7",high),305,32,12,10);
  rect(c,mix("#ffe6b4","#dde8eb",high),307,29,8,16);
  // Distant ridges fall out of frame as the player comes above the clouds.
  if(high<.57){
    for(let i=0;i<8;i++){
      const y=86+high*226+rand(i+411)*31;
      hill(c,i*59-22,y,61+rand(i+424)*17,55+rand(i+430)*24,shale,
        mix(shale,snow,.24),i%3!==0?snow:null);
    }
    for(let i=0;i<5;i++){
      const y=142+high*249+rand(i+450)*28;
      hill(c,i*93-19,y,85,58+rand(i+499)*26,mix(shale,"#526e6b",.48),mix(shale,snow,.11),null);
    }
  }
  for(let i=0;i<11;i++){
    const x=(i*173+22)%435-37, phase=(rand(i+702)*361+high*172+i*11)%361;
    const y=phase-77, w=15+rand(i+800)*52;
    if(y<6||y>H-4||i%4===0&&high<.43)continue;
    rect(c,mix(nearHorizon,mist,.43),x,y+3,w,2);
    rect(c,mix(mist,"#d4dbd9",.31),x+4,y+1,w*.69,2);
    rect(c,mix(mist,"#dce4e0",.42),x+w*.21,y-1,w*.38,2);
    if(i%3===0)rect(c,mix(nearHorizon,mist,.73),x+w*.28,y+7,w*.52,1);
  }
  if(high<.3){
    for(let i=0;i<41;i++){
      const x=i*10-8,y=158+high*330+rand(i+901)*38,h=7+rand(i+392)*31;
      const col=i%3?"#617a73":"#4e6966";
      poly(c,col,[[x,y-h],[x-h*.28,y],[x+h*.24,y]]);
      poly(c,col,[[x,y-h*.81],[x-h*.34,y+2],[x+h*.32,y+2]]);
      rect(c,"#566961",x,y-8,1,13);
    }
  }
  if(FLOOR-cam<H){
    rect(c,"#777761",0,FLOOR-cam,W,H);
    for(let i=0;i<46;i++){
      const x=rand(i*22)*W,y=FLOOR+4+rand(i*63)*37-cam;
      rect(c,i%2?"#958870":"#636b60",x,y,2+i%4,1);
    }
  }
}
function wallSlice(y){
  const c=center(y), summit=clamp((y-SUMMIT)/79,0,1);
  const ledges=7*Math.sin(y*.092)+4*Math.cos(y*.18);
  const breadth=(8+Math.sqrt(summit)*(91+Math.sin(y*.021)*14+Math.cos(y*.051)*7));
  const l=clamp(c-breadth+ledges,40,322),r=clamp(c+breadth+ledges*.46,62,343);
  return [l,l+(c-l)*.29,l+(c-l)*.69,c+Math.cos(y*.047)*6,c+(r-c)*.52,r];
}
function zonePalette(y){
  const z=clamp((BASE-y)/3000*3,0,3),i=Math.min(2,Math.floor(z)),t=Math.round((z-i)*12)/12;
  return palettes[i].map((col,j)=>mix(col,palettes[i+1][j],t));
}
function cliff(c,cam){
  const y0=Math.max(SUMMIT,Math.floor((cam-16)/18)*18), y1=Math.min(FLOOR,cam+H+19);
  if(y1<=y0)return;
  const ys=[];
  for(let y=y0;y<y1;y+=18)ys.push(y);
  ys.push(y1);
  const sl=ys.map(wallSlice);
  const silhouette=[...ys.map((y,i)=>[sl[i][0],y-cam]),...ys.map((y,i)=>[sl[i][5],y-cam]).reverse()];
  poly(c,"#485263",silhouette.map(([x,y])=>[x+4,y+3]));
  c.save();
  route(c,silhouette);c.clip();
  rect(c,"#4f5c69",0,0,W,H);
  for(let i=0;i<ys.length-1;i++){
    const y=ys[i], a=sl[i], b=sl[i+1], yA=y-cam,yB=ys[i+1]-cam, pc=zonePalette(y+9);
    for(let j=0;j<a.length-1;j++){
      poly(c,pc[j+1],[[a[j],yA],[a[j+1]+.6,yA],[b[j+1]+.6,yB],[b[j],yB]]);
    }
    // Fractures, lichen and short chips in the strata rather than a noise wash.
    for(let j=0;j<20;j++){
      const n=y*13+j,x=a[0]+rand(n+1)*(a[5]-a[0]),d=yA+rand(n+2)*(yB-yA),spr=rand(n);
      rect(c,spr>.87?pc[6]:spr>.50?pc[0]:pc[3],x,d,1+Math.floor(rand(n+3)*5),spr>.93?2:1);
    }
    const ridge=a[2]-(rand(y+17)-.4)*14, tex=yA+(3+rand(y+25)*5);
    line(c,pc[0],1,ridge-11,tex,ridge-3,tex+2,ridge+2,tex+.3,ridge+10,tex+5);
    if((y%54)===0)line(c,pc[6],1,a[0]+5,yA+12,a[1]+4,yA+9,a[1]+11,yA+10);
    if(y<-1980&&rand(y+71)>.48){
      const x=a[0]+5+rand(y+17)*34,xx=a[4]+9+rand(y+8)*12,yv=yA+3;
      for(const q of [x,xx]){
        poly(c,"#c1d5df",[[q-3,yv],[q+8,yv-1],[q+14,yv+2],[q+8,yv+5],[q+3,yv+12],[q+2,yv+4],[q-1,yv+7]]);
        line(c,"#e1e9e9",1,q-3,yv,q+8,yv-1,q+12,yv+1);
      }
    }
    if(y>-950&&rand(y+11)>.29){
      const x=a[1]+rand(y+90)*17, yy=yA+14;
      rect(c,"#7b8163",x-3,yy,12,2);rect(c,"#9d9a6d",x,yy-1,7,1);
      rect(c,"#777c62",x+5,yy+1,8,2);
    }
  }
  c.restore();
  if(SUMMIT-cam>-30&&SUMMIT-cam<H){
    const y=SUMMIT-cam,x=center(SUMMIT);
    poly(c,"#d7e2e4",[[x-9,y+1],[x+8,y-1],[x+29,y+17],[x+15,y+12],[x+12,y+15],[x+4,y+8],[x-8,y+12],[x-25,y+18]]);
    line(c,"#473e4c",2,x+2,y+2,x+2,y-22);
    poly(c,"#d26555",[[x+3,y-20],[x+21,y-18],[x+17,y-14],[x+4,y-15]]);
    line(c,"#f7b67b",1,x+4,y-20,x+19,y-18);
  }
}
const number={
  "0":[7,5,5,5,7],"1":[2,6,2,2,7],"2":[7,1,7,4,7],"3":[7,1,3,1,7],"4":[5,5,7,1,1],
  "5":[7,4,7,1,7],"6":[7,4,7,5,7],"7":[7,1,1,2,2],"8":[7,5,7,5,7],"9":[7,5,7,1,7],"m":[0,0,5,7,5],
};
function waymarks(c,cam){
  for(const [i,p] of checkpoints.entries()){
    const y=p.y-cam+18;
    if(y<-8||y>H+30)continue;
    const side=i%2===0?-1:1, x=p.x+side*64,col=i===9?"#4c786f":"#516b70";
    poly(c,"#515b5e",[[x-21,y+3],[x+24,y+1],[x+18,y+13],[x-12,y+9]]);
    poly(c,i>=7?"#c2cfcf":"#a8a38e",[[x-22,y+3],[x-13,y-2],[x+22,y-1],[x+24,y+1],[x+13,y+4]]);
    line(c,"#444948",2,x+12,y,x+12,y-19);
    rect(c,"#3d4249",x-15,y-20,29,10);
    rect(c,col,x-14,y-19,27,8);
    rect(c,"#bccaaf",x-13,y-19,24,1);
    const label=String(p.m)+"m";
    for(const [k,ch] of [...label].entries())for(const [r,bits] of number[ch].entries())
      for(let j=0;j<3;j++)if(bits&(1<<(2-j)))rect(c,"#e1d3a6",x-11+k*4+j,y-17+r,1,1);
    // Warm fabric gives a readable marker even in the cold upper sectors.
    poly(c,i===9?"#edb75d":"#bf715b",[[x+12,y-20],[x+21,y-19],[x+16,y-16],[x+12,y-17]]);
  }
}
export function drawMountain(c,cam){
  scenery(c,cam);
  cliff(c,cam);
  waymarks(c,cam);
}
