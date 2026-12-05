import test from "node:test";
import assert from "node:assert/strict";
import {createVolley,volley} from "../public/atletica/volley.js";
const neutral = {x:0,y:0,rx:0,ry:0,l2:0,r2:0,a:false,b:false,ap:false,bp:false};

const tick=1/120;
function serve(game){
  game.step(tick,neutral);
  game.step(tick,{...neutral,ry:-1});
  assert.equal(game.state.phase,"rally");
}
function fixture({contacts=0,x=-28,y=0,z=13,air=0,vz=-7}={}){
  const game=volley[0].create(),s=game.state;
  serve(game);
  for(let n=0;n<27;n++)game.step(tick,neutral);
  Object.assign(s,{phase:"rally",receiving:0,expected:0,contacts,lastHit:contacts===0?2:1});
  Object.assign(s.players[0],{x,y,z:air,jv:0,dx:0,dy:0});
  Object.assign(s.ball,{x,y,z,vx:0,vy:0,vz});
  return game;
}
const floor=b=>{
  const seconds=(b.vz+Math.sqrt(b.vz*b.vz+252*b.z))/126;
  return {x:b.x+b.vx*seconds,y:b.y+b.vy*seconds};
};
const peak=b=>b.z+Math.max(0,b.vz)**2/252;

test("Beach volley serves with the right stick and has no button-based ball contact",()=>{
  const game=volley[0].create(),s=game.state;
  assert.deepEqual(s.players.map(p=>p.team),[0,0,1,1]);
  assert.match(game.status(), /RS ↑ · Batti/);
  game.step(tick,{...neutral,ap:true,bp:true});
  assert.equal(s.phase,"serve");
  serve(game);
  const contact=fixture();
  contact.step(tick,{...neutral,ap:true,bp:true});
  assert.equal(contact.state.lastHit,2);
  contact.step(tick,{...neutral,ry:1});
  assert.equal(contact.state.call,"Bagher");
});

test("pressing R2 on a near-net return blocks with the raised hand",()=>{
  const game=fixture({x:-7,y:0,z:30,air:10,vz:-4}),s=game.state;
  Object.assign(s.ball,{x:-5,y:0,vx:-7});
  game.step(tick,{...neutral,r2:1});
  assert.equal(s.call,"Muro");assert.equal(s.receiving,1);assert.equal(s.lastHit,0);
});

function pass({rx=0,ry=1,hold=0}){
  const game=fixture({z:35,contacts:0}),s=game.state;
  const input={...neutral,rx,ry};
  for(let n=0;n<hold;n++){
    Object.assign(s.ball,{z:43,vz:0});
    game.step(tick,input);
  }
  Object.assign(s.ball,{x:s.players[0].x,y:s.players[0].y,z:13,vz:-7});
  game.step(tick,input);
  assert.equal(s.lastHit,0);assert.equal(s.receiving,0);assert.equal(s.expected,1);
  return {s,peak:peak(s.ball),floor:floor(s.ball)};
}

test("a sustained downward reception lifts the ball and different angles steer it",()=>{
  const tap=pass({rx:.4}), hold=pass({rx:.4,hold:90});
  assert.equal(hold.s.call,"Bagher");
  assert(hold.peak>tap.peak+19,"long hold must be visibly higher");
  assert(pass({rx:-.8}).floor.x<pass({rx:.8}).floor.x-42);
});
test("an upward lift is higher when steeper and responds to directional angle",()=>{
  const straight=pass({ry:-1}),angled=pass({rx:-.9,ry:-.40});
  assert.equal(straight.s.call,"Palleggio");
  assert(straight.peak>50);
  assert(straight.peak>angled.peak+10);
  assert(angled.floor.x<straight.floor.x-26);
});
test("short buffered bagher survives recentering just before touch",()=>{
  const game=fixture({z:17,vz:-9}),s=game.state;
  game.step(tick,{...neutral,rx:-.8,ry:.7});
  assert.equal(s.lastHit,2);
  for(let n=0;n<25&&s.lastHit!==0;n++)game.step(tick,neutral);
  assert.equal(s.call,"Bagher");assert(floor(s.ball).x<-62);
});

function spike(ax,ay,power=1){
  const game=fixture({contacts:2,x:-22,y:0,z:45,air:18}),s=game.state;
  const l=Math.hypot(ax,ay);
  const input={...neutral,rx:ax/l*power,ry:ay/l*power};
  for(let n=0;n<10;n++)game.step(tick,input);
  assert.equal(s.lastHit,1,"winding up is not the shot");
  assert(s.wind?.power>0);
  assert(s.aim?.x>0,"crosshair is on the other half");
  assert(s.ball.z>33,"ball is still hittable");
  const marker={...s.aim};
  game.step(tick,neutral);
  assert.equal(s.call,"Schiacciata");
  assert.equal(s.receiving,1);
  const f=floor(s.ball);
  assert(Math.abs(f.x-marker.x)<.12 &&Math.abs(f.y-marker.y)<.12);
  return {...f,speed:Math.hypot(s.ball.vx,s.ball.vy)};
}

test("spike charges opposite the target, releases only on center, and larger pull gives more speed",()=>{
  const left=spike(-.8,1),right=spike(-.8,-1);
  assert(left.y<-30 && right.y>30);
  const strong=spike(-1,0),weak=spike(-1,0,.49);
  assert(Math.abs(strong.x-weak.x)<.12);
  assert(strong.speed>weak.speed*1.25);
  assert(spike(1,0).x<26,"reverse pull allows a short spike");
});
test("R2 jumps high enough to meet a lofted ball",()=>{
  const game=fixture({z:55,vz:3,contacts:2}),s=game.state;
  let max=0;
  for(let n=0;n<110;n++){
    Object.assign(s.ball,{z:55,vz:3});
    game.step(tick,{...neutral,r2:1});
    max=Math.max(max,s.players[0].z);
  }
  assert(max>=28);
});

test("sand keeps alternating grounded prints, leaves a pair on landing, and fades",()=>{
  const game=volley[0].create(),s=game.state;
  for(let n=0;n<80;n++)game.step(1/120,{...neutral,x:1});
  assert(s.tracks.length>=3);
  assert(s.tracks[0].y!==s.tracks[1].y);
  const count=s.tracks.length;
  const p=s.players[0];Object.assign(p,{z:8,jv:8,dx:0,dy:0});
  for(let n=0;n<10;n++)game.step(1/120,{...neutral,x:1});
  assert.equal(s.tracks.length,count);
  for(let n=0;n<120&&p.z>0;n++)game.step(1/120,neutral);
  assert.equal(s.tracks.filter(f=>f.landed).length,2);
  let fillStyles=new Set();
  const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>{if(key==="fillStyle")fillStyles.add(value);target[key]=value;return true;}});
  game.draw(ctx);
  assert(fillStyles.has("#98704d"));
  for(let n=0;n<420;n++)game.step(1/20,neutral);
  assert.equal(s.tracks.length,0);
});

test("the normal 2v2 drill supports a complete bagher, set and charged spike without fixtures",()=>{
  const game=volley[0].create(),s=game.state, calls=new Set();
  const axis=x=>Math.max(-1,Math.min(1,x));
  let charged=false;
  for(let n=0;n<2800&&s.score[0]===0;n++){
    const p=s.players[0], b=s.ball, i={...neutral};
    if(s.phase==="serve" && s.server===0 && n%10===8)i.ry=-1;
    if(s.phase==="rally"&&s.receiving===0&&s.expected===0&&s.lastHit!==0){
      const level=s.contacts>=2?28:10;
      const t=(b.vz+Math.sqrt(Math.max(0,b.vz*b.vz+252*(b.z-level))))/126;
      i.x=axis((b.x+t*b.vx-p.x)/8);i.y=axis((b.y+t*b.vy-p.y)/8);
      if(s.contacts<2){i.ry=1;charged=false;}
      else {
        const d=Math.hypot(p.x-b.x,p.y-b.y);
        if(b.vz<0&&t<.67)i.r2=1;
        if(p.z>3 || p.jv>13){
          if(!(charged&&b.z-p.z<30&&b.z-p.z>12&&d<19&&b.vz<22)){
            i.rx=-.65;i.ry=.76;charged=true;
          }
        } else charged=false;
      }
    }
    game.step(tick,i);
    calls.add(s.call);
  }
  assert(s.score[0]>0);
  for(const name of ["Bagher","Palleggio","Schiacciata"])assert(calls.has(name),name);
});

test("L2 changes blue player once per press and transfers serve, motion and jump",()=>{
  const game=volley[0].create(),s=game.state;
  const [first,second]=s.players;
  const baseline=first.x;
  game.step(tick,{...neutral,l2:.25});
  assert.equal(s.controlled,1);
  assert.deepEqual(s.players.map(p=>p.human),[false,true,false,false]);
  assert.equal(s.server,1);
  assert.equal(second.x,baseline);
  const x=second.x;
  for(let n=0;n<40;n++)game.step(tick,{...neutral,l2:1,x:1});
  assert.equal(s.controlled,1);
  assert(second.x>x+5);
  assert.equal(first.x,first.homeX);
  game.step(tick,{...neutral,ry:-1});
  assert.equal(s.phase,"rally");
  assert.equal(s.lastHit,1);
  game.step(tick,{...neutral,r2:1});
  assert(second.z>0);
  assert.equal(first.z,0);
  game.step(tick,{...neutral,l2:1});
  assert.equal(s.controlled,0);
});

test("after a switch, CPU handles the first contact and the new human can play the second",()=>{
  const game=fixture(),s=game.state;
  game.step(tick,{...neutral,l2:1});
  assert.equal(s.controlled,1);
  assert.equal(s.lastHit,0);
  assert.equal(s.expected,1);
  assert.equal(s.contacts,1);
  const second=s.players[1];
  for(let n=0;n<30;n++)game.step(tick,neutral);
  Object.assign(s.ball,{x:second.x,y:second.y,z:16,vx:0,vy:0,vz:-4});
  game.step(tick,{...neutral,ry:-1});
  assert.equal(s.lastHit,1);
  assert.equal(s.call,"Palleggio");
  assert.equal(s.expected,0);
});

test("the controlled jump smoothly slows the rally and the stick still aims on the next step",()=>{
  const game=fixture({contacts:2,z:53,vz:6}),s=game.state;
  const [p]=s.players;
  const neutralGame=fixture({contacts:2,z:53,vz:6}), regular=neutralGame.state;
  // A ball high over our court, away from any automatic contact.
  Object.assign(s.ball,{x:-70,vx:15});
  Object.assign(regular.ball,{x:-70,vx:15});
  for(let n=0;n<36;n++){
    game.step(tick,{...neutral,r2:n===0?1:0});
    neutralGame.step(tick,neutral);
  }
  assert(p.z>9);
  assert(s.timeScale>=.80&&s.timeScale<.81);
  assert.equal(regular.timeScale,1);
  assert(s.ball.x<regular.ball.x-.5);
  game.step(tick,{...neutral,rx:-1,ry:.3});
  const aimY=s.aim.y;
  game.step(tick,{...neutral,rx:-1,ry:-.3});
  assert(s.aim.y>aimY+10,"aim updates on the very next real input step");
  for(let n=0;n<250&&(p.z>0||s.timeScale<.999);n++){
    Object.assign(s.ball,{x:-70,z:53,vz:6});
    game.step(tick,neutral);
  }
  assert.equal(p.z,0);
  assert.equal(s.timeScale,1);
});

test("CPU jumps do not slow play and an airborne switch or point clears the effect",()=>{
  const game=fixture({contacts:2,z:53,vz:6}),s=game.state;
  const [first,second,,opponent]=s.players;
  Object.assign(opponent,{z:12,jv:30});
  game.step(tick,neutral);
  assert.equal(s.timeScale,1);
  for(let n=0;n<31;n++)game.step(tick,{...neutral,r2:1});
  assert(first.z>0&&s.timeScale<.83);
  game.step(tick,{...neutral,l2:1});
  assert.equal(s.controlled,1);
  assert.equal(second.z,0);
  assert.equal(s.timeScale,1);
  for(let n=0;n<30;n++)game.step(tick,{...neutral,r2:1});
  assert(second.z>0&&s.timeScale<.83);
  Object.assign(s.ball,{z:.02,vz:-50});
  game.step(tick,neutral);
  assert.equal(s.phase,"point");
  assert.equal(s.timeScale,1);
});

test("national kit, labels and target score apply to a standalone match",()=>{
  const results=[];
  const game=createVolley({
    home:{name:"Italia",color:"#1248af",light:"#fffffb"},
    away:{name:"Brasile",color:"#e5df18",light:"#369e60"},
    targetScore:3,
    onMatchEnd:result=>results.push(result),
  }),s=game.state;
  const colors=new Set();
  const ctx=new Proxy({},{
    get:(t,k)=>t[k]??(()=>{}),
    set:(t,k,v)=>{if(k==="strokeStyle"||k==="fillStyle")colors.add(v);t[k]=v;return true;},
  });
  assert.match(game.status(),/^Italia 0 : 0 Brasile/);
  game.draw(ctx);
  for(const color of ["#1248af","#fffffb","#e5df18","#369e60"])assert(colors.has(color));
  function winRally(){
    serve(game);
    Object.assign(s.ball,{x:40,y:0,z:.02,vx:0,vy:0,vz:-20});
    game.step(tick,neutral);
  }
  s.score=[2,2];
  winRally();
  assert.equal(s.phase,"point","a one-point margin is insufficient");
  assert.deepEqual(results,[]);
  game.step(tick,{...neutral,ap:true});
  winRally();
  assert.equal(s.phase,"match");
  assert.deepEqual(results,[{winner:0,score:[4,2]}]);
  assert.match(game.status(),/^Italia 4 : 2 Brasile/);
  game.step(tick,{...neutral,ap:true});
  assert.equal(s.phase,"match","standalone owner handles next match explicitly");
  assert.equal(results.length,1);
});

test("practice repeats real no-score ball feeds and allows dedicated serves",()=>{
  const game=createVolley({training:true,onMatchEnd:()=>assert.fail("training never ends a match")}),s=game.state;
  assert.equal(s.server,2);
  assert.match(game.status(),/^Allenamento/);
  for(let n=0;n<100;n++)game.step(tick,neutral);
  assert.equal(s.phase,"rally");
  assert.equal(s.receiving,0);
  assert.equal(s.expected,0);
  Object.assign(s.ball,{x:-40,y:0,z:.02,vx:0,vy:0,vz:-20});
  game.step(tick,neutral);
  assert.equal(s.phase,"point");
  assert.deepEqual(s.score,[0,0]);
  for(let n=0;n<110;n++)game.step(tick,neutral);
  assert.equal(s.phase,"serve");
  assert.equal(s.server,2);
  assert.doesNotMatch(game.status(),/0 : 0/);
  const ownServe=createVolley({training:"serve"});
  assert.equal(ownServe.state.server,0);
  serve(ownServe);
});

test("the spike drill feeds a reachable teammate set",()=>{
  const game=createVolley({training:"spike"}),s=game.state;
  assert.equal(s.phase,"rally");
  assert.equal(s.lastHit,1);
  assert.equal(s.contacts,2);
  assert.equal(s.expected,0);
  assert(s.ball.vz>30);
  const p=s.players[0];
  let released=false;
  for(let n=0;n<400;n++){
    const i={...neutral};
    const b=s.ball;
    const t=(b.vz+Math.sqrt(Math.max(0,b.vz*b.vz+252*(b.z-28))))/126;
    if(!released&&b.vz<0&&t<.67)i.r2=1;
    if(p.z>3 || p.jv>13){
      const inReach=b.z-p.z<30&&b.z-p.z>12&&Math.hypot(p.x-b.x,p.y-b.y)<19&&b.vz<22;
      if(!(s.wind && inReach)&&!released)i.rx=-.85;
      else released=true;
    }
    game.step(tick,i);
    if(s.call==="Schiacciata"&&s.lastHit===0)break;
  }
  assert.equal(s.call,"Schiacciata");
  assert.equal(s.lastHit,0);
});
