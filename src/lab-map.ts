export type HabitatKey = "stagno" | "acqua" | "prato" | "suolo" | "montagna" | "grotta" | "notte" | "micro";

type Point = readonly [number, number];
type Zone = { center: Point; color: string; caption: string; tag: Point; size: Point };
const zones: Record<HabitatKey, Zone> = {
  acqua:    { center: [75, 181],  color: "#7ebece", caption: "ACQUA", tag: [73, 208], size: [27, 11] },
  stagno:   { center: [138, 132], color: "#93dbb8", caption: "STAGNO", tag: [138, 158], size: [28, 12] },
  prato:    { center: [228, 121], color: "#d0df86", caption: "PRATO", tag: [225, 146], size: [28, 15] },
  suolo:    { center: [194, 193], color: "#e5ad76", caption: "SUOLO", tag: [193, 221], size: [25, 12] },
  montagna: { center: [253, 66],  color: "#c5e0dc", caption: "MONTAGNA", tag: [251, 96], size: [29, 13] },
  grotta:   { center: [334, 116], color: "#d5b393", caption: "GROTTA", tag: [333, 143], size: [20, 12] },
  notte:    { center: [372, 168], color: "#c3b6ea", caption: "NOTTE", tag: [374, 191], size: [21, 12] },
  micro:    { center: [401, 225], color: "#9ae5df", caption: "MICRO", tag: [401, 248], size: [24, 10] },
};
const habitatKeys = Object.keys(zones) as HabitatKey[];

const mainland: Point[] = [
  [33,141], [38,111], [62,89], [109,81], [155,61], [198,54],
  [237,41], [286,45], [313,60], [348,76], [395,95], [429,117],
  [444,143], [425,175], [393,194], [353,203], [307,204], [275,214],
  [235,214], [196,225], [149,209], [107,207], [77,195], [46,178],
];
const grass: Point[] = [
  [44,134],[77,97],[114,88],[162,61],[213,61],[261,55],[309,64],
  [332,84],[374,95],[411,116],[405,145],[374,174],[320,196],
  [262,198],[218,205],[168,192],[121,192],[77,180],[57,156],
];
const glade: Point[] = [[151,102],[179,79],[228,85],[265,83],[304,113],[284,161],[253,169],[214,151],[180,158],[161,140]];
const night: Point[] = [[316,136],[338,122],[389,119],[426,132],[428,153],[406,174],[387,194],[354,192],[326,177]];
const soil: Point[] = [[146,164],[167,159],[196,166],[223,163],[251,178],[259,200],[234,204],[196,218],[161,203],[143,186]];
const coast: Point[] = [[38,143],[54,126],[78,133],[97,146],[105,174],[101,194],[77,189],[57,172],[43,165]];
const pond: Point[] = [[99,123],[108,111],[138,108],[162,116],[173,131],[161,144],[136,150],[115,143],[103,139]];
const micro: Point[] = [[361,229],[362,213],[378,200],[406,199],[433,210],[441,224],[428,237],[404,242],[377,239]];

function px(g: CanvasRenderingContext2D, color: string, x: number, y: number, w=1, h=1) {
  g.fillStyle=color;
  g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
}
function polygon(g: CanvasRenderingContext2D, p: readonly Point[], color: string, offset=0, step=1) {
  const ymin=Math.ceil(Math.min(...p.map(a=>a[1]))), ymax=Math.ceil(Math.max(...p.map(a=>a[1])));
  g.fillStyle=color;
  for(let y=ymin;y<ymax;y+=step) {
    const row:number[]=[];
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length];
      if((a[1]>y)!==(b[1]>y)) row.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
    }
    row.sort((a,b)=>a-b);
    for(let i=0;i+1<row.length;i+=2){
      const x=Math.ceil(row[i]), w=Math.floor(row[i+1])-x+1;
      if(w>0) g.fillRect(x,y+offset,w,Math.min(step,ymax-y));
    }
  }
}
function stroke(g: CanvasRenderingContext2D, a: Point, b: Point, ink: string, width=1, gap=0) {
  const count=Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])))||1;
  g.fillStyle=ink;
  for(let i=0;i<=count;i++) if(!gap || i%(gap+3)<3) {
    const r=i/count;
    g.fillRect(Math.round(a[0]+(b[0]-a[0])*r-width/2),Math.round(a[1]+(b[1]-a[1])*r-width/2),width,width);
  }
}
function trail(g: CanvasRenderingContext2D,p:readonly Point[],shade="#637052",light="#9d9870") {
  for(let i=1;i<p.length;i++) stroke(g,p[i-1],p[i],shade,5);
  for(let i=1;i<p.length;i++) stroke(g,p[i-1],p[i],light,2,4);
}
function span(g: CanvasRenderingContext2D, color: string, x:number,y:number,rx:number,ry:number) {
  for(let r=-ry;r<=ry;r++) {
    const w=Math.floor(rx*Math.sqrt(Math.max(0,1-(r/ry)**2)));
    px(g,color,x-w,y+r,w*2+1);
  }
}
function around(g: CanvasRenderingContext2D, color:string, [x,y]:Point, rx:number,ry:number,dots:number,phase=0) {
  for(let j=0;j<dots;j++) {
    const a=phase+j/dots*Math.PI*2;
    px(g,color,x+rx*Math.cos(a),y+ry*Math.sin(a),2,1);
  }
}
function pine(g: CanvasRenderingContext2D,x:number,y:number,h:number,pale=false) {
  const green=pale?"#668174":"#56784b", light=pale?"#9bab8b":"#82965f", shadow=pale?"#3b5f59":"#365642";
  px(g,"#76694e",x-1,y-4,2,5);
  polygon(g,[[x-h*.56,y-1],[x+h*.52,y-1],[x,y-h]],shadow);
  polygon(g,[[x-h*.52,y-3],[x+h*.38,y-4],[x,y-h]],green);
  px(g,light,x-1,y-h+4,2,4);
}
function rocks(g:CanvasRenderingContext2D,x:number,y:number,h:number,color:string) {
  polygon(g,[[x-h,y+2],[x+h,y],[x+h*.49,y-h*.51],[x-h*.34,y-h*.69]],color);
  px(g,"#ad9d7f",x-h*.43,y-h*.5,h*.68,2);
}
function ridge(g:CanvasRenderingContext2D,x:number,y:number,w:number,h:number) {
  polygon(g,[[x-w,y],[x+w,y],[x,y-h]],"#6d7974");
  polygon(g,[[x,y-h],[x+5,y-7],[x+w,y]],"#465e5c");
  polygon(g,[[x-w*.44,y-h*.55],[x,y-h],[x+w*.37,y-h*.64],[x+2,y-h*.62],[x-8,y-h*.51]],"#c0c6b0");
}

function terrain(g:CanvasRenderingContext2D,frame:number) {
  px(g,"#0e2429",0,0,480,270);
  for(let y=18;y<=253;y+=19) for(let x=14;x<471;x+=19)
    px(g,(x+y)%3?"#193036":"#274048",x,y);
  for(let i=0;i<32;i++) {
    const x=14+(i*137)%443, y=29+(i*73)%220;
    const wave=((frame+i*3)%23<7 ? 2 : 0);
    px(g,i%4?"#213b3f":"#344d4a",x+wave,y,4+i%8);
  }
  polygon(g,mainland,"#091d21",16,2);
  polygon(g,mainland,"#263b3b",11,2);
  polygon(g,mainland,"#425653",7,2);
  polygon(g,mainland,"#89977a",2,2);
  polygon(g,mainland,"#658166",0,2);
  polygon(g,grass,"#73905e",0,2);
  polygon(g,glade,"#879b61",0,2);
  polygon(g,night,"#4d6265",0,2);
  polygon(g,soil,"#6b594b",1,2);
  polygon(g,soil,"#8e7357",0,2);
  polygon(g,coast,"#446967",0,2);
  polygon(g,pond,"#a2a27a",2,2);
  polygon(g,pond,"#4c8075",0,2);
  polygon(g,[[106,122],[118,116],[143,115],[164,120],[167,130],[154,140],[135,143],[115,136]],"#689a86",0,2);
  trail(g,[[103,149],[120,158],[148,160],[164,151],[186,140],[211,129],[235,126],[260,124],[290,121],[312,122]]);
  trail(g,[[184,140],[190,155],[205,168],[202,181],[193,191]],"#887855","#baa776");
  trail(g,[[242,127],[255,111],[255,96],[249,86]],"#697c65","#a1aa87");
  trail(g,[[311,121],[327,127],[343,140],[352,152],[368,164]],"#566764","#819281");
  for(let i=0;i<39;i++) {
    const x=157+(i*67)%133,y=95+(i*49)%63;
    if((x-228)**2/3400+(y-120)**2/1100>1 || Math.abs(y-(138-(x-190)*.17))<4) continue;
    const h=2+(((i+frame)>>2)%4);
    px(g,i%5?"#6a844e":"#d4c38b",x,y-h,1,h);
    if(i%3===0) px(g,"#a2a86b",x+2,y-h+1,2,1);
  }
  for(let i=0;i<21;i++) {
    const x=161+(i*41)%73,y=169+(i*19)%28;
    if(y>207-Math.abs(x-196)*.42) continue;
    px(g,i%2?"#a68a62":"#6c5345",x,y,3+i%3);
  }
  for(let i=0;i<8;i++){
    const x=53+(i*13)%44,y=151+(i*29)%40;
    const drift=(frame+i*3)%12;
    px(g,i%2?"#77a4a0":"#5f8c88",x+drift*.5,y,5+i%3);
  }
  for(let i=0;i<10;i++){
    const x=111+(i*13)%53,y=119+(i*11)%23;
    const r=(frame+i*3)%16;
    px(g,i%2?"#94b49a":"#7aa291",x+r*.5,y,3+r*.38);
  }
  for(const [x,y,h] of [[85,112,7],[100,103,10],[112,96,7],[133,93,13],[148,87,9],[158,79,11],[307,88,10],[322,80,7],[394,125,7],[414,143,6],[359,153,9]]) {
    pine(g,x,y,h,x>296);
  }
  ridge(g,213,78,27,26);
  ridge(g,290,82,27,32);
  ridge(g,248,81,36,39);
  ridge(g,268,87,27,28);
  rocks(g,301,117,13,"#687467");
  rocks(g,348,131,17,"#656e65");
  polygon(g,[[309,128],[316,114],[329,107],[344,108],[358,120],[363,130]],"#a3a087");
  polygon(g,[[313,130],[320,117],[330,112],[342,114],[353,122],[355,130]],"#283e3e");
  px(g,"#243237",320,125,29,6);
  for(const [x,y] of [[357,160],[391,145],[400,160],[376,176],[354,179],[411,150],[385,156]]) {
    const blink=(frame+x+y)%9;
    if(blink<7) px(g,blink<4?"#d8c99a":"#909f94",x+((frame>>2)%3),y,1+(blink<4?1:0));
  }
  for(const [x,y,h] of [[61,178,4],[84,198,5],[120,198,6],[226,201,4],[276,199,7]]) rocks(g,x,y,h,"#667e69");
  for(const [x,y] of [[107,134],[119,147],[156,141],[162,121]]) {
    px(g,"#85965e",x,y,7,3);px(g,"#afbb81",x+1,y,4,1);
  }

  trail(g,[[328,190],[341,204],[352,209],[366,218]],"#3e6260","#81b19f");
  polygon(g,micro,"#162f35",0,2);
  polygon(g,[[365,226],[375,213],[401,205],[426,213],[435,224],[424,234],[402,237],[376,232]],"#315f64",0,2);
  for(let i=0;i<10;i++){
    const x=375+(i*23+frame)%54,y=216+(i*17)%16;
    px(g,i%4?"#73a599":"#c0d7b2",x,y,2+i%4,1+i%3);
    if(i%3===0) px(g,"#91bda3",x+3,y+1,2,1);
  }
  around(g,"#729fa1",[402,222],31,16,30);

  for(const [x,y] of [[13,13],[466,13],[13,256],[466,256]]) {
    px(g,"#4a6866",x-2,y,5);px(g,"#4a6866",x,y-2,1,5);px(g,"#a7b490",x,y,1);
  }
}

function place(key:HabitatKey, rank:number):Point {
  const {center:[x,y],size:[w,h]}=zones[key];
  if(!rank) return [x,y];
  const a=rank*2.39996323;
  const r=Math.min(1,Math.sqrt(rank)/3.3);
  return [Math.round(x+Math.cos(a)*w*r),Math.round(y+Math.sin(a)*h*r)];
}
function titles(g:CanvasRenderingContext2D,active:HabitatKey) {
  g.font="bold 8px monospace";
  g.textAlign="center";
  g.textBaseline="middle";
  for(const key of habitatKeys) {
    const {caption, tag:[x,y], color}=zones[key], selected=key===active;
    const w=caption.length*5+10;
    px(g,selected?"#36514b":"#213a38",x-w/2,y-5,w,11);
    if(selected) px(g,color,x-w/2,y+5,w,1);
    g.fillStyle=selected?"#eef3d8":"#b9cbaf";
    g.fillText(caption,x,y);
  }
}

/** Draw the native 480×270 diorama. Time is in seconds; entryIndex indexes the provided roster. */
export function renderLabMap(canvas: HTMLCanvasElement, habitat: HabitatKey, time: number,
  entryIndex?:number, habitats?:readonly HabitatKey[]) {
  const g=canvas.getContext("2d");
  if(!g) return;
  const frame=Math.floor(Math.max(0,Number.isFinite(time)?time:0)*8);
  const zone=zones[habitat];
  g.save();
  g.setTransform(canvas.width/480,0,0,canvas.height/270,0,0);
  g.imageSmoothingEnabled=false;
  terrain(g,frame);
  around(g,zone.color,zone.center,zone.size[0]+9+frame%3,zone.size[1]+7+frame%3,42,.02);
  const counts:Partial<Record<HabitatKey,number>>={};
  let active=zone.center;
  habitats?.forEach((key,i)=>{
    const rank=counts[key]??0;
    counts[key]=rank+1;
    const [x,y]=place(key,rank);
    if(habitat===key && i===entryIndex) active=[x,y];
    px(g,"#263d3c",x-1,y-1,4,4);
    px(g,zones[key].color,x,y,2,2);
  });
  const [x,y]=active;
  around(g,"#efebae",active,6+frame%2,5+frame%2,16);
  px(g,"#263835",x-2,y-2,5,5);
  px(g,"#f4e69e",x-1,y-1,3,3);
  px(g,"#fff4cd",x,y);
  titles(g,habitat);
  g.restore();
}
