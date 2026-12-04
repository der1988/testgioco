const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const mix = (x, y, f) => x + (y - x) * f;
const ease = (x, y, rate, dt) => mix(x, y, 1 - Math.exp(-rate * dt));
export const vehicleModes = Object.freeze([
  {
    key:"moto", title:"Moto", width:1016, height:670, x:211, y:372, angle:-.85,
    controls:"LS Sterza ←/→ · R2 Gas ↑ · L2 Freno ↓ · R1 Freno posteriore Spazio",
    pedals:["FRENO","GAS","POST."],
  },
  {
    key:"elicottero", title:"Elicottero", width:1080, height:708, x:278, y:418, angle:-Math.PI/2,
    controls:"LS Imbardata ←/→ e ciclico W/S · R2 Sali ↑ · L2 Scendi ↓",
    pedals:["SCENDI","SALI"],
  },
  {
    key:"motoscafo", title:"Motoscafo", width:1110, height:734, x:271, y:390, angle:-.18,
    controls:"LS Timone ←/→ · R2 Avanti ↑ · L2 Retromarcia ↓",
    pedals:["RETRO","AVANTI"],
  },
]);
export const bikeTrail = [[190,372],[240,306],[349,279],[475,295],[592,224],[681,143],[756,157],[811,228],[812,320],[734,402],[645,456],[522,429],[462,465],[454,547],[375,579],[274,538],[190,468],[190,372]];
export const heliPads = [[278,418],[530,211],[828,474]];
export const boatIslands = [[142,130,79,47],[548,336,83,56],[870,158,76,45],[925,567,97,51]];
export const boatDocks = [[201,127,33,7],[956,591,5,21]];

function segmentDistance(x,y,x1,y1,x2,y2){
  const u=x2-x1,v=y2-y1;
  const p=clamp(((x-x1)*u+(y-y1)*v)/(u*u+v*v||1),0,1);
  return Math.hypot(x-x1-p*u,y-y1-p*v);
}
export function bikeSurface(x,y){
  let d=Infinity;
  for(let i=1;i<bikeTrail.length;i++)d=Math.min(d,segmentDistance(x,y,...bikeTrail[i-1],...bikeTrail[i]));
  return d<23?"asfalto":d<30?"ghiaia":"erba";
}
export function boatWater(x,y,margin=0){
  if(x < 19+margin || y < 20+margin || x > 1091-margin || y > 714-margin)return false;
  return !boatIslands.some(([cx,cy,rx,ry])=>((x-cx)/(rx+margin))**2+((y-cy)/(ry+margin))**2<1)
    && !boatDocks.some(([cx,cy,rx,ry])=>Math.abs(x-cx)<rx+margin&&Math.abs(y-cy)<ry+margin);
}
function frictionComponent(v, limit, dt){
  return Math.sign(v)*Math.max(0,Math.abs(v)-limit*dt);
}
function velocityInFrame(s){
  const c=Math.cos(s.angle), n=Math.sin(s.angle);
  return [s.vx*c+s.vy*n, -s.vx*n+s.vy*c];
}
function orient(s, f, side){
  const c=Math.cos(s.angle),n=Math.sin(s.angle);
  s.vx=f*c-side*n; s.vy=f*n+side*c;
}
function bounded(s,mode,pad){
  const x=clamp(s.x,pad,mode.width-pad), y=clamp(s.y,pad,mode.height-pad);
  if(x!==s.x)s.vx*= -.25;
  if(y!==s.y)s.vy*= -.25;
  s.x=x; s.y=y;
}
function stepBike(s,i,dt,mode){
  const [f0,side0]=velocityInFrame(s);
  const surface=bikeSurface(s.x,s.y);
  const grass=surface==="erba", grit=surface==="ghiaia", grip=grass?.53:grit?.72:1;
  const massShift=ease(s.transfer,i.brake-i.throttle*.46,6,dt);
  s.transfer=massShift;
  const velocity=Math.max(0,f0);
  const leanCmd=i.steer*Math.min(.94,velocity/64);
  s.lean=ease(s.lean,leanCmd,velocity>14?5.8:8,dt);
  const slow=Math.exp(-velocity/28), counter=-i.steer*slow*.035;
  s.steering=ease(s.steering,i.steer*(.14+.72*slow)+counter,11,dt);
  const steerYaw=(s.lean*.034+s.steering*.077)*velocity/(1+velocity*.013);
  s.yaw=ease(s.yaw,steerYaw*grip,6.1,dt);
  let forward=velocity+(i.throttle*(134-velocity*.72)-velocity*(grass?.91:.39))*dt;
  if(velocity<2&&i.throttle===0)forward=0;
  forward=frictionComponent(forward,(i.brake*(108+massShift*22)+i.extra*61)*grip,dt);
  const side=ease(side0,0,(4.1+velocity*.058)*grip*(1-.65*i.extra),dt);
  orient(s,Math.max(0,forward),side);
  s.angle+=s.yaw*dt;
  s.x+=s.vx*dt;s.y+=s.vy*dt;
  s.slip=clamp(Math.abs(side)/17+i.extra*velocity/112,0,1);
  s.surface=surface;
  s.power=ease(s.power,i.throttle,7,dt);
  bounded(s,mode,12);
}
function stepHeli(s,i,dt,mode){
  // Zero collective input gives a balanced hover near the ground, not a velocity lock.
  const goal=i.throttle-i.brake;
  s.collective=ease(s.collective,goal,4.2,dt);
  s.rotor=ease(s.rotor,1+Math.max(0,s.collective)*.13,3,dt);
  const grounded=s.z<=.015 && s.vz<=0;
  s.yaw=ease(s.yaw,i.steer*1.74,4.5,dt);
  s.pitch=ease(s.pitch,i.pitch,3.8,dt);
  s.angle+=s.yaw*dt*(grounded?.18:1);
  const windx=Math.sin(s.time*.7+s.y*.018)*2.1, windy=Math.cos(s.time*.54+s.x*.012)*1.5;
  const accel=grounded?0:s.pitch*68;
  s.vx=(s.vx+(Math.cos(s.angle)*accel+windx)*dt)*Math.exp(-(grounded?6.7:.69)*dt);
  s.vy=(s.vy+(Math.sin(s.angle)*accel+windy)*dt)*Math.exp(-(grounded?6.7:.69)*dt);
  s.vz+=(s.collective*88-1.6-s.vz*.83)*dt;
  s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
  if(s.z<0){
    if(s.vz< -22)s.bump=clamp(-s.vz/96,0,1);
    s.z=0;s.vz=0;
  } else if(s.z>145){s.z=145;s.vz=Math.min(0,s.vz);}
  s.bump*=Math.exp(-dt*5);
  s.power=ease(s.power,.36+Math.max(0,s.collective)*.65,4,dt);
  s.surface=s.z>1?"in volo":heliPads.some(([x,y])=>Math.hypot(s.x-x,s.y-y)<25)?"in piazzola":"a terra";
  bounded(s,mode,34);
}
function stepBoat(s,i,dt,mode){
  const [f,side]=velocityInFrame(s);
  const goal=i.throttle-i.brake*.61;
  s.power=ease(s.power,goal,2.4,dt);
  s.rudder=ease(s.rudder,i.steer,7,dt);
  const tideX=Math.sin(s.y*.019+s.time*.27)*2.8, tideY=Math.cos(s.x*.010+s.time*.31)*1.5;
  const rudderFlow=clamp(f/55+s.power*.24,-.58,1.08);
  s.yaw=ease(s.yaw,s.rudder*rudderFlow*1.69,4.4,dt);
  const hydrodynamicDrag=.64+Math.abs(f)*.0019;
  const front=f+(s.power*127-f*hydrodynamicDrag)*dt;
  const lateral=ease(side,0,1.6+Math.abs(f)*.019,dt);
  orient(s,front,lateral);
  s.angle+=s.yaw*dt;
  const x=s.x+(s.vx+tideX)*dt, y=s.y+(s.vy+tideY)*dt;
  if(boatWater(x,y,6)){
    s.x=x;s.y=y;
  } else {
    if(boatWater(x,s.y,6))s.x=x;else s.vx*= -.36;
    if(boatWater(s.x,y,6))s.y=y;else s.vy*= -.36;
  }
  s.slip=clamp(Math.abs(lateral)/23,0,1);
  s.surface=Math.hypot(s.vx,s.vy)>79?"in planata":"in acqua";
}
export function createVehicle(mode){
  const s={};
  const trace=[];
  let elapsed=0, carry=0;
  function reset(){
    Object.assign(s,{x:mode.x,y:mode.y,angle:mode.angle,vx:0,vy:0,steering:0,lean:0,transfer:0,slip:0,time:0,power:0,z:0,vz:0,yaw:0,pitch:0,collective:0,rotor:1,rotorAngle:0,rudder:0,bump:0,surface:""});
    trace.length=0;elapsed=0;carry=0;
  }
  reset();
  function step(dt,input={}){
    const read=(x,low=0)=>clamp(Number.isFinite(x)?x:0,low,1);
    const i={steer:read(input.steer,-1),pitch:read(input.pitch,-1),throttle:read(input.throttle),brake:read(input.brake),extra:read(input.handbrake)};
    const h=1/120;
    carry+=Number.isFinite(dt)?clamp(dt,0,.1):0;
    while(carry>=h-1e-10){
      carry-=h;s.time+=h;
      if(mode.key==="moto")stepBike(s,i,h,mode);
      if(mode.key==="elicottero"){
        stepHeli(s,i,h,mode);s.rotorAngle=(s.rotorAngle+25*s.rotor*h)%(Math.PI*2);
      }
      if(mode.key==="motoscafo")stepBoat(s,i,h,mode);
      if(mode.key!=="elicottero"){
        if(trace.length)while(trace[0]&&trace[0].t<s.time-4)trace.shift();
        elapsed+=h;
        if(elapsed>=.045){
          elapsed-=.045;
          const speed=Math.hypot(s.vx,s.vy);
          if(speed>10){
            const r=mode.key==="moto"?6:9;
            trace.push({x:s.x-Math.cos(s.angle)*r,y:s.y-Math.sin(s.angle)*r,angle:s.angle,t:s.time,speed,surface:s.surface,slip:s.slip});
          }
        }
      }
    }
  }
  return {state:s,trace,mode,step,reset};
}
