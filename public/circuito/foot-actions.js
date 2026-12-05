export const inventory=Object.freeze([
  {id:"hand",name:"Mano",icon:"M3 9h3V5h2v3h1V4h2v4h1V5h2v4h1V7h2v5l-2 5H8l-3-3-2-2z",delay:.42},
  {id:"sidearm",name:"Pistola",icon:"M3 6h15v3h-6l-1 6H7l1-5H3z",delay:.27},
  {id:"scatter",name:"Canne mozze",icon:"M2 5h16v3h-8l-2 4H4l1-4H2zm1 8h5v2H3z",delay:.78},
  {id:"grenade",name:"Granata",icon:"M8 3h7v3h-2v2l3 2v6l-2 2H7l-3-3v-5l3-3h1z",delay:.92},
]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function wheelIndex(x,y){
  if(Math.hypot(x,y)<.36)return null;
  return Math.abs(x)>Math.abs(y)?(x>0?1:3):(y>0?2:0);
}
function barrier(layout,list,x,y){
  if(x<=4||y<=4||x>=layout.width-4||y>=layout.height-4)return true;
  return list.some(o=>{
    if(!o||o.solid===false||!(o.length>0&&o.width>0))return false;
    const dx=x-o.x,dy=y-o.y;
    if(Math.abs(dx)+Math.abs(dy)>o.length+o.width)return false;
    const angle=o.angle??0,c=Math.cos(angle),s=Math.sin(angle);
    return Math.abs(dx*c+dy*s)<o.length*.5&&Math.abs(dy*c-dx*s)<o.width*.5;
  });
}
export function createFootActions(layout,shoppers){
  const state={equipped:0,angle:null,look:0,cool:0,flash:0,fx:[],throws:[],events:[]};
  function aim(p,x,y,dt){
    const len=Math.hypot(x,y);
    if(len>.19)state.angle=Math.atan2(y,x);
    const target=len>.19?Math.min(1,len):0;
    state.look+=(target-state.look)*(1-Math.exp(-dt*8));
    return state.angle??p.angle;
  }
  function select(index){
    if(Number.isInteger(index)&&inventory[index])state.equipped=index;
  }
  function reset(){
    Object.assign(state,{equipped:0,angle:null,look:0,cool:0,flash:0});
    state.fx.length=state.throws.length=state.events.length=0;
  }
  function enterFoot(p){state.angle=p.angle;state.look=0;state.flash=0;}
  function trace(x,y,angle,distance,solids,{people=true}={}){
    const vx=Math.cos(angle),vy=Math.sin(angle);
    let atX=x,atY=y;
    for(let i=3;i<=distance;i+=1.75){
      const nx=x+vx*i,ny=y+vy*i;
      if(barrier(layout,solids,nx,ny))return {x:atX,y:atY,stop:true};
      atX=nx;atY=ny;
      const hit=people&&shoppers.state.people.find(p=>Math.hypot(p.x-nx,p.y-ny)<3.7);
      if(hit)return {x:nx,y:ny,hit};
    }
    return {x:atX,y:atY,stop:false};
  }
  function fire(p,solids){
    const tool=inventory[state.equipped],angle=state.angle??p.angle,c=Math.cos(angle),s=Math.sin(angle);
    state.cool=tool.delay;
    state.flash=tool.id==="hand"?.16:.085;
    state.events.push(tool.id);
    if(tool.id==="grenade"){
      state.throws.push({x:p.x+c*3,y:p.y+s*3,vx:c*47,vy:s*47,age:0,fuse:.86});
      return;
    }
    if(tool.id==="hand"){
      const strike=trace(p.x,p.y,angle,9,solids);
      if(strike.hit)shoppers.strike(strike.hit,c,s,.24,false);
      state.fx.push({kind:"hand",x:p.x,y:p.y,xx:strike.x,yy:strike.y,age:0,life:.17});
      return;
    }
    const scatter=tool.id==="scatter", fan=scatter?[0,-.32,.32,-.17,.17]:[0];
    const hit=new Set();
    for(const delta of fan){
      const ray=trace(p.x,p.y,angle+delta,scatter?53:102,solids);
      if(ray.hit&&!hit.has(ray.hit)){
        shoppers.strike(ray.hit,Math.cos(angle+delta),Math.sin(angle+delta),scatter?.7:.45,true);
        hit.add(ray.hit);
      }
      state.fx.push({kind:"trace",x:p.x+c*4,y:p.y+s*4,xx:ray.x,yy:ray.y,age:0,life:scatter?.095:.12,stop:ray.stop||Boolean(ray.hit)});
    }
  }
  function step(dt, p, fireHeld, solids){
    state.events.length=0;
    if(!Number.isFinite(dt)||dt<=0)return;
    state.cool=Math.max(0,state.cool-dt);state.flash=Math.max(0,state.flash-dt);
    for(const item of state.fx)item.age+=dt;
    state.fx=state.fx.filter(item=>item.age<item.life).slice(-32);
    for(const g of state.throws){
      g.age+=dt;
      const x=g.x+g.vx*dt,y=g.y+g.vy*dt;
      if(barrier(layout,solids,x,y)){g.vx*=-.36;g.vy*=-.36;}
      else {g.x=x;g.y=y;}
      g.vx*=Math.exp(-dt*1.1);g.vy*=Math.exp(-dt*1.1);
      if(g.age>=g.fuse){
        state.events.push("pop");
        state.fx.push({kind:"burst",x:g.x,y:g.y,age:0,life:.36});
        for(const target of shoppers.state.people){
          const dx=target.x-g.x,dy=target.y-g.y,d=Math.hypot(dx,dy);
          if(d>=23||trace(g.x,g.y,Math.atan2(dy,dx),d,solids,{people:false}).stop)continue;
          shoppers.strike(target,dx/Math.max(.5,d),dy/Math.max(.5,d),clamp(1-d/27,.22,1),true);
        }
      }
    }
    state.throws=state.throws.filter(g=>g.age<g.fuse);
    if(p&&fireHeld&&state.cool===0)fire(p,solids);
  }
  return {state,aim,enterFoot,select,reset,step};
}
