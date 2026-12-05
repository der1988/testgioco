const TAU = Math.PI * 2;
const personRadius = 3.2;
const cartRadius = 4.65;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
const smooth = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const magnitude = (p) => Math.hypot(p.vx, p.vy);

// Crossings use the aisles and come back via the parking rows, never through
// the islands or the south entrance where the player spawns.
const routes = [
  { path: [[62,120],[239,120],[350,120],[526,120],[526,45],[310,45],[62,45]], carry:"bag", coat:"#b4775b", start:[0,.28] },
  { path: [[215,178],[354,178],[354,239],[219,239]], carry:"cart", coat:"#849487", start:[2,.50] },
  { path: [[211,274],[44,274],[44,233],[118,233],[202,235]], carry:"bag", coat:"#b2a57a", start:[0,.37] },
  { path: [[521,277],[387,277],[385,232],[518,232]], carry:"cart", coat:"#9a7d85", start:[0,.45] },
  { path: [[66,136],[214,136],[214,183],[64,183]], carry:"bag", coat:"#718a9a", start:[2,.53] },
  { path: [[476,137],[366,137],[315,142],[252,144],[244,163],[360,166],[473,149]], carry:null, coat:"#ad885e", start:[0,.14] },
];

function baked(o) {
  const angle = finite(o.angle, Number.isFinite(o.fx) && Number.isFinite(o.fy) ? Math.atan2(o.fy, o.fx) : 0);
  return {
    x:o.x, y:o.y, width:finite(o.width, o.halfWidth * 2), length:finite(o.length, o.halfLength * 2),
    fx:Math.cos(angle), fy:Math.sin(angle), angle,
  };
}
function circleHit(x, y, r, b) {
  const dx = x - b.x, dy = y - b.y;
  const halfL = b.length * .5, halfW = b.width * .5;
  if (Math.abs(dx) > halfL + halfW + r || Math.abs(dy) > halfL + halfW + r) return undefined;
  const u = dx * b.fx + dy * b.fy, v = -dx * b.fy + dy * b.fx;
  const nu = u - clamp(u,-halfL,halfL), nv = v - clamp(v,-halfW,halfW);
  const gap = Math.hypot(nu,nv);
  if (gap >= r) return undefined;
  let a,bn,depth;
  if (gap > .0001) {
    a = nu / gap; bn = nv / gap; depth = r - gap;
  } else if (halfL - Math.abs(u) < halfW - Math.abs(v)) {
    a = Math.sign(u) || 1; bn = 0; depth = r + halfL - Math.abs(u);
  } else {
    a = 0; bn = Math.sign(v) || 1; depth = r + halfW - Math.abs(v);
  }
  return {nx:a*b.fx-bn*b.fy, ny:a*b.fy+bn*b.fx, depth};
}

function identical(o, car) {
  return o === car || !!car && Math.abs(o.x-car.x)<.01 && Math.abs(o.y-car.y)<.01
    && Math.abs(finite(o.width, o.halfWidth*2) - finite(car.width,12)) < .05
    && Math.abs(finite(o.length,o.halfLength*2) - finite(car.length,22)) < .05;
}

export function createShoppers(layout) {
  const state = { people:[], props:[], events:[], stains:[] };
  const narrow = layout.width / 576, deep = layout.height / 360;
  const width = layout.width, height = layout.height;
  const staticRaw = layout.obstacles ?? [];
  const offsets = [0, .66,-.66, 1.18,-1.18, 1.64,-1.64];
  let previousCar, elapsed, serial, stainSerial;
  function usable(raw, active) {
    return raw.filter(o=>o && o.solid!==false && !identical(o,active))
      .map(baked).filter(o=>o.width>0 && o.length>0);
  }

  function cartPoint(p) {
    return {x:p.x + Math.cos(p.angle)*8, y:p.y + Math.sin(p.angle)*8, angle:p.angle};
  }

  function reset() {
    state.people.length = state.props.length = state.events.length = state.stains.length = 0;
    previousCar = undefined; elapsed = serial = stainSerial = 0;
    for (let id=0;id<routes.length;id++) {
      const row = routes[id], path = row.path.map(([x,y])=>[x*narrow,y*deep]);
      const [edge,f] = row.start, a=path[edge], cursor=(edge+1)%path.length, b=path[cursor];
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const p={ id, x:a[0]+(b[0]-a[0])*f, y:a[1]+(b[1]-a[1])*f, vx:0,vy:0,angle,
        phase:id*1.07, coat:row.coat, carry:row.carry, fall:0, cart:null, path, cursor,
        pace:14+(id*3%7), pause:id*.21, stunned:0, dodge:0, spun:0, hitAt:-1, strikeAt:-1, wait:0, parcel:0 };
      p.cart = p.carry === "cart" ? cartPoint(p) : null;
      state.people.push(p);
    }
  }

  function room(x,y,r,obs,car) {
    return x>=r+6 && y>=r+6 && x<=width-r-6 && y<=height-r-6 &&
      !obs.some(b=>circleHit(x,y,r,b)) && (!car || !circleHit(x,y,r,car));
  }

  function settle(p,r,obs,bounce) {
    for(let i=0;i<3;i++) {
      let moved=false;
      for(const b of obs) {
        const c=circleHit(p.x,p.y,r,b);
        if(!c)continue;
        p.x+=c.nx*(c.depth+.025); p.y+=c.ny*(c.depth+.025); moved=true;
        const inward=p.vx*c.nx+p.vy*c.ny;
        if(inward<0){
          p.vx-=c.nx*inward*(1+bounce);p.vy-=c.ny*inward*(1+bounce);
          if(p.spin!==undefined)p.spin*=-.49;
        }
      }
      if(!moved)break;
    }
    const xx=clamp(p.x,6+r,width-6-r), yy=clamp(p.y,6+r,height-6-r);
    if(xx!==p.x)p.vx*=-bounce;
    if(yy!==p.y)p.vy*=-bounce;
    p.x=xx;p.y=yy;
  }

  function drop(p, position, vx, vy, spin, metallic) {
    if(!p.carry) return;
    const k=p.carry;
    const parcel={ id:++serial, owner:p.id, kind:k, x:position.x,y:position.y,angle:position.angle??p.angle,
      vx,vy,spin,age:0,contactAt:-1 };
    state.props.push(parcel);
    p.parcel=parcel.id;
    p.carry=null;p.cart=null;
    if(k==="cart" && metallic>.1) {
      state.events.push({kind:"detach",power:clamp(metallic*.62,.08,.56),x:position.x,y:position.y});
      parcel.contactAt=elapsed+.15;
    }
  }

  function stain(p,severity) {
    const radius=2.2+severity*3.6;
    state.stains.push({x:p.x,y:p.y,age:0,radius,seed:(++stainSerial*743+p.id*79)%997});
    if(state.stains.length>72)state.stains.shift();
  }

  function strike(p,x,y,amount,blood) {
    if(!state.people.includes(p)||elapsed<p.strikeAt)return false;
    p.strikeAt=elapsed+.15;
    const force=clamp(amount,.1,1);
    p.vx+=x*(8+force*18);p.vy+=y*(8+force*18);
    p.stunned=Math.max(p.stunned,.32+force*.84);
    p.fall=Math.max(p.fall,blood?.23+force*.72:force*.38);
    p.spun=(p.id%2?-1:1)*(.5+force*1.2);
    if(blood)stain(p,force);
    if(p.carry&&force>.32) {
      const spot=p.cart??{x:p.x-Math.sin(p.angle)*3,y:p.y+Math.cos(p.angle)*3,angle:p.angle};
      drop(p,spot,x*(8+13*force),y*(8+13*force),p.spun,force);
    }
    return true;
  }

  function bumpPerson(p, car, c) {
    const over=Math.hypot(car.vx,car.vy);
    const into=(car.vx-p.vx)*c.nx+(car.vy-p.vy)*c.ny;
    p.x+=c.nx*(c.depth+.04);p.y+=c.ny*(c.depth+.04);
    // A car maneuvering at walking pace merely makes the shopper step away.
    if(over<4 || (into<7 && over<38)){
      const drift=p.vx*c.nx+p.vy*c.ny;
      if(drift<0){p.vx-=c.nx*drift;p.vy-=c.ny*drift;}
      p.dodge=Math.max(p.dodge,.24);
      return;
    }
    if(elapsed<p.hitAt)return;
    const severity=clamp((Math.max(0,into)*.8+over*.21)/83,.08,1);
    const push=7+severity*36;
    p.vx+=c.nx*push+car.vx*.12*severity;p.vy+=c.ny*push+car.vy*.12*severity;
    p.spun=clamp((car.vy*c.nx-car.vx*c.ny)*.047 + (p.id%2 ? -.6 : .6),-5,5);
    p.stunned=.30+severity*.78;
    p.fall=Math.max(p.fall,clamp((severity-.17)*1.13,0,1));
    p.hitAt=elapsed+.43+severity*.3;
    if(severity>.21)stain(p,severity);
    if(p.carry && severity>(p.carry==="cart"?.27:.36)) {
      const spot=p.cart??{x:p.x-Math.sin(p.angle)*3,y:p.y+Math.cos(p.angle)*3,angle:p.angle};
      const cartKick = p.carry==="cart" ? .19 : .06;
      // The cart and bag take different impulses, rather than inheriting the
      // shopper's subsequent movement.
      drop(p,spot,c.nx*(11+24*severity)+car.vx*cartKick,c.ny*(11+24*severity)+car.vy*cartKick,
        p.spun*(p.carry==="cart" ? 1.7 : .8),severity);
    }
  }

  function looseProps(dt,obs,car) {
    for(const p of state.props) {
      const rolling=p.kind==="cart";
      p.age+=dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      p.angle+=p.spin*dt;
      p.vx*=Math.exp(-dt*(rolling?1.8:5.4));p.vy*=Math.exp(-dt*(rolling?1.8:5.4));
      p.spin*=Math.exp(-dt*(rolling?2.1:5.7));
      const r=rolling?cartRadius:2;
      if(car){
        const c=circleHit(p.x,p.y,r,car);
        if(c){
          p.x+=c.nx*(c.depth+.035);p.y+=c.ny*(c.depth+.035);
          const hit=(car.vx-p.vx)*c.nx+(car.vy-p.vy)*c.ny;
          if(hit>0){
            p.vx+=c.nx*hit*(rolling?1.1:.48);p.vy+=c.ny*hit*(rolling?1.1:.48);
            p.spin+=clamp((car.vy*c.nx-car.vx*c.ny)*.038,-7,7);
            if(rolling&&hit>12&&elapsed>=p.contactAt){
              p.contactAt=elapsed+.31;
              state.events.push({kind:"scrape",power:clamp(hit/156,.08,.54),x:p.x,y:p.y});
            }
          }
        }
      }
      settle(p,r,obs,rolling?.38:.13);
    }
    const remain=state.props.filter(p=>p.age<(p.kind==="cart"?42:24)).slice(-22);
    state.props.splice(0,state.props.length,...remain);
  }

  function walk(p,dt,obs,car) {
    const fx=Math.cos(p.angle),fy=Math.sin(p.angle);
    const [tx,ty]=p.path[p.cursor];
    let dx=tx-p.x,dy=ty-p.y, distance=Math.hypot(dx,dy);
    if(distance<4.2){
      p.cursor=(p.cursor+1)%p.path.length;
      [dx,dy]=[p.path[p.cursor][0]-p.x,p.path[p.cursor][1]-p.y];
      distance=Math.hypot(dx,dy);
      p.pause=.13+(p.id%3)*.10;
    }
    p.pause=Math.max(0,p.pause-dt);
    p.dodge=Math.max(0,p.dodge-dt);
    if(car){
      const vx=car.vx,vy=car.vy,v2=vx*vx+vy*vy;
      if(v2>240) {
        const near=clamp(((p.x-car.x)*vx+(p.y-car.y)*vy)/v2,0,.47);
        const rx=p.x-car.x-vx*near,ry=p.y-car.y-vy*near;
        const r=Math.hypot(rx,ry);
        if(near>.035 && r<15 && Math.hypot(car.x-p.x,car.y-p.y)<46) {
          const side=(p.x-car.x)*vy-(p.y-car.y)*vx;
          const sign=Math.abs(side)>3?Math.sign(side):(p.id%2?-1:1);
          dx=vy*sign;dy=-vx*sign;distance=Math.hypot(dx,dy);p.dodge=.38;
        }
      }
    }
    const parcel = p.parcel && state.props.find(q=>q.id===p.parcel);
    if(parcel && parcel.age>1.3 && magnitude(parcel)<2.6 && p.dodge<=0){
      const gx=parcel.x-p.x,gy=parcel.y-p.y,d=Math.hypot(gx,gy);
      const safe=!car || Math.hypot(car.x-parcel.x,car.y-parcel.y)>17;
      if(safe&&d<6.4){
        p.parcel=0;p.carry=parcel.kind;
        state.props.splice(state.props.indexOf(parcel),1);
      }else if(safe&&d<22) {dx=gx;dy=gy;distance=d;}
    }
    const aim=Math.atan2(dy,dx);
    let direction, chose = false;
    if(distance>.1&&!p.pause){
      for(const off of offsets) {
        const a=aim+off,vx=Math.cos(a),vy=Math.sin(a);
        if(!room(p.x+vx*6,p.y+vy*6,personRadius,obs,car))continue;
        if(p.carry==="cart"&&!room(p.x+vx*11,p.y+vy*11,cartRadius,obs,car))continue;
        direction=a;chose=true;break;
      }
    }
    if(chose) {
      p.wait=0;
      p.angle+=turn(p.angle,direction)*(1-Math.exp(-dt*8.6));
    } else {
      p.wait+=dt;
      if(p.wait>1.15 && !p.pause) {
        p.wait=0;p.cursor=(p.cursor+p.path.length-1)%p.path.length;
      }
    }
    const pace = chose ? Math.min(distance*4,p.pace+(p.dodge>0?12:0)) : 0;
    // Keep feet and cart evolving from velocity, not stick-figure teleports.
    const forward = chose ? direction : Math.atan2(fy,fx);
    p.vx=smooth(p.vx,Math.cos(forward)*pace,11,dt);
    p.vy=smooth(p.vy,Math.sin(forward)*pace,11,dt);
  }

  function tick(dt,obs,car) {
    elapsed+=dt;
    for(const spot of state.stains)spot.age+=dt;
    for(const p of state.people) {
      const beforeX=p.x,beforeY=p.y;
      p.stunned=Math.max(0,p.stunned-dt);
      if(p.stunned>.01){
        p.vx*=Math.exp(-dt*4.8);p.vy*=Math.exp(-dt*4.8);
        p.angle+=p.spun*dt;p.spun*=Math.exp(-dt*5);
      }else {
        p.fall=smooth(p.fall,0,6.6,dt);
        if(p.fall<.015)p.fall=0;
        walk(p,dt,obs,car);
      }
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      settle(p,personRadius,obs,0);
      if(car) {
        const c=circleHit(p.x,p.y,personRadius,car);
        if(c){bumpPerson(p,car,c);settle(p,personRadius,obs,0);}
      }
      p.phase=(p.phase+Math.hypot(p.x-beforeX,p.y-beforeY)*.45)%TAU;
      if(p.carry==="cart"){
        const candidate=cartPoint(p);
        if(car){
          const c=circleHit(candidate.x,candidate.y,cartRadius,car);
          const impact=c && ((car.vx-p.vx)*c.nx+(car.vy-p.vy)*c.ny);
          if(c&&impact>12){
            const share=clamp(impact/95,.1,.76);
            const lateral=(candidate.x-car.x)*-car.fy+(candidate.y-car.y)*car.fx;
            const torque=clamp((car.vy*c.nx-car.vx*c.ny)*.054 + lateral*impact*.011,-7,7);
            drop(p,{...candidate,x:candidate.x+c.nx*c.depth,y:candidate.y+c.ny*c.depth},
              c.nx*impact*.66+car.vx*.16,c.ny*impact*.66+car.vy*.16,
              Math.abs(torque)>.08?torque:.65,share);
            p.stunned=Math.max(p.stunned,.27);p.dodge=Math.max(p.dodge,.51);
            p.vx+=c.nx*7;p.vy+=c.ny*7;
          }else if(c){
            candidate.x+=c.nx*c.depth;candidate.y+=c.ny*c.depth;
          }
        }
        if(p.carry) {
          // A temporarily blocked cart can pivot beside its handler without
          // ever passing through the side of a parked car or kerb.
          const q={...candidate,vx:0,vy:0};
          settle(q,cartRadius,obs,0);
          p.cart={x:q.x,y:q.y,angle:Math.atan2(q.y-p.y,q.x-p.x)};
        }
      }
    }
    looseProps(dt,obs,car);
  }

  function step(dt, car, solids = staticRaw) {
    state.events.length=0;
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(.25,dt);
    const obs=usable(solids,car);
    const end=car && { ...baked({...car,width:finite(car.width,12),length:finite(car.length,22)}),
      vx:finite(car.vx,Math.cos(finite(car.angle))*finite(car.speed)),
      vy:finite(car.vy,Math.sin(finite(car.angle))*finite(car.speed)) };
    let start=previousCar;
    if(end && (!start || Math.hypot(end.x-start.x,end.y-start.y)>Math.max(50,dt*260))){
      start={...end,x:end.x-end.vx*dt,y:end.y-end.vy*dt};
    }
    const travel=end?Math.hypot(end.x-start.x,end.y-start.y):0;
    const n=Math.max(Math.ceil(dt*120),Math.ceil(travel/2.5),1);
    const h=dt/n;
    for(let i=1;i<=n;i++) {
      const f=i/n, aa=end?start.angle+turn(start.angle,end.angle)*f:0;
      const active=end?{...end,x:start.x+(end.x-start.x)*f,y:start.y+(end.y-start.y)*f,fx:Math.cos(aa),fy:Math.sin(aa)}:null;
      tick(h,obs,active);
    }
    previousCar=end || undefined;
  }

  reset();
  return { state, step, reset, strike };
}
