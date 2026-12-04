import { ball, block, clamp, hit, type Ball, type Controls, type Point, type Services } from "../kit";
import type { Pixels } from "../pixels";
import { odd } from "./common";

const screen = { w: 320, h: 180, top: 24 };
export const pasture = { left: 13, top: 30, right: 543, bottom: 303 };
export const sheepPen = { left: 426, top: 99, right: 521, bottom: 226, gateTop: 140, gateBottom: 185 };
const entrance = { x: sheepPen.left, y: (sheepPen.gateTop + sheepPen.gateBottom) / 2 };
const { left, top, right, bottom, gateTop, gateBottom } = sheepPen;
const fence = [
  block(left, top, right - left + 3, 3),
  block(left, bottom, right - left + 3, 3),
  block(right, top, 3, bottom - top + 3),
  block(left, top, 3, gateTop - top),
  block(left, gateBottom, 3, bottom - gateBottom + 3),
];
const count = 9, rest = 2.45;
const firstWolf = 18, wolfInterval = 30, wolfVisit = 8.5;
type Wolf = Ball & { heading:number; stride:number; since:number; retreatAt?:number; exit:Point };
const barkRadius = (bark:number) => 12+(.65-bark)*150;
const grass = ["#6e905c", "#799763", "#88a46b", "#9cad73"];
const dogColor = "#c27a50", fleece = "#f3edd0";
type Sheep = Ball & { phase: number; sheltered: boolean; heading: number; stride: number };
type SheepdogFX = Pick<Services, "effect" | "sound">;
type View = { x: number; y: number };
type Art = Pick<Pixels, "rect">;
const noop: SheepdogFX = { effect() {}, sound() {} };
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mix = (a: number,b: number,q: number) => a+(b-a)*q;

function walk(animal: Ball, dt: number) {
  const x = animal.x, y = animal.y;
  animal.x = clamp(x + animal.vx * dt, pasture.left + animal.r, pasture.right - animal.r);
  if (fence.some((p) => hit(animal, p))) {
    animal.x = x;
    animal.vx = 0;
  }
  animal.y = clamp(y + animal.vy * dt, pasture.top + animal.r, pasture.bottom - animal.r);
  if (fence.some((p) => hit(animal, p))) {
    animal.y = y;
    animal.vy = 0;
  }
}

function wolfAt(edge:number, time:number):Wolf {
  const x = [177,302,92][edge % 3];
  const y = edge % 2===0 ? pasture.top+6 : pasture.bottom-6;
  return { ...ball(x,y,5), heading:edge%2===0?Math.PI/2:-Math.PI/2, stride:0, since:time, exit:{x,y} };
}
function advanceWolf(wolf:Wolf, sheep:readonly Sheep[], dog:Ball, bark:number, time:number, dt:number) {
  if(wolf.retreatAt===undefined && (
    (bark>.34 && gap(wolf,dog)<=barkRadius(bark)+wolf.r) || time-wolf.since>=wolfVisit || sheep.every(s=>s.sheltered)
  )){
    wolf.retreatAt=time;
    const dy = wolf.y-dog.y;
    const north = Math.abs(dy)>4 ? dy<0 : wolf.y<(pasture.top+pasture.bottom)*.5;
    wolf.exit={x:clamp(wolf.x+clamp((wolf.x-dog.x)*1.3,-65,65),pasture.left+6,left-20),
      y:north?pasture.top+6:pasture.bottom-6};
  }
  if(wolf.retreatAt!==undefined && (gap(wolf,wolf.exit)<8 || time-wolf.retreatAt>5)) return false;
  const exposed = sheep.filter(s=>!s.sheltered);
  const target = wolf.retreatAt!==undefined ? wolf.exit : exposed.reduce<Point>(
    (p,s)=>({x:p.x+Math.min(s.x,left-39)/exposed.length,y:p.y+s.y/exposed.length}),{x:0,y:0});
  const dx=target.x-wolf.x, dy=target.y-wolf.y, dist=Math.max(1,Math.hypot(dx,dy));
  const speed=wolf.retreatAt!==undefined ? 115 : clamp((dist-22)*2.6,0,66);
  const blend=1-Math.exp(-dt*7);
  wolf.vx=mix(wolf.vx,dx/dist*speed,blend);
  wolf.vy=mix(wolf.vy,dy/dist*speed,blend);
  if(Math.hypot(wolf.vx,wolf.vy)>3) wolf.heading=Math.atan2(wolf.vy,wolf.vx);
  const was={x:wolf.x,y:wolf.y};
  walk(wolf,dt);
  wolf.x=Math.min(left-17,wolf.x);
  wolf.stride+=gap(was,wolf)*.36;
  return true;
}

function toView(p: Point) {
  return {
    x: clamp(p.x - 150, 0, pasture.right + 15 - screen.w),
    y: clamp(p.y - 101, 0, pasture.bottom + 12 - screen.h),
  };
}
function spawn(random: () => number) {
  const dog = ball(63 + random() * 37, 128 + random() * 55, 4);
  const flock: Sheep[] = [];
  // Disjoint starting pockets prevent clumps from overlapping even on hostile seeds.
  // All pockets are west of the paddock in the single connected, obstacle-free field.
  const groups = [
    { x: 152 + random() * 47, y: 58 + random() * 70 },
    { x: 171 + random() * 62, y: 204 + random() * 55 },
    { x: 280 + random() * 71, y: 92 + random() * 136 },
  ];
  for (const [k, c] of groups.entries()) for (let j = 0; j < 3; j++) {
    const x = c.x + (j - 1) * 17 + (random() - .5) * 4;
    const y = c.y + (j === 1 ? -11 : 9) + (random() - .5) * 5;
    flock.push({ ...ball(x,y,4), phase: (k*3+j)*2.399+random(), sheltered: false,
      heading: (random()-.5)*Math.PI*2, stride: 0 });
  }
  return { dog, flock };
}

export function createSheepdogWorld(fx: SheepdogFX = noop, random = Math.random) {
  let round = spawn(random);
  const state = {
    ...round, view: toView(round.dog), home: 0, total: 0, completed: 0, barks: 0, bark: 0,
    heading: 0, stride: 0, panic: 0, time: 0, celebration: 0,
    locked:false, wolf:undefined as Wolf | undefined, nextWolf:firstWolf,
  };
  let footAt = 0, nextCall = 11 + random()*8, stepTravel = 0, bleatAt = 0, arrivalSoundAt = 0, wolfWave = 0;
  function step(dt: number,input: Controls) {
    dt=clamp(dt,0,.05);
    if(!dt) return;
    state.time += dt;
    if (state.celebration > 0) {
      state.celebration = Math.max(0,state.celebration-dt);
      if (state.celebration > 0) return;
      round = spawn(random);
      Object.assign(state, round, { view:toView(round.dog), home:0, bark:0, heading:0, stride:0, panic:0, locked:false, wolf:undefined, nextWolf:state.time+firstWolf });
      stepTravel=0;
    }
    const { dog, flock } = state, time=state.time;
    const alpha=1-Math.exp(-dt*9);
    state.locked=(input.rightTrigger ?? 0)>(state.locked?.3:.43);
    const speed=input.x&&input.y?105*Math.SQRT1_2:105;
    let x=input.x,y=input.y;
    if(state.locked){
      const vx=entrance.x-dog.x,vy=entrance.y-dog.y,r=Math.hypot(vx,vy);
      const ix=r>.01?vx/r:Math.cos(state.heading),iy=r>.01?vy/r:Math.sin(state.heading);
      // LS horizontal orbits the gate; vertical moves along its radius.
      // Blend in that polar frame so past tangential velocity does not
      // gradually send a pure orbit outward.
      const toward=mix(dog.vx*ix+dog.vy*iy,-y*speed,alpha);
      const tangent=mix(dog.vy*ix-dog.vx*iy,x*speed,alpha);
      const radial=r>.01 ? Math.max(-r+.01,-toward*dt) : 0;
      const theta=r>.01 ? Math.atan2(-iy,-ix)-tangent*dt/Math.max(3,r+radial*.5) : state.heading+Math.PI;
      x=entrance.x+Math.cos(theta)*(r+radial);
      y=entrance.y+Math.sin(theta)*(r+radial);
      dog.vx=(x-dog.x)/dt;
      dog.vy=(y-dog.y)/dt;
    }else{
      dog.vx+=(x*speed-dog.vx)*alpha;
      dog.vy+=(y*speed-dog.vy)*alpha;
    }
    const moving=Math.hypot(dog.vx,dog.vy);
    const from={x:dog.x,y:dog.y};
    walk(dog,dt);
    if(state.locked && gap(dog,entrance)>.01)
      state.heading=Math.atan2(entrance.y-dog.y,entrance.x-dog.x);
    else if(moving>4) state.heading=Math.atan2(dog.vy,dog.vx);
    const advanced=gap(from,dog);
    state.stride+=advanced*.34;
    stepTravel+=advanced;
    if(stepTravel>=15&&time>=footAt){
      fx.sound("hoof", .65);
      stepTravel=0; footAt=time+.19;
    }
    const targetView=toView(dog), follow=1-Math.exp(-dt*8);
    state.view.x=mix(state.view.x,targetView.x,follow);
    state.view.y=mix(state.view.y,targetView.y,follow);

    state.bark=Math.max(0,state.bark-dt);
    if(input.pressed("a")&&state.bark===0){
      state.bark=.65;state.barks++;fx.sound("bounce");
    }
    if(!state.wolf&&time>=state.nextWolf&&state.home<count){
      state.wolf=wolfAt(wolfWave++,time);
      fx.sound("night",.75);
    }
    if(state.wolf){
      const fled=state.wolf.retreatAt!==undefined;
      if(!advanceWolf(state.wolf,flock,dog,state.bark,time,dt)){
        state.wolf=undefined;
        state.nextWolf=time+wolfInterval;
      }else if(!fled&&state.wolf.retreatAt!==undefined && state.bark>.34) fx.sound("hoof", .85);
    }
    const wolf=state.wolf;
    const useBark=state.bark>.34, influence=(useBark?79:57)*(input.power??1);
    state.panic=0;
    const snapshot=flock.map(s=>({...s}));
    for(const [index,sheep] of flock.entries()){
      const original=snapshot[index], dx=sheep.x-dog.x,dy=sheep.y-dog.y;
      const dogGap=Math.max(1,Math.hypot(dx,dy));
      let vx=Math.cos(time*.7+sheep.phase)*5,vy=Math.sin(time*.8+sheep.phase)*5,near=0;
      // Preserve the flock's cohesion, heading sharing, and short-range separation.
      for(const other of snapshot){
        if(other===original||other.sheltered!==sheep.sheltered)continue;
        const x=other.x-sheep.x,y=other.y-sheep.y,dist=Math.hypot(x,y);
        if(dist<54&&dist>.001){
          near++;vx+=x*.27+other.vx*.1;vy+=y*.27+other.vy*.1;
          if(dist<13){vx-=x/dist*(13-dist)*2.3;vy-=y/dist*(13-dist)*2.3;}
        }
      }
      if(near>3){vx*=3/near;vy*=3/near;}
      if(sheep.sheltered){
        vx+=(left+17+(index%3)*26-sheep.x)*.9;
        vy+=(top+23+Math.floor(index/3)*40-sheep.y)*.9;
      }else{
        if(dogGap<influence){
          const scattered=dogGap<22&&moving>73;
          const force=(1-dogGap/influence)*(scattered||useBark?128:86);
          const scatter=scattered?Math.sin(sheep.phase*4)*18:0;
          vx+=dx/dogGap*force-dy/dogGap*scatter;
          vy+=dy/dogGap*force+dx/dogGap*scatter;
          if(scattered)state.panic++;
        }
        if(wolf?.retreatAt===undefined && wolf){
          const wx=sheep.x-wolf.x,wy=sheep.y-wolf.y,wd=Math.max(1,Math.hypot(wx,wy));
          if(wd<43){
            const avoid=(1-wd/43)*60;
            vx+=wx/wd*avoid;vy+=wy/wd*avoid;
          }
        }
        // The last steps toward the gate form a funnel, not an invisible fence.
        if(sheep.x>left-39&&sheep.x<left+13){
          const linedUp=Math.abs(sheep.y-entrance.y)<16;
          vy+=clamp((entrance.y-sheep.y)*1.6,-42,42);
          if(linedUp) vx+=29;
          else vx=Math.min(vx,7);
        }else if(sheep.x>=left+13&&(sheep.y<top-4||sheep.y>bottom+7)){
          // Sheep that stray above/below the barn can come back to the entrance
          // instead of parking against a fence that has no gate on that side.
          vx-=9;
        }
      }
      const max=sheep.sheltered?17:61, norm=Math.max(1,Math.hypot(vx,vy)/max);
      sheep.vx+=(vx/norm-sheep.vx)*alpha*.57;sheep.vy+=(vy/norm-sheep.vy)*alpha*.57;
      if(Math.hypot(sheep.vx,sheep.vy)>3) sheep.heading=Math.atan2(sheep.vy,sheep.vx);
      const old={x:sheep.x,y:sheep.y};walk(sheep,dt);sheep.stride+=gap(old,sheep)*.24;
      if(!sheep.sheltered&&sheep.x>left+10&&sheep.x<right-4&&sheep.y>top+7&&sheep.y<bottom-5){
        sheep.sheltered=true;state.home++;state.total++;
        const x=sheep.x-state.view.x,y=sheep.y-state.view.y;
        if(x>4&&x<316&&y>screen.top+3&&y<176) {
          if(time>=arrivalSoundAt) {fx.effect(x,y,"#c4d29a","bleat");arrivalSoundAt=time+.32;}
        } else if(time>=arrivalSoundAt){fx.sound("bleat", .75);arrivalSoundAt=time+.32;}
      }
    }
    if(state.panic&&time>=bleatAt&&time>=arrivalSoundAt){
      fx.sound("bleat",.5);bleatAt=time+2.8+random()*3;
    }
    if(time>=nextCall){fx.sound("night",.3);nextCall=time+15+random()*10;}
    if(state.home===count){
      state.completed++;state.celebration=rest;fx.sound("win",.5);
    }
  }
  return {state,step,score:()=>Math.max(0,state.total*200-Math.min(80,state.barks*5)),
    hud:()=>state.celebration
      ? `IN PEN 9/9  ROUND ${state.completed} COMPLETE`
      : `IN PEN ${state.home}/${count}  ROUND ${state.completed+1}${state.panic ? "  SCATTERING" : ""}`,
  };
}

function oval(d: Art,x:number,y:number,rx:number,ry:number,c:string) {
  for(let off=-Math.floor(ry);off<=Math.floor(ry);off++){
    const span=Math.floor(rx*Math.sqrt(1-(off/ry)**2));
    d.rect(x-span,y+off,2*span+1,1,c);
  }
}
function stroke(d:Art,x:number,y:number,xx:number,yy:number,c:string){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(xx-x),Math.abs(yy-y))));
  for(let i=0;i<=n;i++) d.rect(mix(x,xx,i/n),mix(y,yy,i/n),1,1,c);
}
function turf(d: Art,t:number,view:View){
  d.rect(view.x, view.y, 320, 180, "#759258");
  // A slow gradient of greenery across the field, grazing traces and soft hoof paths.
  for(let sy=0;sy<180;sy++){
    const y=view.y+sy;
    const edge=110+Math.sin(y*.024)*58+Math.sin(y*.091)*14;
    const far=320+Math.sin(y*.04+1)*54;
    d.rect(0,y,edge,1,"#7f9b60");
    d.rect(far,y,558-far,1,"#88a26a");
    const path=entrance.y+Math.sin((y-72)*.04)*8;
    if(y>path-7&&y<path+7){
      const offset=11*Math.sin(y*.12);
      d.rect(left-68+offset,y,96-offset,1,y%5===0?"#9aa76f":"#8ca168");
    }
  }
  for(let j=0;j<390;j++){
    const x=12+j*89%533,y=30+j*59%272,tint=grass[j%4];
    if(x<view.x-12||x>view.x+331||y<view.y-4||y>view.y+181)continue;
    d.rect(x,y,1+j%4,1,tint);
    if(j%8===0){
      const sway=Math.sin(t*1.1+x*.04)*2;
      stroke(d,x,y,x-2+sway,y-4,"#5c8052");
      stroke(d,x,y+1,x+2+sway,y-4,"#91aa6e");
      if(j%24===0)d.rect(x-2+sway,y-5,1,1,"#dbca91");
    }
  }
  for(const [x,y,a] of [[43,55,16],[66,280,14],[288,42,18],[342,278,17],[504,51,13],[464,280,18]]){
    if(x<view.x-26||x>view.x+346||y<view.y||y>view.y+207) continue;
    oval(d,x+7,y+6,a+2,a*.42,"#64864f");oval(d,x,y,a,a*.52,"#557a4c");
    oval(d,x-1,y-3,a*.9,a*.41,"#698e56");
    oval(d,x-3,y-5,a*.62,a*.31,"#82a368");
    for(let i=0;i<5;i++)d.rect(x-a*.44+i*4,y-Math.sin(t*.6+i)*2-4,2,1,"#9aac71");
  }
  for(const [x,y] of [[85,196],[144,65],[180,272],[222,198],[346,134],[471,266],[531,91]]){
    oval(d,x+1,y+1,7,3,"#748b58");oval(d,x,y,6,3,"#888b6f");
    d.rect(x-3,y-2,5,1,"#aaa482");
  }
  d.rect(6,29,546,2,"#5e7d4d");d.rect(6,304,546,2,"#607d50");
  d.rect(9,29,2,277,"#607e4d");d.rect(550,29,2,277,"#607e4d");
}

function pen(d: Art, openLight: boolean) {
  d.rect(left+3,top+3,right-left-3,bottom-top-3,"#a2a475");
  for(let i=0;i<80;i++){
    const x=left+7+(i*29)%82,y=top+7+(i*39)%115;
    d.rect(x,y,1+i%3,1,i%4?"#969c6d":"#b3b081");
  }
  // Old red barn behind the pens, its open door visible from the path.
  const bx=left+46,by=top-16;
  oval(d,bx+28,by+31,28,8,"#779056");
  d.rect(bx+4,by+9,43,23,"#875d49");
  d.rect(bx+4,by+9,43,2,"#a97553");
  for(let j=0;j<39;j+=5)d.rect(bx+6+j,by+12,1,18,j%2?"#95684c":"#795843");
  for(let i=0;i<17;i++){
    const w=2*i+14;
    d.rect(bx+24-w/2,by-9+i,w,1,i%5===0?"#785c48":"#624b3e");
    if(i%3===0)d.rect(bx+24-w/2,by-9+i,w/2,1,"#876a51");
  }
  d.rect(bx+20,by+16,14,16,"#554838");
  d.rect(bx+21,by+17,12,15,openLight?"#b68c57":"#5e4d3e");
  if(openLight){
    d.rect(bx+22,by+21,10,10,"#d1a96b");
    d.rect(bx+24,by+24,5,7,"#efd293");
    oval(d,bx+27,by+33,16,3,"#bdaf77");
    oval(d,bx+27,by+33,9,2,"#d8bd83");
  }
  d.rect(bx+9,by+15,7,6,"#d1b988");d.rect(bx+12,by+16,1,4,"#9f805d");
  d.rect(bx+37,by+15,5,6,"#ccb489");
  d.rect(bx+3,by+31,46,2,"#826c4d");

  d.rect(left+2,gateTop+4,8,gateBottom-gateTop-8,openLight?"#b8c18a":"#aaaf75");
  for(const p of fence) {
    d.rect(p.x+1,p.y+2,p.w,p.h,"#768053");
    d.rect(p.x,p.y,p.w,p.h,"#84694b");
    d.rect(p.x,p.y,p.w,1,"#d1b687");
    for(let i=0;i<Math.max(p.w,p.h);i+=11) {
      const px=p.w>p.h?p.x+i:p.x,py=p.w>p.h?p.y:p.y+i;
      d.rect(px-1,py-1,3,4,"#9b7955");d.rect(px,py-1,2,1,"#d7bb8b");
    }
  }
  for(const y of [gateTop-4,gateBottom]){
    d.rect(left-1,y,5,5,"#7d6447");
    d.rect(left-1,y,5,1,"#d8be8b");
  }
  // A painted sheep on a wooden trail sign reads as part of the pasture.
  const signX=left+11,signY=top-13;
  d.rect(signX+6,signY+6,2,9,"#74684a");
  d.rect(signX,signY,14,9,"#80694a");
  d.rect(signX,signY,14,1,"#bfa174");
  d.rect(signX+3,signY+3,6,3,"#e7d4a9");
  d.rect(signX+5,signY+2,3,1,"#f2dfb6");
  d.rect(signX+9,signY+3,2,2,"#544e42");
  for(const x of [signX+4,signX+8]) d.rect(x,signY+6,1,1,"#e7d4a9");
}

function sheepSprite(d:Art,s:Pick<Sheep,"x"|"y"|"heading"|"stride">, t: number) {
  const {x,y}=s,f=Math.cos(s.heading)<-.15?-1:1;
  const front=x+Math.cos(s.heading)*5,foreY=y+Math.sin(s.heading)*3;
  const stride=Math.round(Math.sin(s.stride)*1.3);
  oval(d,x+1,y+3,5,2,"#627844");
  for(let i=-1;i<=1;i+=2){
    d.rect(x+i*2,y+2,1,2+i*stride,"#645f50");
    d.rect(x+i*2+f,y+2,1,2-i*stride,"#77715b");
  }
  oval(d,x,y,4.7,3.8,"#d8d1b5");
  oval(d,x-1,y-1,4,3.5,"#ebe1c3");
  for(const [u,v] of [[-2,-2],[0,-3],[2,-2],[-2,1],[1,1]]) {
    d.rect(x+u,y+v,2,1,"#f3ead0");
  }
  oval(d,front,foreY,2,2,"#655c4e");
  d.rect(front+f,foreY-1,1,1,"#dacba5");
  if(Math.sin(t*.8+s.heading)>-.94) d.rect(front+f*2,foreY,1,1,"#c0ad89");
}

function dogSprite(d: Art,s:{dog:Point; heading:number; stride:number},t:number){
  const {dog,heading,stride}=s, ux=Math.cos(heading),uy=Math.sin(heading);
  const local=(u:number,v:number):[number,number] => [dog.x+ux*u-uy*v,dog.y+uy*u+ux*v];
  oval(d,dog.x+1,dog.y+3,6,2,"#667e49");
  const wag=Math.sin(t*7)*2;
  stroke(d,...local(-3,0),...local(-8,wag),"#7e5140");
  d.rect(...local(-8,wag),2,1,"#dec494");
  for(const side of [-1,1]){
    const kick=Math.sin(stride+side*Math.PI/2)*1.5;
    stroke(d,...local(-1,side*1),...local(-3+kick,side*4),"#724a3c");
    stroke(d,...local(2,side*1),...local(3-kick,side*3),"#e0ad79");
  }
  oval(d,dog.x,dog.y,5,3.7,"#754b3d");oval(d,dog.x,dog.y-1,4,3,dogColor);
  d.rect(...local(0,-1),3,2,"#a45f43");
  const [x,y]=local(4,0);
  oval(d,x,y,3,2.4,"#e7c298");
  d.rect(...local(3,-2),2,1,"#8c5846");
  d.rect(...local(3,2),1,1,"#5f493e");
  d.rect(...local(6,0),1,1,"#372c2a");
}

function wolfSprite(d:Art,wolf:Wolf){
  const u=Math.cos(wolf.heading),v=Math.sin(wolf.heading);
  const p=(x:number,y:number):[number,number] => [wolf.x+x*u-y*v,wolf.y+x*v+y*u];
  oval(d,wolf.x+1,wolf.y+3,8,2,"#5a7043");
  stroke(d,...p(-4,0),...p(-11,2),"#242934");
  stroke(d,...p(-7,1),...p(-12,1),"#323743");
  for(const side of [-1,1]){
    const kick=Math.sin(wolf.stride+side*Math.PI/2)*2.3;
    stroke(d,...p(-3,side),...p(-4+kick,side*4),"#252b37");
    stroke(d,...p(3,side),...p(3-kick,side*4),"#39414b");
  }
  oval(d,wolf.x,wolf.y,7,3.8,"#232832");
  stroke(d,...p(-4,-2),...p(4,-2),"#515661");
  const [x,y]=p(6,0);
  oval(d,x,y,3,2.4,"#343943");
  stroke(d,...p(5,-1),...p(3,-4),"#242934");
  stroke(d,...p(5,1),...p(3,4),"#242934");
  stroke(d,...p(6,0),...p(10,0),"#1d222d");
  d.rect(...p(6,-1.2),1,1,"#e3b57d");
}
function mapDot(x:number,y:number):[number,number] {
  return [260+(x-pasture.left)/(pasture.right-pasture.left)*49,
    33+(y-pasture.top)/(pasture.bottom-pasture.top)*25];
}
function overview(d:Art,s:ReturnType<typeof createSheepdogWorld>["state"]){
  d.rect(256,28,58,33,"#576f48");d.rect(257,29,56,31,"#72875b");
  const [px,py]=mapDot(left,top),[rx,ry]=mapDot(right,bottom);
  d.rect(px,py,rx-px,ry-py,s.celebration>0?"#ded198":"#a0a376");
  d.rect(px,py,rx-px,1,"#d2ba86");d.rect(rx,py,1,ry-py,"#d2ba86");
  d.rect(px,ry,rx-px+1,1,"#d2ba86");
  for(const sh of s.flock) if(!sh.sheltered)d.rect(...mapDot(sh.x,sh.y),1,1,fleece);
  d.rect(...mapDot(s.dog.x,s.dog.y),2,2,"#702f23");
  if(s.wolf) d.rect(...mapDot(s.wolf.x,s.wolf.y),2,2,"#252430");
}

function landscape(screenArt: Pixels,s:ReturnType<typeof createSheepdogWorld>["state"]){
  const view={x:Math.round(s.view.x),y:Math.round(s.view.y)};
  const d:Art={
    rect(x,y,w,h,c){if(x+w>=view.x&&x<=view.x+320&&y+h>=view.y&&y<=view.y+180)
      screenArt.rect(x-view.x,y-view.y,w,h,c);},
  };
  turf(d,s.time,view);
  if(left-25<view.x+320)pen(d,s.celebration>0||s.locked);
  for(const sh of [...s.flock].sort((a,b)=>a.y-b.y))sheepSprite(d,sh,s.time);
  if(s.wolf) wolfSprite(d,s.wolf);
  if(s.bark>.34){
    const r=barkRadius(s.bark);
    for(let i=0;i<90;i++) if(i%6<3) {
      const a=i/90*Math.PI*2;
      d.rect(s.dog.x+Math.cos(a)*r,s.dog.y+Math.sin(a)*r,1,1,"#dec68b");
    }
  }
  dogSprite(d,s,s.time);
  if(entrance.x-view.x>318){
    const y=clamp(entrance.y-view.y,73,164);
    const light=s.celebration>0||s.locked?"#f1d59d":"#d4c393";
    screenArt.rect(299,y+1,9,1,light);
    stroke(screenArt,307,y-2,311,y+1,light);
    stroke(screenArt,311,y+1,307,y+4,light);
  }
  overview(screenArt,s);
}
export const sheepdog=odd(
  "SHEEPDOG",
  "ARROWS DOG   A BARK   S RECINTO",
  "GUIDE ALL NINE SHEEP INTO THE PEN. A NEW FLOCK FOLLOWS.",
  3,
  (fx)=>{
    const world=createSheepdogWorld(fx);
    return {
      step:world.step,draw:d=>landscape(d,world.state),hud:world.hud,score:world.score,
      outcome:()=>undefined,level:()=>Math.min(10,world.state.completed+1),
      completedRounds:()=>world.state.completed,
    };
  },
  (d,t)=>{
    d.rect(0,0,60,32,"#77965f");
    d.rect(42,8,15,19,"#9a9a69");
    d.rect(43,6,10,7,"#8c5846");d.rect(44,5,8,1,"#b57b59");
    for(const [x,y,w,h] of [[42,8,15,1],[42,26,15,1],[56,8,1,19],[42,8,1,5],[42,22,1,5]])
      d.rect(x,y,w,h,"#e1c08d");
    const x=20+Math.sin(t*1.6)*6;
    sheepSprite(d,{x:x+9,y:12,heading:0,stride:t*4},t);
    sheepSprite(d,{x:x+16,y:20,heading:0,stride:t*4},t);
    sheepSprite(d,{x:x+2,y:21,heading:0,stride:t*4},t);
    dogSprite(d,{dog:{x:x-10,y:15},heading:0,stride:t*6},t);
  },
);
