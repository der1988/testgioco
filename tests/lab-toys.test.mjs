import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";

const idle={x:0,y:0,rx:0,ry:0};
const step=(g,n,i={})=>{for(let k=0;k<n;k++)g.step(1/120,{...idle,...i})};

test("two active workshop toys and the archived bicycle remain untimed sandboxes",async t=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false}});
  try{
    const {workshopToyEntries}=await vite.ssrLoadModule("/src/catalog.ts");
    assert.deepEqual(workshopToyEntries.map(cart=>cart.name),["OFFICE SKATER","POTTER"],
      "the bicycle stays out of the playable workshop catalog");
    const {createBikeBalance,bikeBalance}=await vite.ssrLoadModule("/src/games/bike-balance.ts");
    const {createOfficeSkater,officeSkater}=await vite.ssrLoadModule("/src/games/office-skater.ts");
    const {createPotter,potter}=await vite.ssrLoadModule("/src/games/potter.ts");
    await t.test("bicycle holds brake under pedal, steers only on a roll, and the rider can counterlean",()=>{
      const still=createBikeBalance(),full=createBikeBalance(),balance=createBikeBalance(),lean=createBikeBalance();
      step(still,180,{rightTrigger:.4,leftTrigger:1,x:.7,rx:-.1});
      assert(Math.abs(still.state.speed)<.5);
      assert(Math.abs(still.state.heading)<.05);
      step(full,180,{rightTrigger:.68,x:.4});
      assert(full.state.distance>18);assert(full.state.heading>.25);
      step(lean,140,{rx:.85});
      step(balance,140,{rx:-.12});
      assert(lean.state.foot!==0||Math.abs(lean.state.lean)>.25);
      assert(Math.abs(balance.state.lean)<Math.abs(lean.state.lean));
    });
    await t.test("chair strokes coast and independently steer; drag only when shoes stay down",()=>{
      const left=createOfficeSkater(),right=createOfficeSkater(),coast=createOfficeSkater(),drag=createOfficeSkater();
      step(left,38,{leftTrigger:1});step(right,38,{rightTrigger:1});
      assert(left.state.spin<0);assert(right.state.spin>0);
      step(coast,30,{leftTrigger:.8,rightTrigger:.8});step(drag,30,{leftTrigger:.8,rightTrigger:.8});
      const initial=coast.state.x;
      step(coast,75);step(drag,75,{leftTrigger:.8,rightTrigger:.8});
      assert(coast.state.x>initial+13);
      assert(Math.abs(coast.state.vx)>Math.abs(drag.state.vx)*1.5);
      assert(Math.abs(coast.state.spin)<.1);
    });
    await t.test("potter centres and raises spinning clay while conserving material; wheel has inertia",()=>{
      const g=createPotter(), plain=createPotter(), unstirred=createPotter();
      const sum=()=>g.state.rings.reduce((n,r)=>n+r.area,0);
      const volume=sum(),height=g.state.height;
      const wobble=g.state.rings[8].wobble;
      step(g,255,{rightTrigger:.7,x:.50,rx:-.50,y:-.04,ry:-.04});
      step(plain,255,{rightTrigger:.7});
      step(unstirred,255,{x:.50,rx:-.50,y:-.04,ry:-.04});
      for(let j=0;j<90;j++)step(g,1,{rightTrigger:.7,x:.51,rx:-.51,y:-.05-j*.006,ry:-.05-j*.006});
      assert(g.state.height>height+5);
      assert(g.state.height>plain.state.height+5);
      assert(g.state.height>unstirred.state.height+5);
      assert(g.state.rings[8].wobble<wobble*.75);
      assert.equal(sum(),volume);
      const speed=g.state.spin;
      step(g,20);
      assert(g.state.spin<speed&&g.state.spin>speed*.7);
      step(g,1,{pressed:key=>key==="d"});
      assert(Math.abs(g.state.height-height)<.001);assert.equal(sum(),volume);
    });
    await t.test("potter responds progressively to feather touches and draws ten distinct fingernails",()=>{
      const untouched=createPotter(), feather=createPotter(), gentle=createPotter();
      step(untouched,230,{rightTrigger:.61,x:.12,y:-.04});
      step(feather,230,{rightTrigger:.61,x:.19,y:-.04});
      step(gentle,230,{rightTrigger:.61,x:.23,y:-.04});
      assert(feather.state.rings[8].radius<untouched.state.rings[8].radius-.10);
      assert(gentle.state.rings[8].radius<feather.state.rings[8].radius-.12);
      assert(Math.abs(gentle.state.rings[0].radius-untouched.state.rings[0].radius)<.01);
      assert.equal(feather.state.rings.reduce((n,r)=>n+r.area,0),feather.state.volume);
      const nails=[];
      gentle.draw(new Proxy({},{
        get(_,k){return (...args)=>{if(k==="rect"&&args[4]==="#edc2a5")nails.push(args);};},
      }));
      assert.equal(nails.length,10);
      assert.equal(new Set(nails.map(([x,y])=>Math.round(x)+":"+Math.round(y))).size,10);
    });
    await t.test("potter starts from a larger solid lump, raises a hollow rim and keeps fingers on the contour",()=>{
      const g=createPotter(), original=Array.from({length:15},(_,j)=>{
        const u=j/14, radius=18+3.1*Math.sin(u*2.7)-u**12*5.7;
        return radius*radius*3.1;
      }).reduce((a,b)=>a+b,0);
      assert(g.state.volume>original*2);
      assert(g.state.rings.every(r=>r.inner===0));
      const rawWidth=Math.max(...g.surface().map(row=>row.r))*2;
      assert(rawWidth>60);
      step(g,240,{rightTrigger:.65,x:.52,rx:-.52,y:-.04,ry:-.04});
      for(let j=0;j<90;j++)step(g,1,{rightTrigger:.65,x:.53,rx:-.53,y:-.05-j*.006,ry:-.05-j*.006});
      assert(g.state.height>70);
      assert(g.state.rings.at(-1).inner>2.5);
      assert.equal(g.state.rings.reduce((n,r)=>n+r.area,0),g.state.volume);
      const offsets=[-5,-1,3,7], rows=g.surface();
      for(const [j,h] of g.state.hands.entries()){
        const side=j===0?-1:1;
        assert(h.force>.65);
        for(const [i,dy] of offsets.entries()){
          const y=h.y+dy, k=rows.findIndex(row=>y>=row.y);
          if(k<=0)continue;
          const a=rows[k-1],b=rows[k],f=(a.y-y)/(a.y-b.y);
          const tangent=(a.c+side*a.r)*(1-f)+(b.c+side*b.r)*f;
          assert(side*(h.x+side*h.tips[i]-tangent)>=.60);
        }
      }
      step(g,1,{pressed:key=>key==="d"});
      assert(g.state.rings.every(r=>r.inner===0));
      assert.equal(g.state.spin,0);
    });
    await t.test("valid render geometry in motion and no scoring UI",()=>{
      const output=[];
      const pix=new Proxy({},{
        get(_,k){return (...args)=>{for(const n of args)if(typeof n==="number")assert(Number.isFinite(n));output.push(k);};},
      });
      const fx={effect(){},sound(){}};
      for(const cart of [bikeBalance,officeSkater,potter]){
        output.length=0;
        const g=cart.create(fx);
        step(g,200,{x:.7,y:-.22,rx:-.59,ry:-.38,rightTrigger:.67,leftTrigger:.27});
        g.draw(pix);assert(output.length>100);assert(output.includes("line"));
        assert(g.sandbox);assert.equal(g.score(),0);assert.equal(g.outcome(),undefined);assert.equal(g.hud(),"");
      }
    });
  }finally{await vite.close();}
});
