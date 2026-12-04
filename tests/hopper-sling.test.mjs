import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hopWorld, surfaceJumpDirection } from '../public/insect/jump.js';
const frame = 1 / 120;
function launch(pull, hold = 1) {
  const world = hopWorld({ sling: true });
  const events = [];
  for (let j = 0; j < hold; j++) world.step(frame, { x: 0, y: 0, aim: pull });
  const charge = world.state.charge;
  assert.equal(world.state.support, 'floor');
  world.step(0, { x: 0, y: 0 }, e => events.push(e));
  assert.deepEqual(events, ['launch']);
  assert.equal(world.state.support, undefined);
  return { world, charge };
}
test('pull-and-release launches opposite the right stick with displacement-based power', () => {
  const weak = launch({ x: -.2, y: .4 });
  const full = launch({ x: -.45, y: .9 });
  assert(full.world.state.vx > 0 && full.world.state.vy < 0);
  assert(full.charge > weak.charge);
  assert(Math.hypot(full.world.state.vx, full.world.state.vy) > Math.hypot(weak.world.state.vx, weak.world.state.vy));
  assert.equal(launch({ x: -.2, y: .4 }, 120).charge, weak.charge, 'holding does not increase charge');
  assert(launch({ x: .45, y: .9 }).world.state.vx < 0);
});
test('neutral input and airborne stick movement cannot cause additional jumps', () => {
  const world = hopWorld({ sling: true });
  let count = 0;
  for (let j = 0; j < 20; j++) world.step(frame, { x: 0, y: 0, aim: { x: .04, y: .08 } }, () => count++);
  assert.equal(count, 0);
  const flight = launch({ x: -.45, y: .9 }).world;
  flight.step(0, { x: 0, y: 0, aim: { x: 1, y: 0 } });
  flight.step(0, { x: 0, y: 0 }, () => count++);
  assert.equal(count, 0);
});


test('R2 reduces launch velocity to one half only while held at release', () => {
  const launch = (heldAtRelease) => {
    const world = hopWorld({ sling: true });
    world.step(0, { x: 0, y: 0, aim: { x: -.6, y: .8 }, lowJump: true });
    world.step(0, { x: 0, y: 0, lowJump: heldAtRelease });
    return world.state;
  };
  const normal = launch(false), low = launch(true);
  assert(Math.abs(low.vx * 2 - normal.vx) < 1e-9);
  assert(Math.abs(low.vy * 2 - normal.vy) < 1e-9);
  const world = hopWorld({ sling: true });
  world.step(0, { x: 0, y: 0, lowJump: true });
  assert.equal(world.state.lowJump, true);
  world.step(0, { x: 0, y: 0 });
  assert.equal(world.state.lowJump, false);
});


test('all support surfaces allow the full outward 160-degree jump arc', () => {
  const surfaces = [
    ['floor', {x: 0, y: -1}, {x: 160, y: 161}],
    ['ceiling', {x: 0, y: 1}, {x: 160, y: 13}],
    ['left', {x: 1, y: 0}, {x: 14, y: 90}],
    ['right', {x: -1, y: 0}, {x: 306, y: 90}],
  ];
  for (const [support, normal, position] of surfaces) {
    for (let degrees = -180; degrees <= 180; degrees += 5) {
      const radians = degrees * Math.PI / 180;
      const desired = {x: Math.cos(radians), y: Math.sin(radians)};
      const direction = surfaceJumpDirection(desired, support);
      assert(direction.x * normal.x + direction.y * normal.y >= Math.sin(Math.PI / 18) - 1e-9);
      if (desired.x * normal.x + desired.y * normal.y >= Math.sin(Math.PI / 18)) {
        assert(Math.hypot(direction.x - desired.x, direction.y - desired.y) < 1e-9);
      }
      for (const lowJump of [false, true]) {
        const world = hopWorld({sling: true});
        Object.assign(world.state, position, {support});
        world.step(0, {x: 0, y: 0, aim: {x: -desired.x, y: -desired.y}, lowJump});
        world.step(frame, {x: 0, y: 0, lowJump});
        assert.equal(world.state.support, undefined, `${support} ${degrees} low=${lowJump}`);
      }
    }
  }
});

test('gallery corners transfer the contact from floor to wall to ceiling', () => {
  const world = hopWorld({ sling: true });
  const start = () => ({ x: 14.2, y: 161, support: 'floor', ledge: undefined });
  Object.assign(world.state, start());
  world.step(frame, { x: -1, y: 0 });
  assert.equal(world.state.support, 'left');
  assert.equal(world.state.angle, Math.PI/2);
  assert.equal(world.state.x, 14);
  for (let i=0; i<330; i++) world.step(frame, { x: 0, y: -1 });
  assert.equal(world.state.support, 'ceiling');
  assert.equal(world.state.angle, Math.PI);
  assert.equal(world.state.y, 13);
});

test('ledge tops, undersides and lateral faces attach at the rendered contact plane', async () => {
  const { advanceFlight, ledgeHeight, ledges, hopperFootGap: gap } = await import('../public/insect/jump.js');
  const [x,y,w] = ledges[0];
  const cases = [
    [{x:x+20,y:y-gap-1,vx:0,vy:200}, 'floor', {x:x+20,y:y-gap},0],
    [{x:x+20,y:y+ledgeHeight+gap+1,vx:0,vy:-200},'ceiling',{x:x+20,y:y+ledgeHeight+gap},Math.PI],
    [{x:x-gap-1,y:y+2,vx:200,vy:0},'right',{x:x-gap},-Math.PI/2],
    [{x:x+w+gap+1,y:y+2,vx:-200,vy:0},'left',{x:x+w+gap},Math.PI/2],
  ];
  for (const [from, support, point, angle] of cases) {
    const world=hopWorld({sling:true});
    const result=advanceFlight(from, frame);
    assert.equal(result.ledge,0);
    assert.equal(result.support,support);
    assert.equal(result.angle,angle);
    for(const axis of Object.keys(point)) assert.equal(result[axis], point[axis]);
    Object.assign(world.state,{...from,support:undefined});
    world.step(frame,{x:0,y:0});
    const landed={...world.state};
    for(let i=0;i<5;i++)world.step(frame,{x:0,y:0});
    assert.deepEqual(world.state,landed);
  }
});

test('the restored grasshopper sprite aligns its lowest painted point to the surface', async () => {
  const { drawGrasshopper } = await import('../public/insect/art.js');
  let angle, scale, faceEnd;
  const g = {
    save(){}, restore(){}, translate(){},
    rotate(v){angle=v;}, scale(_, v){scale=v;},
    fillRect(_,y,__,h){faceEnd=Math.max(faceEnd,(y+h)*scale);},
  };
  for (const [support,rotation] of [['floor',0],['left',Math.PI/2],['ceiling',Math.PI],['right',-Math.PI/2]]) {
    for(const charge of [0,.5]){
      faceEnd=-Infinity;
      drawGrasshopper(g,{x:14,y:90,support,charge,facing:1,angle:rotation},0);
      assert.equal(angle,rotation);
      assert(Math.abs(faceEnd-4)<1e-8);
    }
  }
});

test('charged facing follows the local wall tangent and keeps that pose on release', () => {
  for (const [support,angle,x,face] of [['left',Math.PI/2,14,-1],['right',-Math.PI/2,306,1]]) {
    const world=hopWorld({sling:true});
    const inward = support === 'left' ? -1 : 1;
    Object.assign(world.state,{x,y:90,support,angle});
    world.step(0,{x:0,y:0,aim:{x:inward*.4,y:.9}});
    assert.equal(world.state.facing,face);
    world.step(0,{x:0,y:0});
    assert.equal(world.state.facing,face);
    assert(world.state.vy<0);
  }
});
