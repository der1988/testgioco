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
// Two equal lanes keep the original contact-driven ball physics but replace
// stealing with a sprint. The archived free arena above is still restorable.
export function beetleRace() {
  const player=beetleWorld(), enemy=beetleWorld();
  const lanes=[54,98], start=56, finish=282, rematch=3;
  const race={start,finish,lanes,elapsed:0,result:null,remaining:0,round:0};
  const terrain=lanes.flatMap(y=>[
    {x:116,y:y+7,r:11,type:"pit"},
    {x:173,y:y-6,r:10,type:"mound"},
    {x:226,y:y+6,r:9,type:"pit"},
  ]);
  const entrants=[player,enemy];
  function reset() {
    race.elapsed=0;race.result=null;race.remaining=0;race.round++;
    entrants.forEach((world,i)=>{
      Object.assign(world.state,{x:start-17,y:lanes[i],angle:0,stride:0,pushing:false});
      Object.assign(world.ball,{x:start,y:lanes[i],vx:0,vy:0,radius:11,roll:0,z:0,vz:0,stuck:0,onMound:false});
      world.crumbs.length=0;
    });
  }
  reset();
  function driveCPU() {
    const {state:a,ball:b}=enemy;
    // Push towards the line, lightly correct to mid-lane, and walk back
    // around the ball if contact breaks. No position or velocity bonus.
    const mid=lanes[1];
    const vY=clamp((mid-b.y)*.035,-.43,.43);
    const vX=Math.sqrt(1-vY*vY);
    const aligned=a.x<b.x-10 && Math.abs(a.y-b.y)<8;
    const target=aligned ?
      {x:b.x+25*vX,y:b.y+25*vY} :
      {x:b.x-17.2*vX,y:b.y-17.2*vY};
    if(a.x>b.x-5)target.y=b.y+(a.y<mid?-16:16);
    const d=Math.hypot(target.x-a.x,target.y-a.y)||1;
    const throttle=.74+.075*Math.sin(race.elapsed*2.7+.3)+.025*Math.cos(race.elapsed*6.4);
    return {x:(target.x-a.x)*throttle/d,y:(target.y-a.y)*throttle/d,action:false};
  }
  function stepEntrant(world,i,dt,input,sound) {
    world.step(dt,input,sound);
    const center=lanes[i], b=world.ball;
    const touch=terrain.filter(p=>Math.abs(p.y-center)<15);
    const pit=touch.find(t=>t.type==="pit" && gap(t,b)<t.r);
    b.stuck=clamp(b.stuck+(pit?dt*2:-dt*3),0,.8);
    if(pit && b.z<=0) {
      // Soft sand costs time but will never swallow the ball.
      b.vx*=Math.exp(-dt*2.5);
      b.vy*=Math.exp(-dt*2.5);
    }
    const mound=touch.some(t=>t.type==="mound" && gap(t,b)<t.r);
    if(mound&&!b.onMound&&b.z===0&&Math.hypot(b.vx,b.vy)>21) {
      b.vz=29;
      sound?.("launch");
    }
    b.onMound=mound;
    if(b.z>0||b.vz>0) {
      b.vz-=121*dt;
      b.z=Math.max(0,b.z+b.vz*dt);
      if(!b.z){b.vz=0;sound?.("land");}
    }
    const y=clamp(b.y,center-16,center+16);
    if(y!==b.y){b.y=y;b.vy=-b.vy*.14;}
    world.state.y=clamp(world.state.y,center-19,center+19);
  }
  function step(dt,i={},sound) {
    if(dt>.025){const n=Math.ceil(dt/.025);for(let p=0;p<n;p++)step(dt/n,i,sound);return;}
    if(dt<=0)return;
    if(race.result) {
      race.remaining-=dt;
      if(race.remaining<=0)reset();
      return;
    }
    race.elapsed+=dt;
    const old=entrants.map(w=>w.ball.x);
    stepEntrant(player,0,dt,{x:i.x??0,y:i.y??0,action:!!i.action},sound);
    stepEntrant(enemy,1,dt,driveCPU());
    const crossing=entrants.map((w,k)=>w.ball.x>=finish ?
      clamp((finish-old[k])/Math.max(1e-8,w.ball.x-old[k]),0,1) : Infinity);
    if(crossing.some(Number.isFinite)){
      race.result=Math.abs(crossing[0]-crossing[1])<.08?"tie":crossing[0]<crossing[1]?"player":"enemy";
      race.remaining=rematch;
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
