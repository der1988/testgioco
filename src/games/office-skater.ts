import { clamp, type Cartridge, type Services } from "../kit";
import type { Pixels } from "../pixels";
import {idle, noise, oval, pedal, quiet, sandbox, shape, smooth, subdivide, unit, type ToyInput} from "./toy-draw";

const palette=["#302d39","#4d4651","#71645f","#b09976","#ead3a5"] as const;
const tau=Math.PI*2;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const trim=[{x:9,y:32,w:54,h:13},{x:216,y:30,w:59,h:34},{x:278,y:120,w:34,h:25},{x:19,y:133,w:38,h:17}];
export function createOfficeSkater(fx:Services=quiet){
  const state={x:122,y:89,vx:0,vy:0,heading:.13,spin:0,left:0,right:0,bias:0,leanX:0,leanY:0,time:0,distance:0,lastBump:-1,roll:0,stroke:[0,0],dust:[] as {x:number;y:number;age:number}[]};
  function step(dt:number,input:ToyInput){
    subdivide(dt,h=>{
      state.time+=h;
      const x=unit(input.x),y=unit(input.y),intent=Math.hypot(x,y);
      const old=[state.left,state.right];
      const pressures=[pedal(input.leftTrigger),pedal(input.rightTrigger)];
      state.left=smooth(state.left,pressures[0],14,h);
      state.right=smooth(state.right,pressures[1],14,h);
      const feet=[state.left,state.right];
      const speed=Math.hypot(state.vx,state.vy);
      const target=intent>.18?Math.atan2(y,x):state.heading;
      const reach=clamp(wrap(target-state.heading),-1.6,1.6);
      state.leanX=smooth(state.leanX,Math.cos(target)*Math.min(1,intent),6,h);
      state.leanY=smooth(state.leanY,Math.sin(target)*Math.min(1,intent),6,h);
      state.bias=smooth(state.bias,(state.right-state.left)*.35+unit(input.rx)*.55,9,h);
      const fx0=Math.cos(state.heading),fy0=Math.sin(state.heading);
      for(let k=0;k<2;k++){
        const side=k===0?-1:1;
        const foot=feet[k];
        // Pushing a foot down imparts a forward impulse; a planted sliding
        // foot instead removes momentum at its offset from the swivel.
        const push=Math.max(0,foot-old[k])*(24+Math.min(1,intent)*17);
        const heading=state.heading+reach*.78+side*.08;
        state.vx+=Math.cos(heading)*push;state.vy+=Math.sin(heading)*push;
        const along=state.vx*fx0+state.vy*fy0;
        state.spin+= side*(push*.041-foot*along*h*.077)+push*Math.sin(reach)*.036;
        state.stroke[k]=smooth(state.stroke[k],foot,19,h);
        if(foot>.35&&old[k]<=.35)fx.sound("bounce",.21+Math.abs(reach)*.10);
        if(foot>.4&&speed>21&&Math.floor(state.time*12)>Math.floor((state.time-h)*12)){
          state.dust.push({x:state.x+fx0*6-fy0*side*6,y:state.y+fy0*6+fx0*side*6,age:0});
        }
      }
      const planted=state.left+state.right;
      const onRug=state.x>218&&state.x<282&&state.y>40&&state.y<96;
      const floorDrag=(onRug?.65:.27)+planted*1.21;
      const drag=Math.exp(-floorDrag*h);
      state.vx*=drag;state.vy*=drag;
      state.spin=clamp(state.spin,-4.5,4.5)*Math.exp(-(floorDrag*.68+.10)*h);
      state.heading=wrap(state.heading+state.spin*h);
      state.roll+=speed*h*.16;
      state.distance+=speed*h;
      state.x+=state.vx*h;state.y+=state.vy*h;
      let hit=false;
      const insideX=clamp(state.x,12,308),insideY=clamp(state.y,32,151);
      if(insideX!==state.x){state.vx*=-.42;state.x=insideX;hit=true;}
      if(insideY!==state.y){state.vy*=-.42;state.y=insideY;hit=true;}
      for(const r of trim){
        const left=r.x-8,right=r.x+r.w+8,top=r.y-7,bottom=r.y+r.h+7;
        if(state.x<=left||state.x>=right||state.y<=top||state.y>=bottom)continue;
        const min=Math.min(state.x-left,right-state.x,state.y-top,bottom-state.y);
        if(min===state.x-left){state.x=left;state.vx=-Math.abs(state.vx)*.41;}
        else if(min===right-state.x){state.x=right;state.vx=Math.abs(state.vx)*.41;}
        else if(min===state.y-top){state.y=top;state.vy=-Math.abs(state.vy)*.41;}
        else {state.y=bottom;state.vy=Math.abs(state.vy)*.41;}
        hit=true;
      }
      if(hit&&speed>8&&state.time-state.lastBump>.2){
        state.spin+=.16*Math.sign(state.spin||1);
        state.lastBump=state.time;
        fx.sound("impact",Math.min(.5,speed*.014));
      }
      for(const mote of state.dust)mote.age+=h;
      while(state.dust[0]?.age>.5)state.dust.shift();
    });
  }
  function draw(d:Pixels){
    d.rect(0,0,320,180,"#b5a080");
    d.rect(0,0,320,31,"#716a68");
    d.rect(0,25,320,4,"#827669");d.rect(0,28,320,3,"#a59581");
    for(let i=0;i<10;i++){
      const y=30+i*14;
      d.rect(0,y,320,1,"#a79176");
      for(let j=0;j<6;j++)d.rect((j*59+i*28)%324,y,1,14,"#a28b72");
    }
    for(let i=0;i<96;i++){
      const x=noise(i)*320,y=35+noise(i+90)*120;
      d.rect(x,y,1+noise(i+29)*8,1,i%3?"#bca689":"#ad987c");
    }
    shape(d,"#c4ab87",[{x:72,y:31},{x:165,y:31},{x:261,y:112},{x:174,y:112}]);
    shape(d,"#cdb48f",[{x:81,y:31},{x:113,y:31},{x:212,y:111},{x:181,y:111}]);
    shape(d,"#ceb590",[{x:123,y:31},{x:155,y:31},{x:253,y:111},{x:222,y:111}]);
    d.rect(64,2,106,22,"#474e53");d.rect(69,5,97,15,"#a4a8a0");
    d.rect(113,3,7,18,"#616866");
    for(let t=0;t<3;t++)d.rect(67,7+t*4,101,1,"#778984");
    d.rect(61,22,112,3,"#aaa08c");d.rect(61,25,112,2,"#5c5b5c");
    d.rect(218,42,64,54,"#796f76");d.rect(220,44,60,50,"#95828a");
    d.rect(224,49,52,40,"#9f8990");
    for(let i=0;i<11;i++){d.rect(220+i*5,45,2,2,"#b09998");d.rect(220+i*5,91,2,2,"#b09998");}
    for(const [j,r] of trim.entries()){
      oval(d,r.x+r.w/2+5,r.y+r.h+3,r.w*.58,5,"#877464");
      d.rect(r.x+2,r.y+4,4,r.h-1,"#4f4b51");d.rect(r.x+r.w-6,r.y+4,4,r.h-1,"#51494b");
      d.rect(r.x,r.y-7,r.w,r.h,"#816566");
      d.rect(r.x+1,r.y-6,r.w-2,r.h-5,"#a07e72");
      d.rect(r.x+1,r.y-7,r.w-2,2,"#bf9c81");
      d.rect(r.x+4,r.y+r.h-9,r.w-8,3,"#67565d");
      if(j<2){
        const m=r.x+15+(j?10:0);
        d.rect(m,r.y-19,18,12,"#4a4b57");d.rect(m+2,r.y-17,14,8,j?"#8ca9a2":"#7f9695");
        d.rect(m+7,r.y-8,4,3,"#5e5960");d.rect(m+5,r.y-5,8,2,"#695f65");
        d.rect(m+5,r.y-15,7,1,"#bbcab7");d.rect(m+5,r.y-13,5,1,"#b1c2b5");
        d.rect(r.x+r.w-8,r.y-5,4,5,"#c0a08a");d.rect(r.x+r.w-6,r.y-4,4,2,"#855e62");
      }else{
        d.rect(r.x+5,r.y-4,r.w-11,4,"#d1b596");
        d.rect(r.x+6,r.y-3,10,1,"#9c7d72");
      }
    }
    d.rect(0,157,320,23,"#6b5c54");d.rect(0,155,320,2,"#8d7765");
    for(const p of state.dust)if(p.age<.45)d.rect(p.x,p.y*.82+16,2,1,p.age<.16?"#7a6a64":"#a69282");
    const {x,y,heading,spin,leanX,leanY,bias}=state;
    const project=(forward:number,lateral:number,height=0)=>{
      return {x:x+Math.cos(heading)*forward-Math.sin(heading)*lateral,y:y*.82+16+(Math.sin(heading)*forward+Math.cos(heading)*lateral)*.62-height};
    };
    const stroke=(a:{x:number;y:number},b:{x:number;y:number},col:string,w=1)=>d.line(a.x,a.y,b.x,b.y,col,w);
    const floor=project(0,0),seat=project(0,0,9),back=project(-6,0,18);
    oval(d,floor.x+4,floor.y+2,15,4,"#897668");
    for(let i=0;i<5;i++){
      const a=i/5*tau+heading+spin*.05;
      const dx=Math.cos(a)*11,dy=Math.sin(a)*6;
      d.line(floor.x,floor.y-2,floor.x+dx,floor.y+dy,"#514750",2);
      d.rect(floor.x+dx-1,floor.y+dy,3,2,"#383845");
      if(Math.cos(state.roll+i)>0)d.rect(floor.x+dx,floor.y+dy,1,1,"#a18c80");
    }
    stroke(floor,seat,"#514750",3);
    oval(d,seat.x,seat.y,9,4,"#494652");oval(d,seat.x+1,seat.y-1,8,3,"#6e6974");
    stroke(seat,back,"#504950",4);
    d.line(back.x-5,back.y+1,back.x+5,back.y-2,"#5a555e",5);
    const hip=project(1,0,11),body=project(-1,bias*5,22);
    body.x+=leanX*3;body.y+=leanY*2.7;
    stroke(hip,body,"#473c4d",10);stroke(hip,body,"#b17268",8);
    d.line(hip.x+1,hip.y-1,body.x+1,body.y,"#d1997b",2);
    for(let i=0;i<2;i++){
      const side=i?1:-1,p=state.stroke[i];
      const knee=project(8,side*3.4,8+p*1.3);
      const ankle=project(11+p*4,side*(3.8+p*1.8),6-5.8*p);
      stroke(hip,knee,"#444859",4);stroke(knee,ankle,"#535670",3);
      const toe=project(14+p*5,side*(3.8+p*1.8),5.6-5.35*p);
      stroke(ankle,toe,"#3d3744",3);
      if(p>.5)d.rect(toe.x-1,toe.y+1,3,1,"#c4ac87");
      stroke(body,project(6,side*5,16-p*2),"#92606d",3);
    }
    d.disk(body.x+leanX,body.y-7,4.6,"#6d4d55");
    d.disk(body.x+leanX,body.y-8,3.8,"#d9aa87");
    d.rect(body.x+leanX-4,body.y-11,7,3,"#594c55");
    d.rect(body.x+leanX-3,body.y-11,4,1,"#826475");
  }
  return {state,step,draw};
}
export const officeSkater:Cartridge={
  name:"OFFICE SKATER",
  controls:"LS / FRECCE ORIENTA LA SPINTA · L2 / S SCARPA SX · R2 / A SCARPA DX",
  goal:"Dai un colpo di scarpa e rialzala per scivolare. Una scarpa trascinata sul pavimento fa girare la sedia; entrambe la frenano.",
  palette,
  preview(d,time){
    const g=createOfficeSkater();
    for(let i=0;i<170;i++)g.step(1/120,{...idle,x:.8,leftTrigger:i<25?.8:0,rightTrigger:i>65&&i<81?.25:0});
    g.step(1/120,{...idle,rx:Math.sin(time)});
    g.draw(d);
  },
  create(fx){const g=createOfficeSkater(fx);return sandbox(g.step,g.draw);},
};
