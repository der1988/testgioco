import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";

const idle={x:0,y:0,rx:0,ry:0};
const step=(g,n,i={})=>{for(let k=0;k<n;k++)g.step(1/120,{...idle,...i})};
test("Giocoliere sandbox, catches and gesture-driven throws",async t=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false}});
  try{
    const {createJuggler,juggler}=await vite.ssrLoadModule("/src/games/juggler.ts");
    await t.test("one held ball; neutral, lateral motion and an unaimed lift don't launch it",()=>{
      const g=createJuggler();
      step(g,100,{y:-1});step(g,100,{x:1});step(g,100);
      assert.equal(g.state.orbs.length,1);
      assert.equal(g.state.orbs[0].hand,0);
      assert(!g.state.hands[0].armed);
    });
    await t.test("a hand dip and faster upswing make a higher arc; gravity brings the ball down",()=>{
      function throwWith(y){
        const g=createJuggler(), b=g.state.orbs[0];
        step(g,30,{y:.8});assert(g.state.hands[0].armed);
        for(let i=0;i<80&&b.hand>=0;i++)step(g,1,{y});
        assert.equal(b.hand,-1);
        assert(b.vy<0);
        const speed=b.vy, spawn=b.y;
        let highest=b.y;
        for(let j=0;j<170&&b.hand===-1;j++){
          step(g,1,{y});highest=Math.min(highest,b.y);
        }
        assert(b.y>highest+5);
        return {speed,height:spawn-highest};
      }
      const soft=throwWith(-.25), hard=throwWith(-.95);
      assert(hard.speed<soft.speed-12&&hard.height>soft.height+8);
    });
    await t.test("alternating cups catch by trajectory and can repeat a two-hand exchange",()=>{
      const g=createJuggler(),b=g.state.orbs[0];
      step(g,35,{y:.77});step(g,15,{y:-.8});
      assert.equal(b.hand,-1);
      step(g,220);assert.equal(b.hand,1);
      step(g,35,{ry:.77});step(g,15,{ry:-.8});
      assert.equal(b.hand,-1);
      step(g,220);assert.equal(b.hand,0);
    });
    await t.test("a miss bounces and stays on the floor until the hand collects it",()=>{
      const sound=[];
      const g=createJuggler({effect(){},sound(k){sound.push(k);}});
      const b=g.state.orbs[0];
      step(g,32,{y:.8});step(g,12,{x:-1,y:-.88});step(g,240,{x:-1,rx:-1,ry:-1});
      assert(sound.includes("bounce"));
      step(g,460);
      assert.equal(b.hand,-1);
      assert.equal(b.y,144.5);
      if(b.x<=160)step(g,100,{x:(b.x-115)/50,y:1});
      else step(g,100,{rx:(b.x-205)/50,ry:1});
      assert.equal(b.hand,b.x<=160?0:1);
      assert(sound.includes("elastic"));
      assert(juggler.create({effect(){},sound(){}}).sandbox);
    });
    await t.test("four balls split between palms; each upswing throws just one",()=>{
      const g=createJuggler();
      for(let i=0;i<9;i++)step(g,1,{pressed:key=>key==="a"});
      const count=n=>g.state.orbs.filter(b=>b.hand===n).length;
      assert.equal(g.state.orbs.length,4);
      assert.equal(count(0),2);
      assert.equal(count(1),2);
      const leftBalls=g.state.orbs.filter(b=>b.hand===0);
      assert(Math.abs(leftBalls[0].x-leftBalls[1].x)>=8);
      step(g,32,{y:.8});step(g,17,{y:-1});
      assert.equal(count(0),1);
      assert.equal(count(1),2);
      assert.equal(count(-1),1);
    });
    await t.test("both outer edges are reachable and a hand can collect its second ball, never its third",()=>{
      for(const [side,x] of [[0,66],[1,254]]){
        const g=createJuggler();
        for(let i=0;i<3;i++)step(g,1,{pressed:key=>key==="a"});
        const owned=g.state.orbs.filter(b=>b.hand===side);
        const low=side===0?{x:-1,y:1}:{rx:1,ry:1};
        const floorAt=b=>Object.assign(b,{hand:-1,x,y:144.5,vx:0,vy:0,age:1,rest:1});
        floorAt(owned[1]);
        step(g,60);
        assert.equal(owned[1].hand,-1);
        step(g,80,low);
        assert.equal(owned[1].hand,side);
        const other=g.state.orbs.find(b=>b.hand!==side);
        floorAt(other);
        step(g,80,low);
        assert.equal(other.hand,-1);
      }
    });
    await t.test("full frame renders without invalid geometry",()=>{
      const box=[];
      const pix=new Proxy({},{
        get(_,k){return (...args)=>{for(const n of args)if(typeof n==="number")assert(Number.isFinite(n));box.push(k)}}
      });
      const g=createJuggler();
      g.draw(pix);assert(box.length>120);
      step(g,32,{y:.7});step(g,50,{x:.1,y:-.8});
      g.draw(pix);assert(box.includes("disk")&&box.includes("line"));
    });
  }finally{await vite.close();}
});
