/** Native 24×24 lab atlas; also used on the habitat map. No game canvases/assets. */
const size=24;
type Dot=readonly [number,number];
type Pen=(x:number,y:number,color:string,w?:number,h?:number)=>void;
type Painter=(g:Brush)=>void;
class Brush {
  constructor(readonly p:Pen){}
  line(x:number,y:number,X:number,Y:number,c:string){
    const steps=Math.max(1,Math.ceil(Math.abs(X-x)),Math.ceil(Math.abs(Y-y)));
    for(let i=0;i<=steps;i++)this.p(x+(X-x)*i/steps,y+(Y-y)*i/steps,c);
  }
  chain(c:string,...points:Dot[]){
    for(let j=1;j<points.length;j++)this.line(...points[j-1],...points[j],c);
  }
  oval(cx:number,cy:number,rx:number,ry:number,c:string){
    for(let y=-ry;y<=ry;y++){
      const n=Math.floor(rx*Math.sqrt(1-(y/ry)**2));
      this.p(cx-n,cy+y,c,n*2+1);
    }
  }
  poly(c:string,...points:Dot[]){
    for(let y=Math.min(...points.map(p=>p[1]));y<=Math.max(...points.map(p=>p[1]));y++){
      const cuts:number[]=[];
      for(let j=0;j<points.length;j++){
        const [x0,y0]=points[j],[x1,y1]=points[(j+1)%points.length];
        if((y0<=y&&y<y1)||(y1<=y&&y<y0))cuts.push(x0+(x1-x0)*(y-y0)/(y1-y0));
      }
      cuts.sort((a,b)=>a-b);
      for(let j=1;j<cuts.length;j+=2){
        const x=Math.ceil(cuts[j-1]);this.p(x,y,c,Math.floor(cuts[j])-x+1);
      }
    }
  }
  loop(cx:number,cy:number,rx:number,ry:number,c:string,start=0,end=Math.PI*2){
    for(let i=0;i<=32;i++){
      const a=start+(end-start)*i/32;
      this.p(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,c);
    }
  }
  glint(x:number,y:number,c:string){this.p(x,y-1,c,1,3);this.p(x-1,y,c,3);}
}
const ink="#243435",dark="#34484a",leaf="#87ad75",lime="#c8d08c",
  gold="#edcb88",amber="#cc925e",brown="#946f59",sand="#cfad78",
  blue="#79b8bd",pale="#c7dce0",sea="#588e94",rose="#d98f86",plum="#ac90ba";
const temperate="#334841",water="#274950",sandstone="#584b42",night="#313a50",micro="#2a4744",meadow="#394c3e";
function floor(g:Brush,c:string){g.p(4,19,c,16);g.p(6,21,c,3);g.p(16,21,c,4);}
function wave(g:Brush,c:string,y=19){g.chain(c,[3,y],[7,y-1],[10,y],[14,y-1],[18,y],[21,y-1]);}
function reed(g:Brush,x:number,y:number,c:string){g.chain(c,[x,y],[x,y-6],[x-2,y-9]);g.line(x,y-2,x+3,y-6,c);}
function spider(g:Brush,primary:string,light:string,x=12,y=12){
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const dy=(i-1.5)*2;
    g.chain(primary,[x,y+dy],[x+s*5,y+dy*1.35],[x+s*(8-i%2),y+dy*2.35+2]);
  }
  g.oval(x,y-1,4,4,primary);g.oval(x,y+3,3,2,light);
  g.p(x-2,y-3,light,2,1);g.p(x-1,y+4,ink);g.p(x+1,y+4,ink);
}
function legged(g:Brush,primary:string,light:string,x=12,y=13){
  g.chain(primary,[x-4,y],[x-7,y+3],[x-8,y+5]);g.chain(primary,[x+3,y],[x+5,y+3],[x+7,y+3]);
  g.chain(primary,[x-5,y-2],[x-7,y-5],[x-8,y-5]);g.chain(primary,[x+3,y-2],[x+7,y-5],[x+7,y-7]);
  g.chain(primary,[x-4,y],[x-7,y+1],[x-11,y-1]);
  g.oval(x,y,5,3,primary);g.oval(x+5,y-1,3,2,light);g.p(x+6,y-2,ink);
  for(let i=0;i<4;i++)g.p(x-4+i*2,y-1,light);
}
function moth(g:Brush,primary:string,light:string,x=12,y=12){
  for(const s of [-1,1]){
    g.poly(primary,[x,y],[x+s*9,y-7],[x+s*8,y],[x+s*4,y+2],[x+s*5,y+5],[x+s*2,y+5]);
    g.chain(light,[x+s*2,y-1],[x+s*7,y-5],[x+s*6,y-1]);
    g.p(x+s*4,y+2,light,2);g.line(x,y-3,x+s*3,y-6,primary);
  }
  g.p(x,y-4,light,2,10);g.p(x,y+4,primary,2,2);
}
function fish(g:Brush,primary:string,light:string,x=12,y=12){
  g.poly(primary,[x-5,y],[x-10,y-4],[x-9,y+1],[x-10,y+5],[x-5,y+2]);
  g.oval(x+1,y,7,4,primary);g.oval(x+1,y-1,5,2,light);
  g.poly(primary,[x-1,y-3],[x+1,y-6],[x+4,y-3]);
  g.p(x+5,y-1,ink,2);g.p(x+5,y-1,pale);
}
function shell(g:Brush,primary:string,light:string,x=12,y=12){
  g.oval(x,y,6,6,primary);g.oval(x-1,y-2,4,3,light);
  g.chain(ink,[x+3,y-1],[x+2,y-3],[x-1,y-3],[x-3,y],[x-1,y+2],[x+1,y+1],[x,y]);
  g.line(x-4,y+4,x+3,y+4,primary);
}
function crab(g:Brush,primary:string,light:string,x=12,y=13){
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)g.chain(primary,[x+s*4,y+i-1],[x+s*(7+i),y+i],[x+s*(7+i),y+i+2]);
    g.chain(light,[x+s*4,y],[x+s*7,y-3],[x+s*8,y-6]);
    g.oval(x+s*8,y-5,2,2,primary);
    g.p(x+s*9,y-7,light,1,2);
  }
  g.oval(x,y,6,3,primary);g.p(x-3,y-1,light,7,2);
  g.p(x-2,y-3,ink);g.p(x+2,y-3,ink);
}
function stalk(g:Brush,c:string,highlight:string,x=12,y=18){
  g.chain(c,[x-1,y],[x-2,y-6],[x+1,y-11],[x+2,y-14]);g.line(x,y-1,x+1,y-10,highlight);
  for(let i=0;i<5;i++){
    const dx=(i-2)*3;
    g.chain(highlight,[x+1,y-10],[x+dx,y-14],[x+dx+i%2,y-16]);
    g.p(x+dx+i%2,y-16,highlight,2,1);
  }
}
function fly(g:Brush,pigment:string,x=12,y=10){
  g.poly(pale,[x,y],[x-8,y+1],[x-8,y+5],[x-3,y+4],[x,y+1]);
  g.poly(blue,[x+1,y],[x+9,y+2],[x+9,y+5],[x+4,y+4],[x,y+2]);
  g.oval(x,y+2,3,4,dark);g.oval(x,y-1,3,2,pigment);
  g.p(x-2,y-2,rose);g.p(x+2,y-2,rose);
  g.chain(dark,[x-1,y-2],[x-4,y-5],[x-4,y-6]);
}
function bat(g:Brush,x=12,y=12){
  for(const s of [-1,1]){
    g.poly(plum,[x,y],[x+s*10,y-5],[x+s*8,y+4],[x+s*5,y+1],[x+s*3,y+4],[x,y+3]);
    g.chain("#d4b8d7",[x+s*2,y-1],[x+s*5,y-3],[x+s*10,y-5]);
  }
  g.oval(x,y,3,4,"#61566d");g.p(x-2,y-5,plum);g.p(x+2,y-5,plum);
  g.p(x-1,y-1,gold);g.p(x+1,y-1,gold);
}

type Plate=readonly [string,Painter];
const atlas:Record<string,Plate>={
  0:[night,g=>{
    for(const [x,y] of [[2,3],[20,3],[2,21],[21,20]])g.line(12,11,x,y,"#6b7587");
    g.loop(12,11,8,7,"#777d8a");spider(g,"#bb997a","#e9ce9d",12,11);
  }],
  1:[meadow,g=>{
    floor(g,"#758961");reed(g,20,20,"#65855c");
    g.chain(leaf,[6,15],[11,8],[6,9],[4,14],[8,14]);
    g.poly(leaf,[5,12],[12,7],[20,9],[15,13],[8,15]);
    g.chain(lime,[7,12],[12,9],[17,9],[20,5]);g.p(17,9,ink);
  }],
  4:[sandstone,g=>{
    floor(g,brown);g.oval(18,13,4,4,brown);g.p(17,10,sand,3,1);
    for(const y of [10,13,16])g.chain(amber,[4,y+2],[6,y],[9,y],[12,y+1]);
    g.oval(8,12,4,5,ink);g.oval(8,11,3,4,amber);g.p(8,8,gold,1,6);
    g.chain(ink,[8,14],[11,14],[14,12]);
  }],
  5:[temperate,g=>{
    g.chain("#7a7457",[2,19],[8,16],[15,10],[22,4]);g.chain("#7a7457",[6,16],[5,11],[3,8]);
    g.chain(lime,[5,16],[14,9],[18,6],[20,3]);g.line(8,14,17,7,leaf);
    for(const [x,y] of [[8,14],[11,11],[14,9]]){g.chain(leaf,[x,y],[x-3,y-3],[x-6,y-2]);g.chain(lime,[x,y],[x+5,y+2],[x+5,y+4]);}
  }],
  10:[night,g=>{fly(g,"#a9a09a");g.loop(12,19,6,2,"#626778");}],
  11:[water,g=>{
    reed(g,4,21,leaf);fish(g,"#d59673","#e1bd9a");g.line(9,12,16,12,"#8d645a");g.p(20,4,blue);g.p(19,6,pale);
  }],
  12:[water,g=>{
    g.loop(12,16,8,4,sea);g.loop(12,16,4,2,blue);
    for(const s of [-1,1]) for(const i of [0,1,2])g.chain(pale,[12,7+i*2],[12+s*(4+i),8+i*2],[12+s*8,5+i*4]);
    g.oval(12,11,2,4,ink);g.p(12,9,gold);g.p(12,6,blue);
  }],
  13:[sandstone,g=>{floor(g,brown);crab(g,rose,gold,11,15);shell(g,"#a9917e","#dfc49a",12,9);}],
  14:[sandstone,g=>{
    g.loop(13,13,7,6,"#ad9c84");
    for(let i=0;i<7;i++){
      const u=5+i*2,y=12+Math.round(Math.cos(i*.52)*2);
      g.oval(u,y,2,3,i%2?"#a5a18e":"#c7bb9c");
    }
    g.p(18,10,ink);g.p(4,17,gold,3);
  }],
  15:[temperate,g=>{
    floor(g,leaf);g.oval(13,17,8,2,"#a0ae75");shell(g,brown,gold,10,11);
    g.chain(leaf,[13,17],[17,14],[18,10],[19,8]);g.p(17,7,lime);g.p(20,8,lime);g.p(18,14,ink);
  }],
  16:[water,g=>{
    g.poly(pale,[12,10],[2,5],[2,8],[7,11]);g.poly(blue,[12,10],[21,4],[22,8],[18,10]);
    g.poly(blue,[12,12],[2,17],[4,18],[10,15]);g.poly(pale,[12,12],[21,15],[22,18],[16,16]);
    g.chain(leaf,[12,4],[12,9],[13,13],[13,20]);g.p(11,7,ink,3);g.p(12,10,lime);
  }],
  17:[temperate,g=>{
    g.loop(12,18,8,3,leaf);
    g.chain(lime,[6,13],[4,16],[7,18]);g.chain(lime,[16,13],[19,15],[18,18]);
    g.oval(12,13,6,4,leaf);g.oval(12,12,4,2,lime);
    for(const x of [8,16]){g.oval(x,9,2,2,leaf);g.p(x,9,ink);g.p(x,8,gold);}
  }],
  18:[temperate,g=>{
    legged(g,"#b58e65",gold,11,12);g.line(4,10,4,7,amber);for(const [x,y] of [[4,7],[18,5],[4,18],[18,15]]){g.p(x-1,y,gold,3);g.p(x,y-1,amber);}
  }],
  19:[sandstone,g=>{
    g.chain(brown,[3,19],[21,19],[18,21]);
    const dots:Dot[]=[[4,15],[6,13],[8,11],[10,13],[11,16],[14,16],[16,13],[18,9],[20,8]];
    for(const [i,[x,y]] of dots.entries()){g.oval(x,y,2,2,i%2?"#c38679":"#db9b86");g.p(x-1,y-1,"#eab19a");}
  }],
  20:[water,g=>{
    for(const x of [4,8,12,16,20])g.chain(rose,[12,13],[x,15],[x,x%3===0?20:18],[x+2,20]);
    g.oval(12,10,6,5,"#a97287");g.oval(12,8,4,3,rose);g.p(10,12,ink);g.p(14,12,ink);
    g.p(3,4,blue);g.p(20,6,pale);
  }],
  21:[meadow,g=>moth(g,"#c28caf","#f3bd9e")],
  22:[meadow,g=>{
    g.poly("#728755",[2,20],[13,15],[22,16],[15,21]);g.line(3,20,20,17,leaf);
    for(let i=0;i<7;i++){const y=9+Math.round(Math.sin(i*.47)*4);g.oval(4+i*2,y,2,3,i%2?"#afbd72":leaf);g.p(4+i*2,y+3,lime);}
    g.oval(18,10,3,3,lime);g.p(19,9,ink);g.line(18,8,19,5,leaf);
  }],
  23:[night,g=>{g.p(4,3,pale);g.p(19,3,plum);bat(g);}],
  24:[sandstone,g=>{
    g.poly("#ae8f61",[2,21],[5,10],[10,7],[12,3],[16,9],[19,11],[22,21]);
    g.chain("#e1c18b",[7,21],[7,14],[11,14],[11,10],[13,9]);g.chain("#e1c18b",[14,21],[14,16],[18,15]);
    g.oval(15,13,3,2,amber);g.p(17,12,ink);g.line(16,12,19,8,dark);
  }],
  25:[water,g=>{
    g.oval(12,9,7,5,"#a293bc");g.p(7,10,"#d4b8d7",11,2);
    for(const x of [6,9,12,15,18])g.chain(plum,[x,11],[x+1,15],[x-1,18],[x,21]);
    g.p(10,6,pale,4);g.p(13,7,pale);
  }],
  26:[meadow,g=>{
    g.chain(lime,[6,19],[10,13],[10,7],[13,5]);g.chain(leaf,[11,13],[15,15],[20,18]);g.chain(leaf,[10,13],[15,9],[16,6],[20,7]);
    g.chain(lime,[11,10],[15,11],[17,8],[21,10]);g.poly(leaf,[10,12],[6,13],[3,18],[10,17],[14,12]);
    g.poly(lime,[10,5],[15,4],[14,8]);g.p(13,5,ink);
  }],
  27:[water,g=>{
    g.poly(rose,[12,2],[15,8],[22,8],[17,13],[19,21],[12,17],[5,21],[7,13],[2,8],[9,8]);
    g.loop(12,12,4,4,"#eeb19c");g.glint(12,12,gold);g.p(12,6,pale);g.p(6,10,pale);g.p(17,10,pale);
  }],
  29:[water,g=>{
    g.oval(12,18,7,3,"#a27c91");g.oval(12,15,3,4,rose);stalk(g,rose,"#dab0ae",12,16);
    g.p(4,6,pale);g.p(21,8,blue);
  }],
  31:[water,g=>{
    wave(g,sea);g.chain(leaf,[14,10],[10,12],[8,15],[5,15],[3,12]);g.line(6,15,9,12,lime);
    g.oval(15,10,5,3,leaf);g.oval(15,9,4,2,lime);g.p(18,9,ink);g.p(20,8,pale);
  }],
  32:[water,g=>{
    fish(g,leaf,lime,10,15);g.chain(pale,[16,12],[17,9],[19,6],[20,4]);g.glint(20,4,gold);
    g.p(20,1,leaf,3);wave(g,sea,21);
  }],
  33:[water,g=>{
    floor(g,sea);g.oval(12,12,8,5,amber);g.poly(blue,[4,13],[6,16],[12,18],[18,16],[20,13]);
    g.line(4,13,20,13,pale);g.chain(sand,[7,12],[9,9],[12,7],[15,9],[17,12]);g.line(12,8,12,12,"#a87d66");
  }],
  34:[sandstone,g=>{
    floor(g,brown);
    g.chain(leaf,[22,8],[18,8],[16,6],[12,6]);g.p(14,5,lime,4,2);
    const spine=[[3,17],[5,17],[7,17],[9,16],[11,15],[12,13],[13,11],[14,9],[16,8]] as const;
    for(const [i,[x,y]] of spine.entries()){
      if(i<5)g.line(x,y+1,x+1,y+4,ink);
      g.oval(x,y,2,2,i%2?brown:amber);g.p(x,y-1,sand);
    }
    g.p(17,8,gold);g.chain(amber,[16,7],[17,5],[19,4]);
  }],
  36:[water,g=>{
    reed(g,21,21,leaf);g.oval(6,17,5,4,"#466a6e");
    g.chain(sea,[6,19],[8,17],[11,15],[13,11],[17,7]);g.chain(blue,[5,18],[7,16],[11,14],[13,10],[17,6]);
    g.oval(17,7,3,3,leaf);g.chain(pale,[17,7],[20,5],[21,5]);g.chain(pale,[17,7],[20,9],[21,9]);g.p(16,6,ink);
  }],
  37:[water,g=>{
    g.loop(12,11,9,9,blue);g.loop(12,11,8,8,sea,3.8,5.4);g.p(6,6,pale,2);spider(g,"#96a292","#d3cf99",12,11);
  }],
  38:[water,g=>{
    crab(g,amber,gold,12,15);g.chain(leaf,[12,12],[12,7],[9,5]);g.chain(lime,[13,10],[15,7],[16,5]);g.p(11,9,leaf,3,1);
    wave(g,sea,21);
  }],
  39:[water,g=>{
    g.poly(rose,[3,16],[3,9],[6,6],[10,8],[9,12],[7,13],[6,18]);g.poly(plum,[13,17],[13,11],[17,8],[22,10],[20,12],[18,13],[17,20]);
    g.p(6,8,gold);g.p(17,10,pale);g.p(19,10,pale);g.p(7,8,gold);
  }],
  40:[micro,g=>{
    g.oval(12,19,5,2,"#659282");stalk(g,"#8fb48e","#c1c08e",12,17);
    g.chain(leaf,[9,15],[6,17],[5,20]);g.p(19,7,blue);g.p(4,5,pale);
  }],
  44:[water,g=>{
    wave(g,sea,5);wave(g,blue,21);g.oval(18,14,4,4,sea);g.p(17,11,pale,3);
    crab(g,rose,gold,9,15);shell(g,amber,sand,8,11);
  }],
  46:[night,g=>{
    bat(g,12,10);g.loop(12,13,9,7,"#676a84",.2,2.7);g.loop(12,14,6,4,"#9090a3",.2,2.7);
    g.oval(15,19,2,1,lime);g.p(15,19,pale);
  }],
  47:[sandstone,g=>{
    floor(g,brown);g.chain("#8b8b73",[4,17],[4,13],[7,12],[7,8],[11,5]);g.glint(18,6,gold);
    g.oval(13,12,4,2,amber);g.oval(17,11,2,2,gold);g.p(17,10,ink);
    g.chain(sand,[12,13],[10,16],[13,18],[17,17]);g.p(19,8,sand);
  }],
  49:[night,g=>{
    g.chain(sea,[3,5],[8,3],[13,4],[19,3],[22,5]);
    for(const [x,h] of [[6,13],[11,17],[17,13],[20,10]]){g.line(x,5,x,h,sea);g.p(x,h,blue,1,2);}
    g.glint(11,17,"#d3d8a1");g.glint(6,13,blue);g.p(3,19,plum);g.p(19,20,pale);
  }],
  50:[micro,g=>{
    g.oval(12,13,5,6,"#8aa583");g.oval(12,11,3,5,"#b8c2a0");
    g.loop(8,7,4,4,pale);g.loop(16,7,4,4,blue);g.p(8,7,blue);g.p(16,7,pale);g.p(12,17,sea);
    g.chain(leaf,[12,16],[11,19],[12,21]);g.p(13,19,pale);
  }],
  51:[sandstone,g=>{
    g.p(2,18,sand,7,2);g.p(17,16,amber,5,2);g.p(17,12,sand,5);
    spider(g,"#b7a074","#efcea5",12,11);g.line(11,10,7,18,"#b6af8b");
  }],
  118:[night,g=>{
    g.poly(plum,[11,9],[4,5],[3,9],[8,11]);g.poly(pale,[12,9],[18,4],[20,7],[16,11]);
    g.chain("#d4c3ae",[15,8],[12,11],[11,16],[7,19]);g.line(15,8,20,10,rose);
    for(const x of [6,10,14])g.chain(amber,[12,12],[x,15],[x-2,18]);
    g.p(15,8,gold);g.p(18,9,pale);
  }],
  134:[micro,g=>{
    g.loop(12,12,9,8,sea);g.loop(12,12,7,6,blue,.1,4.7);g.loop(12,12,5,3,pale,2.1,6);
    g.glint(12,12,"#d9df9e");g.p(18,6,lime);g.p(6,15,blue);g.p(18,17,pale);
  }],
  144:[temperate,g=>{
    g.oval(12,18,8,3,"#7f8566");g.oval(12,14,7,4,brown);g.oval(12,13,6,2,sand);g.oval(12,13,4,1,"#635b4b");
    g.p(10,12,gold,2);g.p(14,13,"#e2bc8c",2);g.chain(blue,[8,7],[9,3],[10,7]);g.p(9,7,pale);
    g.glint(16,7,amber);g.p(19,5,sand);
  }],
  MARIONETTE:["#52364b",g=>{
    g.p(4,4,"#be8e72",15,2);g.p(11,2,"#e8ae77",2,4);
    g.chain("#e5c4a0",[6,5],[6,14]);g.chain("#e5c4a0",[11,5],[11,8]);g.chain("#dbc3a7",[17,5],[18,14]);
    g.oval(12,9,3,3,"#d4a074");g.p(10,9,ink);g.p(13,9,ink);
    g.chain("#8da285",[7,13],[11,14],[14,14],[18,13]);
    g.p(10,13,"#95a681",5,4);g.p(12,14,gold,1,2);
    g.chain(amber,[11,16],[9,20],[8,20]);g.chain(amber,[13,16],[15,20],[17,20]);
    g.p(7,21,"#a16d63",12);
  }],
  "BIKE BALANCE":["#365453",g=>{
    g.p(3,19,"#a3af98",18,2);g.loop(6,15,4,4,pale);g.loop(18,15,4,4,pale);
    g.chain(amber,[6,15],[9,9],[15,9],[10,15],[6,15]);g.chain(gold,[9,8],[10,15],[15,9],[18,15]);
    g.p(7,7,ink,5);g.chain(pale,[15,9],[15,6],[18,6]);g.glint(10,15,ink);
  }],
  "OFFICE SKATER":["#554765",g=>{
    g.p(3,20,"#7f6d79",18);g.poly(blue,[8,5],[15,5],[14,12],[9,12]);
    g.p(8,12,sea,9,3);g.chain(gold,[12,15],[12,18],[6,19]);g.chain(gold,[12,18],[18,19]);
    g.p(5,19,ink,3,2);g.p(17,19,ink,3,2);g.chain(pale,[17,5],[20,5],[20,8],[18,10]);
  }],
  POTTER:["#593c49",g=>{
    g.oval(12,18,8,2,"#a98069");g.p(10,19,ink,4,2);
    g.poly(amber,[9,6],[15,6],[14,9],[17,13],[15,17],[9,17],[7,13],[10,9]);
    g.oval(12,6,3,1,"#674344");g.p(9,12,gold,6);g.p(9,15,"#efaa75",5);
    g.chain(pale,[3,10],[4,13],[7,14]);g.chain(pale,[21,10],[20,13],[17,14]);
  }],
  JUGGLER:["#4c3b55",g=>{
    g.p(3,19,"#765866",18,2);g.p(4,21,"#a87872",16);
    g.chain("#efc28b",[4,15],[7,10],[11,13],[15,11],[19,15]);
    g.p(4,14,"#e9ad83",3,2);g.p(17,14,"#e9ad83",3,2);
    g.oval(12,10,3,3,"#dc957b");g.p(9,8,"#372841",6,2);g.p(12,10,ink);
    g.poly("#719a93",[9,13],[14,13],[16,18],[8,18]);
    g.p(12,14,"#d9b586",1,3);
    g.oval(5,7,2,2,"#d78076");g.p(4,6,"#ffb79b");
    g.oval(12,4,2,2,"#ebbc6a");g.p(11,3,"#fff0aa");
    g.oval(19,7,2,2,"#84c1aa");g.p(18,6,"#c0dfb2");
    g.p(7,5,"#a67f85");g.p(16,5,"#a67f85");
  }],
  BLACKBIRD:[temperate,g=>{
    g.p(3,18,"#606559",17,3);g.p(5,20,"#8a8064",4);g.p(17,17,sand,2);
    g.poly("#191f28",[2,9],[8,11],[11,8],[17,9],[18,12],[13,15],[8,14],[4,12]);
    g.oval(16,8,4,4,"#242b32");g.oval(11,11,5,3,"#424650");
    g.poly(amber,[18,8],[22,9],[18,10]);g.p(17,7,gold);g.p(17,7,"#efd99b");
    g.chain(amber,[10,13],[10,17],[12,17]);g.chain(brown,[14,13],[15,16],[17,16]);
  }],
  FLOCK:["#486378",g=>{
    g.oval(16,16,5,2,"#8faeb0");g.oval(13,17,5,2,"#b5c5b8");g.p(12,18,pale,8);
    for(const [x,y,c] of [[6,6,pale],[10,9,"#f1e3bd"],[15,5,blue],[18,10,pale],[5,13,blue],[13,13,ink],[20,7,"#cae0dd"]] as const){
      g.chain(c,[x-2,y-1],[x,y],[x+2,y-1]);
    }
    g.p(9,11,gold);g.p(16,8,"#f1eee0");
  }],
  GRAVITY:[micro,g=>{
    g.p(3,10,"#225453",18,11);
    wave(g,"#a3c4a0",10);wave(g,"#62958d",19);
    g.loop(10,15,7,4,"#618b87",.4,5.7);g.loop(10,15,5,3,blue);
    g.oval(10,15,2,2,"#b1ce91");g.glint(10,15,"#e1e6af");
    g.chain("#73ac9c",[13,14],[16,8],[18,5],[20,4]);
    g.glint(20,4,pale);g.p(18,9,lime);g.p(5,15,blue);g.p(18,17,pale);
  }],
  "PARITY OAR":[water,g=>{
    wave(g,sea,4);wave(g,blue,21);
    g.poly(amber,[12,4],[16,10],[15,17],[12,21],[9,17],[8,10]);g.p(11,8,gold,3,9);
    g.line(12,12,4,15,pale);g.line(12,9,20,6,blue);
    g.p(2,14,pale,3,3);g.p(20,5,blue,3,3);g.p(12,11,ink);
  }],
  SHEEPDOG:[meadow,g=>{
    for(const [x,y] of [[15,7],[19,11],[18,17],[11,16]]){g.oval(x,y,2,2,"#ded8aa");g.p(x+2,y,ink);}
    g.oval(7,9,3,3,"#a88e6c");g.poly(amber,[5,8],[7,3],[9,6],[8,10]);g.p(9,8,gold,3);g.p(6,10,ink);g.p(8,7,lime);
    g.p(5,15,leaf);g.p(4,19,leaf,3);
  }],
  "ORBITA DI LUCE":[night,g=>{
    g.loop(16,8,6,5,"#7b765e",.1,5.9);g.oval(17,8,3,3,amber);g.glint(17,8,gold);
    moth(g,"#d2b292","#f8ddb7",10,14);
    g.p(18,5,gold,2);g.p(20,3,pale);
  }],
};
const fallback:Plate=[temperate,g=>{
  g.loop(12,12,7,7,leaf);g.glint(12,12,lime);g.p(15,14,leaf);
}];

export function drawLabIcon(canvas:HTMLCanvasElement,game:number|string):void{
  if(canvas.width!==size)canvas.width=size;
  if(canvas.height!==size)canvas.height=size;
  const context=canvas.getContext("2d");
  if(!context)return;
  context.imageSmoothingEnabled=false;
  const key=String(game).trim().toUpperCase();
  const [bg,paint]=Object.hasOwn(atlas,key)?atlas[key]:fallback;
  const pixel:Pen=(x,y,color,w=1,h=1)=>{
    if(w<=0||h<=0)return;
    const px=Math.round(x),py=Math.round(y),x0=Math.max(0,px),y0=Math.max(0,py);
    const x1=Math.min(size,px+Math.max(1,Math.round(w))),y1=Math.min(size,py+Math.max(1,Math.round(h)));
    if(x1<=x0||y1<=y0)return;
    context.fillStyle=color;
    context.fillRect(x0,y0,x1-x0,y1-y0);
  };
  pixel(0,0,bg,size,size);
  pixel(2,2,"#889386");
  pixel(20,21,"#5b7467",2);
  pixel(2,21,"#637a6d");
  paint(new Brush(pixel));
}
