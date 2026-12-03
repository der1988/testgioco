const north = -Math.PI / 2, south = Math.PI / 2;
const slab = (kind,x,y,width,length,angle=0,color) => ({kind,x,y,width,length,angle,color});
const sizes = {compact:[12,22],sedan:[13,24],sport:[12,23],suv:[15,27],van:[15,29]};
const parked = (id,x,y,type,color,angle=north) =>
  ({id,type,...slab("car",x,y,...sizes[type],angle,color)});

const obstacles = [
  slab("wall",288,24,9,518),
  slab("curb",26,181,9,306,south),
  slab("wall",550,180,9,307,south),
  slab("curb",289,333,9,518),
  slab("island",145,164,18,98),
  slab("island",428,164,18,97),
  slab("island",130,253,16,101),
  slab("island",454,257,16,105),
  slab("post",208,109,5,5),
  slab("post",369,108,5,5),
  slab("post",222,305,5,5),
  slab("post",359,306,5,5),
  parked("south-suv",241,297,"suv","#849878"),
  parked("south-sport",334,296,"sport","#a76c64",south),
  parked("north-1",74,76,"sedan","#8e9990"),
  parked("north-2",125,75,"compact","#a56251",south),
  parked("north-3",176,75,"suv","#748c98"),
  parked("north-4",228,75,"van","#b7b099",south),
  parked("front-sedan",288,94,"sedan","#ac765d"),
  parked("north-6",350,75,"sport","#aec2b7",south),
  parked("north-7",401,75,"compact","#91849a"),
  parked("north-8",452,75,"suv","#b89161",south),
  parked("north-9",505,75,"van","#748989"),
  parked("middle-1",91,214,"sport","#929276",south),
  parked("middle-2",143,213,"sedan","#7f9298"),
  parked("middle-3",194,214,"compact","#899882",south),
  parked("middle-4",374,214,"sedan","#8d6965"),
  parked("middle-5",425,214,"van","#959c9f",south),
  parked("middle-6",476,214,"suv","#83849c"),
  parked("bottom-1",78,297,"sedan","#b0a999",south),
  parked("bottom-2",155,299,"sport","#788a8f"),
  parked("bottom-3",425,296,"compact","#849878",south),
  parked("bottom-4",500,295,"suv","#a67462"),
];

const markings = [];
function line(x,y,x2,y2,kind="stall"){markings.push({x,y,x2,y2,kind});}
function stalls(from,to,step,top,bottom,endsWithLine=true) {
  for (let x=from; x<=to; x+=step) line(x,top,x,bottom);
  if (endsWithLine) line(from,top,to,top);
}
stalls(61,516,26,58,98);
stalls(78,207,26,193,233);
stalls(362,510,26,193,233);
stalls(64,192,26,280,318);
stalls(412,515,26,280,318);
stalls(228,254,26,280,318);
stalls(321,347,26,280,318);
for (let x=49;x<533;x+=40) line(x,124,Math.min(x+15,534),124,"lane");
for (let x=45;x<526;x+=42) line(x,186,Math.min(x+14,535),186,"lane");
for (let y=136;y<305;y+=35) {
  line(256,y,256,Math.min(319,y+12),"lane");
  line(322,y,322,Math.min(319,y+12),"lane");
}
line(268,321,308,321,"stop");
line(521,136,536,136,"stop");
for(const x of [271,279,287,295,303])line(x,306,x,315,"access");

const lamps = [
  {x:208,y:109},{x:369,y:108},{x:222,y:305},{x:359,y:306},
  {x:111,y:164},{x:466,y:164},{x:288,y:25},
];
const trees = [
  {x:138,y:165,r:10},{x:160,y:162,r:9},{x:420,y:165,r:10},
  {x:444,y:163,r:9},{x:100,y:251,r:11},{x:135,y:255,r:9},
  {x:437,y:255,r:11},{x:469,y:254,r:8},
  {x:18,y:79,r:12},{x:555,y:106,r:12},{x:556,y:277,r:11},
];

export const layout = {
  width:576,height:360,spawn:{id:"spawn",x:288,y:285,angle:north,type:"compact",color:"#77a9b5"},obstacles,markings,lamps,trees,
};
