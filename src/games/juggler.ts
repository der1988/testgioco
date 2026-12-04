import { clamp, type Cartridge, type Controls, type Point, type Services } from "../kit";
import type { Pixels } from "../pixels";

const palette=["#251e33","#3d3049","#696080","#b7797d","#f0c797"] as const;
const balls=[
  ["#58364f","#d57668","#ffe1a0"],
  ["#244750","#63aaa6","#d9efbd"],
  ["#503957","#b48acc","#f2cae4"],
  ["#62503c","#d9a158","#ffeea5"],
] as const;
const gravity=244, floor=149, radius=4.5;
type Hand = Point & {vx:number;vy:number;armed:boolean;home:number;curl:number;catchFlash:number};
type Orb = Point & {vx:number;vy:number;hand:number;spin:number;age:number;rest:number;color:number};
type Motion=Pick<Controls,"x"|"y"|"rx"|"ry"> & Partial<Pick<Controls,"pressed">>;
const quiet:Services={effect(){},sound(){}};
const idle={x:0,y:0,rx:0,ry:0};
const ease=(x:number,y:number,k:number,dt:number)=>y+(x-y)*Math.exp(-k*dt);
const palm=(home:number):Hand=>({home,x:home,y:111,vx:0,vy:0,armed:false,curl:0,catchFlash:0});
const rand=(n:number)=>{const a=Math.sin(n*937.13+7.61)*81743.89;return a-Math.floor(a);};

export function createJuggler(fx:Services=quiet){
  const hands=[palm(115),palm(205)];
  const orbs:Orb[]=[];
  const state={hands,orbs,time:0,look:0,bend:0,weight:0,glance:0};
  const heldBy=(n:number)=>orbs.filter(b=>b.hand===n);
  function arrange(n:number){
    const h=hands[n], held=heldBy(n);
    held.forEach((b,j)=>{
      b.x=h.x+(held.length===2?(j===0?-4.5:4.5)*(n===0?1:-1):0);
      b.y=h.y-4-(held.length===2&&j===0?1:0);
    });
  }
  function put(b:Orb,n:number,contact=false){
    const h=hands[n];
    b.hand=n;b.x=h.x;b.y=h.y-4;b.vx=0;b.vy=0;b.age=0;b.rest=0;
    h.armed=false;arrange(n);
    if(contact){h.catchFlash=1;fx.sound("elastic",.7);}
  }
  function add(){
    if(orbs.length>=4)return;
    const free=heldBy(0).length<=heldBy(1).length?0:1;
    const b={x:164,y:141,vx:0,vy:-30,hand:-1,spin:0,age:0,rest:0,color:orbs.length};
    orbs.push(b);
    put(b,free);
  }
  add();

  function tick(dt:number,input:Motion,addBall:boolean){
    state.time+=dt;
    if(addBall)add();
    const xs=[input.x,input.rx??0], ys=[input.y,input.ry??0];
    hands.forEach((h,n)=>{
      const x=clamp(xs[n],-1,1),y=clamp(ys[n],-1,1);
      const ox=h.x,oy=h.y;
      h.x=ease(h.x,h.home+x*50,17,dt);
      h.y=ease(h.y,111+y*(y<0?27:37),20,dt);
      h.vx=ease(h.vx,(h.x-ox)/dt,25,dt);
      h.vy=ease(h.vy,(h.y-oy)/dt,26,dt);
      h.catchFlash=Math.max(0,h.catchFlash-dt*4);
      const held=heldBy(n), b=held.at(-1);
      const palmShape=held.length===2?.52:held.length===1?1:h.catchFlash*.7;
      h.curl=ease(h.curl,palmShape,15,dt);
      if(!b){h.armed=false;return;}
      if(h.y>119&&y>.20)h.armed=true;
      arrange(n);
      if(h.armed&&y<-.12&&oy>=111&&h.y<111&&h.vy < -30){
        // The hand's upward velocity sets apex height. Small natural inward
        // travel leads toward the other hand; horizontal stick can curve it.
        const speed=clamp(95-h.vy*.22,104,181);
        const dst=hands[1-n].home;
        const inward=n===0?1:-1;
        b.vx=clamp((dst-h.x)*gravity/(speed*2)+h.vx*.12+x*30,-185,185);
        b.vy=-speed;b.hand=-1;b.age=0;b.rest=0;
        b.spin=inward*.2;
        h.armed=false;arrange(n);
      }
    });
    for(const b of orbs){
      if(b.hand>=0)continue;
      b.age+=dt;
      const oy=b.y, vx=b.vx;
      b.vy+=gravity*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
      b.spin+=vx*dt*.017;
      if(b.x<66||b.x>254){b.x=clamp(b.x,66,254);b.vx*=-.58;}
      if(b.vy>-12&&b.age>.18){
        // Catch while descending into an open palm. Crossing is swept, and
        // the wider horizontal window makes the gesture legible on a pad.
        const choices=hands
          .map((h,n)=>({n,h,dx:Math.abs(h.x-b.x)}))
          .filter(({n,h,dx})=>{
            if(heldBy(n).length>=2)return false;
            if(b.y>=floor-radius-1.6){
              return ys[n]>.6&&h.y>floor-8&&dx<10&&Math.abs(h.y-4-b.y)<5;
            }
            return dx<12&&(Math.abs(h.y-5-b.y)<8||(oy<h.y-5&&b.y>=h.y-5));
          })
          .sort((a,b)=>a.dx-b.dx);
        if(choices.length){put(b,choices[0].n,true);continue;}
      }
      if(b.y>=floor-radius){
        b.y=floor-radius;
        if(b.vy>32){
          if(b.vy>61)fx.sound("bounce",.45);
          b.vy*=-.42;b.vx*=.79;
        }else{
          b.vy=0;b.vx*=Math.exp(-dt*5.2);
          if(Math.abs(b.vx)<13)b.rest+=dt;
        }

      }
    }
    const focus=orbs.filter(b=>b.hand<0).sort((a,b)=>a.y-b.y)[0]??orbs[0];
    state.look=ease(state.look,clamp((focus.x-160)/27,-2,2),9,dt);
    state.bend=ease(state.bend,clamp((Math.max(...hands.map(h=>h.y))-111)*.22,-2,8),9,dt);
    state.weight=ease(state.weight,clamp((hands[0].x+hands[1].x-320)*.11+(hands[0].y-hands[1].y)*.055,-6,6),4.8,dt);
    state.glance=ease(state.glance,clamp((focus.y-93)*.12,-4,2),7,dt);
  }
  function step(dt:number,input:Motion){
    let rest=clamp(dt,0,.1),addBall=Boolean(input.pressed?.("a"));
    while(rest>1e-8){
      const h=Math.min(rest,1/120);
      tick(h,input,addBall);rest-=h;addBall=false;
    }
  }

  function draw(d:Pixels){
    // Municipal theatre at closing time; copper footlights open up the
    // negative space where the balls fly, while painted rafters stay quiet.
    d.rect(0,0,320,180,"#231e35");
    d.rect(42,8,236,136,"#343047");
    for(let i=0;i<8;i++){
      const left=48+i*9, top=13+i*5;
      d.rect(left,top,320-left*2,139-top,["#3b3550","#423953","#473d58","#4c405a","#51445d","#55485e","#594a5e","#5c4c5e"][i]);
    }
    for(let r=0;r<5;r++)for(let j=0;j<12;j++){
      const x=56+j*19+(r%2?7:0), y=29+r*20;
      d.rect(x,y,11+Math.floor(rand(r*17+j)*5),1,r%2?"#615166":"#473c53");
    }
    for(const n of [0,1]){
      const x=n?256:35;
      d.rect(x,19,29,116,"#51364d");d.rect(x+3,22,23,110,"#352c44");
      d.rect(x+6,25,17,103,"#47435e");
      for(let j=0;j<4;j++)d.rect(x+6,36+j*26,17,2,"#7a5661");
      d.rect(x+14,25,2,103,"#6e5362");
      for(let j=0;j<4;j++)d.rect(x+8+(j%2)*8,32+j*26,3,2,j%2?"#bea37d":"#926b73");
      const side=n?293:0;
      d.rect(side,4,27,144,"#39263e");
      for(let j=0;j<8;j++){
        const a=side+j*3;
        d.rect(a,5,2,133,j%2?"#53324b":"#492e46");
        d.rect(a,126+(j%3)*3,2,10,"#6d4255");
      }
      d.rect(n?299:7,108,14,2,"#936275");
    }
    d.rect(0,0,320,8,"#3d2942");d.rect(0,8,320,2,"#895466");
    for(let i=0;i<8;i++)d.rect(34+i*36,9,13,2,"#a16a72");
    d.rect(0,136,320,44,"#694c51");d.rect(0,137,320,2,"#ab7e6a");d.rect(0,149,320,31,"#543d48");
    d.rect(52,142,216,11,"#875762");d.rect(58,143,204,8,"#a36b6d");d.rect(69,145,182,5,"#9d6366");
    for(let j=0;j<10;j++){
      const y=151+j*3;
      d.rect(0,y,320,1,j%2?"#694a4e":"#493845");
      for(let i=0;i<8;i++)d.rect((i*47+j*23)%315,y+1,1,2,"#463544");
    }
    for(const x of [30,291]){
      d.rect(x-7,146,14,3,"#392c3f");d.rect(x-4,141,8,5,"#bf8e73");d.rect(x-2,142,4,2,"#ffe2ae");
    }
    d.rect(154,147,29,2,"#614350");
    d.rect(144,146,17,2,"#614350");
    // Floorboards and wooden riser catch warmer stage light than the backdrop.
    for(let i=0;i<136;i++){
      const x=4+Math.floor(rand(i+303)*307),y=138+Math.floor(rand(i+406)*41);
      d.rect(x,y,1+Math.floor(rand(i+78)*7),1,i%3?"#795457":"#976c61");
    }
    const hip=160+state.weight*.63, shoulder=160+state.weight;
    const knee=state.bend;
    const shoulderY=100+knee+Math.sin(state.time*2.7)*.4, headX=shoulder+state.look, headY=78+knee*.64+state.glance*.18;
    for(let n=0;n<2;n++){
      const side=n?1:-1, heel=n?169:150;
      const hx=hip+side*5,hy=129+knee*.6;
      const kx=(heel+hx)*.5+side*(2+Math.max(0,knee)*.55),ky=138+knee*.3;
      d.line(hx,hy,kx,ky,"#29263c",7); d.line(kx,ky,heel,146,"#29263c",6);
      d.line(hx+1,hy,kx+1,ky,"#5d4c61",4);d.line(kx+1,ky,heel+1,145,"#46394f",3);
      d.rect(heel-(n?3:6),146,10,3,"#2c2538");d.rect(heel-(n?3:6),146,8,1,"#735963");
    }
    d.line(shoulder,shoulderY+1,hip,128+knee*.6,"#392f4b",20);
    d.line(shoulder,shoulderY+4,hip,125+knee*.6,"#a96871",15);
    d.line(shoulder-3,shoulderY+2,hip-3,125+knee*.6,"#d39482",4);
    d.line(shoulder+2,shoulderY+1,hip+3,126+knee*.6,"#8c5569",2);
    for(let i=0;i<4;i++)d.rect(shoulder+1+(hip-shoulder)*i*.25,shoulderY+7+i*4,1,1,"#ebbc8a");
    d.line(shoulder,shoulderY,headX,headY+10,"#de996f",5);
    d.rect(headX-8,headY,16,14,"#7d4b52");
    d.rect(headX-6,headY+1,13,11,"#e3ac81");d.rect(headX-5,headY+10,9,4,"#d38e72");
    d.rect(headX-8,headY-4,15,6,"#322d46");d.rect(headX-7,headY-5,12,2,"#64506a");
    d.rect(headX-10,headY+1,20,2,"#3a3047");
    d.rect(headX-3,headY+6,1,1,"#5d414c");d.rect(headX+4,headY+6,1,1,"#5d414c");
    d.rect(headX,headY+8,2,1,"#c18169");d.rect(headX-1,headY+11,4,1,"#bd7465");
    for(let n=0;n<2;n++){
      const h=hands[n], side=n?1:-1;
      const sx=shoulder+side*9, sy=shoulderY+(hands[0].y-hands[1].y)*side*.043;
      const dx=h.x-sx, dy=h.y-sy, reach=Math.max(1,Math.hypot(dx,dy));
      const bend=Math.sqrt(Math.max(0,25*25-Math.min(49,reach)**2*.25));
      const dir=dx===0?side:Math.sign(dx);
      const ex=sx+dx*.5-dy/reach*bend*dir,ey=sy+dy*.5+dx/reach*bend*dir;
      d.line(sx,sy,ex,ey,"#352b42",8);d.line(ex,ey,h.x,h.y,"#352b42",6);
      d.line(sx,sy-1,ex,ey-1,"#875e7b",5);d.line(ex,ey-1,h.x,h.y-1,"#b57f91",4);
      d.line(sx+1,sy-3,ex+1,ey-3,"#ac7f91",1);
      const cuffX=ex+(h.x-ex)*.83,cuffY=ey+(h.y-ey)*.83;
      d.line(cuffX,cuffY,h.x,h.y,"#eab489",3);
      const extra=heldBy(n).length===2?3:0;
      d.rect(h.x-5-extra,h.y-1,10+extra*2,5,"#754854");
      d.rect(h.x-4-extra,h.y-2,8+extra*2,4,"#e6ab83");
      d.rect(h.x-5-extra,h.y-2-2*h.curl,2,3+2*h.curl,"#f2c69a");
      d.rect(h.x+3+extra,h.y-2-2*h.curl,2,3+2*h.curl,"#f2c69a");
      d.rect(h.x-2+side,h.y+1,3,1,"#b77768");
      if(h.catchFlash>0.15)d.rect(h.x-2,h.y-2,4,1,"#ffdab2");
    }
    for(const b of orbs){
      const [dark,col,hi]=balls[b.color];
      const shadow=2+5*clamp((b.y-48)/100,0,1);
      d.rect(b.x-shadow,floor-1,2*shadow,1,"#65424b");
      d.disk(b.x,b.y,radius,dark);d.disk(b.x,b.y-1,radius-1,col);
      d.rect(b.x-2+Math.cos(b.spin)*.9,b.y-3,3,1,hi);
      d.rect(b.x+1+Math.sin(b.spin),b.y+1,2,1,dark);
    }
  }
  return {state,step,draw};
}

export const juggler:Cartridge={
  name:"JUGGLER",
  controls:"LS / WASD MANO SX · RS / FRECCE MANO DX · ABBASSA E SOLLEVA PER LANCIARE · ABBASSA PER RACCOGLIERE · H AGGIUNGI PALLINA",
  goal:"Abbassa una mano e risali con un gesto fluido: la velocità della mano decide l’arco. Intercetta le palline in volo o raccoglile da terra abbassando la mano. Puoi tenerne due per mano, fino a quattro in tutto.",
  palette,
  preview(d,time){
    const g=createJuggler();
    for(let k=0;k<80;k++)g.step(1/120,k<32?{...idle,y:.8}:{...idle,y:-.62});
    if(Math.sin(time*1.6)<-.5)g.step(1/120,{...idle});
    g.draw(d);
  },
  create(fx){
    const {step,draw}=createJuggler(fx);
    return {step,draw,sandbox:true,hud:()=>"",score:()=>0,outcome:()=>undefined};
  },
};
