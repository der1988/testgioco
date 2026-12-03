export type HabitatKey = "stagno" | "acqua" | "prato" | "suolo" | "montagna" | "grotta" | "notte" | "micro";

type Point = readonly [number, number];
type Zone = { center: Point; color: string; caption: string; tag: Point; size: Point; sites: readonly Point[] };
const zones: Record<HabitatKey, Zone> = {
  acqua: {
    center:[85,194], size:[62,42], color:"#7ebece", caption:"ACQUA", tag:[102,250],
    sites:[[72,180],[105,174],[39,181],[86,207],[117,202],[51,213],[137,227],[104,226],[72,234],[34,237]],
  },
  stagno: {
    center:[105,117], size:[66,44], color:"#93dbb8", caption:"STAGNO", tag:[96,67],
    sites:[[98,116],[69,107],[132,102],[124,130],[89,89],[156,119],[72,143],[121,150],[41,127],[151,146]],
  },
  prato: {
    center:[221,131], size:[62,35], color:"#d0df86", caption:"PRATO", tag:[245,101],
    sites:[[224,128],[190,127],[254,132],[287,127],[205,152],[244,154],[277,152],[182,102]],
  },
  suolo: {
    center:[225,202], size:[60,32], color:"#e5ad76", caption:"SUOLO", tag:[226,237],
    sites:[[218,193],[184,182],[255,188],[177,213],[217,217],[255,217],[290,204],[280,177]],
  },
  montagna: {
    center:[230,62], size:[59,26], color:"#c5e0dc", caption:"MONTAGNA", tag:[219,41],
    sites:[[234,58],[280,69],[186,64],[321,69],[216,81],[265,82]],
  },
  grotta: {
    center:[358,111], size:[39,25], color:"#d5b393", caption:"GROTTA", tag:[365,78],
    sites:[[349,105],[394,119],[331,129],[420,107],[356,135],[391,96]],
  },
  notte: {
    center:[393,165], size:[48,26], color:"#c3b6ea", caption:"NOTTE", tag:[386,198],
    sites:[[393,155],[366,163],[429,158],[415,181],[353,186],[441,181]],
  },
  micro: {
    center:[403,225], size:[53,20], color:"#9ae5df", caption:"MICRO", tag:[404,251],
    sites:[[393,223],[364,222],[426,219],[419,238],[384,239],[442,235]],
  },
};
const habitatKeys = Object.keys(zones) as HabitatKey[];

const mainland: Point[] = [
  [-15,139], [-1,118], [18,100], [56,94], [81,75], [114,60], [152,66],
  [185,40],[225,33],[263,39],[297,54],[334,53],[362,63],[401,83],
  [443,94],[474,113],[490,144],[495,175],[471,199],[444,208],[427,229],
  [389,239],[345,234],[300,245],[253,249],[223,261],[173,254],
  [121,260],[74,246],[46,234],[22,213],[-10,195],
];
const grass: Point[] = [
  [15,123],[50,104],[69,89],[108,76],[154,77],[188,51],[222,47],[262,49],
  [300,65],[334,63],[379,77],[426,105],[454,124],[468,149],[460,176],
  [439,192],[405,206],[345,209],[288,229],[247,239],[216,240],[183,228],
  [151,232],[117,222],[76,204],[54,185],[37,159],
];
const glade: Point[] = [[151,109],[178,85],[216,87],[257,92],[281,88],[316,102],[319,130],[302,159],[276,171],[236,175],[198,165],[176,156],[164,138]];
const night: Point[] = [[323,138],[353,128],[409,130],[443,134],[471,149],[466,176],[451,194],[423,201],[381,200],[351,188],[326,165]];
const soil: Point[] = [[148,176],[169,161],[197,161],[222,171],[253,166],[280,172],[310,190],[309,209],[293,225],[252,234],[206,242],[169,231],[150,213]];
const coast: Point[] = [[-12,150],[22,130],[47,143],[58,153],[92,155],[119,168],[146,186],[156,212],[150,238],[123,251],[87,246],[66,237],[31,222],[6,198],[-12,186]];
const pond: Point[] = [[28,117],[46,94],[80,82],[118,83],[145,90],[165,104],[173,125],[158,141],[128,157],[88,155],[54,147],[32,135]];
const micro: Point[] = [[332,232],[334,214],[359,205],[394,207],[433,201],[458,211],[466,230],[450,245],[403,252],[364,249]];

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
  // The scene bleeds to the edges: shallow water below, layered distant ridges above.
  const horizon: Point[] = [[0,60],[0,38],[31,31],[59,18],[89,27],[113,10],[153,32],
    [180,23],[207,35],[241,29],[264,22],[282,12],[318,27],[347,16],[381,28],
    [404,15],[438,34],[459,25],[480,33],[480,91],[0,91]];
  polygon(g,horizon,"#314e50",0,2);
  polygon(g,[[0,59],[35,50],[73,45],[117,50],[154,34],[199,45],[247,41],[291,34],[340,45],
    [376,41],[419,48],[451,42],[480,57],[480,106],[0,106]],"#3f5b59",0,2);
  for(let i=0;i<42;i++) {
    const x=(i*137)%480, y=12+(i*73)%256;
    const wave=((frame+i*3)%23<7 ? 2 : 0);
    px(g,y<65?"#3a5656":i%4?"#213b3f":"#344d4a",x+wave,y,4+i%8);
  }
  for(const [x,y,w] of [[43,24,16],[137,17,14],[316,21,24],[413,19,17]] as const) {
    const slip=frame%36;
    px(g,"#375457",x+slip/3,y,w,1);
    px(g,"#416062",x-5+slip/3,y+1,w+11,1);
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
  polygon(g,[[38,115],[54,99],[81,90],[108,89],[139,98],[153,108],[159,126],[140,141],[116,147],[86,144],[62,137],[44,132]],"#689a86",0,2);
  polygon(g,[[36,182],[58,171],[83,175],[106,168],[126,188],[129,221],[112,238],[82,233],[47,213]],"#507a73",0,2);
  trail(g,[[112,158],[148,159],[164,151],[186,140],[211,129],[235,126],[260,124],[290,121],[328,121],[351,122]]);
  trail(g,[[183,140],[195,161],[213,177],[204,208],[190,229]],"#887855","#baa776");
  trail(g,[[245,129],[254,112],[249,101],[239,82]],"#697c65","#a1aa87");
  trail(g,[[333,123],[346,144],[360,158],[379,170],[404,173]],"#566764","#819281");
  trail(g,[[81,175],[87,162],[112,158]],"#5b7a63","#a7a779");
  for(let i=0;i<75;i++) {
    const x=163+(i*67)%153,y=103+(i*49)%64;
    if((x-228)**2/5100+(y-129)**2/1350>1 || Math.abs(y-(138-(x-190)*.17))<4) continue;
    const h=2+(((i+frame)>>2)%4);
    px(g,i%5?"#6a844e":"#d4c38b",x,y-h,1,h);
    if(i%3===0) px(g,"#a2a86b",x+2,y-h+1,2,1);
  }
  for(let i=0;i<39;i++) {
    const x=160+(i*41)%133,y=174+(i*19)%55;
    if(y>237-Math.abs(x-225)*.35) continue;
    px(g,i%2?"#a68a62":"#6c5345",x,y,3+i%3);
  }
  for(let i=0;i<24;i++){
    const x=21+(i*37)%117,y=162+(i*29)%74;
    if((x-83)**2/4200+(y-192)**2/2100>1) continue;
    const drift=(frame+i*3)%12;
    px(g,i%2?"#77a4a0":"#5f8c88",x+drift*.5,y,5+i%3);
  }
  for(let i=0;i<22;i++){
    const x=44+(i*17)%112,y=94+(i*13)%50;
    if((x-101)**2/3100+(y-117)**2/810>1) continue;
    const r=(frame+i*3)%16;
    px(g,i%2?"#94b49a":"#7aa291",x+r*.5,y,3+r*.38);
  }
  for(const [x,y,h] of [[12,108,14],[29,106,11],[46,89,13],[65,83,10],[94,78,11],[118,74,14],[141,80,10],[161,81,12],[307,96,9],[327,78,14],[350,75,10],[420,110,15],[441,120,18],[460,138,12],[472,154,16],[443,164,9],[358,157,8],[327,196,11],[309,222,10]]) {
    pine(g,x,y,h,x>296);
  }
  ridge(g,185,88,43,42);
  ridge(g,285,96,45,46);
  ridge(g,233,85,54,60);
  ridge(g,258,98,35,34);
  rocks(g,308,113,15,"#687467");
  rocks(g,413,126,21,"#656e65");
  polygon(g,[[315,132],[328,111],[346,94],[371,91],[392,107],[407,132]],"#a3a087");
  polygon(g,[[322,132],[332,117],[350,102],[368,100],[386,112],[399,133]],"#283e3e");
  px(g,"#243237",329,125,65,10);
  rocks(g,318,139,8,"#667e69");
  for(const [x,y] of [[357,160],[391,145],[400,160],[376,176],[354,179],[411,150],[385,156]]) {
    const blink=(frame+x+y)%9;
    if(blink<7) px(g,blink<4?"#d8c99a":"#909f94",x+((frame>>2)%3),y,1+(blink<4?1:0));
  }
  for(const [x,y,h] of [[23,157,5],[31,197,6],[62,218,5],[134,237,7],[153,200,7],[175,248,5],[208,204,7],[276,205,7],[304,237,9],[463,188,10]]) rocks(g,x,y,h,"#667e69");
  for(const [x,y] of [[50,116],[69,131],[78,101],[96,141],[106,103],[124,142],[147,127]]) {
    px(g,"#85965e",x,y,7,3);px(g,"#afbb81",x+1,y,4,1);
  }

  trail(g,[[303,189],[317,196],[327,207],[352,219]],"#3e6260","#81b19f");
  polygon(g,micro,"#162f35",0,2);
  polygon(g,[[337,230],[344,217],[368,213],[394,214],[431,207],[451,218],[457,231],[441,241],[405,245],[364,244]],"#315f64",0,2);
  for(let i=0;i<24;i++){
    const x=344+(i*23+frame)%108,y=216+(i*17)%25;
    if((x-400)**2/3200+(y-228)**2/139>1) continue;
    px(g,i%4?"#73a599":"#c0d7b2",x,y,2+i%4,1+i%3);
    if(i%3===0) px(g,"#91bda3",x+3,y+1,2,1);
  }
  around(g,"#729fa1",[399,227],57,21,54);
  for(const [x,y,h] of [[96,246,7],[148,244,10],[183,251,8],[236,257,8],[322,245,8],[461,250,10]]) {
    pine(g,x,y,h,true);
  }

  for(const [x,y] of [[13,13],[466,13],[13,256],[466,256]]) {
    px(g,"#4a6866",x-2,y,5);px(g,"#4a6866",x,y-2,1,5);px(g,"#a7b490",x,y,1);
  }
}

/** Roster-ordered native pixel centers; the DOM can scale x/480 and y/270 to percentages. */
export function labMapPoints(habitats: readonly HabitatKey[]): ReadonlyArray<{x:number;y:number}> {
  const count:Partial<Record<HabitatKey,number>>={};
  const used = new Set(habitats.flatMap(key=>zones[key].sites.map(([x,y])=>x+":"+y)));
  return habitats.map(key=>{
    const rank=count[key]??0;
    count[key]=rank+1;
    const {sites,center:[cx,cy]}=zones[key];
    let point=sites[rank];
    // Unused grid cells keep expansions collision-free, near their own region if possible.
    if(!point) {
      let best=Infinity;
      for(let y=53;y<246;y+=16) for(let x=28;x<=452;x+=16) {
        const d=(x-cx)**2+(y-cy)**2;
        if(!used.has(x+":"+y) && d<best) {point=[x,y];best=d;}
      }
      if(!point) throw new RangeError("Natura map is full");
      used.add(point[0]+":"+point[1]);
    }
    return {x:point[0],y:point[1]};
  });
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
  entryIndex?:number, habitats?:readonly HabitatKey[], options?:{markers?:boolean}) {
  const g=canvas.getContext("2d");
  if(!g) return;
  const frame=Math.floor(Math.max(0,Number.isFinite(time)?time:0)*8);
  const zone=zones[habitat];
  g.save();
  g.setTransform(canvas.width/480,0,0,canvas.height/270,0,0);
  g.imageSmoothingEnabled=false;
  terrain(g,frame);
  around(g,zone.color,zone.center,zone.size[0]+9+frame%3,zone.size[1]+7+frame%3,42,.02);
  if(options?.markers !== false) {
    let active=zone.center;
    if(habitats) labMapPoints(habitats).forEach(({x,y},i)=>{
      if(habitat===habitats[i] && i===entryIndex) active=[x,y];
      px(g,"#263d3c",x-1,y-1,4,4);
      px(g,zones[habitats[i]].color,x,y,2,2);
    });
    const [x,y]=active;
    around(g,"#efebae",active,6+frame%2,5+frame%2,16);
    px(g,"#263835",x-2,y-2,5,5);
    px(g,"#f4e69e",x-1,y-1,3,3);
    px(g,"#fff4cd",x,y);
  }
  titles(g,habitat);
  g.restore();
}
