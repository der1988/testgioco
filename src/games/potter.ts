import { clamp, type Cartridge, type Controls, type Services } from "../kit";
import type { Pixels } from "../pixels";
import {idle, noise, oval, pedal, quiet, sandbox, shape, smooth, subdivide, unit, type ToyInput} from "./toy-draw";

const palette=["#403936","#665346","#997558","#bd8f6e","#ebc69a"] as const;
const tau=Math.PI*2;
const X=161,Y=134;
type Ring={area:number;radius:number;center:number;phase:number;wobble:number;groove:number};
type Hand={x:number;y:number;vx:number;vy:number;force:number};
function drawHand(d:Pixels,hand:Hand,side:number){
  const turn=clamp(hand.vy*.022,-1.7,1.7);
  const x=(u:number)=>hand.x+side*u,y=(v:number,u=0)=>hand.y+v+turn*(1-u/17);
  const point=([u,v]:number[])=>({x:x(u),y:y(v,u)});
  const edge="#70463f",skin="#c78e6e",light="#e6b38c",low="#ae705a",nail="#edc2a5";
  const segment=(u:number,v:number,U:number,V:number,color:string,width:number)=>
    d.line(x(u),y(v,u),x(U),y(V,U),color,width);
  // Palm tapers into the joint; the fingertips and thumb articulate around it.
  shape(d,edge,[[4,-6],[10,-7],[17,-3],[18,4],[12,7],[6,7],[3,4]].map(point));
  shape(d,skin,[[5,-5],[10,-6],[16,-2],[17,3],[12,6],[6,6],[4,3]].map(point));
  shape(d,low,[[4,2],[9,4],[14,3],[15,5],[11,7],[5,6]].map(point));
  segment(8,-4,14,-2,light,2);
  segment(9,1,13,3,"#a76756",1);
  // Four individual knuckles and nails, with a dampened curl against the wall.
  const fingers=[[-4,1.2],[-1,0],[2,1.2],[5,3.8]];
  for(let i=3;i>=0;i--){
    const [v,rest]=fingers[i];
    const tip=rest+(i===1?0:hand.force*(i+1)*.52);
    const bend=v+hand.force*(i===0?1.2:-.25);
    segment(8.7,v,tip+3.1,v-.75,edge,3.6);
    segment(tip+3.1,v-.75,tip+.4,bend,edge,3.4);
    segment(8.1,v-.45,tip+3.1,v-1,skin,2.1);
    segment(tip+3.1,v-1,tip+.7,bend-.4,i%2?light:skin,2.0);
    d.rect(x(tip+1.6)-.72,y(bend-1,tip+1.6),1.45,1,nail);
    if(hand.force>.09) d.rect(x(tip+.2)-.7,y(bend+.45,tip),1.5,1,"#b2765e");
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
    const tip=j/14, radius=18+3.1*Math.sin(tip*2.7)-tip**12*5.7;
    return {area:radius*radius*3.1,radius,center:2.4+3.9*tip**2,phase:tip*.95,wobble:.5+tip*1.6,groove:0};
  });
  const rings=freshRings();
  const state={
    rings, hands:[{x:129,y:110,vx:0,vy:0,force:0},{x:193,y:110,vx:0,vy:0,force:0}],
    radians:0,spin:0,time:0,height:0,wet:.52,slip:0,lastSlump:-3,
    volume:rings.reduce((n,r)=>n+r.area,0),
  };
  const thickness=(r:Ring)=>r.area/(r.radius*r.radius);
  const position=(n:number)=>{
    let z=0;
    for(let i=0;i<n;i++)z+=thickness(rings[i]);
    return z+thickness(rings[n])*.5;
  };
  const lane=(j:number)=>rings[j].center*Math.cos(state.radians+rings[j].phase);
  state.height=rings.reduce((n,r)=>n+thickness(r),0);
  function step(dt:number,input:ToyInput & Partial<Pick<Controls,"pressed">>){
    if(input.pressed?.("d")){
      rings.splice(0,rings.length,...freshRings());
      state.height=rings.reduce((n,r)=>n+thickness(r),0);
      state.slip=0;state.wet=.52;
      return;
    }
    subdivide(dt,h=>{
      state.time+=h;
      const motor=pedal(input.rightTrigger);
      const water=pedal(input.leftTrigger);
      state.spin=smooth(state.spin,motor*12.5,motor*12.5>state.spin?2.45:.66,h);
      state.radians=(state.radians+state.spin*h)%tau;
      state.wet=clamp(state.wet+(water*.6-.024)*h,.18,1);
      const cents=rings.map((_,j)=>position(j));
      const nx=[unit(input.x),unit(input.rx)],ny=[unit(input.y),unit(input.ry)];
      const slots:number[]=[];
      const pressures:number[]=[];
      const speedGain=clamp(state.spin/3.6,0,1.35);
      for(let j=0;j<2;j++){
        const hand=state.hands[j], side=j===0?-1:1;
        const aimX=clamp(X+side*32+nx[j]*46,X+(j===0?-65:3),X+(j===0?-3:65));
        const aimY=clamp(110+ny[j]*51,57,Y+4);
        const oldX=hand.x,oldY=hand.y;
        const candidateY=smooth(hand.y,aimY,17,h);
        let nearest=-1;let mismatch=999;
        for(let k=0;k<cents.length;k++){
          const diff=Math.abs(cents[k]-(Y-candidateY));
          if(diff<mismatch){nearest=k;mismatch=diff;}
        }
        const touching=nearest>=0&&Y-candidateY>=-2&&Y-candidateY<=state.height+2;
        const rim=rings[nearest].radius;
        const wall=X+lane(nearest)+side*rim;
        const indentation=touching?side*(wall-aimX):0;
        const contact=touching?clamp((side*(wall-hand.x)+3.6)/3.6,0,1):0;
        // A feather touch leaves a trace instead of waiting for a full squeeze.
        // Close to the wall, a small inward movement ramps smoothly to pressure.
        const grip=contact*clamp((indentation+.65)/8.5,0,1)**.78;
        const stopX=touching?(j===0?Math.min(aimX,wall+2.6):Math.max(aimX,wall-2.6)):aimX;
        hand.x=smooth(hand.x,stopX,23,h);
        hand.y=candidateY;
        hand.vx=smooth(hand.vx,(hand.x-oldX)/h,15,h);
        hand.vy=smooth(hand.vy,(hand.y-oldY)/h,15,h);
        hand.force=smooth(hand.force,grip,18,h);
        slots.push(nearest);pressures.push(grip);
      }
      const close=Math.abs(state.hands[0].y-state.hands[1].y);
      const squeeze=Math.min(...pressures)*clamp(1-close/13,0,1);
      const lift=clamp(-(state.hands[0].vy+state.hands[1].vy)/30,0,1);
      const contacts=rings.map((_,j)=>pressures.map((p,i)=>p*Math.max(0,1-Math.abs(cents[j]-cents[slots[i]])/9.7)));
      for(let j=0;j<rings.length;j++){
        const r=rings[j], lowered=rings[Math.max(0,j-1)], upper=rings[Math.min(rings.length-1,j+1)];
        const [p,q]=contacts[j];
        const counter=Math.min(p,q);
        const one=p-q;
        const wetGain=.40+state.wet*.9;
        // Wet clay deforms locally. Each ring keeps its material; narrowing
        // trades radius for height rather than conjuring extra clay.
        const straining=(p+q)*1.12+counter*1.7+squeeze*lift*Math.min(p,q)*7.4;
        const oldRadius=r.radius;
        const relax=(lowered.radius+upper.radius-2*r.radius)*(.35+state.wet*.45);
        r.radius=clamp(r.radius+(-straining*speedGain*wetGain+relax)*h,j===0?14.0:11.0,28.5);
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
          const slender=clamp((thickness(r)-4.5)/9,0,1);
          const instability=Math.max(0,slender*(r.wobble+.50)-.9)*(state.spin-6)*state.wet;
          if(instability>.05){
            // A thin wobbling wall can slump back outward, more likely in a
            // fast or oversaturated piece; keeping opposing hands calms it.
            r.radius=clamp(r.radius+instability*.59*(1-counter)*h,11,28.5);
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
      if(state.height>82){
        for(let i=4;i<rings.length;i++)rings[i].radius=smooth(rings[i].radius,rings[i].radius+.7,Math.min(4,(state.height-82)*.8),h);
        state.height=rings.reduce((s,r)=>s+thickness(r),0);
      }
      state.slip=Math.max(0,state.slip-h*.75);
    });
  }
  function draw(d:Pixels){
    // A real workbench: afternoon reflection on wet clay, dry clay on a
    // grooved bat, tools and seasonal flowers in bottles on the sill.
    d.rect(0,0,320,180,"#736356");
    d.rect(0,85,320,33,"#9d876f");
    d.rect(0,114,320,2,"#b09a80");
    for(let i=0;i<7;i++)d.rect(0,12+i*14,320,1,"#806f60");
    d.rect(21,8,105,53,"#524941");d.rect(24,11,99,47,"#665951");
    const skies=["#a2ac9e","#b5b4a1","#c5b7a0","#d6b79a","#dfbda1"];
    for(let i=0;i<5;i++)d.rect(29,15+i*8,89,9,skies[i]);
    d.rect(28,52,90,4,"#9c9b8b");
    for(let i=0;i<15;i++)d.rect(30+i*6,49+noise(i)*5,6,6,"#9b9d8e");
    d.rect(70,13,5,45,"#776858");d.rect(26,35,94,4,"#827261");
    d.rect(19,58,108,5,"#b0997e");d.rect(19,63,108,3,"#69594d");
    shape(d,"#ab9479",[{x:30,y:66},{x:116,y:66},{x:228,y:137},{x:130,y:137}]);
    shape(d,"#b39a7d",[{x:32,y:66},{x:54,y:66},{x:154,y:137},{x:133,y:137}]);
    d.rect(204,45,103,4,"#745b4e");d.rect(204,44,103,2,"#ac8a68");
    for(let i=0;i<4;i++){
      const n=214+i*24,w=6+noise(17+i)*5;
      oval(d,n,37,w,6+noise(5+i)*2,i%2?"#a77b63":"#7e7c65");
      oval(d,n,30+noise(i+55)*3,w*.59,2,"#68585a");
      d.rect(n-w,39,w*2,4,i%2?"#a77b63":"#7e7c65");d.rect(n-w+2,37,2,4,i%2?"#c89879":"#9d9c7d");
    }
    d.rect(25,118,270,42,"#977353");d.rect(27,121,266,29,"#af8864");
    d.rect(24,148,272,4,"#765746");d.rect(25,151,270,5,"#8b654c");
    d.rect(36,156,9,13,"#5e4d44");d.rect(274,156,9,13,"#5e4d44");
    for(let i=0;i<46;i++){
      const y=122+noise(i+40)*25,x=26+noise(i)*254;
      d.rect(x,y,3+noise(i+300)*11,1,i%3?"#b78d69":"#9e7a5a");
    }
    d.rect(0,168,320,12,"#5e5147");d.rect(0,166,320,2,"#756456");
    d.line(59,134,85,129,"#65564a",3);d.line(60,133,67,131,"#c0a789",3);
    d.line(239,136,260,131,"#816450",3);d.line(251,132,260,130,"#d1ac7d",2);
    oval(d,270,128,10,4,"#6e7466");oval(d,270,126,9,3,"#a3a293");
    oval(d,269,126,7,2,state.wet>.7?"#a9b5b0":"#86928f");
    oval(d,X+12,Y+13,60,8,"#8a6c59");
    oval(d,X,Y+8,42,10,"#6f655e");d.rect(X-43,Y,87,9,"#7e7670");
    oval(d,X,Y-1,44,10,"#ada79b");
    oval(d,X,Y-1,38,8,"#959287");
    // Bat marker moves with the actual wheel and eases down at release.
    for(let i=0;i<8;i++){
      const a=i/8*tau+state.radians;
      const r=28+(i%2)*7;
      d.rect(X+Math.cos(a)*r,Y-1+Math.sin(a)*8,2,1,i%3?"#bcb09d":"#6c675e");
    }
    const {rings,radians,wet}=state;
    for(let j=0;j<rings.length;j++){
      const r=rings[j],z=position(j),center=X+lane(j);
      const ripples=r.wobble*Math.cos(radians*2+r.phase+.4)+r.wobble*.31*Math.sin(radians*3+r.phase);
      const radius=r.radius+ripples;
      const depth=thickness(r);
      const y=Y-z;
      const color=wet>.72?"#a9614b":"#b47353";
      d.rect(center-radius-1,y-depth/2,radius*2+2,depth+1,"#754b46");
      d.rect(center-radius+1,y-depth/2,radius*2-3,depth+1,color);
      d.rect(center-radius+radius*.12,y-depth/2,radius*.57,depth+1,wet>.7?"#c48465":"#c88a65");
      d.rect(center-radius+radius*.24,y-depth/2,Math.max(1,radius*(.16+wet*.22)),Math.max(1,depth+.2),wet>.68?"#d39b7e":"#d99673");
      const seam=j%2||r.groove>.35;
      if(seam)d.rect(center-1,y+depth*.32,radius*.86,1,r.groove>.66?"#9e624c":"#a96851");
      if(Math.cos(radians+j*.28)>.3)d.rect(center-radius*.63,y-1,Math.max(1,radius*.13),1,"#ebad87");
    }
    const top=rings.length-1;
    const lip=rings[top];
    const lipX=X+lane(top),lipY=Y-state.height;
    oval(d,lipX,lipY,lip.radius+lip.wobble*Math.cos(radians*2+lip.phase)+1,lip.radius*.25,"#d28b68");
    const opening=clamp((state.height-40)*.31,1.3,lip.radius-3.1);
    oval(d,lipX+1,lipY-1,opening,opening*.35,opening>3?"#74483d":"#b87860");
    if(opening>3)d.rect(lipX-opening*.65,lipY+1,opening*1.3,1,"#a7654e");
    for(let i=0;i<2;i++){
      const hand=state.hands[i],side=i===0?-1:1;
      const from={x:i===0?-11:331,y:141};
      const elbow={x:i===0?72:252,y:152-hand.force*5};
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
    }
    for(let i=0;i<4;i++)if(state.slip>i*.18){
      const theta=radians+i*1.9;
      d.rect(X+Math.cos(theta)*(30+i*4),Y-8-i*2+Math.sin(theta*2)*4,1,1,"#d19c7d");
    }
  }
  return {state,step,draw};
}
export const potter:Cartridge={
  name:"POTTER",
  controls:"LS / WASD MANO SX · RS / FRECCE MANO DX · R2 / E TORNIO · L2 / Q INUMIDISCI · QUADRATO / G RICOMINCIA",
  goal:"Fai girare il tornio e avvicina le mani da entrambi i lati. Stringi piano e risali per dare altezza all’argilla; troppa acqua o velocità fanno cedere le pareti.",
  palette,
  preview(d,time){
    const g=createPotter();
    for(let i=0;i<120;i++)g.step(1/120,{...idle,x:.49,rx:-.47,y:-.09-i*.0024,ry:-.09-i*.0024,rightTrigger:.57,leftTrigger:.05+Math.sin(time)*.04});
    g.draw(d);
  },
  create(fx){const g=createPotter(fx);return sandbox(g.step,g.draw);},
};
