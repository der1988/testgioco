/** Two original 480×270 adventure sprites and their shared desk, drawn over the workshop. */
export type LabBrother = "simone"|"marco";
export const brotherPortraits = {
  simone:{x:194,y:215}, marco:{x:285,y:215},
} as const;
type Pt=readonly[number,number];
type Pen=(x:number,y:number,color:string,w?:number,h?:number)=>void;
const edge="#222331",coffee="#513747",sand="#ead3a6",slate="#484852";
function ln(p:Pen,color:string,A:Pt,B:Pt,w=1){
  const n=Math.max(Math.abs(A[0]-B[0]),Math.abs(A[1]-B[1]),1);
  for(let i=0;i<=Math.ceil(n);i++){const k=Math.min(1,i/n);p(A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k,color,w,w);}
}
function poly(p:Pen,c:string,vs:readonly Pt[]){
  for(let y=Math.ceil(Math.min(...vs.map(v=>v[1])));y<Math.ceil(Math.max(...vs.map(v=>v[1])));y++){
    const row:number[]=[];
    for(let i=0;i<vs.length;i++){
      const a=vs[i],b=vs[(i+1)%vs.length];
      if((a[1]<=y&&y<b[1])||(b[1]<=y&&y<a[1]))row.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
    }
    row.sort((a,b)=>a-b);
    for(let i=1;i<row.length;i+=2){const x=Math.ceil(row[i-1]);p(x,y,c,Math.floor(row[i])-x+1);}
  }
}
function oval(p:Pen,c:string,x:number,y:number,rx:number,ry:number){
  for(let j=-ry;j<=ry;j++){
    const v=Math.floor(rx*Math.sqrt(Math.max(0,1-(j/ry)**2)));
    p(x-v,y+j,c,v*2+1,1);
  }
}
function tableStructure(p:Pen){
  oval(p,"#211e2c72",238,249,84,5);
  for(const [x,w] of [[160,9],[312,10]]){
    p(x,238,edge,w,12);p(x+1,240,"#685062",w-2,9);
    p(x+2,247,"#8d6366",w-4,2);p(x+2,250,"#272632",w,1);
  }
  poly(p,"#523a4c",[[157,231],[169,225],[312,225],[324,231],[324,240],[319,242],[161,242],[157,239]]);
  poly(p,"#826573",[[158,231],[170,225],[309,225],[324,231],[315,234],[167,234]]);
  poly(p,"#9c7d7a",[[167,230],[175,226],[305,226],[313,230],[253,231],[188,231]]);
  p(160,233,"#b08b83",162,1);
  p(160,235,"#755668",158,4);
  p(160,239,"#4b394e",160,1);
  for(let x=162;x<321;x+=16){p(x,235,"#b08677",3);p(x+1,237,"#48394c");}
}
function display(p:Pen,x:number,y:number,mirror:boolean,f:number){
  const m=mirror?-1:1;
  const X=(u:number)=>x+u*m;
  const q:Pen=(u,v,c,w=1,h=1)=>p(X(u)-(mirror?w-1:0),y+v,c,w,h);
  q(6,23,edge,4,8);q(3,30,"#42394e",11,2);q(4,29,"#6e5365",9,1);
  poly(q,edge,[[0,0],[16,3],[18,23],[2,21]]);
  poly(q,"#61566d",[[1,1],[15,4],[16,21],[3,19]]);
  poly(q,"#415160",[[3,3],[14,5],[15,19],[4,17]]);
  poly(q,"#547078",[[4,4],[13,6],[14,17],[5,16]]);
  ln(q,"#7da2a0",[5,6],[12,7]);ln(q,"#8faeaa",[5,9],[11,10]);ln(q,"#85a5a2",[6,12],[12,13]);
  q(10,14,f%12<8?"#c3d1a6":"#7da095",2);
  q(15,18,"#b1cd9b");q(2,19,"#867180",3);
}
function legs(p:Pen,x:number,y:number,wide:boolean){
  const w=wide?11:8;
  oval(p,"#27243180",x,y+5,w,3);
  p(x-w,y-14,"#574354",w*2,4);
  p(x-w+1,y-14,"#866275",w*2-2,1);
  p(x-2,y-11,edge,4,16);
  p(x-w,y+3,"#473747",w*2+1,2);
  p(x-w,y+5,"#302b3a",2,2);p(x+w-1,y+5,"#302b3a",2,2);
  for(const side of [-1,1]){
    const a=x+side*(wide?4:3);
    ln(p,"#383847",[a,y-9],[a+side*2,y+2],3);
    p(a-1+side,y+2,"#5a5860",5,2);
  }
}
function backTorso(p:Pen,x:number,y:number,wide:boolean,bob:number){
  const P=(u:number,v:number):Pt=>[x+u,y+v+bob];
  const w=wide?10:7;
  poly(p,edge,[P(-w-1,12),P(-w+1,8),P(-4,6),P(4,6),P(w,10),P(w+1,16),P(w,19),P(-w,19)]);
  poly(p,wide?"#697776":"#6c6076",[P(-w,12),P(-w+2,9),P(3,7),P(w-1,10),P(w,17),P(4,19),P(-w,17)]);
  poly(p,wide?"#8b9690":"#8c7c97",[P(-w+2,12),P(-w+3,10),P(-3,8),P(-1,15),P(-w+2,16)]);
  p(x-2,y+7+bob,"#c49d8a",5,5);
  p(x-1,y+10+bob,"#d4b09a",3,2);
}
function simoneHead(p:Pen,x:number,y:number,f:number,speaks:boolean,bob:number){
  const P=(u:number,v:number):Pt=>[x+u,y+v+bob];
  const d=(u:number,v:number,col:string,w=1,h=1)=>p(...P(u,v),col,w,h);
  const hairs="#392c36",wave="#644d53",lit="#e0bfa4",shadow="#ae8d82";
  poly(p,edge,[P(-7,-6),P(-6,-9),P(-2,-11),P(4,-11),P(7,-8),P(8,-5),P(6,-2),P(8,1),
    P(7,3),P(7,5),P(4,8),P(1,9),P(-2,8),P(-4,6),P(-5,3),P(-6,1)]);
  poly(p,shadow,[P(-4,-5),P(0,-7),P(6,-6),P(6,-2),P(8,1),P(6,2),P(6,5),P(3,7),P(0,8),P(-3,5)]);
  poly(p,lit,[P(-3,-5),P(1,-6),P(6,-5),P(6,-1),P(7,1),P(4,1),P(6,3),P(5,5),P(2,7),P(0,6),P(-2,4)]);
  poly(p,hairs,[P(-7,-7),P(-6,-9),P(-4,-9),P(-3,-11),P(0,-10),P(2,-12),P(4,-10),P(6,-10),
    P(8,-7),P(7,-4),P(4,-4),P(3,-7),P(1,-6),P(-1,-5),P(-4,-5),P(-5,-1),P(-7,1)]);
  ln(p,wave,P(-5,-8),P(-1,-10));ln(p,wave,P(1,-9),P(4,-9));ln(p,"#5d5056",P(-4,-5),P(-6,-2));
  d(-6,-7,"#777179");d(2,-11,"#604a53");
  d(-5,0,"#bf9c8b",2,2);d(-5,1,"#a78482");
  d(1,-3,"#6c5358",2);d(5,-3,"#805b60",2);
  const sleepy=(f+(speaks?23:9))%37===0;
  d(2,-1,sleepy?"#9c716d":"#403b47",sleepy?2:1);d(5,-1,"#63515a");
  if(!sleepy)d(3,-1,"#c9cebd");
  d(6,1,"#ebceb0");d(5,2,"#cc9d8b");
  d(1,3,"#d3a18d",2);d(3,4,speaks&&f%4<2?"#704c55":"#a0716c",2,speaks&&f%4<2?2:1);
  d(4,6,"#d3a791");
}
function marcoHead(p:Pen,x:number,y:number,f:number,speaks:boolean,bob:number){
  const P=(u:number,v:number):Pt=>[x+u,y+v+bob];
  const d=(u:number,v:number,col:string,w=1,h=1)=>p(...P(u,v),col,w,h);
  poly(p,edge,[P(-8,-5),P(-6,-9),P(-3,-10),P(-3,-13),P(-1,-15),P(3,-15),
    P(5,-13),P(4,-10),P(7,-7),P(8,-3),P(8,3),P(6,6),P(2,8),P(-4,8),P(-7,5),P(-8,2)]);
  poly(p,"#b99582",[P(-7,-5),P(-4,-8),P(3,-8),P(7,-5),P(7,2),P(5,5),P(2,7),P(-5,6),P(-7,3)]);
  poly(p,"#debaa0",[P(-6,-5),P(-3,-8),P(3,-7),P(5,-4),P(5,2),P(1,5),P(-4,5),P(-6,3),P(-8,1),P(-6,0)]);
  poly(p,"#846253",[P(-6,-6),P(-4,-9),P(-3,-10),P(-2,-13),P(-1,-14),P(3,-14),P(4,-12),P(3,-10),
    P(6,-7),P(6,-5),P(4,-5),P(1,-7),P(-3,-7)]);
  d(-1,-13,"#b88d69",3);d(-2,-11,"#473a46",4);d(-5,-7,"#a78269",4);d(5,-5,"#a17a65",2,3);
  d(7,0,"#d1ae98",2,2);
  poly(p,"#74554e",[P(-7,2),P(-5,2),P(-4,4),P(-2,3),P(-1,2),P(1,3),P(3,2),P(6,1),
    P(6,5),P(4,7),P(0,8),P(-4,7),P(-6,6)]);
  ln(p,"#926b59",P(-4,5),P(-1,7));ln(p,"#9b7868",P(2,6),P(5,4));
  d(-5,-3,"#997262",2);d(0,-3,"#836466",3);
  const sleepy=(f+17)%41===0;
  d(-4,-1,sleepy?"#99726b":"#413b48",sleepy?2:1);d(0,-1,"#463d46");
  if(!sleepy)d(-3,-1,"#d2d3bb");
  d(-7,1,"#eacbaa");d(-2,4,speaks&&f%4<2?"#432f3d":"#bd907b",2,speaks&&f%4<2?2:1);
  d(-1,4,speaks&&f%4===0?"#ae7c6f":"#bc917c");
}
/**
 * Atelier portraits. Same alcove and sight lines, but with separate local
 * palettes: lavender fabric and dark waves for Simone; sage and chestnut
 * for Marco. Highlights face the tools rather than the window behind them.
 */
function atelierPortrait(p:Pen,identity:LabBrother,x:number,y:number,f:number,speaks:boolean,bob:number){
  const sim=identity==="simone",dir=sim?1:-1;
  const Q:Pen=(u,v,c,w=1,h=1)=>p(x+dir*u-(sim?0:w-1),y+v+bob,c,w,h);
  const W=(c:string,vs:readonly Pt[])=>poly(Q,c,vs);
  const hair=sim?"#302435":"#563940",warmHair=sim?"#5c3a45":"#855544";
  const rim=sim?"#a47471":"#c48356";
  const skin=sim?"#ffd8b1":"#f5c99f";
  const light=sim?"#ffeac9":"#ffe0b0";
  const clay=sim?"#d79683":"#d39576";
  const cut=sim?"#854e54":"#975d52";
  const cloth=sim?"#605673":"#53655f",fold=sim?"#9886ab":"#849687";
  const trim=sim?"#b9a2c9":"#a8b699";
  const ink="#292233";
  const wing=sim?9:12;

  // Shoulders and collar are a separate volume under the neck.
  W(ink,[[-wing,17],[-wing,13],[-wing+2,10],[-5,8],[4,8],[8,10],[11,14],[11,18],[8,20],[-wing,20]]);
  W(cloth,[[-wing+1,19],[-wing+1,13],[-5,9],[3,9],[8,11],[10,14],[10,19]]);
  W(fold,[[-wing+1,14],[-wing+2,12],[-5,9],[-3,11],[-5,13],[-8,14],[-7,18],[-8,19]]);
  ln(Q,trim,[-wing+2,12],[-5,10]);
  ln(Q,ink,[7,13],[6,17]);
  ln(Q,fold,[8,15],[9,17]);
  ln(Q,fold,[-4,16],[0,17]);
  W(cut,[[-4,3],[3,4],[4,10],[0,13],[-3,11]]);
  W(clay,[[-2,5],[2,5],[3,10],[0,11],[-2,10]]);
  Q(0,8,skin,3);
  ln(Q,ink,[-4,10],[-1,13]);
  ln(Q,ink,[4,10],[1,13]);
  Q(-1,13,trim,3);
  if(!sim){Q(0,14,ink);Q(0,16,trim);Q(-7,15,"#5e716b",3,2);}
  else {ln(Q,ink,[-4,14],[-4,18]);Q(-3,15,trim);}

  if(sim){
    W(ink,[[-9,-4],[-8,-9],[-5,-12],[2,-13],[6,-11],[8,-8],[8,-5],[7,-3],[9,0],[9,2],[7,4],[6,7],[3,10],[-2,9],[-6,6],[-8,2]]);
    W(clay,[[-7,-6],[-2,-10],[4,-9],[7,-6],[6,-3],[8,0],[8,1],[6,2],[6,6],[3,8],[-1,8],[-5,5],[-7,2]]);
    W(skin,[[-4,-7],[0,-9],[4,-8],[6,-6],[6,-3],[8,0],[6,1],[5,4],[6,5],[3,7],[0,7],[-2,5],[-4,1]]);
    W(hair,[[-8,-4],[-8,-8],[-6,-11],[-4,-11],[-2,-13],[0,-12],[3,-13],[6,-11],[8,-8],[7,-5],[5,-5],[3,-8],[1,-6],[-2,-5],[-4,-6],[-5,-3],[-6,0],[-8,0]]);
    ln(Q,warmHair,[-7,-6],[-4,-10],2);
    ln(Q,warmHair,[-3,-9],[0,-11],2);
    ln(Q,warmHair,[2,-11],[5,-9],2);
    ln(Q,rim,[-4,-10],[-2,-11]);
    Q(3,-11,rim,2);
    Q(-7,-3,"#4c3545");
    W(clay,[[-7,-1],[-5,-2],[-4,0],[-4,2],[-6,3],[-7,1]]);
    Q(-6,0,skin);Q(-6,1,cut);Q(-5,2,"#b97970");
    Q(1,2,"#eeb29b",3);Q(3,6,light,2);
  }else{
    W(ink,[[-9,-4],[-8,-8],[-4,-10],[-4,-13],[-2,-16],[2,-16],[4,-14],[4,-12],[2,-10],[6,-8],[8,-5],[8,-3],[7,-1],[9,1],[8,3],[7,5],[4,8],[0,9],[-6,8],[-9,5],[-10,1]]);
    W(clay,[[-8,-4],[-6,-7],[-2,-9],[4,-8],[7,-4],[7,0],[8,1],[6,4],[4,6],[-3,7],[-7,5]]);
    W(skin,[[-5,-5],[-3,-8],[3,-8],[6,-5],[6,-2],[8,1],[6,2],[5,5],[1,6],[-3,5],[-5,2]]);
    W(hair,[[-8,-4],[-7,-8],[-4,-9],[-1,-10],[0,-11],[-3,-12],[-3,-14],[-1,-15],[2,-15],[3,-13],[2,-12],[1,-10],[4,-9],[6,-7],[6,-5],[3,-7],[-1,-7],[-4,-5],[-5,-2],[-7,-2]]);
    ln(Q,warmHair,[-6,-7],[-2,-9],2);
    Q(-2,-14,rim,3);Q(-3,-13,warmHair,5);Q(-1,-11,"#b48e67",2);
    Q(-7,-4,"#9f7360",2);Q(-7,-3,"#a47765",2);
    W(clay,[[-9,-1],[-7,-2],[-6,0],[-6,2],[-8,3],[-9,1]]);
    Q(-8,0,skin);Q(-8,1,cut);Q(-7,2,light);
    W(hair,[[-6,1],[-4,4],[-2,4],[1,2],[3,2],[5,3],[7,2],[6,5],[4,7],[1,8],[-4,7],[-7,5]]);
    ln(Q,warmHair,[-6,3],[-4,6],2);ln(Q,warmHair,[-3,6],[1,7]);
    ln(Q,rim,[4,6],[5,5]);Q(2,3,"#a8755a",3);
    Q(-2,6,"#a77862");Q(1,6,"#a77862");
  }

  // Squint towards the lit work surface; dialogue changes mouth and brow,
  // not the direction of their gaze.
  const blink=(f+(sim?6:23))%(sim?41:47)===0;
  const open=speaks&&(f%4===0||f%4===1);
  ln(Q,sim?"#63434a":"#71484a",[0,-3],[2,-3+(open?-1:0)]);
  Q(5,-3,cut,2);
  if(blink)Q(1,-1,cut,3);
  else{Q(1,-1,"#fff4d7",3);Q(3,-1,ink);Q(6,-1,ink);}
  Q(5,0,light,3);Q(6,1,clay,2);
  Q(2,1,sim?"#e9b09b":"#e6a783",2);
  if(open){Q(3,4,ink,3);Q(4,5,cut,2);Q(4,4,"#f1cbac");}
  else {Q(3,4,sim?cut:"#d79a81",3);Q(5,4,sim?"#ba7c70":"#e1a98a");}
}

function toolsAndHands(p:Pen,f:number,reduced:boolean){
  // Drawing tablet and a half-finished teal key frame; keyboard and stacked disks.
  poly(p,"#25293b",[[205,225],[220,226],[229,231],[210,231]]);
  poly(p,"#535365",[[205,225],[220,226],[227,230],[210,230]]);
  poly(p,"#668987",[[207,226],[219,227],[224,230],[211,230]]);
  p(215,228,"#acc4a4",2,1);p(218,229,"#abc8a4",3,1);
  ln(p,"#42606b",[214,228],[219,230]);
  poly(p,edge,[[257,227],[279,227],[282,231],[255,231]]);
  for(let i=0;i<10;i++){
    p(258+i*2,228,"#827887");
    p(258+i*2,229,i===(f>>1)%10?"#d6ba99":"#605d70");
  }
  const wiggle=reduced?0:Math.round(Math.sin(f*.47)*1.7);
  ln(p,"#4c465e",[200,223],[205,226],2);ln(p,"#857697",[202,224],[209+wiggle,227],2);
  p(208+wiggle,226,"#e0bca3",3,2);
  ln(p,"#374854",[210+wiggle,226],[213+wiggle,230]);
  ln(p,"#adccd0",[211+wiggle,227],[213+wiggle,229]);
  const jazz=reduced?0:f%4;
  ln(p,"#49555d",[279,223],[275,225],2);
  ln(p,"#899b90",[277,225],[269+jazz,226],2);
  p(268+jazz,226,"#d4b298",4,jazz===3?1:2);
  ln(p,"#667c75",[284,224],[280,228],2);
  p(277+Math.round(jazz*.5),228,"#d6b398",3,1);

  p(231,227,edge,6,6);p(232,227,"#be8d6d",5,4);
  p(233,227,"#6f4a54",3,1);p(237,228,"#be8d6d",2,2);
  if(!reduced&&f%12<8){p(234+(f%2),225-Math.floor(f%12/3),"#b9aa89");}
  poly(p,"#6a716b",[[238,228],[244,226],[251,227],[247,230],[240,231]]);
  p(242,228,"#aab18f",6,1);
  p(294,230,"#68585d",12,2);p(295,229,"#b19b7f",10);p(297,229,"#eee0ad",4);
}
export function renderLabBrothers(canvas:HTMLCanvasElement,timeSeconds:number,speaker?:LabBrother,reducedMotion=false,attic=false):void{
  const w=480,h=270;
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  const g=canvas.getContext("2d");if(!g)return;
  g.imageSmoothingEnabled=false;
  g.clearRect(0,0,w,h);
  const pixel:Pen=(x,y,c,n=1,m=1)=>{
    if(n<=0||m<=0)return;
    const px=Math.round(x),py=Math.round(y),x0=Math.max(0,px),y0=Math.max(0,py);
    const x1=Math.min(w,px+Math.max(1,Math.round(n))),y1=Math.min(h,py+Math.max(1,Math.round(m)));
    if(x1<=x0||y1<=y0)return;
    g.fillStyle=c;g.fillRect(x0,y0,x1-x0,y1-y0);
  };
  const f=reducedMotion?0:Math.floor(Math.max(0,Number.isFinite(timeSeconds)?timeSeconds:0)*8)%984;
  const sa=!reducedMotion&&speaker==="simone"&&f%5===1?-1:0;
  const ma=!reducedMotion&&speaker==="marco"&&f%6===1?-1:0;
  if(attic){
    // Larger independent portraits behind the painted desk. Do not stretch
    // the whole old scene: that would move the right monitor off the canvas.
    const desk=108;
    const clipped:Pen=(x,y,c,n=1,m=1)=>{
      if(y<desk)pixel(x,y,c,n,Math.min(m,desk-y));
    };
    atelierPortrait(clipped,"simone",383,86,f,speaker==="simone"&&!reducedMotion,sa);
    atelierPortrait(clipped,"marco",429,87,f,speaker==="marco"&&!reducedMotion,ma);
    // Keep the hands and tools in the lit foreground, below both faces.
    poly(pixel,"#293349",[[390,101],[401,102],[407,107],[392,107]]);
    ln(pixel,"#81b5a8",[393,102],[401,104]);
    poly(pixel,"#353240",[[432,103],[450,103],[454,107],[432,107]]);
    for(let i=0;i<8;i++)pixel(434+2*i,105,i===(f>>1)%8?"#edd4a7":"#aaa0a4");
    const pen=reducedMotion?0:Math.round(Math.sin(f*.54)*1.5);
    ln(pixel,"#302b42",[385,98],[393,103],4);
    ln(pixel,"#827695",[386,99],[394+pen,104],3);
    ln(pixel,"#b3a0c2",[387,99],[392,102]);
    pixel(394+pen,103,"#b6796c",4,3);
    pixel(394+pen,103,"#ffdab1",3,1);
    ln(pixel,"#243644",[396+pen,104],[401+pen,106]);
    ln(pixel,"#c0ccb8",[398+pen,104],[400+pen,105]);
    const finger=reducedMotion?0:f%3;
    ln(pixel,"#2f383b",[428,98],[436,102],4);
    ln(pixel,"#859485",[429,99],[436+finger,103],2);
    pixel(436+finger,103,"#b67e68",4,2);
    pixel(437+finger,103,"#f2c298",3);
    pixel(439+finger,104,"#deb291");
    return;
  }
  legs(pixel,194,246,false);legs(pixel,285,246,true);tableStructure(pixel);
  display(pixel,165,201,false,f);display(pixel,314,201,true,f+4);
  backTorso(pixel,194,213,false,sa);backTorso(pixel,285,213,true,ma);
  simoneHead(pixel,194,215,f,speaker==="simone"&&!reducedMotion,sa);
  marcoHead(pixel,285,215,f,speaker==="marco"&&!reducedMotion,ma);
  toolsAndHands(pixel,f,reducedMotion);
}
