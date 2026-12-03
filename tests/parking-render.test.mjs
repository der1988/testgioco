import test from "node:test";
import assert from "node:assert/strict";
import {drawParking} from "../public/circuito/render.js";

const layout={
  width:576,height:360,
  markings:[
    {x:158,y:119,x2:318,y2:119,kind:"stall"},
    {x:215,y:60,x2:215,y2:258,kind:"lane"},
  ],
  lamps:[{x:146,y:110}],
  obstacles:[
    {x:290,y:120,length:22,width:12,angle:Math.PI*.5,kind:"car",color:"#a88067"},
    {x:206,y:116,length:45,width:17,angle:.2,kind:"island"},
    {x:278,y:139,length:14,width:4,angle:0,kind:"curb"},
  ],
  trees:[{x:202,y:112,r:10}],
};
const make=()=>({
  time:2.4,car:{x:240,y:160,angle:-Math.PI*.44,roll:0,pitch:0,steer:0,condition:1},
  parts:[],sparks:[],tracks:[],
});
function raster(s,camera={x:240,y:160}, width=320,height=180){
  const pixels=new Map();
  drawParking({
    canvas:{width,height},fillRect(x,y,w,h){
      assert([x,y,w,h].every(Number.isInteger));
      assert(w>0&&h>0&&x>=0&&y>=0&&x+w<=width&&y+h<=height);
      for(let j=0;j<h;j++)for(let i=0;i<w;i++)pixels.set((y+j)*width+x+i,this.fillStyle);
    },
  },s,layout,camera);
  return pixels;
}
const count=(pixels,color)=>[...pixels.values()].filter(x=>x===color).length;

test("lot is a clipped native 320×180 scene and pans in world coordinates",()=>{
  const state=make(),still=raster(state),panned=raster(state,{x:250,y:170});
  assert.equal(still.size,320*180);
  assert(count(still,"#acaf95")>90);
  assert.equal(still.get(49*320+94),"#acaf95");
  assert.equal(panned.get(39*320+84),"#acaf95");
  assert([...still.values()].some(c=>c==="#e4c185"));
});
test("steering/load change visible wheel and chassis while removed panels expose metal",()=>{
  const car=make(),base=raster(car);
  Object.assign(car.car,{roll:.7,pitch:-.5,steer:.64,brake:.7});
  const loaded=raster(car);assert.notDeepEqual(loaded,base);
  car.car.panels={frontBumper:0,hood:0,trunk:0,leftDoor:0,leftMirror:0};
  car.car.condition=.3;
  const damaged=raster(car);
  assert.notDeepEqual(damaged,loaded);
  assert(count(damaged,"#677579")>5,"exposed engine under missing hood");
  assert(count(damaged,"#374b50")>0,"exposed door frame");
});
test("detached doors, tire strikes and glowing sparks are drawn separately from car",()=>{
  const state=make();
  state.parts.push({x:280,y:165,angle:.36,name:"rightDoor",age:.1,life:5});
  state.tracks.push({x:155,y:178,angle:.4,age:.05,life:7});
  state.sparks.push({x:280,y:167,vx:42,vy:16,age:.02,life:.5});
  const scene=raster(state);
  assert(count(scene,"#fff0c7")>=1);
  assert(count(scene,"#253537b4")>0);
  assert.notEqual(scene.get((95)*320+200),raster(make()).get((95)*320+200));
});

test("live fleet replaces static parked cars and body types keep separate shapes",()=>{
  const base=make(), old=raster(base,{x:240,y:160},384,216);
  const x=290,y=120,canvasAt=(x,y)=>(y-52)*384+x-48;
  const empty=raster({...base,car:null,vehicles:[]},{x:240,y:160},384,216);
  assert.notEqual(old.get(canvasAt(x,y)),empty.get(canvasAt(x,y)));
  const signature=type=>{
    const car={id:"A",type,x,y,angle:-Math.PI/2,width:15,length:26,color:"#ab9278"};
    return raster({...base,car,vehicles:[car]},{x:240,y:160},384,216);
  };
  const sprites=["compact","sedan","sport","suv","van"].map(type=>[...signature(type).values()].join(""));
  assert.equal(new Set(sprites).size,5);
});

test("foot player and shoppers are visible; falling and detached shopping props produce distinct non-graphic poses",()=>{
  const base=make(),player={x:245,y:171,angle:0,phase:.7,coat:"#c1846f"};
  const ready={...base,car:null,vehicles:[{id:2,x:228,y:178,angle:0,color:"#7a9a91"}],player,nearVehicle:2};
  const idle=raster(ready);
  const people=[
    {x:265,y:173,angle:0,phase:1.55,coat:"#b1ae83",carry:"cart",fall:0,cart:{x:270,y:172,angle:0}},
    {x:279,y:183,angle:1.1,phase:1,coat:"#b0a1a0",carry:"bag",fall:0},
  ];
  const walk=raster({...ready,people});
  const fallen=raster({...ready,people:[{...people[0],carry:null,fall:1},people[1]],
    props:[{kind:"cart",x:270,y:178,angle:.6,age:.3}]});
  assert(count(idle,"#bfcda9")>=4,"subtle target brackets");
  assert(count(walk,"#c2b9a2")>0,"attached cart basket");
  assert(count(walk,"#d7bd88")>0,"held bag");
  assert(count(fallen,"#c2b9a2")>0,"detached cart");
  assert.notDeepEqual(walk,fallen);
});
