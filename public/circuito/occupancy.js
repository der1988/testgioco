const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
const bodyRadius = 2.2;
const coat = "#d5a866";

function axes(angle) {
  const x = Math.cos(angle), y = Math.sin(angle);
  return {x,y,sx:-y,sy:x};
}
function at(v,dx,dy) {
  const {x,y,sx,sy} = axes(v.angle);
  return {x:v.x+x*dx+sx*dy,y:v.y+y*dx+sy*dy};
}
function clear(x,y,layout,solids) {
  if(x<bodyRadius+1 || x>layout.width-bodyRadius-1 || y<bodyRadius+1 || y>layout.height-bodyRadius-1)
    return false;
  return !solids.some(v=>{
    if(v.solid===false) return false;
    const dx=x-v.x,dy=y-v.y;
    if(Math.abs(dx)+Math.abs(dy)>(v.width+v.length)*.73+bodyRadius*2) return false;
    const {x:fx,y:fy,sx,sy}=axes(v.angle);
    const a=dx*fx+dy*fy,b=dx*sx+dy*sy;
    const da=Math.max(0,Math.abs(a)-v.length/2),db=Math.max(0,Math.abs(b)-v.width/2);
    return da*da+db*db < bodyRadius*bodyRadius;
  });
}
function door(v,side) {
  return at(v,v.length*.10,side*(v.width/2+bodyRadius+1.3));
}

export function createOccupancy(game,layout) {
  const state={player:null,nearVehicle:null};
  const fleet=()=>game.state.vehicles??[];
  const solids=()=>game.solids??layout.obstacles;
  function refresh() {
    state.nearVehicle=null;
    const p=state.player;
    if(!p) return;
    let best=12;
    for(const v of fleet()) {
      if(Math.abs(v.speed??0)>8)continue;
      for(const side of [-1,1]) {
        const d=door(v,side);
        const length=Math.hypot(d.x-p.x,d.y-p.y);
        if(length<best&&clear(d.x,d.y,layout,solids())) {
          state.nearVehicle=v.id;
          best=length;
        }
      }
    }
  }
  function interact() {
    const p=state.player;
    if(p) {
      refresh();
      if(state.nearVehicle===null)return "no-car";
      if(!game.enterVehicle(state.nearVehicle)) return "no-car";
      state.player=state.nearVehicle=null;
      return "enter";
    }
    const car=game.state.car;
    if(!car||Math.abs(car.speed??0)>8)return "moving";
    const sideOffset=car.width/2+bodyRadius+1.3;
    const options=[
      door(car,-1),door(car,1),at(car,-car.length*.27,-sideOffset),at(car,-car.length*.27,sideOffset),
      at(car,-car.length/2+1,-sideOffset-2.5),at(car,-car.length/2+1,sideOffset+2.5),
    ];
    const exit=options.find(q=>clear(q.x,q.y,layout,solids()));
    if(!exit) return "blocked";
    if(!game.exitVehicle()) return "moving";
    state.player={...exit,angle:car.angle,phase:0,coat,vx:0,vy:0,moving:false};
    refresh();
    return "exit";
  }
  function step(dt,x,y) {
    const p=state.player;
    if(!p)return;
    const n=Math.max(1,Math.hypot(x,y));
    const s=42, smooth=1-Math.exp(-dt*17);
    p.vx+=(s*x/n-p.vx)*smooth;p.vy+=(s*y/n-p.vy)*smooth;
    const oldX=p.x,oldY=p.y;
    const nextX=clamp(p.x+p.vx*dt,bodyRadius,layout.width-bodyRadius);
    const nextY=clamp(p.y+p.vy*dt,bodyRadius,layout.height-bodyRadius);
    const around=solids();
    if(clear(nextX,p.y,layout,around))p.x=nextX;else p.vx=0;
    if(clear(p.x,nextY,layout,around))p.y=nextY;else p.vy=0;
    const dx=p.x-oldX,dy=p.y-oldY,moved=Math.hypot(dx,dy);
    p.moving=moved>dt*1.1;
    if(p.moving) {
      p.angle=Math.atan2(dy,dx);
      p.phase=(p.phase+moved*.48)%(Math.PI*2);
    } else if(Math.abs(x)+Math.abs(y)>.3) {
      p.angle=Math.atan2(y,x);
    }
    refresh();
  }
  function reset() {state.player=state.nearVehicle=null;}
  return {state,interact,step,reset};
}
