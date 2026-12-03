import test from "node:test";
import assert from "node:assert/strict";
import { createShoppers } from "../public/circuito/shoppers.js";
import { layout } from "../public/circuito/lot.js";

const distance = (x,y,x2,y2)=>Math.hypot(x-x2,y-y2);
const carPose=(x,y,vx=0,vy=0,angle=Math.atan2(vy,vx))=>({x,y,vx,vy,angle,speed:Math.hypot(vx,vy),width:12,length:22});
function idle(world,seconds,obs){
  for(let i=0;i<Math.round(seconds*60);i++)world.step(1/60,null,obs);
}
function boxDistance(p,o) {
  const x = p.x-o.x, y = p.y-o.y, f = Math.cos(o.angle || 0), s = Math.sin(o.angle || 0);
  return Math.hypot(Math.max(0,Math.abs(x*f+y*s)-o.length/2),Math.max(0,Math.abs(y*f-x*s)-o.width/2));
}
test("walkers and cart routes move around the real parking lot without occupying the spawn or parked cars",()=>{
  const world=createShoppers(layout);
  const pts=world.state.people.map(p=>[p.x,p.y]);
  assert.ok(world.state.people.some(p=>p.carry==="cart"&&p.cart));
  assert.ok(world.state.people.every(p=>distance(p.x,p.y,layout.spawn.x,layout.spawn.y)>32));
  for(let i=0;i<1200;i++){
    world.step(1/60,null);
    for(const p of world.state.people){
      for(const o of layout.obstacles){
        assert.ok(boxDistance(p,o)>3.15);
        if(p.cart) assert.ok(boxDistance(p.cart,o)>4.55);
      }
    }
  }
  assert.ok(world.state.people.every((p,i)=>distance(p.x,p.y,...pts[i])>19));
  world.reset();
  assert.deepEqual(world.state.people.map(p=>[p.x,p.y]),pts);
  assert.equal(world.state.props.length,0);
});
test("a fast swept contact causes a brief fall and a sliding bag, then the shopper recovers",()=>{
  const world=createShoppers(layout), p=world.state.people[0];
  const {x,y}=p;
  world.step(1/120,carPose(x-23,y,180,0),[]);
  world.step(.25,carPose(x+22,y,180,0),[]);
  assert.ok(p.fall>.27);
  assert.equal(p.carry,null);
  const bag=world.state.props.find(q=>q.kind==="bag");
  assert.ok(bag);
  const parked={...bag};
  assert.ok(Math.hypot(bag.vx,bag.vy)>3);
  assert.equal(world.state.events.length,0); // never a human impact cue
  idle(world,1.8,[]);
  assert.ok(p.fall<.03);
  assert.ok(distance(bag.x,bag.y,parked.x,parked.y)>1.5);
  const px=p.x,py=p.y;
  idle(world,1,[]);
  assert.ok(distance(p.x,p.y,px,py)>4);
});
test("striking just the front of a cart uncouples it and it rolls and turns independently",()=>{
  const world=createShoppers(layout), p=world.state.people[1];
  const {x,y}=p, c={...p.cart};
  const toward=Math.sign(c.x-x) || 1, cx=c.x+toward*2.7;
  world.step(1/120,carPose(cx,y+24,0,-135),[]);
  world.step(.23,carPose(cx,y-7,0,-135),[]);
  assert.equal(p.carry,null);
  assert.ok(p.fall<.15);
  assert.ok(world.state.events.some(e=>e.kind==="detach"));
  const cart=world.state.props.find(q=>q.kind==="cart");
  assert.ok(cart);
  const data={...cart};
  idle(world,.5,[]);
  assert.ok(distance(cart.x,cart.y,data.x,data.y)>4);
  assert.ok(Math.abs(cart.angle-data.angle)>.06);
  assert.ok(distance(cart.x,cart.y,p.x,p.y)>4);
});
test("a parked car in live solids causes steering, not repeated knocks or loss of a bag",()=>{
  const world=createShoppers(layout), p=world.state.people[0];
  const obstacle={kind:"car",...carPose(p.x+13,p.y,0,0,0)};
  idle(world,3,[obstacle]);
  assert.ok(boxDistance(p,obstacle)>3.15);
  assert.equal(p.carry,"bag");
  assert.equal(p.fall,0);
  assert.equal(world.state.events.length,0);
});
