export type HabitatKey = "stagno" | "acqua" | "prato" | "suolo" | "montagna" | "grotta" | "notte" | "micro";

type Point = readonly [number, number];
type Zone = { center: Point; color: string; caption: string; tag: Point; size: Point; sites: readonly Point[] };
type Region = "acqua" | "stagno" | "terra" | "notte" | "micro";
const regionOf = (key:HabitatKey):Region => ({
  prato:"terra",suolo:"terra",montagna:"terra",grotta:"terra",
  acqua:"acqua",stagno:"stagno",notte:"notte",micro:"micro",
})[key] as Region;
const zones: Record<Region, Zone> = {
  acqua:{
    center:[85,200],size:[54,37],color:"#8abdc0",caption:"ACQUA",tag:[102,250],
    sites:[[60,181],[104,187],[68,216],[113,226],[34,204],[139,204],[38,229],[137,228]],
  },
  stagno:{
    center:[100,117],size:[65,39],color:"#a0d4a9",caption:"STAGNO",tag:[96,67],
    sites:[[93,113],[58,117],[127,104],[128,139],[93,85],[160,116],[83,148],[58,88],[155,146]],
  },
  terra:{
    center:[229,148],size:[86,76],color:"#dbbd80",caption:"TERRA",tag:[230,57],
    sites:[[208,95],[249,81],[277,112],[190,135],[232,136],[270,161],[191,184],[237,190],
      [278,203],[202,221],[248,225],[345,107],[377,113],[193,72],[279,82],[307,111],
      [170,207],[222,111],[164,164],[266,136],[310,213],[343,218],[176,94],[224,216]],
  },
  notte:{
    center:[397,161],size:[43,36],color:"#c1a8ca",caption:"NOTTE",tag:[398,202],
    sites:[[384,142],[420,161],[384,185],[431,128],[414,192],[367,167]],
  },
  micro:{
    center:[398,224],size:[50,21],color:"#a3d8d0",caption:"MICRO",tag:[404,251],
    sites:[[409,225],[374,225],[433,225],[393,233],[356,224],[434,236]],
  },
};
const mapRegions=Object.keys(zones) as Region[];

const shelf: Point[] = [
  [15,139],[26,111],[52,91],[89,76],[115,68],[147,73],[179,55],[220,46],
  [253,51],[282,60],[316,50],[346,55],[376,65],[416,86],[448,112],
  [465,140],[466,170],[451,191],[427,215],[398,228],[360,227],[322,235],
  [294,234],[259,239],[226,235],[185,241],[156,234],[118,241],[78,228],
  [45,220],[22,200],[11,172],
];
const dry: Point[] = [
  [131,121],[154,95],[178,79],[201,59],[229,50],[255,55],[281,63],[314,54],
  [343,59],[373,74],[400,98],[413,125],[380,152],[355,166],[349,195],
  [326,218],[296,226],[257,231],[227,227],[191,231],[160,219],[142,200],
  [137,179],[148,160],[163,143],
];
const pond: Point[] = [[34,119],[46,100],[67,90],[85,79],[115,81],[138,87],[159,102],[171,117],[156,138],[132,152],[108,158],[80,152],[55,147],[35,134]];
const coast: Point[] = [[23,158],[42,151],[67,159],[89,163],[112,155],[132,163],[145,181],[152,201],[142,221],[118,235],[88,232],[61,223],[41,216],[24,195],[18,177]];
const night: Point[] = [[339,143],[363,133],[394,123],[428,128],[445,142],[448,163],[432,185],[413,196],[388,201],[360,188],[345,171]];
const skirt: Point[] = [[138,172],[161,165],[182,166],[193,170],[226,171],[250,184],[278,188],[307,201],[323,217],[290,225],[250,224],[226,229],[183,225],[155,217],[144,198]];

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

function inShape(x:number,y:number,p:readonly Point[]){
  let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[c,d]=p[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}
function flecks(g:CanvasRenderingContext2D,shape:readonly Point[],box:readonly [number,number,number,number],palette:string[],n:number,k=0){
  const [a,b,w,h]=box;
  for(let i=0;i<n;i++){
    const x=a+(i*137+i*i*41+83+k*21)%w,y=b+(i*53+i*i*11+k*91)%h;
    if(inShape(x,y,shape))px(g,palette[i%palette.length],x,y,1+i%3);
  }
}
function shoreline(g:CanvasRenderingContext2D,p:readonly Point[],a:string,b:string,c:string){
  polygon(g,p,a,3);polygon(g,p,b,1);polygon(g,p,c);
}
function water(g:CanvasRenderingContext2D,p:readonly Point[],bounds:readonly [number,number,number,number],frame:number,sea=false){
  const [a,b,w,h]=bounds;
  for(let i=0;i<(sea?62:42);i++){
    const x=a+(i*73+13+i*i*11)%w,y=b+(i*31+i*i*7)%h;
    if(!inShape(x,y,p))continue;
    const sway=(frame+i*7)%23;
    const c=sea?(i%4?"#598883":"#729a8d"):(i%4?"#70a18e":"#9cbc9e");
    if(inShape(x+sway*.22+4,y,p))px(g,c,x+sway*.22,y,i%5+2);
    if(i%8===0)px(g,sea?"#476d73":"#4f8279",x-1,y+2,3);
  }
}
function reeds(g:CanvasRenderingContext2D,x:number,y:number,h:number,frame:number){
  const a=frame/9+x*.24;
  span(g,"#426d5b",x,y,5,2);
  for(let j=0;j<5;j++){
    const sway=Math.sin(a+j*.7)*1.3, X=x+j-2+sway+(j-2)*.7;
    stroke(g,[x+j-2,y],[X,y-h+j%3],"#6e905f");
    px(g,j%2?"#a5ac6d":"#b9b781",X,y-h+j%3);
  }
}
function ledge(g:CanvasRenderingContext2D,p:readonly Point[],rim:string,edge:string,top:string,depth=7){
  polygon(g,p,"#4c4845",depth+3);
  polygon(g,p,edge,depth);
  polygon(g,p,rim,2);
  polygon(g,p,top);
}
function terrace(g:CanvasRenderingContext2D,frame:number){
  // The cut edge is exposed: backing board, oak frame, layers of loam,
  // then the top layer. All terrestrial examples share the same ground.
  polygon(g,shelf,"#131e25",19,2);
  polygon(g,shelf,"#2b3637",16);
  polygon(g,shelf,"#4b4d43",13);
  polygon(g,shelf,"#725d4b",10);
  polygon(g,shelf,"#907252",7);
  polygon(g,shelf,"#aa8d60",3);
  polygon(g,shelf,"#6b815f");
  for(let y=163;y<253;y++)for(let x=28+(y*17)%7;x<451;x+=4){
    if(inShape(x,y,shelf)||!inShape(x,y-9,shelf))continue;
    const v=(x*17+y*23)%37;
    if(v<11)px(g,v<4?"#ba9b69":"#695c4e",x,y,1+v%3);
    if(v===18)px(g,"#5b5149",x,y,3,1);
  }
  for(const [x,y,w] of [[66,232,13],[148,242,14],[243,245,17],[364,235,14],[428,219,8]]){
    px(g,"#454b47",x,y,w,3);px(g,"#ac9170",x+1,y,w-2,1);
    px(g,"#d1b894",x+2,y+2);px(g,"#b09a78",x+w-3,y+2);
  }
  polygon(g,dry,"#7f9261",2);polygon(g,dry,"#8a9b69");
  polygon(g,[[162,129],[176,106],[199,92],[233,91],[262,101],[284,93],[301,104],
    [317,127],[313,147],[285,165],[257,162],[234,169],[208,157],[184,161],[165,148]],"#98a374");
  polygon(g,skirt,"#927c59",2);polygon(g,skirt,"#a18c63");
  flecks(g,dry,[143,62,264,165],["#a5aa7a","#758a61","#89996a","#b5aa7b"],380);
  flecks(g,skirt,[140,163,190,67],["#a99771","#8e7658","#b8a47a","#6d654f"],145,2);
  shoreline(g,coast,"#61786d","#91a183","#4c7676");
  polygon(g,[[26,167],[53,161],[75,172],[100,164],[123,168],[139,189],[135,214],[111,230],[79,225],[52,212],[32,194]],"#456c70");
  shoreline(g,pond,"#697e62","#a2af80","#54887c");
  polygon(g,[[42,119],[54,104],[73,94],[89,87],[122,91],[139,98],[154,111],[155,126],[140,137],
    [116,147],[85,147],[62,137],[48,131]],"#689a87");
  water(g,pond,[36,81,128,73],frame);
  water(g,coast,[23,156,122,77],frame,true);
  for(const [x,y,h] of [[42,106,5],[65,148,5],[77,88,7],[106,153,6],[129,91,5],[151,141,7],[31,191,6],[86,232,5],[127,207,6]])
    reeds(g,x,y,h,frame);
  for(const [x,y] of [[52,120],[69,133],[111,94],[136,123],[120,146],[97,140],[141,111]]){
    span(g,"#507d63",x,y,4,2);px(g,"#91aa6e",x-2,y-1,4,1);
    if(x%3===0)px(g,"#c6ba81",x+1,y-2);
  }
  trail(g,[[109,160],[137,159],[156,149],[173,131],[192,121],[214,123],[239,115],[263,103],
    [288,103],[313,110],[337,114],[369,118]],"#788361","#c0ad7b");
  trail(g,[[177,131],[182,156],[205,174],[224,170],[246,176],[260,192],[286,194],[315,183]],"#807658","#baa779");
  trail(g,[[247,116],[252,95],[243,86],[233,80],[220,84]],"#798263","#b5b184");
  trail(g,[[339,118],[349,144],[370,157],[400,163]],"#526863","#9ba17c");
  for(const [x,y,w,h] of [[134,158,13,5],[142,154,12,5],[149,151,12,5]]){
    px(g,"#77644f",x,y,w,h);px(g,"#c5ad7f",x,y,w,1);
    for(let i=2;i<w;i+=3)px(g,"#a68662",x+i,y+1,1,h-1);
  }

  // Elevated slate terraces rise out of the land, with a stair and a grotto
  // cut into the same rock instead of floating as another marked territory.
  ledge(g,[[150,91],[157,74],[182,68],[197,62],[215,65],[236,72],[243,88],[226,103],[188,107],[168,98]],
    "#b6b495","#797e6e","#a0a58a",5);
  ledge(g,[[185,79],[197,65],[214,61],[228,67],[233,80],[217,86],[200,87]],
    "#b9b89d","#798474","#aeb092",3);
  ledge(g,[[311,105],[326,91],[343,90],[365,86],[386,94],[400,111],[399,124],[384,134],[345,135],[327,123]],
    "#b9ae8b","#706c5c","#969583",7);
  ledge(g,[[327,113],[336,96],[352,91],[372,93],[388,103],[392,118],[371,125],[346,124]],
    "#c1b695","#6e7063","#9b9c84",4);
  polygon(g,[[340,125],[343,113],[351,105],[363,103],[374,106],[382,113],[385,125],[370,132],[353,129]],
    "#465751");
  polygon(g,[[345,125],[349,114],[355,110],[366,110],[374,115],[379,124],[366,129],[354,128]],"#253c3c");
  px(g,"#1f3335",351,123,24,4);
  px(g,"#a59a7d",348,129,24,1);
  rocks(g,327,133,7,"#777c68");rocks(g,394,124,8,"#757b6b");
  for(const [x,y,w,h] of [[172,81,20,19],[192,80,22,25],[207,74,20,22],[316,84,20,19],
    [351,93,26,26],[381,98,20,20]])ridge(g,x,y,w,h);
  for(const [x,y,h] of [[35,111,12],[50,93,13],[67,89,10],[109,79,10],[129,84,12],[149,92,12],
    [170,113,12],[279,100,10],[293,119,14],[315,126,9],[335,150,10],[348,146,11],
    [156,199,9],[179,213,11],[204,232,9],[254,228,9],[310,215,10],[349,196,10],
    [438,122,10],[449,141,13],[450,177,10],[424,197,11],[344,223,12]])pine(g,x,y,h,x>330);
  for(let i=0;i<64;i++){
    const x=159+(i*67+i*i*9)%177,y=103+(i*39+i*i*3)%98;
    if(!inShape(x,y,dry)||inShape(x,y,skirt)||Math.abs(y-(144-(x-163)*.18))<4)continue;
    const h=2+((i+(frame>>2))%4);
    px(g,i%6?"#75894e":"#d4b98b",x,y-h,1,h);
    if(i%4===0)px(g,"#b7b17b",x+2,y-h+1,2);
  }
  for(const [x,y,h] of [[29,208,6],[72,225,5],[143,226,6],[170,181,5],[193,211,4],[252,201,4],[282,212,7],[309,207,5]])rocks(g,x,y,h,"#7a806a");

  polygon(g,night,"#5b6d69",2);polygon(g,night,"#53646a");
  polygon(g,[[352,147],[375,136],[404,132],[429,138],[436,151],[429,171],[412,184],[388,191],[362,178]],"#5f6e70");
  flecks(g,night,[345,128,107,65],["#637677","#6b787a","#798783","#4a626b"],90,13);
  for(const [x,y,h] of [[351,149,10],[368,143,12],[421,148,12],[436,161,13],[422,181,9],[365,184,9]])pine(g,x,y,h,true);
  for(let i=0;i<21;i++){
    const x=351+(i*37)%95,y=139+(i*23)%49;
    if(!inShape(x,y,night)||(frame+i*3)%11>5)continue;
    px(g,i%4?"#b8b48c":"#e7d6a5",x+Math.sin((frame+i)*.3),y,1+(i%6===0?1:0));
  }
  // An inset circular specimen vessel anchors the playable micro basin.
  span(g,"#34464b",401,226,51,17);
  span(g,"#637c72",400,224,47,18);
  span(g,"#86a495",400,221,46,16);
  span(g,"#658c88",400,222,43,14);
  span(g,"#436e73",400,223,40,12);
  for(let i=0;i<46;i++){
    const x=362+(i*23+frame)%78,y=213+(i*17)%22;
    if((x-401)**2/1480+(y-223)**2/119>1)continue;
    const s=i%5===0?"#c0d8b2":"#7cac9c";
    px(g,s,x,y,1+i%3);
    if(i%7===0)px(g,"#9fbea4",x-2,y+1);
  }
  for(const [x,y] of [[358,219],[368,211],[431,212],[442,220]])px(g,"#b9c6a9",x,y,2,1);
}
function terrain(g:CanvasRenderingContext2D,frame:number) {
  px(g,"#0e2429",0,0,480,270);
  // A low-key workshop backing lets the material thickness read as a physical
  // set, not just colored shapes painted on the laboratory wall.
  for(let y=38;y<270;y+=5)px(g,y%3===0?"#1b3337":"#173137",0,y,480,5);
  polygon(g,[[0,62],[25,51],[53,44],[83,50],[120,38],[153,49],[185,39],[232,51],
    [268,40],[300,50],[335,35],[369,40],[407,32],[449,43],[480,33],[480,116],[0,116]],"#2f4b4d",0,2);
  polygon(g,[[0,82],[37,62],[79,67],[115,55],[158,62],[191,55],[227,59],[264,67],
    [304,56],[349,60],[379,51],[417,59],[453,56],[480,69],[480,129],[0,129]],"#3a5653",0,2);
  for(let j=0;j<130;j++){
    const x=(j*137+j*j*67)%480,y=36+(j*73+j*j*11)%231;
    px(g,y<80?"#42605b":j%3?"#284448":"#335054",x+(frame+j*3)%7*.4,y,2+j%7);
  }
  terrace(g,frame);
}

/** Roster-ordered native pixel centers; the DOM can scale x/480 and y/270 to percentages. */
export function labMapPoints(habitats: readonly HabitatKey[]): ReadonlyArray<{x:number;y:number}> {
  const count:Partial<Record<Region,number>>={};
  const used = new Set(mapRegions.flatMap(key=>zones[key].sites.map(([x,y])=>x+":"+y)));
  return habitats.map(habitat=>{
    const key=regionOf(habitat);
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
function titles(g:CanvasRenderingContext2D,active:Region) {
  g.font="bold 8px monospace";
  g.textAlign="center";
  g.textBaseline="middle";
  for(const key of mapRegions) {
    const {caption, tag:[x,y], color}=zones[key], selected=key===active;
    const w=caption.length*5+10;
    px(g,"#172b2e",x-w/2-2,y-5,w+4,13);
    px(g,selected?"#566a58":"#344d47",x-w/2-1,y-5,w+2,10);
    px(g,selected?color:"#657760",x-w/2,y-5,w,1);
    px(g,"#14282b",x-w/2,y+5,w,2);
    px(g,selected?color:"#81947b",x-w/2+1,y,1);
    px(g,selected?color:"#81947b",x+w/2-2,y,1);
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
  const region=regionOf(habitat),zone=zones[region];
  g.save();
  g.setTransform(canvas.width/480,0,0,canvas.height/270,0,0);
  g.imageSmoothingEnabled=false;
  terrain(g,frame);
  if(options?.markers !== false)around(g,zone.color,zone.center,zone.size[0]+9+frame%3,zone.size[1]+7+frame%3,42,.02);
  if(options?.markers !== false) {
    let active=zone.center;
    if(habitats) labMapPoints(habitats).forEach(({x,y},i)=>{
      if(habitat===habitats[i] && i===entryIndex) active=[x,y];
      px(g,"#263d3c",x-1,y-1,4,4);
      px(g,zones[regionOf(habitats[i])].color,x,y,2,2);
    });
    const [x,y]=active;
    around(g,"#efebae",active,6+frame%2,5+frame%2,16);
    px(g,"#263835",x-2,y-2,5,5);
    px(g,"#f4e69e",x-1,y-1,3,3);
    px(g,"#fff4cd",x,y);
  }
  titles(g,region);
  g.restore();
}
