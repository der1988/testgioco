const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const mix = (x, y, f) => x + (y - x) * f;
const ease = (x, y, rate, dt) => mix(x, y, 1 - Math.exp(-rate * dt));
export const vehicleModes = Object.freeze([
  {
    key:"moto", title:"Moto", width:1016, height:670, x:211, y:372, angle:-.85,
    controls:"LS A/D Sterza · R2 E Gas · L2 Q Freno · R1 C Freno posteriore",
    pedals:["FRENO","GAS","POST."],
  },
  {
    key:"motoscafo", title:"Motoscafo", width:1110, height:734, x:271, y:390, angle:-.18,
    controls:"LS A/D Timone · R2 E Avanti · L2 Q Retromarcia",
    pedals:["RETRO","AVANTI"],
  },
]);
export const bikeTrail = [[190,372],[240,306],[349,279],[475,295],[592,224],[681,143],[756,157],[811,228],[812,320],[734,402],[645,456],[522,429],[462,465],[454,547],[375,579],[274,538],[190,468],[190,372]];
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
// Two swells plus a small chop. The same traveling surface drives both the
// hull and the drawn crests. Shallows and the lee of islands are calmer.
const swells=[
  {x:.91,y:.415,k:Math.PI*2/108,speed:30,height:11.2,phase:0},
  {x:-.32,y:.947,k:Math.PI*2/72,speed:23,height:5.7,phase:1.75},
  {x:.68,y:-.733,k:Math.PI*2/37,speed:16,height:2.1,phase:3.26},
];
const ramp=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function exposure(x,y){
  let shallow=Math.min(x-19,y-20,1091-x,714-y);
  for(const [cx,cy,rx,ry] of boatIslands)
    shallow=Math.min(shallow,(Math.hypot((x-cx)/rx,(y-cy)/ry)-1)*Math.min(rx,ry));
  return .16+.84*ramp(shallow/115);
}
export function seaSurface(x,y,time){
  const gain=exposure(x,y);
  let z=0,dx=0,dy=0,vz=0;
  for(const w of swells){
    const theta=w.k*(w.x*x+w.y*y-w.speed*time)+w.phase;
    const c=Math.cos(theta),p=Math.sin(theta);
    // Slight second harmonic tightens the crest and broadens the trough.
    const slope=w.height*w.k*(c-.22*Math.sin(2*theta));
    z+=w.height*(p-.11*Math.cos(2*theta));
    dx+=slope*w.x;dy+=slope*w.y;vz-=slope*w.speed;
  }
  return {z:z*gain,dx:dx*gain,dy:dy*gain,vz:vz*gain,gain};
}
export function wakeWidth(age,speed){return 4+age*(9+speed*.082);}
export function wakeHeight(age,speed){
  return Math.min(10.5,Math.max(0,speed-13)*.119)*Math.exp(-age/1.26)
    * ramp(age/.18) * ramp((3.2-age)/.65);
}
function passingWake(trace,x,y,time){
  let z=0;
  // Only wave crests that have separated from the transom affect the hull.
  for(let i=trace.length-1;i>=0;i-=2){
    const p=trace[i],age=time-p.t;
    if(age>2.8)break;
    if(age<.42||Math.abs(x-p.x)>64||Math.abs(y-p.y)>64)continue;
    const u=x-p.x,v=y-p.y,cs=Math.cos(p.angle),sn=Math.sin(p.angle);
    const along=u*cs+v*sn;
    const across=Math.abs(-u*sn+v*cs);
    if(Math.abs(along)>8)continue;
    const crest=Math.max(0,1-Math.abs(across-wakeWidth(age,p.speed))/5.5);
    z=Math.max(z,wakeHeight(age,p.speed)*crest*(1-Math.abs(along)/8));
  }
  return z*.68;
}
function stepBoat(s,i,dt,trace){
  const heading=s.angle,c=Math.cos(heading), n=Math.sin(heading);
  const [f,side]=velocityInFrame(s);
  const speed=Math.hypot(f,side), planing=ramp((f-57)/57);
  const sea=seaSurface(s.x,s.y,s.time);
  const bow=seaSurface(s.x+10*c,s.y+10*n,s.time).z;
  const stern=seaSurface(s.x-9*c,s.y-9*n,s.time).z;
  const wake=passingWake(trace,s.x,s.y,s.time);
  const waterline=(sea.z*.55+(bow+stern)*.225)+wake;
  s.surfaceZ=waterline;
  const lift=2.8*planing;
  const immersion=waterline+lift-s.z;
  const contact=clamp(1+immersion/6,.14,1);
  // A boat can skip as a crest falls away; thrust and rudder fade without
  // water contact instead of carrying the hull through a ballistic turn.
  const up=Math.max(0,61+immersion*(31+planing*11)+Math.max(-8,sea.vz-s.vz)*4.5);
  const impact=s.vz< -11 && immersion>2.1 ? Math.min(1,-s.vz/39)*Math.min(1,immersion/5) : 0;
  s.vz=clamp(s.vz+((immersion>-4.5?up:0)-61)*dt,-76,76);
  s.z+=s.vz*dt;
  if(s.z<waterline-7.5){s.z=waterline-7.5;s.vz=Math.max(0,s.vz)*.38;}
  s.splash=Math.max(impact,s.splash*Math.exp(-dt*5.2));
  s.power=ease(s.power,i.throttle-i.brake*.61,2.4,dt);
  s.rudder=ease(s.rudder,i.steer,7,dt);
  const foreSlope=(bow-stern)/19;
  const crossSlope=-sea.dx*n+sea.dy*c;
  s.pitch=ease(s.pitch,clamp(foreSlope*.72+lift*.033,-.68,.7),7.4,dt);
  s.roll=ease(s.roll,clamp(crossSlope*.65-s.rudder*Math.min(.42,speed*.004),-.76,.76),6.2,dt);
  const flow=clamp(f/55+s.power*.24,-.58,1.08);
  const hullYaw=s.rudder*flow*1.72*contact-crossSlope*Math.min(.66,Math.abs(side)*.012+.14);
  s.yaw=ease(s.yaw,hullYaw,4.4,dt);
  const drag=(.64+Math.abs(f)*.0019)*(.60+.40*contact);
  const front=f+(s.power*127*contact-f*drag-foreSlope*15-f*s.splash*.66)*dt;
  const lateral=ease(side-crossSlope*24*contact*dt,0,(1.6+Math.abs(f)*.019)*contact,dt);
  orient(s,front,lateral);
  s.angle+=s.yaw*dt;
  const tideX=Math.sin(s.y*.019+s.time*.27)*2.8, tideY=Math.cos(s.x*.010+s.time*.31)*1.5;
  const x=s.x+(s.vx+tideX)*dt,y=s.y+(s.vy+tideY)*dt;
  if(boatWater(x,y,6)){
    s.x=x;s.y=y;
  } else {
    if(boatWater(x,s.y,6))s.x=x;else s.vx*= -.36;
    if(boatWater(s.x,y,6))s.y=y;else s.vy*= -.36;
  }
  s.slip=clamp(Math.abs(lateral)/23,0,1);
  s.surface=s.z>waterline+6.5?"sulla cresta":f>79?"in planata":"in acqua";
}
export function createVehicle(mode){
  const s={};
  const trace=[];
  let elapsed=0, carry=0;
  function reset(){
    Object.assign(s,{x:mode.x,y:mode.y,angle:mode.angle,vx:0,vy:0,steering:0,lean:0,transfer:0,slip:0,time:0,power:0,z:mode.key==="motoscafo"?seaSurface(mode.x,mode.y,0).z:0,vz:0,yaw:0,pitch:0,roll:0,rudder:0,surfaceZ:0,splash:0,surface:""});
    trace.length=0;elapsed=0;carry=0;
  }
  reset();
  function step(dt,input={}){
    const read=(x,low=0)=>clamp(Number.isFinite(x)?x:0,low,1);
    const i={steer:read(input.steer,-1),throttle:read(input.throttle),brake:read(input.brake),extra:read(input.handbrake)};
    const h=1/120;
    carry+=Number.isFinite(dt)?clamp(dt,0,.1):0;
    while(carry>=h-1e-10){
      carry-=h;s.time+=h;
      if(mode.key==="moto")stepBike(s,i,h,mode);
      if(mode.key==="motoscafo")stepBoat(s,i,h,trace);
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
  return {state:s,trace,mode,step,reset};
}
