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
test("repulsion release is not a slingshot and all unlaunched matter stays underwater",()=>{
  const g=createGravity();
  frames(g,110,{leftTrigger:1});
  frames(g,30);
  assert(!g.state.cues.some(v=>v.kind==="release"));
  assert(g.state.bits.every(v=>v.x>=13+v.r&&v.x<=307-v.r&&v.y>=43+v.r*.6&&v.y<=170-v.r));
});
test("the marine scene and tile emit native integer pixels",()=>{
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
test("an attracted particle revolves around the subject, not the independent aim point",()=>{
  const g=createGravity();
  const b=g.state.bits[0];
  Object.assign(b,{x:194,y:98,mass:.78,response:1,drift:.38,r:1,vx:0,vy:0});
  let previous=0,swept=0;
  let min=Infinity,max=0;
  for(let n=0;n<240;n++){
    frames(g,1,{rightTrigger:1,rx:0,ry:-1});
    const {core}=g.state;
    const dx=b.x-core.x,dy=b.y-core.y;
    const next=Math.atan2(dy,dx);
    swept+=Math.atan2(Math.sin(next-previous),Math.cos(next-previous));
    previous=next;
    if(n>80){min=Math.min(min,Math.hypot(dx,dy));max=Math.max(max,Math.hypot(dx,dy));}
  }
  assert(swept > Math.PI*1.6,`total rotation: ${swept}`);
  assert(min>7 && max<31,`orbit radius ${min} to ${max}`);
  assert(b.glow>.3);
});
test("an upward release crosses the surface, turns under gravity, and enters with splash",()=>{
  const heard=[];
  const g=createGravity({effect(){},sound(k,l){heard.push([k,l]);}});
  const b=g.state.bits[0];
  g.state.bits=[b];
  g.state.core.y=59;
  Object.assign(b,{x:174,y:60,mass:.78,response:1,r:1,vx:0,vy:0});
  frames(g,38,{rightTrigger:1,rx:0,ry:-1});
  assert.equal(b.airborne,false);
  assert(g.state.splashes.length===0);
  let launch=false,fall=false,impact=false,minY=Infinity;
  for(let j=0;j<320;j++){
    frames(g,1,{rx:0,ry:-1});
    if(b.airborne){
      launch ||= b.y<43 && b.vy<0;
      fall ||= b.y<43 && b.vy>0;
      minY=Math.min(minY,b.y);
    }
    if(g.state.splashes.length){
      assert(!b.airborne && b.y>=43);
      impact=true;
      break;
    }
  }
  assert(launch && fall && impact,`ascent ${launch}, fall ${fall}, impact ${impact}`);
  assert(minY<20,`apex ${minY}`);
  assert(heard.some(([kind])=>kind==="water"));
  assert(g.state.splashes[0].power > .4);
  frames(g,100);
  assert.equal(g.state.splashes.length,0);
});
test("a downward throw stays in water without a false splash",()=>{
  const g=createGravity();
  const b=g.state.bits[0];
  g.state.bits=[b];
  g.state.core.y=58;
  Object.assign(b,{x:166,y:61,mass:1,r:1,vx:0,vy:0});
  frames(g,35,{rightTrigger:.9,rx:0,ry:1});
  for(let j=0;j<250;j++) {
    frames(g,1,{rx:0,ry:1});
    assert.equal(b.airborne,false);
    assert.equal(g.state.splashes.length,0);
  }
  assert(b.y>=43);
});
