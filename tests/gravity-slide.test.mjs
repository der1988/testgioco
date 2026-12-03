import test,{after} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";
const s=await createServer({server:{middlewareMode:true,hmr:false}});
after(()=>s.close());
const {createGravity,gravity}=await s.ssrLoadModule("/src/games/gravity.ts");
const {Pixels}=await s.ssrLoadModule("/src/pixels.ts");
const input=(patch={})=>({x:0,y:0,held:()=>false,pressed:()=>false,...patch});
const frames=(g,n,patch)=>{for(let j=0;j<n;j++)g.step(1/120,input(patch));};
const velocity=(b,c)=>({x:b.vx-c.vx,y:b.vy-c.vy});

test("GRAVITY stays the same cartridge and aims independently from locomotion",()=>{
  assert.equal(gravity.name,"GRAVITY");
  const g=createGravity();
  frames(g,30,{x:1,rx:0,ry:-1});
  assert(g.state.core.x>178);
  assert.equal(g.state.core.y,98);
  assert.equal(g.state.aim.x,0);
  assert.equal(g.state.aim.y,-1);
  assert.equal(g.state.focus.y,88);
  assert.equal(g.outcome(),undefined);
  assert(g.sandbox);
});
test("analog strengths cancel exactly at equal pressure and affect masses differently",()=>{
  const pull=createGravity(), mild=createGravity(), push=createGravity(), neutral=createGravity(), cancel=createGravity();
  for(const g of [pull,mild,push,neutral,cancel]){
    Object.assign(g.state.bits[0],{x:195,y:98,mass:.78,response:1,drift:.38,r:1});
    Object.assign(g.state.bits[75],{x:195,y:98,mass:6.4,response:1,drift:.38,r:5});
  }
  frames(pull,1,{rightTrigger:1});
  frames(mild,1,{rightTrigger:.48});
  frames(push,1,{leftTrigger:1});
  frames(cancel,1,{leftTrigger:.72,rightTrigger:.72});
  frames(neutral,1);
  const a=velocity(pull.state.bits[0],neutral.state.bits[0]);
  const b=velocity(pull.state.bits[75],neutral.state.bits[75]);
  assert(a.x < b.x*4);
  assert(a.x<velocity(mild.state.bits[0],neutral.state.bits[0]).x);
  assert(velocity(push.state.bits[0],neutral.state.bits[0]).x>0);
  assert.deepEqual(cancel.state.bits,neutral.state.bits);
});
test("released attraction sends only gathered cells along the aimed axis, with short sound cues",()=>{
  const heard=[];
  const g=createGravity({effect(){},sound(k,l){heard.push([k,l]);}});
  Object.assign(g.state.bits[0],{x:166,y:88,mass:1,r:1,vx:0,vy:0});
  Object.assign(g.state.bits[1],{x:29,y:52,mass:1,r:1,vx:0,vy:0});
  frames(g,25,{rightTrigger:.86,rx:0,ry:-1});
  assert.deepEqual(heard.slice(0,1),[["micro",2]]);
  frames(g,1,{rx:0,ry:-1});
  assert(g.state.bits[0].vy<-100);
  assert(Math.abs(g.state.bits[0].vx)<4);
  assert(Math.abs(g.state.bits[1].vy)<30);
  assert.deepEqual(heard.map(a=>a[0]),["micro","micro"]);
  assert(g.state.cues.some(v=>v.kind==="release"));
});
test("repulsion release is not a slingshot and all matter stays on the slide",()=>{
  const g=createGravity();
  frames(g,110,{leftTrigger:1});
  frames(g,30);
  assert(!g.state.cues.some(v=>v.kind==="release"));
  assert(g.state.bits.every(v=>v.x>=13+v.r&&v.x<=307-v.r&&v.y>=30+v.r&&v.y<=166-v.r));
});
test("the slide and tile emit native integer pixels",()=>{
  const drawn=[];
  const ctx={fillRect(...p){drawn.push(p);}};
  const d=new Pixels(ctx);
  const g=createGravity();
  g.draw(d);
  assert.deepEqual(drawn[0],[0,0,320,180]);
  assert(drawn.length>600);
  assert(drawn.every(p=>p.every(Number.isInteger)));
  drawn.length=0;
  gravity.preview(d,1.3);
  assert.deepEqual(drawn[0],[0,0,60,34]);
  assert(drawn.every(p=>p.every(Number.isInteger)));
});
