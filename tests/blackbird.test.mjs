import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const move = (world, n, input = {}) => {
  for (let i=0;i<n;i++)world.step(1/120,{x:0,y:0,...input});
};
test("Blackbird sandbox movement, branches, traffic and art", async t=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false}});
  try {
    const {createBlackbird,blackbird}=await vite.ssrLoadModule("/src/games/blackbird.ts");
    await t.test("LS alone hops; analog R2 progressively lowers and accelerates the separate run",()=>{
      const walk=createBlackbird(),half=createBlackbird(),sprint=createBlackbird();
      let hop=0;
      for(let i=0;i<85;i++){
        move(walk,1,{x:1});
        move(half,1,{x:1,rightTrigger:.5});
        move(sprint,1,{x:1,rightTrigger:1});
        hop=Math.max(hop,walk.state.bird.hop);
      }
      const a=walk.state.bird,b=half.state.bird,c=sprint.state.bird;
      assert.ok(hop>2);
      assert.equal(a.running,0);
      assert.ok(c.running>.8 && c.hop<.15 && c.lean>.4);
      assert.ok(a.x<b.x&&b.x<c.x && c.x>a.x+20);
      assert.equal(a.mode,"ground");
      assert.equal(c.mode,"ground");
    });
    await t.test("RS takes off and neutral finds both actual branches without a precision press",()=>{
      const left=createBlackbird(),right=createBlackbird();
      move(left,135,{rx:-.4,ry:-.92});
      move(right,170,{rx:1,ry:-.05});
      assert.ok(left.state.bird.z>34 && right.state.bird.z>34);
      move(left,120); move(right,120);
      assert.equal(left.state.bird.mode,"perch");
      assert.equal(right.state.bird.mode,"perch");
      assert.equal(left.state.bird.branch,0);
      assert.equal(right.state.bird.branch,1);
      const oldX=right.state.bird.x;
      move(right,50,{x:1});
      assert.ok(right.state.bird.x>oldX+8);
      assert.equal(right.state.bird.z,38);
      move(right,115,{rx:-1,ry:.1});
      move(right,140);
      assert.equal(right.state.bird.mode,"ground");
      assert.equal(right.state.bird.z,0);
    });
    await t.test("vehicles flow both ways and close ground contact makes a harmless startled hop",()=>{
      const w=createBlackbird(), starts=w.state.cars.map(c=>c.x);
      move(w,45);
      assert.ok(w.state.cars.some((c,i)=>c.x>starts[i]+10&&c.speed>0));
      assert.ok(w.state.cars.some((c,i)=>c.x<starts[i]-10&&c.speed<0));

      const near=w.state.cars[0];
      Object.assign(w.state.bird,{x:near.x,y:near.y});
      move(w,2);
      assert.equal(w.state.bird.mode,"startle");
      assert.equal(w.state.bird.startles,1);
      assert.ok(w.state.bird.z>1);
      move(w,130);
      assert.equal(w.state.bird.mode,"ground");
      assert.equal(w.state.bird.z,0);
    });
    await t.test("crumbs regenerate after a pass and game has no scoreboard or ending",()=>{
      const w=createBlackbird(), c=w.state.crumbs[2];
      move(w,33,{x:1,rightTrigger:1});
      assert.ok(w.state.bird.nibble>0&&c.cool>0&&w.state.scatter.length>0);
      move(w,780);
      assert.equal(c.cool,0);
      const curbside=createBlackbird();
      const street=curbside.state.crumbs.filter(crumb=>crumb.y>82&&crumb.y<121);
      assert.equal(street.length,5);
      const laneCrumb=street.find(crumb=>crumb.x===131&&crumb.y===106);
      Object.assign(curbside.state.bird,{x:125,y:106});
      move(curbside,32,{x:1,rightTrigger:1});
      assert.ok(laneCrumb.cool>0&&curbside.state.bird.nibble>0);
      const cart=blackbird.create({sound(){},effect(){}});
      assert.equal(blackbird.name,"BLACKBIRD");
      assert.match(blackbird.controls,/R2.*CORRI.*RS.*VOLA/);
      assert.equal(cart.sandbox,true);
      assert.equal(cart.hud(),"");
      assert.equal(cart.score(),0);
      assert.equal(cart.outcome(),undefined);
    });
    await t.test("the recognizable warm bill and layered scene render on the native pixel grid",async()=>{
      const {Pixels}=await vite.ssrLoadModule("/src/pixels.ts");
      const colors=new Set();
      const ctx={fillRect(...p){assert.ok(p.every(Number.isInteger));colors.add(this.fillStyle);}};
      const pixels=new Pixels(ctx),w=createBlackbird();
      for(const dt of [0,1,20]){
        if(dt)move(w,dt,{x:1,rightTrigger:1});
        w.draw(pixels);
      }
      blackbird.preview(pixels,.4);
      assert.ok(colors.size>42);
      assert.ok(colors.has("#d69d4b")&&colors.has("#f1bd61"),"adult orange bill is rendered");
    });
  } finally {await vite.close();}
});
