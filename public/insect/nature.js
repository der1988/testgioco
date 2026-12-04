import { beetleWorld, birdWorld } from "./simulation.js";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function gnats(count = 9) {
  const motes = Array.from({ length: count }, (_, i) => ({
    x: 35 + ((i * 41) % 250),
    y: 35 + ((i * 29) % 110),
    z: 6 + ((i * 13) % 56),
    phase: i * 2.3,
    cool: 0,
  }));
  let collected = 0;
  return {
    motes,
    get collected() {
      return collected;
    },
    step(dt, animal, time, airborne = true, target) {
      for (const mote of motes) {
        mote.cool = Math.max(0, mote.cool - dt);
        if (mote.cool) continue;
        mote.x = clamp(
          mote.x + Math.sin(time * 1.6 + mote.phase) * 9 * dt,
          18,
          302,
        );
        mote.y = clamp(
          mote.y + Math.cos(time * 2.1 + mote.phase) * 7 * dt,
          22,
          157,
        );
        if (animal.z !== undefined) {
          const dx = mote.x - animal.x,
            dy = mote.y - animal.y,
            len = Math.hypot(dx, dy) || 1;
          const alarmed = target === mote;
          const evade = alarmed ? 53 : 24;
          if ((alarmed || len < 45) && (alarmed || Math.abs(mote.z - animal.z) < 18)) {
            mote.x = clamp(mote.x + (dx / len) * dt * evade, 18, 302);
            mote.y = clamp(mote.y + (dy / len) * dt * evade, 22, 157);
            if (alarmed) {
              mote.x = clamp(mote.x + Math.cos(time * 10 + mote.phase) * dt * 23, 18, 302);
              mote.z = clamp(mote.z + Math.sin(time * 7 + mote.phase) * dt * 19, 5, Math.min(64, mote.y - 15));
            }
          }
        }
        const distance =
          animal.z === undefined
            ? gap(animal, mote)
            : Math.hypot(
                animal.x - mote.x,
                animal.y - mote.y,
                (animal.z - mote.z) * 1.5,
              );
        if (airborne && distance < 8) {
          collected++;
          mote.cool = 2.4;
          mote.x = 30 + ((collected * 73) % 260);
          mote.y = 28 + ((collected * 47) % 120);
        }
      }
    },
  };
}
export function beetleArena() {
  const player = beetleWorld(),
    enemy = beetleWorld();
  enemy.state.x = 251;
  enemy.state.y = 64;
  enemy.ball.x = 231;
  enemy.ball.y = 64;
  enemy.crumbs.length = 0;
  const terrain = [
    { x: 146, y: 82, r: 21, type: "pit" },
    { x: 212, y: 130, r: 17, type: "mound" },
    { x: 80, y: 49, r: 15, type: "mound" },
  ];
  let collision = 0;
  for (const world of [player, enemy])
    Object.assign(world.ball, { z: 0, vz: 0, stuck: 0 });
  function step(dt, input, sound) {
    collision = Math.max(0, collision - dt);
    const target = player.crumbs
      .filter((c) => !c.collected)
      .sort((a, b) => gap(a, enemy.ball) - gap(b, enemy.ball))[0];
    const b = enemy.ball,
      e = enemy.state;
    const dx = (target?.x ?? player.ball.x) - b.x,
      dy = (target?.y ?? player.ball.y) - b.y;
    const len = Math.hypot(dx, dy) || 1;
    const behind = {
      x: b.x - (dx / len) * (b.radius + 6),
      y: b.y - (dy / len) * (b.radius + 6),
    };
    const destination = gap(e, behind) > 7 ? behind : (target ?? player.ball);
    const distance = Math.max(1, gap(e, destination));
    const displaced = enemy.ball.displaced > 0;
    enemy.ball.displaced = Math.max(0, (enemy.ball.displaced ?? 0) - dt);
    enemy.step(dt, {
      x: displaced ? 0 : (destination.x - e.x) / distance,
      y: displaced ? 0 : (destination.y - e.y) / distance,
      action: false,
    });
    player.step(dt, input, sound);
    for (const crumb of player.crumbs)
      if (!crumb.collected && gap(crumb, b) < b.radius) {
        crumb.collected = true;
        b.radius += 0.34;
        sound?.("step");
      }
    for (const world of [player, enemy]) {
      const ball = world.ball;
      const pit = terrain.find((t) => t.type === "pit" && gap(t, ball) < t.r);
      if (pit && ball.z === 0) {
        ball.stuck = Math.min(1, ball.stuck + dt * 0.8);
        ball.effort = world.state.pushing ? (ball.effort ?? 0) + dt : 0;
        ball.vx *= Math.exp(-dt * 12);
        ball.vy *= Math.exp(-dt * 12);
        // Sustained contact climbs out gradually.
        if (world.state.pushing) {
          ball.stuck = Math.max(0, ball.stuck - dt * 1.5);
          if (ball.stuck < 0.05 || ball.effort > 1.6) {
            ball.vx += Math.cos(world.state.angle) * dt * 70;
            ball.vy += Math.sin(world.state.angle) * dt * 70;
          }
        }
      } else ball.stuck = Math.max(0, ball.stuck - dt);
      const mound = terrain.some(
        (t) => t.type === "mound" && gap(t, ball) < t.r,
      );
      if (mound && !ball.onMound && Math.hypot(ball.vx, ball.vy) > 12) {
        ball.vz = 40;
        sound?.("launch");
      }
      ball.onMound = mound;
      if (ball.z > 0 || ball.vz > 0) {
        ball.vz -= 110 * dt;
        ball.z = Math.max(0, ball.z + ball.vz * dt);
        if (!ball.z) {
          ball.vz = 0;
          sound?.("land");
        }
      }
    }
    const attackPlayer =
      !player.state.pushing &&
      gap(player.state, enemy.ball) < enemy.ball.radius + 8;
    const attackEnemy =
      !enemy.state.pushing &&
      gap(enemy.state, player.ball) < player.ball.radius + 8;
    if (!collision && (attackPlayer || attackEnemy)) {
      collision = 0.85;
      const victim = attackPlayer ? enemy : player;
      const attacker = attackPlayer ? player : enemy;
      victim.state.pushing = false;
      victim.ball.displaced = 1.2;
      victim.state.x = clamp(
        victim.state.x - 14 * Math.cos(victim.state.angle),
        15,
        305,
      );
      victim.state.y = clamp(
        victim.state.y - 14 * Math.sin(victim.state.angle),
        16,
        163,
      );
      const ball = victim.ball;
      const dx = ball.x - attacker.state.x,
        dy = ball.y - attacker.state.y,
        len = Math.hypot(dx, dy) || 1;
      ball.vx += (dx / len) * 55;
      ball.vy += (dy / len) * 55;
      const loss = Math.min(
        3,
        Math.max(0, Math.floor((ball.radius - 11) / 0.34)),
      );
      ball.radius -= loss * 0.34;
      for (let i = 0; i < loss; i++)
        player.crumbs.push({
          x: clamp(ball.x + Math.cos(i * 2.1) * 25, 17, 303),
          y: clamp(ball.y + Math.sin(i * 2.1) * 25, 19, 161),
          collected: false,
        });
      sound?.("land");
    }
  }
  return { ...player, enemy, terrain, step };
}
// Both beetles run the same circuit and can physically jostle at the crossing.
export function beetleRace() {
  const player=beetleWorld(),enemy=beetleWorld(),entrants=[player,enemy];
  const count=96, checkpoints=24, radius=8.5;
  // Start just past the left turn, so the two competitors begin side by side
  // on a common tangent instead of already obstructing the crossing.
  const path=Array.from({length:count},(_,i)=>{
    const a=4.03+i*Math.PI*2/count;
    return {x:160+112*Math.sin(a),y:90+50*Math.sin(2*a)};
  });
  const gates=path.filter((_,i)=>i%(count/checkpoints)===0);
  const ahead=(index)=>path[((index%count)+count)%count];
  const tangent=(k)=>{
    const a=ahead(k-1),b=ahead(k+1),d=gap(a,b);
    return {x:(b.x-a.x)/d,y:(b.y-a.y)/d};
  };
  const race={path,gates,tangent,elapsed:0,result:null,remaining:0,round:0,progress:[1,1]};
  const terrain=[{x:112,y:131,r:11,type:"pit"},{x:216,y:50,r:10,type:"mound"},{x:262,y:99,r:10,type:"pit"}];
  const racers=entrants.map(({state,ball})=>({
    body:{p:state,r:6,vx:0,vy:0,kx:0,ky:0,brake:false},
    cargo:{p:ball},
  }));
  function fit(object){
    const {p}=object;
    const inset=object.r?0:p.radius;
    // Leave enough space beyond the cargo bounds for a beetle to get around it.
    const x=clamp(p.x,object.r?15:23+inset,object.r?305:297-inset);
    const y=clamp(p.y,object.r?16:24+inset,object.r?163:158-inset);
    if(!object.r&&x!==p.x)p.vx=0;
    if(!object.r&&y!==p.y)p.vy=0;
    p.x=x;p.y=y;
  }
  function contact(a,b,impulse,own=false){
    const ax=a.p,bx=b.p;
    const ra=a.r??ax.radius,rb=b.r??bx.radius;
    // Raised cargo keeps contacting low objects until their volumes clear.
    // Beetles are flatter than the spheres, so their contact height is lower.
    const height=(ax.z??0)-(bx.z??0)+(!a.r&&b.r?5:a.r&&!b.r?-5:0);
    const h=(a.r||b.r)?height*1.35:height;
    if(Math.abs(h)>=ra+rb)return 0;
    const reach=Math.sqrt((ra+rb)**2-h*h);
    const d=gap(ax,bx);
    if(d>=reach)return 0;
    const nx=d>1e-6?(bx.x-ax.x)/d:1,ny=d>1e-6?(bx.y-ax.y)/d:0;
    const inverseMass=o=>o.r?(o.brake ? .52 : 1):.56;
    const wa=inverseMass(a),wb=inverseMass(b);
    const overlap=(reach-d)/(wa+wb);
    ax.x-=nx*overlap*wa;ax.y-=ny*overlap*wa;
    bx.x+=nx*overlap*wb;bx.y+=ny*overlap*wb;
    fit(a);fit(b);
    if(!impulse||own)return 0;
    const va=a.r?a:ax,vb=b.r?b:bx;
    const approach=(va.vx-vb.vx)*nx+(va.vy-vb.vy)*ny;
    if(approach<=0)return 0;
    const kick=approach*(a.r||b.r?1.08:1.28)/(wa+wb);
    const apply=(object,v,weight)=>{
      const dx=nx*kick*weight,dy=ny*kick*weight;
      v.vx+=dx;v.vy+=dy;
      if(object.r){
        object.kx+=dx*.62;object.ky+=dy*.62;
      }
    };
    apply(a,va,-wa);apply(b,vb,wb);
    return approach;
  }
  let hitSound=0, stalled=0;
  function reset(){
    race.elapsed=0;race.result=null;race.remaining=0;race.round++;
    race.progress.fill(1);
    hitSound=0;stalled=0;
    for(const {body} of racers)Object.assign(body,{vx:0,vy:0,kx:0,ky:0,brake:false});
    const p=path[0],v=tangent(0);
    entrants.forEach((world,i)=>{
      const side=i===0?-10:10;
      const x=p.x-v.y*side,y=p.y+v.x*side;
      Object.assign(world.state,{x:x-v.x*(radius+6),y:y-v.y*(radius+6),angle:Math.atan2(v.y,v.x),stride:0,pushing:false});
      Object.assign(world.ball,{x,y,vx:0,vy:0,radius,roll:0,z:0,vz:0,stuck:0,onMound:false});
      world.crumbs.length=0;
    });
  }
  reset();
  function steering(world,index,throttle=1) {
    const {state:a,ball:b}=world;
    const final=race.progress[index]===checkpoints;
    const v=tangent(0);
    const target=final?{x:path[0].x+v.x*14,y:path[0].y+v.y*14}:gates[race.progress[index]%checkpoints];
    const d=gap(target,b)||1;
    let vx=(target.x-b.x)/d,vy=(target.y-b.y)/d;
    // Give the rival room to re-route its cargo around a stationary blocker
    // instead of repeatedly pushing it into the same obstruction.
    const other=entrants[1-index];
    for(const obstacle of stalled>1.8?[other.state,other.ball]:[]){
      const dx=obstacle.x-b.x,dy=obstacle.y-b.y;
      const front=dx*vx+dy*vy,side=dx*-vy+dy*vx;
      const clearance=obstacle.radius?19:17;
      if(front>-2&&front<Math.min(33,d+9)&&Math.abs(side)<clearance){
        const steer=Math.sign(side)||Math.sign(vx)||1;
        const turn=.9*(1-Math.max(0,front-22)/11);
        const nx=vx+vy*steer*turn,ny=vy-vx*steer*turn;
        const norm=Math.hypot(nx,ny);
        vx=nx/norm;vy=ny/norm;
        break;
      }
    }
    const px=a.x-b.x,py=a.y-b.y;
    const cos=(px*vx+py*vy)/(Math.hypot(px,py)||1);
    const push=cos<-.95;
    let tx=b.x+25*vx,ty=b.y+25*vy;
    if(!push){
      const angle=Math.atan2(py,px),ring=b.radius+8;
      const turn=Math.sign(px*vy-py*vx)||1;
      const orbit=direction=>({x:b.x+ring*Math.cos(angle-direction*.67),y:b.y+ring*Math.sin(angle-direction*.67)});
      let way=orbit(turn);
      if(way.x<15||way.x>305||way.y<16||way.y>163)way=orbit(-turn);
      tx=way.x;ty=way.y;
    }
    const l=Math.hypot(tx-a.x,ty-a.y)||1;
    return {x:(tx-a.x)*throttle/l,y:(ty-a.y)*throttle/l,action:false};
  }
  function stepEntrant(world,i,dt,input,sound){
    const b=world.ball,a=world.state,body=racers[i].body;
    const x=a.x,y=a.y;
    body.brake=input.action;
    if(b.z>(radius+6)/1.35-5){
      // A clearly airborne ball cannot block its own beetle or take a push.
      const speed=64/Math.max(1,Math.hypot(input.x,input.y));
      a.x+=input.x*speed*dt;a.y+=input.y*speed*dt;
      if(input.x||input.y)a.angle=Math.atan2(input.y,input.x);
      a.pushing=false;
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      b.roll+=Math.hypot(b.vx,b.vy)*dt/b.radius;
    }else{
      world.step(dt,input,sound);
    }
    fit(racers[i].cargo);
    a.x+=body.kx*dt;a.y+=body.ky*dt;fit(body);
    body.vx=(a.x-x)/dt;body.vy=(a.y-y)/dt;
    const damping=Math.exp(-dt*(body.brake?20:11));
    body.kx*=damping;body.ky*=damping;
    const pit=terrain.some(t=>t.type==="pit" && gap(t,b)<t.r);
    b.stuck=clamp(b.stuck+(pit?dt*2:-dt*3),0,.8);
    if(pit && b.z<=0) {
      b.vx*=Math.exp(-dt*2.15);
      b.vy*=Math.exp(-dt*2.15);
    }
    const mound=terrain.some(t=>t.type==="mound"&&gap(t,b)<t.r);
    if(mound&&!b.onMound&&b.z===0&&Math.hypot(b.vx,b.vy)>21){b.vz=28;sound?.("launch");}
    b.onMound=mound;
    if(b.z>0||b.vz>0){
      b.vz-=121*dt;
      b.z=Math.max(0,b.z+b.vz*dt);
      if(!b.z){b.vz=0;sound?.("land");}
    }
  }
  function progress(b,i,oldX,oldY){
    const next=race.progress[i];
    // Exactly one ordered gate may be cleared per step. The two overlapping
    // paths at the centre never share progress despite sharing space.
    if(next===checkpoints){
      const p=path[0],v=tangent(0);
      const before=(oldX-p.x)*v.x+(oldY-p.y)*v.y;
      const after=(b.x-p.x)*v.x+(b.y-p.y)*v.y;
      const lateral=(b.x-p.x)*v.y-(b.y-p.y)*v.x;
      if(before<=0&&after>=0&&Math.abs(lateral)<17){race.progress[i]++;return true;}
    }else if(gap(b,gates[next])<14)race.progress[i]++;
    return false;
  }
  function step(dt,i={},sound){
    if(dt>.025){const n=Math.ceil(dt/.025);for(let p=0;p<n;p++)step(dt/n,i,sound);return;}
    if(dt<=0)return;
    if(race.result){race.remaining-=dt;if(race.remaining<=0)reset();return;}
    race.elapsed+=dt;
    const old=entrants.map(({ball})=>[ball.x,ball.y]);
    stepEntrant(player,0,dt,{x:i.x??0,y:i.y??0,action:!!i.action},sound);
    stepEntrant(enemy,1,dt,steering(enemy,1,.69+.05*Math.sin(race.elapsed*2.4)));
    const [a,b]=racers;
    let impact=0;
    for(let n=0;n<3;n++){
      impact=Math.max(impact,contact(a.body,b.body,n===0),contact(a.cargo,b.cargo,n===0),
        contact(a.body,b.cargo,n===0),contact(b.body,a.cargo,n===0));
      // Cross-contact can nudge a beetle into its own cargo or pin it
      // between the two balls. Relax those overlaps without extra thrust.
      contact(a.body,a.cargo,false,true);contact(b.body,b.cargo,false,true);
    }
    hitSound=Math.max(0,hitSound-dt);
    if(impact>40&&!hitSound){sound?.("land");hitSound=.24;}
    const success=progress(player.ball,0,...old[0]);
    const lastGate=race.progress[1];
    const challenger=progress(enemy.ball,1,...old[1]);
    stalled=lastGate===race.progress[1]?stalled+dt:0;
    if(success||challenger){
      race.result=success&&challenger?"tie":success?"player":"enemy";
      race.remaining=3;
      sound?.(race.result==="player"?"delivery":"land");
    }
  }
  const status=()=>race.result==="player"?"Hai vinto":race.result==="enemy"?"L’altro scarabeo è arrivato prima":race.result==="tie"?"Arrivo alla pari":"";
  return {...player,enemy,terrain,race,step,reset,status};
}

export function stickHunter() {
  const hunter = birdWorld();
  let elapsed = 0;
  return {
    state: hunter.state,
    step(dt, prey, sound) {
      if (!prey.camouflaged) {
        elapsed = 0;
        return hunter.step(dt, prey, sound);
      }
      elapsed += dt;
      const state = hunter.state;
      state.phase = "scan";
      state.timer = elapsed;
      const target = {
        x: 160 + Math.cos(elapsed * 0.65) * 130,
        y: 90 + Math.sin(elapsed * 0.83) * 60,
      };
      const len = Math.max(1, gap(state, target));
      state.x += (target.x - state.x) * Math.min(1, (dt * 29) / len);
      state.y += (target.y - state.y) * Math.min(1, (dt * 29) / len);
      return false;
    },
  };
}
export function aquarium() {
  const state = { x: 110, y: 90, vx: 0, vy: 0, angle: 0, stride: 0, mouth: 0 };
  const food = Array.from({ length: 14 }, (_, i) => ({
    x: 22 + ((i * 23) % 278),
    y: 24 + ((i * 31) % 100),
    cool: 0,
  }));
  let time = 0,
    eaten = 0;
  return {
    state,
    food,
    get eaten() {
      return eaten;
    },
    step(dt, { x, y, action, aim }, sound) {
      time += dt;
      const norm = Math.max(1, Math.hypot(x, y));
      const rate = 1 - Math.exp(-dt * 3);
      const speed = action ? 92 : 58;
      state.vx += ((x / norm) * speed - state.vx) * rate;
      state.vy += ((y / norm) * speed * 0.68 - state.vy) * rate;
      state.x = clamp(state.x + state.vx * dt, 20, 300);
      state.y = clamp(state.y + state.vy * dt, 20, 152);
      if (aim && Math.hypot(aim.x, aim.y) > 0.22) {
        const target = Math.atan2(aim.y, aim.x);
        const difference = Math.atan2(
          Math.sin(target - state.angle),
          Math.cos(target - state.angle),
        );
        state.angle += clamp(difference, -dt * 4, dt * 4);
      }
      state.stride += dt * (2 + Math.hypot(state.vx, state.vy) * 0.1);
      state.mouth = Math.max(0, state.mouth - dt);
      for (const flake of food) {
        if (flake.cool) {
          flake.cool = Math.max(0, flake.cool - dt);
          if (!flake.cool) flake.y = 19;
          continue;
        }
        flake.y = Math.min(157, flake.y + dt * 2);
        flake.x = clamp(flake.x + Math.sin(time + flake.x) * dt * 1.6, 15, 305);
        if (gap(state, flake) < 10) {
          flake.cool = 5;
          state.mouth = 0.2;
          eaten++;
          sound?.("delivery");
        }
      }
    },
  };
}
