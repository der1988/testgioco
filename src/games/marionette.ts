import { clamp, type Cartridge, type Controls, type Point, type Services } from "../kit";
import type { Pixels } from "../pixels";

/** String theatre: wooden segments preserve their length; cables can pull, never push. */
const W=320,H=180;
export const stageFloor=148;
const palette=["#251d31","#53344b","#9a6250","#e8ad75","#f6dcb0"] as const;
const quiet:Services={effect(){},sound(){}};
const idle={x:0,y:0,rx:0,ry:0,leftTrigger:0,rightTrigger:0};
type Motion=Pick<Controls,"x"|"y"|"rx"|"ry"|"leftTrigger"|"rightTrigger">;
type Joint=Point&{vx:number;vy:number;inv:number;grounded:boolean};
type Cable=Point&{id:string;end:Joint;length:number;loaded:boolean};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const ease=(a:number,b:number,k:number,dt:number)=>lerp(a,b,1-Math.exp(-k*dt));
const mid=(a:Point,b:Point):Point=>({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5});
const j=(x:number,y:number,inv=1):Joint=>({x,y,vx:0,vy:0,inv,grounded:false});

export function createMarionette(fx:Services=quiet){
  const body={
    head:j(160,77,.53), a:j(149,93,.59), b:j(171,93,.59), hips:j(160,116,.45),
    leftElbow:j(143,106,1.05),rightElbow:j(177,106,1.05),
    leftHand:j(141,120,1.17),rightHand:j(179,120,1.17),
    leftKnee:j(150,132,.83),rightKnee:j(170,132,.83),
    leftFoot:j(147,stageFloor,.72),rightFoot:j(173,stageFloor,.72),
  };
  const bones:[Joint,Joint,number][]=[];
  function link(a:Joint,b:Joint){bones.push([a,b,Math.hypot(a.x-b.x,a.y-b.y)]);}
  link(body.head,body.a);link(body.head,body.b);
  link(body.a,body.b);link(body.a,body.hips);link(body.b,body.hips);
  link(body.a,body.leftElbow);link(body.leftElbow,body.leftHand);
  link(body.b,body.rightElbow);link(body.rightElbow,body.rightHand);
  link(body.hips,body.leftKnee);link(body.leftKnee,body.leftFoot);
  link(body.hips,body.rightKnee);link(body.rightKnee,body.rightFoot);
  const joints=Object.values(body);
  const cables:Cable[]=[];
  function wire(id:string,end:Joint){const rope={id,end,length:0,x:0,y:0,loaded:false};cables.push(rope);return rope;}
  const head=wire("head",body.head),leftShoulder=wire("leftShoulder",body.a),rightShoulder=wire("rightShoulder",body.b);
  const back=wire("back",body.hips);
  const leftKnee=wire("leftKnee",body.leftKnee),rightKnee=wire("rightKnee",body.rightKnee);
  const leftHand=wire("leftHand",body.leftHand),rightHand=wire("rightHand",body.rightHand);
  const bar={x:160,y:26,rock:0,tilt:0,l:0,r:0};
  const prop={x:218,y:stageFloor-3,vx:0,spin:0};
  const state={body,bar,cables,prop,time:0};
  let lastSound=-2;

  function set(rope:Cable,x:number,y:number,length:number){rope.x=x;rope.y=y;rope.length=length;rope.loaded=false;}
  function rig(){
    // The leg rocker lifts one knee cable as the other pays out. Shoulder and
    // head cables stay on the main control; each hand has its own take-up.
    const {x,y,rock,tilt,l,r}=bar;
    set(head,x+tilt*20,y-3,54+Math.max(0,tilt)*4);
    set(leftShoulder,x-12+tilt*12,y+tilt*8,67);
    set(rightShoulder,x+12+tilt*12,y-tilt*8,67);
    set(back,x-tilt*17,y+2,91);
    set(leftKnee,x-13+rock*9,y+10-rock*16,100+rock*3);
    set(rightKnee,x+13+rock*9,y+10+rock*16,100-rock*3);
    set(leftHand,x-22-l*6,y+4-l*3,92-l*35);
    set(rightHand,x+22+r*6,y+4-r*3,92-r*35);
  }
  rig();

  const footprint=new Map<Joint, boolean>();
  function tick(dt:number,input:Motion){
    state.time+=dt;
    bar.x=clamp(bar.x+clamp(input.x,-1,1)*73*dt,60,260);
    bar.y=ease(bar.y,26+clamp(input.y,-1,1)*14,10,dt);
    bar.rock=ease(bar.rock,clamp(input.rx??0,-1,1),12,dt);
    bar.tilt=ease(bar.tilt,clamp(input.ry??0,-1,1),9,dt);
    bar.l=ease(bar.l,clamp(input.leftTrigger??0,0,1),12,dt);
    bar.r=ease(bar.r,clamp(input.rightTrigger??0,0,1),12,dt);
    rig();
    const drag=Math.exp(-2.7*dt);
    const old=joints.map(p=>({x:p.x,y:p.y}));
    for(const p of joints){
      footprint.set(p,p.grounded);
      p.vx*=drag;p.vy=p.vy*drag+360*dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;
    }
    for(let k=0;k<14;k++){
      for(const [a,b,len] of bones){
        const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
        const q=(d-len)/(d*(a.inv+b.inv));
        a.x+=dx*q*a.inv;a.y+=dy*q*a.inv;b.x-=dx*q*b.inv;b.y-=dy*q*b.inv;
      }
      for(const rope of cables){
        const p=rope.end,dx=p.x-rope.x,dy=p.y-rope.y,d=Math.hypot(dx,dy);
        if(d>rope.length){
          const q=(d-rope.length)/d;
          p.x-=dx*q;p.y-=dy*q;rope.loaded=true;
        }
      }
      for(const p of joints){
        p.x=clamp(p.x,34,286);
        p.y=Math.min(stageFloor,p.y);
      }
    }
    for(const [i,p] of joints.entries()){
      const grounded=p.y>stageFloor-.07;
      p.vx=clamp((p.x-old[i].x)/dt,-155,155)*(grounded?.47:1);
      p.vy=grounded?Math.min(0,(p.y-old[i].y)/dt):clamp((p.y-old[i].y)/dt,-155,155);
      if(grounded&&!footprint.get(p)&&(p===body.leftFoot||p===body.rightFoot)&&state.time-lastSound>.14){
        fx.sound("hoof",.19);
        lastSound=state.time;
      }
      p.grounded=grounded;
    }
    for(const p of [body.leftFoot,body.rightFoot,body.leftHand,body.rightHand]){
      const dx=prop.x-p.x;
      if(Math.abs(prop.y-p.y)>7||Math.abs(dx)>7||Math.abs(p.vx)<13||dx*p.vx<0)continue;
      prop.vx+=p.vx*.48;
      if(state.time-lastSound>.12){fx.sound("bounce",.21);lastSound=state.time;}
    }
    prop.vx=clamp(prop.vx,-115,115)*Math.exp(-2.1*dt);
    prop.x+=prop.vx*dt;
    if(prop.x<42||prop.x>278){prop.x=clamp(prop.x,42,278);prop.vx*= -.44;}
    prop.spin+=prop.vx*dt/5;
  }
  function step(dt:number,input:Motion){
    if(!Number.isFinite(dt)||dt<=0)return;
    const span=Math.min(.06,dt),n=Math.ceil(span*120);
    for(let i=0;i<n;i++)tick(span/n,input);
  }
  return {state,step,draw:(g:Pixels)=>draw(g,state)};
}

type Scene=ReturnType<typeof createMarionette>["state"];
function line(g:Pixels,a:Point,b:Point,color:string,w=1){
  const n=Math.max(1,Math.ceil(Math.abs(b.x-a.x)),Math.ceil(Math.abs(b.y-a.y)));
  for(let i=0;i<=n;i++)g.rect(lerp(a.x,b.x,i/n)-Math.floor(w/2),lerp(a.y,b.y,i/n)-Math.floor(w/2),w,w,color);
}
function oval(g:Pixels,x:number,y:number,rx:number,ry:number,c:string){
  for(let i=-Math.floor(ry);i<=Math.floor(ry);i++){
    const dx=Math.floor(rx*Math.sqrt(Math.max(0,1-(i/ry)**2)));
    g.rect(x-dx,y+i,2*dx+1,1,c);
  }
}
function setDesign(g:Pixels,t:number){
  g.rect(0,0,W,H,"#271e30");
  oval(g,160,103,123,72,"#36283a");
  oval(g,160,102,100,66,"#423047");
  oval(g,160,108,74,56,"#513a4a");
  for(let i=0;i<34;i++){
    const x=38+(i*91)%244,y=39+(i*49)%89;
    if(i%3===0)g.rect(x,y,1,1,"#806176");
    else if(i%7===0)g.rect(x,y,2,1,"#977263");
  }
  // Painted scenery folds and stage boards, leaving the space behind the strings quiet.
  for(let x=28;x<W-28;x+=47) {
    g.rect(x,40,1,103,"#5a4153");
    g.rect(x+1,54,1,83,"#3d2c40");
  }
  g.rect(23,143,274,19,"#805641");g.rect(21,144,278,3,"#a36f4a");
  oval(g,160,149,104,11,"#ab7b51");
  g.rect(15,159,290,5,"#5b3e3a");
  g.rect(18,161,284,1,"#b17d53");
  for(let i=0;i<12;i++){
    const x=i*27+13;
    line(g,{x,y:153},{x:x+(x-160)*.09,y:160},"#684838");
    g.rect(x+5,158,1,1,"#bd875d");
  }
  for(const s of [-1,1]){
    const edge=s<0?0:320,at=(n:number)=>s<0?n:320-n;
    for(let y=0;y<164;y++){
      const n=28-Math.sin(y/180*Math.PI)*9+Math.cos(y*.055)*2.5;
      g.rect(s<0?edge:edge-n,y,n,1,"#663646");
      for(const d of [4,10,16,22]){
        if(d>=n)continue;
        const v=at(d+Math.sin(y*.03+d)*2);
        g.rect(v-1,y,2,1,d%4?"#874657":"#a25961");
      }
    }
    g.rect(at(24)-1,97,2,5,"#e8ae6b");
    g.rect(at(20)-6,96,12,2,"#b98254");
  }
  g.rect(0,0,W,13,"#523747");g.rect(0,12,W,2,"#97655b");g.rect(23,3,274,2,"#845863");
  g.rect(0,165,W,15,"#342639");g.rect(18,166,284,3,"#78504b");
  for(let x=42;x<280;x+=47){g.rect(x,164,2,2,"#d1a26d");}
  for(let i=0;i<6;i++)g.rect(83+(i*23+Math.floor(t*4))%155,48+i*14%63,1,1,"#b1846f");
}

function renderCable(g:Pixels,rope:Cable){
  const p=rope.end,span=Math.hypot(p.x-rope.x,p.y-rope.y);
  const slack=Math.max(0,rope.length-span);
  const color=rope.loaded?"#e6c6a2":"#a1878a";
  const tip={x:rope.x,y:rope.y};
  if(slack>2){
    const c=mid(tip,p),bend=Math.min(13,Math.sqrt(slack)*2);
    c.x+=(rope.id.toLowerCase().includes("left")?-1:1)*bend;
    c.y+=bend*.47;
    line(g,tip,c,color);line(g,c,p,color);
  }else line(g,tip,p,color);
}

function draw(g:Pixels,{body:b,bar,cables,prop,time}:Scene){
  setDesign(g,time);
  oval(g,b.hips.x,151,22,3,"#765341");
  oval(g,prop.x+1,150,6,2,"#734e3f");
  oval(g,prop.x,prop.y,4,4,"#9f5754");
  g.rect(prop.x+Math.cos(prop.spin)*2-1,prop.y+Math.sin(prop.spin)*2-1,2,2,"#e4b080");
  for(const rope of cables)renderCable(g,rope);
  const timber=(a:Point,b:Point,paint:string,w=6)=>{
    line(g,a,b,"#392936",w+2);line(g,a,b,paint,w);
    line(g,{x:a.x-1,y:a.y-1},{x:b.x-1,y:b.y-1},"#df9f70",1);
  };
  const pin=(p:Point)=>{oval(g,p.x,p.y,2,2,"#7f554e");g.rect(p.x-1,p.y-1,2,1,"#e2af7b");};
  timber(b.hips,b.leftKnee,"#b4785e",7);timber(b.leftKnee,b.leftFoot,"#cc8d65",6);
  timber(b.hips,b.rightKnee,"#a86d56",7);timber(b.rightKnee,b.rightFoot,"#c28560",6);
  timber(b.a,b.leftElbow,"#bd7f65",6);timber(b.leftElbow,b.leftHand,"#d69a72",5);
  timber(b.b,b.rightElbow,"#ac705a",6);timber(b.rightElbow,b.rightHand,"#c48665",5);
  const chest=mid(b.a,b.b);
  line(g,{x:chest.x,y:chest.y+1},b.hips,"#382837",19);
  line(g,{x:chest.x,y:chest.y+1},b.hips,"#778374",15);
  line(g,{x:chest.x-4,y:chest.y+3},{x:b.hips.x-4,y:b.hips.y-1},"#9da185",5);
  line(g,{x:chest.x+5,y:chest.y+3},{x:b.hips.x+5,y:b.hips.y-1},"#565568",4);
  for(let i=0;i<3;i++)g.rect(lerp(chest.x,b.hips.x,.24+i*.23),lerp(chest.y,b.hips.y,.24+i*.23),2,2,"#e2b27a");
  for(const p of [b.a,b.b,b.leftKnee,b.rightKnee,b.leftElbow,b.rightElbow])pin(p);
  for(const p of [b.leftHand,b.rightHand])oval(g,p.x,p.y,3,3,"#d9a178");
  for(const p of [b.leftFoot,b.rightFoot]){g.rect(p.x-4,p.y-2,8,3,"#392f3d");g.rect(p.x-3,p.y-2,6,1,"#77524e");}
  timber(chest,b.head,"#c68b67",5);
  oval(g,b.head.x,b.head.y,9,10,"#45313d");
  oval(g,b.head.x+1,b.head.y+1,7,8,"#dba278");
  g.rect(b.head.x-6,b.head.y-8,12,3,"#78465a");
  g.rect(b.head.x-5,b.head.y-10,10,2,"#a26069");
  g.rect(b.head.x+1,b.head.y-12,3,3,"#dec17e");
  g.rect(b.head.x-3,b.head.y,1,2,"#3d3039");
  g.rect(b.head.x+3,b.head.y,1,2,"#3d3039");
  g.rect(b.head.x+1,b.head.y+2,3,1,"#f1bd8c");
  g.rect(b.head.x,b.head.y+5,3,1,"#8d574e");
  const [lw,rw]=[cables[4],cables[5]];
  line(g,{x:bar.x-24,y:bar.y+bar.tilt*9},{x:bar.x+24,y:bar.y-bar.tilt*9},"#3c2c39",5);
  line(g,{x:bar.x-24,y:bar.y-1+bar.tilt*9},{x:bar.x+24,y:bar.y-1-bar.tilt*9},"#bc865e",3);
  line(g,lw,rw,"#5a3d45",4);line(g,{x:lw.x,y:lw.y-1},{x:rw.x,y:rw.y-1},"#e6ab74",2);
  g.rect(bar.x-2,bar.y-8,4,10,"#af805d");
}
export const marionette:Cartridge={
  name:"MARIONETTE",
  controls:"LS / WASD BILANCINO · RS / FRECCE GINOCCHIA E BUSTO · L2 / Q E R2 / E POLSI",
  goal:"Muovi il bilancino, alterna i fili delle ginocchia e prova a far salutare la marionetta.",
  palette,
  preview(d,time){
    const toy=createMarionette();
    for(let i=0;i<56;i++)toy.step(1/120,{...idle,rx:.43*Math.sin(time*1.6),leftTrigger:.6,rightTrigger:.14});
    toy.draw(d);
  },
  create(fx){
    const {step,draw}=createMarionette(fx);
    return {step,draw,sandbox:true,hud:()=>"",score:()=>0,outcome:()=>undefined};
  },
};
