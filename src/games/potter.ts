import { clamp, type Cartridge, type Controls, type Services } from "../kit";
import type { Pixels } from "../pixels";
import {idle, noise, oval, pedal, quiet, sandbox, shape, smooth, subdivide, unit, type ToyInput} from "./toy-draw";

const palette=["#403936","#665346","#997558","#bd8f6e","#ebc69a"] as const;
const tau=Math.PI*2;
const X=160,Y=145;
const fingerOffsets=[-5,-1,3,7] as const;
type Ring={area:number;radius:number;inner:number;center:number;phase:number;wobble:number;groove:number};
type Hand={x:number;y:number;vx:number;vy:number;force:number;tips:number[];tilt:number};
type Surface={y:number;c:number;r:number};
function drawHand(d:Pixels,hand:Hand,side:number){
  const turn=clamp(hand.vy*.011,-1.1,1.1);
  const x=(u:number,v=0)=>hand.x+side*(u+hand.tilt*v*clamp((u-8)/9,0,1));
  const y=(v:number,u=0)=>hand.y+v+turn*clamp(u/18,0,1);
  const point=([u,v]:number[])=>({x:x(u,v),y:y(v,u)});
  const edge="#70463f",skin="#c78e6e",light="#e6b38c",low="#ae705a",nail="#edc2a5";
  const segment=(u:number,v:number,U:number,V:number,color:string,width:number)=>
    d.line(x(u,v),y(v,u),x(U,V),y(V,U),color,width);
  // Palm tapers into the joint; the fingertips and thumb articulate around it.
  shape(d,edge,[[4,-6],[10,-7],[17,-3],[18,4],[12,7],[6,7],[3,4]].map(point));
  shape(d,skin,[[5,-5],[10,-6],[16,-2],[17,3],[12,6],[6,6],[4,3]].map(point));
  shape(d,low,[[4,2],[9,4],[14,3],[15,5],[11,7],[5,6]].map(point));
  segment(8,-4,14,-2,light,2);
  segment(9,1,13,3,"#a76756",1);
  // Four individual knuckles and nails, with a dampened curl against the wall.
  for(let i=3;i>=0;i--){
    const v=fingerOffsets[i],tip=hand.tips[i];
    const knuckle=Math.max(9,tip+4.4);
    const bend=v+hand.force*(i===0?.75:-.28);
    segment(13,v*.78,knuckle,v-1,edge,4);
    segment(knuckle,v-1,tip,bend,edge,3.2);
    segment(13,v*.78-.7,knuckle,v-1.6,skin,2.4);
    segment(knuckle,v-1.6,tip+.3,bend-.5,i%2?light:skin,2.2);
    d.rect(x(tip+1.35)-.76,y(bend-1.25,tip),1.5,1,nail);
    if(hand.force>.12)d.rect(x(tip+.5)-.75,y(bend+.4,tip),1.5,1,"#b2765e");
  }
  // Opposable thumb above the palm leaves a small cleft by the index finger.
  const thumbY=-9.2+hand.force*3.1;
  segment(13,-3,10,thumbY,edge,5);
  segment(10,thumbY,6.1,thumbY+.7,edge,4);
  segment(13,-3.6,10,thumbY-.35,skin,3);
  segment(10,thumbY-.35,6.3,thumbY+.4,light,2.3);
  d.rect(x(6.7)-.8,y(thumbY,6.7),1.7,1,nail);
}
export function createPotter(fx:Services=quiet){
  const freshRings=():Ring[]=>Array.from({length:15},(_,j)=>{
    const tip=j/14, radius=25+5.9*Math.sin(tip*2.87)-tip**9*6.4+Math.sin(j*.77)*.95;
    return {area:radius*radius*3.65,radius,inner:0,center:1.75+2.9*tip**2,phase:tip*1.45,
      wobble:.55+tip*1.75+Math.sin(j*1.32)*.37,groove:0};
  });
  const rings=freshRings();
  const newHand=(side:number):Hand=>({x:X+side*42,y:113,vx:0,vy:0,force:0,tips:[1,0,1.2,3],tilt:0});
  const state={
    rings, hands:[newHand(-1),newHand(1)],
    radians:0,spin:0,time:0,height:0,wet:.52,slip:0,lastSlump:-3,
    volume:rings.reduce((n,r)=>n+r.area,0),
  };
  const thickness=(r:Ring)=>r.area/(r.radius*r.radius-r.inner*r.inner);
  const surface=():Surface[]=>{
    let height=0;
    const rows=rings.map(r=>{
      const depth=thickness(r);
      const n=state.radians+r.phase;
      const row={y:Y-height-depth*.5,c:X+r.center*Math.cos(n),
        r:r.radius+r.wobble*(Math.cos(n*2+.4)+.24*Math.sin(n*3))};
      height+=depth;
      return row;
    });
    const first=rows[0],last=rows[rows.length-1];
    return [{...first,y:Y,r:first.r*.92},...rows,{...last,y:Y-height,r:last.r*.95}];
  };
  const sample=(y:number,rows:Surface[])=>{
    if(y>=rows[0].y)return rows[0];
    for(let i=1;i<rows.length;i++){
      if(y<rows[i].y)continue;
      const a=rows[i-1],b=rows[i],u=(a.y-y)/(a.y-b.y);
      return {y,c:a.c+(b.c-a.c)*u,r:a.r+(b.r-a.r)*u};
    }
    return rows[rows.length-1];
  };
  const edge=(row:Surface,side:number)=>row.c+side*row.r;
  const wallAt=(y:number,side:number,rows:Surface[])=>edge(sample(y,rows),side);
  function fitHands(rows:Surface[]){
    const top=rows[rows.length-1].y;
    state.hands.forEach((hand,j)=>{
      const side=j===0?-1:1;
      const on=(y:number)=>y>=top-1.4&&y<=Y+1;
      const free=[1,0,1.2,3];
      const bent=[];
      for(let f=0;f<fingerOffsets.length;f++){
        const dy=fingerOffsets[f],y=hand.y+dy;
        const contactLimit=on(y)?side*(wallAt(y,side,rows)-hand.x)+.62:-Infinity;
        bent.push(Math.max(free[f]+hand.force*f*.24,contactLimit));
      }
      hand.tips=bent;
      hand.tilt=clamp((bent[3]-bent[0])/12,-.45,.45);
    });
  }
  state.height=rings.reduce((n,r)=>n+thickness(r),0);
  function step(dt:number,input:ToyInput & Partial<Pick<Controls,"pressed">>){
    if(input.pressed?.("d")){
      rings.splice(0,rings.length,...freshRings());
      state.height=rings.reduce((n,r)=>n+thickness(r),0);
      state.slip=0;state.wet=.52;state.spin=0;state.radians=0;
      state.hands=[newHand(-1),newHand(1)];
      fitHands(surface());
      return;
    }
    subdivide(dt,h=>{
      state.time+=h;
      const motor=pedal(input.rightTrigger);
      const water=pedal(input.leftTrigger);
      state.spin=smooth(state.spin,motor*12.5,motor*12.5>state.spin?2.45:.66,h);
      state.radians=(state.radians+state.spin*h)%tau;
      state.wet=clamp(state.wet+(water*.6-.024)*h,.18,1);
      const rows=surface(), top=rows[rows.length-1].y;
      const cents=rows.slice(1,-1).map(r=>r.y);
      const nx=[unit(input.x),unit(input.rx)],ny=[unit(input.y),unit(input.ry)];
      const padForces:{y:number;force:number}[][]=[];
      const speedGain=clamp(state.spin/3.6,0,1.35);
      for(let j=0;j<2;j++){
        const hand=state.hands[j], side=j===0?-1:1;
        const candidateY=smooth(hand.y,clamp(113+ny[j]*91,21,Y+6),17,h);
        const oldX=hand.x,oldY=hand.y;
        const active=candidateY>=top-7.5&&candidateY<=Y+5;
        const wall=wallAt(candidateY,side,rows);
        const neutral=active?Math.max(38,side*(wall-X)+8):42;
        const aimX=clamp(X+side*neutral+nx[j]*51,X+(j===0?-83:3),X+(j===0?-3:83));
        const stopX=active?(j===0?Math.min(aimX,wall+.65):Math.max(aimX,wall-.65)):aimX;
        hand.x=smooth(hand.x,stopX,24,h);
        if(active)hand.x=j===0?Math.min(hand.x,wall+1.25):Math.max(hand.x,wall-1.25);
        hand.y=candidateY;
        hand.vx=smooth(hand.vx,(hand.x-oldX)/h,15,h);
        hand.vy=smooth(hand.vy,(hand.y-oldY)/h,15,h);
        const inward=-side*nx[j];
        const pads=fingerOffsets.flatMap((dy,index)=>{
          const y=candidateY+dy;
          if(y<top||y>Y)return [];
          const here=wallAt(y,side,rows);
          const overlap=side*(here-aimX)-[1,0,1.2,3][index];
          const near=clamp((side*(here-hand.x)+4)/4,0,1);
          const force=inward>.045?near*clamp((overlap+1.15)/8.2,0,1)**.82:0;
          return [{y,force}];
        });
        padForces.push(pads);
        const grip=Math.max(0,...pads.map(p=>p.force));
        hand.force=smooth(hand.force,grip,18,h);
      }
      const close=Math.abs(state.hands[0].y-state.hands[1].y);
      const squeeze=Math.min(state.hands[0].force,state.hands[1].force)*clamp(1-close/15,0,1);
      const lift=clamp(-(state.hands[0].vy+state.hands[1].vy)/32,0,1);
      const contacts=rings.map((_,j)=>padForces.map(pads=>Math.max(0,...pads.map(p=>
        p.force*Math.max(0,1-Math.abs(cents[j]-p.y)/8.4)))));
      for(let j=0;j<rings.length;j++){
        const r=rings[j], lowered=rings[Math.max(0,j-1)], upper=rings[Math.min(rings.length-1,j+1)];
        const [p,q]=contacts[j];
        const counter=Math.min(p,q);
        const one=p-q;
        const wetGain=.40+state.wet*.9;
        // Wet clay deforms locally. Each ring keeps its material; narrowing
        // trades radius for height rather than conjuring extra clay.
        const straining=(p+q)*1.36+counter*2.1+squeeze*lift*Math.min(p,q)*9.1;
        const oldRadius=r.radius;
        const relax=(lowered.radius+upper.radius-2*r.radius)*(.35+state.wet*.45);
        r.radius=clamp(r.radius+(-straining*speedGain*wetGain+relax)*h,j===0?18.0:13.0,43.0);
        // Drawing the upper walls upward opens the mouth. The inner profile
        // is part of each slice, so hollowing redistributes clay rather than removing it.
        const rimWork=clamp((j-(rings.length-7))/5,0,1);
        r.inner=clamp(r.inner+(rimWork*lift*(.80*counter+.20*squeeze)*speedGain*26-(one*one)*.50)*h,0,r.radius*.68);
        if(counter>.095){
          r.center=smooth(r.center,0,counter*speedGain*4.8,h);
          r.wobble=smooth(r.wobble,.10,counter*speedGain*3.6,h);
        }else if(Math.abs(one)>.072){
          r.center+=one*Math.cos(state.radians+r.phase)*speedGain*1.7*h;
          r.wobble=clamp(r.wobble+(Math.abs(one)*(.5+state.spin*.05)*h),.04,5.6);
        }else {
          r.center=smooth(r.center,(lowered.center+upper.center)*.5,.75,h);
          r.wobble=smooth(r.wobble,(lowered.wobble+upper.wobble)*.5,.55,h);
        }
        if(state.spin>7){
          const slender=clamp((thickness(r)-5.25)/10,0,1);
          const instability=Math.max(0,slender*(r.wobble+.50)-.9)*(state.spin-6)*state.wet;
          if(instability>.05){
            // A thin wobbling wall can slump back outward, more likely in a
            // fast or oversaturated piece; keeping opposing hands calms it.
            r.radius=clamp(r.radius+instability*.59*(1-counter)*h,13,43);
            r.wobble=clamp(r.wobble+instability*.16*h,0,5.6);
            state.slip=Math.max(state.slip,Math.min(1,instability*.5));
            if(instability>1.3&&state.time-state.lastSlump>1.1){state.lastSlump=state.time;fx.sound("elastic",.29);}
          }
        }
        if(Math.abs(oldRadius-r.radius)>.001)r.groove=clamp(r.groove+Math.abs(oldRadius-r.radius)*.15,0,1);
      }
      state.height=rings.reduce((s,r)=>s+thickness(r),0);
      // Material over this little wheel's comfortable height settles
      // outward continuously instead of becoming a brittle hard limit.
      if(state.height>105){
        for(let i=4;i<rings.length;i++)rings[i].radius=smooth(rings[i].radius,rings[i].radius+.7,Math.min(8,(state.height-105)*.8),h);
        state.height=rings.reduce((s,r)=>s+thickness(r),0);
      }
      state.slip=Math.max(0,state.slip-h*.75);
      fitHands(surface());
    });
  }
  function draw(d:Pixels){
    // A close, quiet work surface. The little window and metal bat frame the
    // hands; high-contrast continuous edges show exactly where the clay moves.
    d.rect(0,0,320,180,"#3e3a35");
    for(let i=0;i<12;i++)d.rect(0,i*10,320,10,["#3b3733","#403b35","#464039","#4b443b","#51473d","#574b40"][Math.min(5,i>>1)]);
    d.rect(19,12,71,53,"#322e2b");d.rect(23,16,63,45,"#837d68");
    d.rect(25,18,59,39,"#8d8772");d.rect(26,19,56,17,"#9c9680");
    d.rect(50,17,3,42,"#736b57");d.rect(24,37,61,3,"#6e6755");
    d.rect(17,61,76,4,"#5c4c3f");
    shape(d,"#5a4d3f",[{x:23,y:66},{x:86,y:66},{x:237,y:131},{x:112,y:131}]);
    d.rect(232,57,64,3,"#6e5847");d.rect(232,60,64,3,"#342f2b");
    oval(d,248,53,8,7,"#685745");oval(d,272,52,10,6,"#735d4e");
    d.rect(234,54,24,4,"#564636");d.rect(264,53,19,5,"#655347");
    shape(d,"#725642",[{x:0,y:131},{x:320,y:131},{x:320,y:180},{x:0,y:180}]);
    d.rect(0,157,320,23,"#604637");d.rect(0,156,320,2,"#8e6e52");
    for(let i=0;i<28;i++){
      const y=133+noise(i+40)*23,x=noise(i)*316;
      d.rect(x,y,3+noise(i+300)*11,1,i%3?"#826348":"#6c503d");
    }
    d.line(46,146,80,138,"#4c4037",3);d.line(51,145,67,141,"#a08464",1);
    oval(d,269,138,14,5,"#493c32");oval(d,269,135,13,4,"#998574");
    oval(d,269,135,10,2,state.wet>.7?"#aeb4a3":"#7f8476");

    oval(d,X+12,Y+15,72,8,"#574437");
    oval(d,X,Y+9,57,11,"#635b52");d.rect(X-58,Y,116,8,"#6c6259");
    oval(d,X,Y,59,13,"#b5a58f");oval(d,X,Y-1,55,11,"#9e8e7c");
    oval(d,X,Y-1,44,9,"#8f8070");d.rect(X-58,Y+5,116,2,"#b09a80");
    for(let i=0;i<10;i++){
      const a=i/10*tau+state.radians;
      const r=40+(i%2)*9;
      d.rect(X+Math.cos(a)*r,Y-1+Math.sin(a)*11,2,1,i%3?"#b6a48c":"#6d6055");
    }

    const {rings,radians,wet}=state;
    const rows=surface(), head=rows[rows.length-1], lip=rings[rings.length-1];
    for(let y=Math.ceil(head.y);y<=Y;y++){
      const {c,r}=sample(y,rows);
      const sh=Math.sin((y-Y)*.43+radians*.65);
      const gleam=r*(.22+wet*.19);
      d.rect(c-r-1,y,r*2+2,1,"#633f3a");
      d.rect(c-r,y,r*2-1,1,wet>.68?"#b16d53":"#b77a5b");
      d.rect(c+r*.49,y,r*.50,1,wet>.68?"#95604e":"#9d6951");
      d.rect(c-r*.80,y,r*.53,1,wet>.68?"#d09470":"#cf9572");
      d.rect(c-r*.58+sh*1.1,y,gleam,1,wet>.68?"#e2af87":"#dba580");
      if(sh>.78)d.rect(c-r*.49,y,gleam*.42,1,"#efbea0");
    }
    for(let j=1;j<rings.length;j++){
      const r=rings[j],row=rows[j+1];
      if(r.groove>.055||j%3===0){
        const y=row.y+Math.sin(j*.83+radians)*.75;
        d.rect(row.c-row.r*.29,y,row.r*1.13,1,r.groove>.32?"#965d49":"#a97256");
        if(r.groove>.22)d.rect(row.c-row.r*.54,y+1,row.r*.59,1,"#dda784");
      }
    }
    const slope=clamp((lip.radius-rings[rings.length-4].radius)*.32,-1,2);
    oval(d,head.c,head.y,head.r+1.1,Math.max(3,head.r*.22),"#c68b6d");
    const mouth=clamp(2.1+lip.inner*.97+Math.max(0,slope),2.1,head.r-4);
    oval(d,head.c+.9,head.y-.28,mouth,mouth*.34+1.1,mouth>4.5?"#6f423b":"#a36b54");
    if(mouth>4.5){
      oval(d,head.c+1,head.y+.5,mouth*.82,mouth*.21,"#98604b");
      d.rect(head.c-mouth*.53,head.y+mouth*.27,mouth*1.1,1,"#edb08b");
    }else{
      d.rect(head.c-head.r*.52,head.y-2,head.r*.33,1,"#dba581");
      d.rect(head.c+head.r*.22,head.y+1,head.r*.34,1,"#af775c");
    }
    for(let i=0;i<2;i++){
      const hand=state.hands[i],side=i===0?-1:1;
      const from={x:i===0?-11:331,y:147};
      const elbow={x:i===0?58:262,y:151-hand.force*5};
      const wrist={x:hand.x+side*(12-hand.force*3),y:hand.y+6-hand.force*3};
      d.line(from.x,from.y,elbow.x,elbow.y,"#453c46",24);
      d.line(from.x,from.y-1,elbow.x,elbow.y-1,"#70726c",20);
      d.line(from.x,from.y-4,elbow.x,elbow.y-5,"#8b8b78",7);
      d.line(elbow.x,elbow.y,wrist.x+side*8,wrist.y+3,"#514854",15);
      d.line(elbow.x,elbow.y-1,wrist.x+side*8,wrist.y+2,"#737b72",12);
      d.line(wrist.x+side*8,wrist.y+3,hand.x+side*9,hand.y+2,"#70463f",11);
      d.line(wrist.x+side*8,wrist.y+2,hand.x+side*9,hand.y+1,"#c78e6e",8);
      d.line(wrist.x+side*8,wrist.y-1,hand.x+side*10,hand.y-2,"#deaa85",2);
      d.line(wrist.x+side*10,wrist.y+6,wrist.x+side*7,wrist.y-3,"#a2a08a",2);
      drawHand(d,hand,side);
      if(hand.force>.12){
        for(let k=0;k<4;k++){
          const y=hand.y+fingerOffsets[k];
          if(y<head.y+2||y>Y-2)continue;
          const here=wallAt(y,side,rows);
          d.rect(here-side*2-1,y,2,1,wet>.60?"#e9b18a":"#d8a07b");
        }
      }
    }
    for(let i=0;i<4;i++)if(state.slip>i*.18){
      const theta=radians+i*1.9;
      d.rect(X+Math.cos(theta)*(30+i*4),Y-8-i*2+Math.sin(theta*2)*4,1,1,"#d19c7d");
    }
  }
  return {state,step,draw,surface};
}
export const potter:Cartridge={
  name:"POTTER",
  controls:"LS / WASD MANO SX · RS / FRECCE MANO DX · R2 / E TORNIO · L2 / Q INUMIDISCI · QUADRATO / G RICOMINCIA",
  goal:"Fai girare il tornio e lavora il blocco da entrambi i lati. Stringi piano e risali verso il bordo per dare altezza e aprire il vaso; troppa acqua o velocità fanno cedere le pareti.",
  palette,
  preview(d,time){
    const g=createPotter();
    for(let i=0;i<120;i++)g.step(1/120,{...idle,x:.49,rx:-.47,y:-.09-i*.0024,ry:-.09-i*.0024,rightTrigger:.57,leftTrigger:.05+Math.sin(time)*.04});
    g.draw(d);
  },
  create(fx){const g=createPotter(fx);return sandbox(g.step,g.draw);},
};
