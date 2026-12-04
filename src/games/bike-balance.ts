import { clamp, type Cartridge, type Services } from "../kit";
import type { Pixels } from "../pixels";
import {idle, noise, oval, pedal, quiet, sandbox, smooth, subdivide, unit, type ToyInput} from "./toy-draw";

const palette=["#242f39","#47504e","#767365","#b2ab82","#f1d89b"] as const;
const centerY=114;
const roadEdge=110;
const offset=(heading:number,forward:number,lateral=0)=>({x:Math.cos(heading)*forward-Math.sin(heading)*lateral,y:Math.sin(heading)*forward+Math.cos(heading)*lateral});
const fence=[[16,22],[300,22],[300,160],[16,160]] as const;

export function createBikeBalance(fx:Services=quiet){
  const state={x:148,y:roadEdge+8,heading:0,steer:0,cadence:0,speed:0,lean:.035,roll:0,body:0,foot:0,settle:0,time:0,distance:0,ground:0};
  function step(dt:number,input:ToyInput){
    subdivide(dt,h=>{
      state.time+=h;
      const gas=pedal(input.rightTrigger),brake=pedal(input.leftTrigger);
      const oldGround=state.ground;
      const steer=state.steer=smooth(state.steer,unit(input.x)*.89,12,h);
      const body=state.body=smooth(state.body,unit(input.rx)*.64,9,h);
      const surface=state.y<roadEdge-1;
      const slope=Math.sin(state.heading)*.72;
      // The brake can hold pedal pressure static. Feathering it on the quiet
      // pavement permits very small rolls in both directions on the camber.
      const drive=gas*62+slope;
      const braking=brake*(31+Math.abs(state.speed)*1.6);
      if(Math.abs(state.speed)<1.1 && Math.abs(drive)<braking){state.speed=smooth(state.speed,0,40,h);}
      else {
        const drag=(surface?1.18:.82)*state.speed + state.speed*Math.abs(state.speed)*.011;
        const before=state.speed;
        state.speed=clamp(state.speed+(drive-drag-braking*Math.sign(state.speed||drive))*h,-7,44);
        if(brake&&Math.sign(before)!==Math.sign(state.speed)&&Math.abs(before)<2)state.speed=0;
      }
      const yaw=state.speed*Math.tan(steer)/28;
      state.heading=(state.heading+yaw*h)%(Math.PI*2);
      const delta=offset(state.heading,state.speed*h);
      const edge=state.y+delta.y<roadEdge-1;
      if(oldGround!==Number(edge)&&Math.abs(state.speed)>3){
        state.roll+=Math.sign(delta.y)*Math.min(.5,Math.abs(state.speed)*.023);
        state.speed*=.85;
        fx.sound("bounce",.21);
      }
      state.ground=Number(edge);
      state.x+=delta.x;state.y+=delta.y;
      const [[left,top],,[right,bottom]]=fence;
      if(state.x<left||state.x>right||state.y<top||state.y>bottom){
        state.x=clamp(state.x,left,right);state.y=clamp(state.y,top,bottom);
        state.speed*=-.23;
        if(!state.foot){state.roll+=state.lean>0?.24:-.24;fx.sound("bounce",.2);}
      }
      // Combined rider + bike centre of mass; moving the hips counterbalances
      // the frame, while rolling under the lean via steering catches a fall.
      const speed=Math.abs(state.speed);
      const balance=state.lean+body*.66;
      const camber=(surface?-.022:.042)*Math.cos(state.heading);
      const trail=state.speed*steer*.077;
      const restoring=2.7*balance - trail + camber;
      const planted=state.settle>0;
      state.roll+=(restoring-state.roll*(1.9+speed*.04)-(planted?state.lean*12:0))*h;
      state.lean=clamp(state.lean+state.roll*h,-.91,.91);
      if(!planted&&Math.abs(state.lean)>.43){
        state.foot=Math.sign(state.lean);
        state.settle=.58;
        state.speed*=.68;
        fx.sound("impact",.23);
      }
      if(planted){
        state.settle=Math.max(0,state.settle-h);
        if(state.settle===0)state.foot=0;
      }
      state.distance+=Math.abs(state.speed*h);
      state.cadence+=state.speed*h*.125;
    });
  }
  function draw(d:Pixels){
    // Late afternoon, viewed shallowly from above: broad flat patches and
    // pavement seams establish the speed of a roll without a UI meter.
    d.rect(0,0,320,180,"#777960");
    d.rect(0,0,320,23,"#4c584a");
    d.rect(0,28,320,82,"#777767");
    d.rect(0,31,320,1,"#a09a79");
    d.rect(0,68,320,2,"#b5a684");
    for(let i=0;i<10;i++)d.rect(i*43-18,68,14,2,"#777767");
    d.rect(0,102,320,5,"#777564");
    d.rect(0,105,320,2,"#d1bd8f");
    d.rect(0,107,320,4,"#9d876f");
    d.rect(0,111,320,51,"#a29376");
    d.rect(0,126,320,1,"#93836e");d.rect(0,146,320,1,"#8a806b");
    for(let n=0;n<12;n++){
      const x=n*31-10;
      d.rect(x,111,1,16,"#95836c");d.rect(x+11,127,1,19,"#93826e");
      d.rect(x-4,147,1,15,"#90816e");d.rect(x+1,108,1,2,"#827464");
    }
    for(let i=0;i<100;i++){
      const x=320*noise(i),y=32+130*noise(i+238);
      d.rect(x,y,noise(i+37)>.8?2:1,1,y<roadEdge?"#807d6a":"#ad9c7d");
    }
    for(let i=0;i<8;i++){
      const x=2+i*46;
      d.rect(x,16,2,12,"#3e5048");d.rect(x,24,32,1,"#677152");
      for(let j=0;j<7;j++){
        const sway=Math.cos(state.time*.8+j+i)*.7;
        d.line(x+j*5,21,x+j*5+noise(j+i)*8+sway,10+noise(j*4+i)*7,"#78815d");
      }
    }
    oval(d,31,119,38,10,"#898067");oval(d,36,117,25,7,"#8e8266");
    d.rect(0,161,320,19,"#635b4c");d.rect(0,162,320,2,"#837257");
    d.rect(0,163,320,1,"#94806a");
    const {x,y,heading,steer,lean,body,cadence,foot}=state;
    const project=(forward:number,lateral:number,height:number)=>{
      const p=offset(heading,forward,lateral);
      return {x:x+p.x,y:y+p.y*.66-height};
    };
    const stroke=(a:{x:number;y:number},b:{x:number;y:number},c:string,w=1)=>d.line(a.x,a.y,b.x,b.y,c,w);
    const wheels=[project(-13,0,4.7),project(13,0,4.7)];
    const wheelRoadY=roadEdge-1;
    const currentWheelGround=(forward:number)=>y+offset(heading,forward).y<wheelRoadY?2:0;
    oval(d,x+7,y+2,20,4,"#71695b");
    for(let w=0;w<2;w++){
      const p=wheels[w],a=heading+(w?steer:0),dip=currentWheelGround(w?13:-13);
      p.y+=dip;
      const rim=(theta:number)=>({x:p.x+5.25*Math.cos(theta)*Math.cos(a),y:p.y+3.5*Math.cos(theta)*Math.sin(a)-5.25*Math.sin(theta)});
      const points=Array.from({length:17},(_,j)=>rim(j*Math.PI/8));
      for(let j=1;j<points.length;j++)stroke(points[j-1],points[j],"#282e33",2.4);
      for(let j=0;j<5;j++)stroke(p,rim(cadence*1.6+j*Math.PI*2/5),"#858781",.8);
      d.rect(p.x-1,p.y,2,1,"#d0bfa4");
    }
    const hub=project(0,lean,6),seat=project(-5,lean*9,13),head=project(9,lean*8,13),handle=project(9+Math.cos(steer)*2,lean*10,17);
    for(const [a,b] of [[wheels[0],seat],[wheels[0],hub],[seat,hub],[head,hub],[seat,head],[head,wheels[1]],[head,handle]])stroke(a,b,"#47393c",3);
    for(const [a,b] of [[wheels[0],seat],[wheels[0],hub],[seat,hub],[head,hub],[seat,head],[head,wheels[1]]])stroke(a,b,"#be7771",1.5);
    d.rect(seat.x-2,seat.y-1,5,2,"#423637");
    const hip=project(-4,lean*12+body*7,16), shoulder=project(2,lean*15+body*8,28), cap=project(5,lean*16+body*10,33);
    for(const side of [-1,1]){
      const phase=cadence+(side===1?Math.PI:0);
      const shoe=foot===side?project(-1,side*10,0):project(Math.cos(phase)*4,side*2.7+lean*3,6+Math.sin(phase)*3);
      const knee=project(1.7+Math.cos(phase)*3,side*3.1+lean*7+body*4,11+Math.sin(phase)*2);
      stroke(hip,knee,side>0?"#48545a":"#36424a",4);
      stroke(knee,shoe,"#465059",3);d.rect(shoe.x-2,shoe.y,5,2,"#303537");
    }
    stroke(hip,shoulder,"#453a40",10);
    stroke(hip,shoulder,"#557a70",7);
    stroke({x:shoulder.x-1,y:shoulder.y-1},{x:hip.x-1,y:hip.y-2},"#85a18b",2);
    stroke(shoulder,handle,"#4b685c",3);
    d.rect(handle.x-2,handle.y-1,5,2,"#333f3c");
    d.disk(cap.x,cap.y,4,"#734f52");d.disk(cap.x,cap.y-1,3.8,"#d6a377");
    d.rect(cap.x-4,cap.y-3,8,2,"#4d5e5f");d.rect(cap.x-3,cap.y-4,6,2,"#7f9090");
  }
  return {state,step,draw};
}
export const bikeBalance:Cartridge={
  name:"BIKE BALANCE",
  controls:"LS / WASD STERZO · RS / FRECCE BACINO · R2 / E PEDALA · L2 / Q FRENA",
  goal:"Fai piccoli colpi di pedale e trattienili col freno. Sposta il bacino per tenere la bici in equilibrio, anche quasi da fermo.",
  palette,
  preview(d,time){
    const g=createBikeBalance();
    for(let i=0;i<100;i++)g.step(1/120,{...idle,x:Math.sin(time*1.4)*.26,rx:Math.cos(time*1.5)*.49,rightTrigger:.23,leftTrigger:.17});
    g.draw(d);
  },
  create(fx){const g=createBikeBalance(fx);return sandbox(g.step,g.draw);},
};
