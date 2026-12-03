/** A hand-built 480×270 pixel theatre for the living map. Empty space is transparent. */
type Point = readonly [number, number];
type Ctx = CanvasRenderingContext2D;

const ink = "#211b2c";
const dark = "#302237";
const shadow = "#473047";
const wood = "#67434f";
const woodLight = "#98685e";
const brass = "#c79463";
const green = "#3e6767";
const glass = "#315052";
const oldTeal = "#79a390";
const glow = "#bae2ad";

function box(g:Ctx, color:string, x:number,y:number,w:number,h=1) {
  g.fillStyle=color;
  g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
}
function path(g:Ctx, color:string, a:Point,b:Point,width=1) {
  const d=Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])))||1;
  g.fillStyle=color;
  for(let i=0;i<=d;i++){
    const u=i/d;
    g.fillRect(Math.round(a[0]+(b[0]-a[0])*u-width*.5),Math.round(a[1]+(b[1]-a[1])*u-width*.5),width,width);
  }
}
function tube(g:Ctx, p:readonly Point[], color:string, highlight:string, width:number) {
  for(let i=1;i<p.length;i++) path(g,ink,p[i-1],p[i],width+2);
  for(let i=1;i<p.length;i++){
    const [x,y]=p[i-1], [xx,yy]=p[i];
    path(g,color,[x,y],[xx,yy],width);
    path(g,highlight,[x-1,y-1],[xx-1,yy-1]);
  }
}
function poly(g:Ctx, color:string, points:readonly Point[]) {
  const ymin=Math.ceil(Math.min(...points.map(p=>p[1])));
  const ymax=Math.ceil(Math.max(...points.map(p=>p[1])));
  g.fillStyle=color;
  for(let y=ymin;y<ymax;y++) {
    const row:number[]=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      if((a[1]>y)!==(b[1]>y)) row.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
    }
    row.sort((a,b)=>a-b);
    for(let i=0;i+1<row.length;i+=2){
      const x=Math.ceil(row[i]),w=Math.floor(row[i+1])-x+1;
      if(w>0) g.fillRect(x,y,w,1);
    }
  }
}

function rivet(g:Ctx,x:number,y:number) {
  box(g,ink,x-1,y,3,3); box(g,brass,x-1,y,2,2);
}
function dial(g:Ctx,x:number,y:number,frame:number) {
  poly(g,ink,[[x-5,y-3],[x+5,y-3],[x+6,y+1],[x+4,y+5],[x-5,y+5],[x-6,y+1]]);
  poly(g,"#bca98a",[[x-4,y-2],[x+4,y-2],[x+5,y+1],[x+3,y+4],[x-4,y+4],[x-5,y+1]]);
  path(g,green,[x,y+3],[x+Math.round(3*Math.sin(frame*.22)),y-1]);
  box(g,"#edcb89",x-1,y+2,2,2);
}
function coil(g:Ctx,x:number,y:number,frame:number) {
  path(g,ink,[x,y],[x,y+22],5);
  path(g,"#65506d",[x,y],[x,y+21],2);
  for(let i=0;i<5;i++){
    const r=10-i;
    const dy=y+4+i*3;
    poly(g,ink,[[x-r,dy],[x-r+3,dy-2],[x+r-4,dy-2],[x+r,dy],[x+r-3,dy+2],[x-r+3,dy+2]]);
    box(g,"#825f75",x-r+3,dy-1,2*r-6);
    box(g,i===((frame>>1)%5)?glow:"#b78b91",x-r+4,dy-1,4+i);
  }
  box(g,brass,x-3,y+20,7,3);
  box(g,woodLight,x-5,y+23,11,2);
}
function flask(g:Ctx,x:number,y:number,frame:number,liquid:string,light:string) {
  poly(g,ink,[[x-3,y-14],[x+3,y-14],[x+2,y-9],[x+7,y-3],[x+6,y+1],[x-6,y+1],[x-7,y-3],[x-2,y-9]]);
  poly(g,glass,[[x-2,y-13],[x+2,y-13],[x+1,y-9],[x+6,y-3],[x+4,y],[x-5,y],[x-6,y-3],[x-1,y-9]]);
  poly(g,liquid,[[x-3,y-6],[x+4,y-5],[x+6,y-3],[x+4,y],[x-5,y],[x-5,y-4]]);
  box(g,light,x-3,y-6,4); box(g,oldTeal,x-3,y-10,1,3);
  for(let i=0;i<3;i++){
    const up=(frame+i*5)%8;
    box(g,light,x-2+(i*3+up)%4,y-2-up,1,1);
  }
  box(g,woodLight,x-3,y-15,7);
}

function ceiling(g:Ctx,frame:number) {
  // Deep wood-and-riveted lintel, hung a little crooked on purpose.
  poly(g,dark,[[0,0],[480,0],[480,35],[427,28],[380,31],[336,27],[263,32],[215,27],[142,35],[91,27],[48,36],[0,31]]);
  poly(g,shadow,[[0,3],[480,0],[480,27],[420,21],[369,26],[326,21],[268,25],[217,19],[144,28],[93,21],[47,30],[0,24]]);
  // Offset timber faces give the attic a vanishing point behind the map.
  for(let i=0;i<9;i++){
    const x=19+i*59, y=18+(i*3)%7;
    const foot=Math.round(x+(240-x)*.12)-17;
    poly(g,"#211722",[[x-9,0],[x+10,0],[foot+9,y+8],[foot-8,y+7]]);
    poly(g,"#9c6746",[[x-7,0],[x+2,0],[foot+3,y+3],[foot-5,y+5]]);
    poly(g,"#62413c",[[x+2,0],[x+9,0],[foot+9,y+7],[foot+3,y+3]]);
    path(g,"#d69d64",[x-5,0],[foot-3,y+2],2);
    path(g,"#714836",[x-2,2],[foot-1,y-1]);
  }
  poly(g,"#57353a",[[0,18],[89,21],[172,18],[215,20],[215,27],[171,24],[89,28],[0,24]]);
  poly(g,"#65413d",[[289,19],[349,16],[433,18],[480,13],[480,19],[432,24],[348,23],[288,25]]);
  path(g,"#b27d59",[3,18],[88,21]);
  path(g,"#b27d59",[351,17],[432,19]);
  tube(g,[[16,24],[69,22],[89,10],[142,10],[160,23],[188,23]],"#6d5268","#ad7f7d",4);
  tube(g,[[301,22],[332,14],[374,15],[388,22],[434,20],[459,8],[473,8]],green,oldTeal,5);
  for(const [x,y] of [[15,18],[61,22],[109,9],[182,22],[318,19],[361,15],[422,21],[454,11]]) {
    box(g,brass,x,y-3,3,6); box(g,ink,x,y+3,3);
  }
  coil(g,216,3,frame);
  coil(g,280,2,frame+3);
  tube(g,[[219,5],[236,5],[246,14],[262,14],[276,7]],"#775568","#ae8686",3);
  for(const [x,y] of [[245,16],[253,16],[261,16]]) {
    const w=(frame+x)%8<4;
    box(g,w?glow:"#7aa98e",x,y,w?3:2,2);
  }
  for(const [x,y] of [[44,29],[105,23],[167,26],[322,23],[399,24],[445,25]]) rivet(g,x,y);
  dial(g,356,23,frame);
  dial(g,401,21,frame+4);
  // Drooping ceiling task lamps: light windows are contained in the top band.
  for(const [x,y] of [[111,25],[374,22]]) {
    box(g,woodLight,x,y-5,2,8);
    poly(g,ink,[[x-1,y],[x+7,y],[x+13,y+8],[x-5,y+8]]);
    poly(g,"#79726b",[[x,y],[x+6,y],[x+11,y+6],[x-3,y+6]]);
    box(g,((frame+x)%41)<3?"#b6cb9a":"#f2c08a",x-1,y+6,10,2);
  }
}

function leftScenery(g:Ctx,frame:number) {
  poly(g,ink,[[0,21],[20,25],[25,44],[22,92],[27,117],[23,166],[27,212],[23,245],[0,255]]);
  poly(g,shadow,[[0,28],[16,28],[22,48],[18,102],[23,121],[19,164],[25,215],[19,247],[0,250]]);
  // A tiny stairway recedes toward the rafters, lit on the treads only.
  poly(g,"#201820",[[0,37],[16,47],[23,77],[29,103],[31,121],[4,118],[0,100]]);
  for(let i=0;i<10;i++){
    const x=3+Math.floor(i*.7),y=50+i*7,w=13+i;
    poly(g,"#c18a57",[[x,y],[x+w-6,y-2],[x+w,y+1],[x+1,y+3]]);
    poly(g,i%2?"#79483b":"#885139",[[x+1,y+3],[x+w,y+1],[x+w,y+5],[x+1,y+7]]);
    box(g,"#e1ae76",x+3,y+1,Math.floor(w*.5));
  }
  path(g,"#452935",[2,33],[16,63],4);
  path(g,"#6a4440",[16,63],[31,104],3);
  path(g,"#bb825d",[3,32],[17,63],1);
  path(g,"#bb825d",[17,63],[31,103],1);
  path(g,shadow,[17,64],[19,82],2);
  path(g,shadow,[26,88],[27,110],2);
  poly(g,ink,[[4,128],[23,126],[25,137],[22,177],[4,183]]);
  poly(g,glass,[[7,131],[20,130],[22,138],[19,173],[7,178]]);
  poly(g,"#557b65",[[8,153],[20,151],[20,169],[16,174],[8,175]]);
  box(g,oldTeal,9,134,2,24);box(g,glow,10,134,1,13);
  for(let i=0;i<7;i++){
    const age=(frame+i*11)%24, x=10+(i*7+Math.floor(age/4))%8;
    box(g,i%3?"#96b08c":glow,x,173-age,1+i%2);
  }
  box(g,ink,3,185,20,3);
  for(const [x,y,color] of [[9,203,"#90718d"],[22,214,"#668b72"],[6,232,"#877086"]] as const){
    flask(g,x,y,frame+x,color,color==="#668b72"?glow:"#d2a3ae");
    box(g,wood,x-7,y+1,14,2);
  }
  for(const [x,y] of [[19,46],[7,119],[9,244]]) rivet(g,x,y);
  box(g,glow,4,113,2,2);
}

function reactor(g:Ctx,frame:number) {
  // Overhanging cast-metal machine. Keep its silhouette out of the marker field.
  poly(g,"#171421",[[421,0],[480,0],[480,140],[458,128],[450,98],[447,57],[447,37],[418,29]]);
  poly(g,"#57566e",[[425,0],[480,0],[480,96],[465,89],[453,56],[450,38],[424,28]]);
  poly(g,"#9290a4",[[430,0],[450,0],[459,14],[456,31],[447,38],[426,27],[423,13]]);
  poly(g,"#c9bdc4",[[430,1],[442,0],[451,7],[448,14],[433,18],[426,13]]);
  poly(g,"#3e3a51",[[455,23],[480,11],[480,81],[470,101],[455,89],[449,63]]);
  poly(g,"#a4a0b0",[[457,30],[479,23],[479,73],[471,91],[457,82],[451,62]]);
  poly(g,"#373c42",[[459,37],[477,31],[477,70],[470,84],[460,77],[454,60]]);
  poly(g,"#527648",[[455,55],[462,54],[466,57],[477,52],[477,70],[470,84],[460,77],[454,60]]);
  path(g,"#a2bd60",[457,46],[456,63],2);
  path(g,"#789750",[461,57],[474,54],1);
  for(let i=0;i<6;i++) {
    const t=(frame+i*7)%24;
    box(g,i%2?"#c3d285":"#88a85b",460+(i*7+Math.floor(t/3))%12,78-t,1+i%2,1+i%2);
  }
  poly(g,"#777285",[[449,94],[469,99],[480,96],[480,115],[463,120],[450,108]]);
  poly(g,"#ad9ba9",[[450,93],[468,98],[480,95],[480,101],[468,105],[450,100]]);
  for(const [x,y] of [[455,100],[473,101],[431,22]]) {
    box(g,"#29233a",x,y,3,3); box(g,"#cfc0c1",x,y,2,2);
  }
}

function rightScenery(g:Ctx,frame:number) {
  poly(g,ink,[[459,28],[480,19],[480,251],[453,251],[458,208],[454,168],[457,123],[451,94],[454,69]]);
  poly(g,shadow,[[462,30],[480,23],[480,246],[459,245],[464,208],[459,166],[463,124],[456,94],[459,68]]);
  tube(g,[[472,29],[468,48],[470,82],[465,105],[468,129],[465,165],[472,179],[472,239]],green,oldTeal,6);
  box(g,brass,464,67,10,3);box(g,brass,464,193,10,3);
  poly(g,ink,[[455,111],[477,108],[480,113],[480,154],[454,158]]);
  poly(g,"#68536b",[[457,113],[477,111],[480,115],[480,151],[456,156]]);
  dial(g,468,120,frame+12);
  box(g,"#354e54",459,131,18,11);
  for(let i=0;i<14;i++){
    const yr=136+Math.round(Math.sin((frame+i)*.7)*2);
    box(g,(frame+i)%6<2?glow:"#7eaa92",461+i,yr,1);
  }
  for(const [x,y] of [[459,115],[459,150],[472,148],[468,173]]) rivet(g,x,y);
  tube(g,[[466,213],[470,215],[470,228],[464,242]],"#7d5964","#a27879",3);
  flask(g,463,237,frame+9,"#a16c87","#d1a3ae");
  flask(g,477,232,frame+4,"#607e6d",glow);
  box(g,woodLight,453,239,27,2);
}

const lip: readonly Point[] = [[0,239],[39,244],[64,245],[72,257],[132,257],
  [143,247],[169,245],[205,247],[264,246],[315,247],[357,245],[368,247],
  [376,258],[431,258],[442,247],[480,242]];
function tableLevel(x:number) {
  for(let i=1;i<lip.length;i++){
    const [xa,y]=lip[i-1],[xb,Y]=lip[i];
    if(x<=xb) return Math.round(y+(Y-y)*(x-xa)/(xb-xa));
  }
  return 242;
}
function floor(g:Ctx,frame:number) {
  // Table top projected toward the lower edge. Two shallow dips reveal the painted zone tags.
  for(const [color,drop,bottom] of [[ink,0,270],[shadow,2,270],[wood,4,263]] as const) {
    const roof:Point[]=lip.map(([x,y])=>[x,y+drop]);
    poly(g,color,[...roof,[480,bottom],[0,bottom]]);
  }
  for(let i=1;i<lip.length;i++){
    const [x,y]=lip[i-1], [xx,yy]=lip[i];
    path(g,woodLight,[x,y+5],[xx,yy+5],1);
  }
  for(let i=0;i<12;i++){
    const x=17+i*41;
    const seam=tableLevel(x)+6;
    if(seam<263) path(g,shadow,[x,seam],[x+Math.round((x-240)*.055),264],1);
  }
  for(let i=0;i<60;i++){
    const x=(i*41)%480, y=tableLevel(x)+6+(i*19)%7;
    if(y<263) box(g,i%4?"#78525b":"#9d7166",x,y,2+i%8);
  }
  box(g,dark,0,264,480,6);
  path(g,"#bb8463",[0,263],[480,263]);
  // Large patches of lamplight, not a uniform bright rim.
  poly(g,"#926250",[[148,252],[169,247],[210,249],[246,248],[293,249],[338,248],[356,252],[365,263],[129,263]]);
  poly(g,"#b17f61",[[177,251],[228,250],[266,250],[309,251],[328,257],[303,261],[161,261]]);
  path(g,"#d7a47c",[182,251],[235,251]);
  path(g,"#986851",[164,259],[316,258]);
  path(g,ink,[0,267],[480,267]);
  for(let x=14;x<480;x+=41) rivet(g,x,265);
  box(g,ink,36,246,21,8);box(g,green,38,245,16,6);
  for(let i=0;i<6;i++) box(g,(frame+i)%9<2?glow:green,40+i*2,247,1,2);
  box(g,ink,442,247,35,6);box(g,"#727466",442,247,33);
}

function foreground(g:Ctx) {
  // Nearest objects stay almost black, with sparse bounce light on the edges.
  const silhouette="#17141f";
  poly(g,silhouette,[[0,183],[7,188],[7,202],[14,208],[13,227],[26,231],[26,251],[35,258],[61,261],[72,270],[0,270]]);
  poly(g,"#231b2b",[[2,192],[4,194],[4,216],[8,220],[9,238],[19,244],[20,258],[4,252]]);
  poly(g,silhouette,[[16,270],[18,247],[22,242],[29,246],[30,256],[39,253],[45,244],[51,244],[55,250],[51,263],[63,270]]);
  path(g,"#392831",[45,244],[51,244]);
  poly(g,silhouette,[[480,199],[474,202],[471,226],[463,230],[461,242],[449,250],[441,262],[418,267],[414,270],[480,270]]);
  poly(g,"#282132",[[480,214],[476,219],[474,239],[469,243],[469,253],[459,262],[480,265]]);
  path(g,"#40333d",[473,227],[467,236]);
}

/** Draw the stage scenery above the map; retains zero alpha at the playable map pins. */
export function renderLabSet(canvas:HTMLCanvasElement,timeSeconds:number) {
  const g=canvas.getContext("2d");
  if(!g) return;
  const frame=Math.floor(Math.max(0,Number.isFinite(timeSeconds)?timeSeconds:0)*8);
  g.save();
  g.setTransform(canvas.width/480,0,0,canvas.height/270,0,0);
  g.imageSmoothingEnabled=false;
  g.clearRect(0,0,480,270);
  ceiling(g,frame);
  leftScenery(g,frame);
  rightScenery(g,frame);
  reactor(g,frame);
  floor(g,frame);
  foreground(g);
  g.restore();
}
