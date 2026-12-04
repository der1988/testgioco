import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const move = (world, n, input = {}) => {
  for (let i=0;i<n;i++)world.step(1/120,{x:0,y:0,...input});
};
function flyTo(world,x,y){
  for(let i=0;i<520;i++){
    const bird=world.state.bird,dx=x-bird.x,dy=y-bird.y,dist=Math.hypot(dx,dy);
    if(dist<3&&bird.z>23)break;
    const thrust=Math.min(1,Math.max(.35,dist/25));
    move(world,1,{rx:dx/Math.max(1,dist)*thrust,ry:dy/Math.max(1,dist)*thrust});
  }
}
test("Blackbird sandbox movement, branches, traffic and art", async t=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false}});
  try {
    const {createBlackbird,blackbird,blackbirdRoad:road,blackbirdSpriteScale}=await vite.ssrLoadModule("/src/games/blackbird.ts");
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
    await t.test("R2 alone drives forward; pressure sets speed and the stick turns the run",()=>{
      const low=createBlackbird(),mid=createBlackbird(),full=createBlackbird();
      for(const [w,rightTrigger] of [[low,.25],[mid,.55],[full,1]])move(w,48,{rightTrigger});
      const a=low.state.bird,b=mid.state.bird,c=full.state.bird;
      assert(a.x>58 && a.x<b.x && b.x<c.x);
      assert(a.vx<b.vx && b.vx<c.vx && c.vx>95);
      assert(a.lean<b.lean && b.lean<c.lean);
      move(full,24,{y:1,rightTrigger:1});
      assert(c.vy>55 && c.headingY===1);
      const before=c.y;
      move(full,18,{rightTrigger:1});
      assert(c.y>before+9 && Math.abs(c.vx)<10);
      move(full,94);
      assert(Math.hypot(c.vx,c.vy)<1.5);
    });
    await t.test("RS takes off and neutral finds both actual branches without a precision press",()=>{
      const left=createBlackbird(),right=createBlackbird();
      flyTo(left,95,88);
      flyTo(right,233,130);
      assert.ok(left.state.bird.z>23 && right.state.bird.z>34);
      move(left,120); move(right,120);
      assert.equal(left.state.bird.mode,"perch");
      assert.equal(right.state.bird.mode,"perch");
      assert.equal(left.state.bird.branch,0);
      assert.equal(right.state.bird.branch,1);
      assert(left.state.bird.x<road.left && right.state.bird.x>road.right);
      const oldX=right.state.bird.x;
      move(right,50,{x:1});
      assert.ok(right.state.bird.x>oldX+8);
      assert.ok(right.state.bird.z<=38 && right.state.bird.z>37);
      flyTo(right,107,153);
      move(right,140);
      assert.equal(right.state.bird.mode,"ground");
      assert.equal(right.state.bird.z,0);
    });
    await t.test("feet extend before contact; the loaded branch bends, rebounds and carries those feet",()=>{
      const w=createBlackbird();
      flyTo(w,109,91);
      const b=w.state.bird, limb=w.state.limbs[0];
      let reach=0, deepest=0, found=false;
      for(let i=0;i<130;i++){
        move(w,1);
        if(b.mode==="settle")reach=Math.max(reach,b.reach);
        if(b.mode==="perch"){
          found=true;
          deepest=Math.max(deepest,limb.deflection*b.perchT**2);
          assert.ok(Math.abs((31-b.z)-limb.deflection*b.perchT**2)<1e-8);
          assert.equal(w.state.limbs[1].deflection,0);
        }
      }
      assert.ok(found && reach>.35 && b.grip>.97);
      assert.ok(deepest>.5 && deepest>31-b.z,"visible compression followed by rebound");
      const loaded=limb.deflection;
      move(w,110,{rx:1});
      assert.equal(b.mode,"fly");
      assert.ok(b.grip<.02 && Math.abs(limb.deflection)<loaded*.2);
    });
    await t.test("traffic follows two fixed vertical lanes, and ground contact makes a startled hop",()=>{
      const w=createBlackbird(), starts=w.state.cars.map(c=>({x:c.x,y:c.y}));
      move(w,45);
      assert.ok(w.state.cars.some((c,i)=>c.y>starts[i].y+10&&c.speed>0));
      assert.ok(w.state.cars.some((c,i)=>c.y<starts[i].y-10&&c.speed<0));

      assert(w.state.cars.every((c,i)=>c.x===starts[i].x && (c.speed>0 ? c.x>road.center : c.x<road.center)));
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
      const street=curbside.state.crumbs.filter(crumb=>crumb.x>road.left&&crumb.x<road.right);
      assert.equal(street.length,5);
      const laneCrumb=street.find(crumb=>crumb.x===152&&crumb.y===146);
      Object.assign(curbside.state.bird,{x:146,y:146});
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
      const colors=new Set(), rectangles=[];
      const scales=[], ctx={
        save(){},restore(){},translate(){},scale(x,y){scales.push([x,y]);},
        fillRect(...p){assert.ok(p.every(Number.isInteger));colors.add(this.fillStyle);rectangles.push([this.fillStyle,...p]);},
      };
      const pixels=new Pixels(ctx),w=createBlackbird();
      for(const dt of [0,1,20]){
        if(dt)move(w,dt,{x:1,rightTrigger:1});
        w.draw(pixels);
      }
      assert(blackbirdSpriteScale<.32);
      assert.deepEqual(scales,Array.from({length:3},()=>[blackbirdSpriteScale,blackbirdSpriteScale]));
      assert(rectangles.some(([color,x,y,w,h])=>color==="#5c655d"&&x===road.left&&y===0&&w===1&&h===180));
      assert(rectangles.some(([color,x,y,w,h])=>color==="#4f5d53"&&x===road.right-1&&y===0&&w===1&&h===180));
      blackbird.preview(pixels,.4);
      assert.ok(colors.size>42);
      assert.ok(colors.has("#d69d4b")&&colors.has("#f1bd61"),"adult orange bill is rendered");
    });
  } finally {await vite.close();}
});
