/** A small, original adventure-game sprite for the foreground of the Lab. */
export const scientistLayer = {width:480,height:270} as const;
const loopLength=13.8;
const smooth=(t:number)=>t*t*(3-2*t);
const fade=(x:number)=>smooth(Math.max(0,Math.min(1,x)));
type Point=readonly [number,number];
type Pen=(x:number,y:number,color:string,w?:number,h?:number)=>void;

function stagePose(t:number,still:boolean){
  if(still)return {x:244,y:258,facing:1,motion:0,stride:0,lift:0,squash:0,props:.75,blink:0,time:0,peek:.1};
  const u=((t%loopLength)+loopLength)%loopLength;
  let x=154,facing=1,motion=0,stride=0,lift=0,squash=0,props=0,peek=0;
  if(u<1.6){
    peek=.7*fade(u*2)*fade((1.6-u)*3);
  }else if(u<4.2){
    const j=(u-1.6)/2.6;
    x=154+100*smooth(j);motion=fade(j*8)*fade((1-j)*7);stride=j*16;
    const h=(j-.4)/.31;
    if(h>0&&h<1)lift=50*h*(1-h);
    else if(h>=1&&h<1.38)squash=Math.sin(Math.PI*(h-1)/.38)*3.1*fade(1-j+.8);
  }else if(u<7.7){
    const j=u-4.2;x=254;
    props=fade(j*2.7)*fade((3.5-j)*2.8);
    peek=Math.sin(j*3)*.65*props;
    if(j>.8&&j<1.23){const k=(j-.8)/.43;lift=33*k*(1-k);}
    if(j>1.23&&j<1.43)squash=Math.sin((j-1.23)/.2*Math.PI)*2.6;
  }else if(u<9.3){
    const j=(u-7.7)/1.6;x=254+88*smooth(j);
    motion=fade(j*8)*fade((1-j)*7);stride=j*15;
    peek=fade((j-.7)*7);
  }else if(u<10.15){
    x=342;facing=u<9.75?1:-1;peek=.85*Math.sin((u-9.3)/.85*Math.PI);
    const k=(u-9.57)/.37;
    if(k>0&&k<1)lift=32*k*(1-k);
  }else if(u<13.25){
    const j=(u-10.15)/3.1;
    facing=-1;x=342-188*smooth(j);motion=fade(j*8)*fade((1-j)*7);stride=j*28;
    const h=(j-.49)/.29;
    if(h>0&&h<1)lift=49*h*(1-h);
    else if(h>=1&&h<1.34)squash=Math.sin(Math.PI*(h-1)/.34)*3.2;
  }else{
    facing=u<13.60?-1:1;
    peek=.25*fade((u-13.25)*5);
  }
  squash+=Math.max(0,Math.sin(stride*2))*.8*motion;
  const blink=(u>.72&&u<.83)||(u>5.84&&u<5.96)||(u>11.05&&u<11.15)?1:0;
  return {x,y:258,facing,motion,stride,lift,squash,props,blink,time:u,peek};
}

function line(p:Pen,from:Point,to:Point,color:string,w=1){
  const n=Math.max(1,Math.ceil(Math.abs(to[0]-from[0])),Math.ceil(Math.abs(to[1]-from[1])));
  for(let i=0;i<=n;i++)p(from[0]+(to[0]-from[0])*i/n,from[1]+(to[1]-from[1])*i/n,color,w,w);
}
function path(p:Pen,color:string,...pts:Point[]){
  for(let i=1;i<pts.length;i++)line(p,pts[i-1],pts[i],color);
}
function fill(p:Pen,color:string,...pts:Point[]){
  for(let y=Math.min(...pts.map(([,y])=>y));y<=Math.max(...pts.map(([,y])=>y));y++){
    const cuts:number[]=[];
    for(let i=0;i<pts.length;i++){
      const [x0,y0]=pts[i],[x1,y1]=pts[(i+1)%pts.length];
      if((y0<=y&&y<y1)||(y1<=y&&y<y0))cuts.push(x0+(x1-x0)*(y-y0)/(y1-y0));
    }
    cuts.sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i+=2){
      const x=Math.ceil(cuts[i-1]);
      p(x,y,color,Math.floor(cuts[i])-x+1);
    }
  }
}

const bl="#202e32",shoe="#464546",boot="#666565",fluff="#7c706d",mane="#91817b",
  fur="#615855",silver="#b09a8e",cream="#e2d5b3",sun="#fff0cb",
  coatShadow="#acaa97",coatFold="#c5b8a0",glasses="#5a9b97",shine="#b5ddca",
  snout="#a16f68",nose="#614955",tongue="#d49b86";

function scientist(p:Pen,s:ReturnType<typeof stagePose>){
  const k=s.motion, cycle=Math.sin(s.stride);
  const F=s.lift>0?.75:s.lift;
  const push=s.lift>0?Math.sin(s.lift*.2)*2:0;
  const stance=s.squash, bob=Math.sin(s.stride*2)*.75*k;
  const d=stance+bob;
  const H=s.peek*1.35;
  const local:Pen=(x,y,c,w=1,h=1)=>p(s.x+x*s.facing-(s.facing<0?w-1:0),s.y-s.lift+y,c,w,h);
  // Long kinked tail behind the coat. It swings from inertia on a running footfall.
  const tail=Math.sin(s.stride*.66+s.time*2)*((k*.7)+1.2);
  const tailBits:Point[]=[[-6,-15+d],[-12,-14+d],[-18,-9+d],[-24,-10+tail],[-26,-14+tail],[-23,-17+tail]];
  for(let i=1;i<tailBits.length;i++)line(local,tailBits[i-1],tailBits[i],bl,2);
  for(let i=1;i<tailBits.length;i++){
    const [a,b]=tailBits[i-1],[x,y]=tailBits[i];
    line(local,[a,b],[x,y],i<3?fluff:mane);
  }
  // Alternate a planted shoe and a lifted swing foot, and tuck both in a hop.
  for(const z of [-1,1]){
    const pace=cycle*z*k,dx=(z*3)+8*pace+push*z;
    const sole=-Math.max(0,pace)*4-(s.lift>0?Math.abs(z+1)*1.6:0);
    const knee=[z*4.1+dx*.27,-8+d+F] as const;
    line(local,[z*4,-13+d],knee,bl,4);
    line(local,knee,[dx,sole-3],z<0?shoe:boot,4);
    fill(local,bl,[dx-3,sole-4],[dx+3,sole-3],[dx+6,sole-1],[dx+6,sole+1],[dx-4,sole+1]);
    local(dx-2,sole-2,z<0?shoe:boot,6,2);
    local(dx+2,sole-2,coatShadow,2,1);
  }
  const C=(x:number,y:number)=>[x,y+d] as const;
  // Outer coat follows through a beat behind the feet.
  const swish=cycle*2*k+push;
  fill(local,bl,C(-8,-30),C(1,-31),C(9,-27),C(10,-17),C(8,-11),C(2,-9),C(-5-swish,-10),C(-11-swish,-12),C(-10,-19));
  fill(local,coatShadow,C(-7,-29),C(2,-30),C(8,-26),C(9,-18),C(7,-12),C(2,-10),C(-6-swish,-11),C(-10-swish,-13),C(-9,-20));
  fill(local,cream,C(-6,-29),C(3,-30),C(8,-25),C(7,-17),C(4,-11),C(-6-swish,-12),C(-7,-18),C(-6,-23));
  fill(local,coatFold,C(-7,-28),C(2,-25),C(-2,-22),C(-4,-17),C(-8,-16));
  path(local,sun,C(-4,-28),C(2,-25),C(-1,-23),C(-1,-18));
  path(local,coatShadow,C(5,-26),C(2,-23),C(5,-20),C(3,-13));
  local(1,-18+d,shoe,1,1);local(1,-15+d,shoe,1,1);
  local(-6,-20+d,sun,3,2);local(-5,-19+d,"#85a196",2,1);
  // Far arm brushes the coat, the near one carries a coloured flask on a beat.
  const far=-3+cycle*4*k;
  path(local,coatFold,C(-5,-25),C(-9,-21),C(-8+far,-18));
  local(-9+far,-18+d,fur,3,2);
  const bend=4+cycle*5*k+s.props*8, yHand=-20-s.props*6+cycle*2*k;
  line(local,C(6,-26),C(9,-21),bl,5);
  line(local,C(9,-21),C(6+bend,yHand),bl,4);
  line(local,C(6,-26),C(8,-21),sun,3);
  line(local,C(8,-21),C(6+bend,yHand),cream,3);
  local(7+bend,yHand+d,coatShadow,2,2);
  local(9+bend,yHand+d-1,fluff,3,2);
  local(11+bend,yHand+d-1,silver,1,1);

  const N=(x:number,y:number)=>[x,y+d+H] as const;
  // Full cheek ruff, wedge muzzle, small nose pad and braided forelock silhouette.
  fill(local,bl,N(-11,-37),N(-8,-43),N(-3,-45),N(4,-44),N(9,-40),N(10,-37),N(17,-35),N(22,-31),N(21,-26),N(14,-24),N(8,-25),N(4,-26),N(-1,-24),N(-7,-25),N(-6,-28),N(-12,-27),N(-10,-31),N(-13,-31));
  fill(local,fur,N(-10,-37),N(-7,-42),N(-3,-43),N(3,-42),N(8,-39),N(8,-31),N(12,-28),N(6,-26),N(0,-29),N(-6,-26),N(-6,-30),N(-10,-28),N(-9,-32),N(-11,-32));
  fill(local,fluff,N(-9,-36),N(-6,-41),N(-1,-43),N(4,-40),N(0,-35),N(-3,-31),N(-7,-28),N(-6,-33),N(-9,-31));
  path(local,silver,N(-9,-35),N(-5,-38),N(-2,-38));
  path(local,mane,N(-8,-32),N(-3,-35),N(-1,-35));
  local(-7,-40+d+H,mane,4,2);
  local(-10,-36+d+H,fur,4,4);local(-9,-35+d+H,snout,2,2);
  path(local,bl,N(-7,-42),N(-7,-45),N(-5,-47),N(-6,-43));
  path(local,silver,N(-3,-44),N(-2,-46),N(0,-47),N(0,-43));
  path(local,mane,N(1,-44),N(4,-45),N(3,-43));
  fill(local,snout,N(4,-36),N(9,-36),N(15,-34),N(20,-32),N(21,-29),N(20,-27),N(14,-25),N(7,-27),N(4,-30));
  fill(local,tongue,N(6,-33),N(8,-35),N(16,-33),N(19,-31),N(18,-29),N(12,-28),N(7,-29));
  local(19,-31+d+H,nose,2,4);local(19,-32+d+H,fur,2,1);
  path(local,nose,N(10,-29),N(13,-28),N(18,-28));
  local(12,-27+d+H,cream,2,1);
  // Deep green rim always reads as eyeglasses even during blink.
  path(local,bl,N(-7,-38),N(-2,-38),N(2,-40),N(9,-40),N(11,-38),N(11,-34),N(8,-32),N(2,-32),N(0,-35));
  local(1,-39+d+H,glasses,9,6);local(2,-38+d+H,shine,7,4);
  local(4+(s.peek>.3?1:0),-37+d+H,bl,2,s.blink?1:3);
  local(4+(s.peek>.3?1:0),-37+d+H,cream,1,1);
  local(9,-38+d+H,"#759c91",2,4);

  if(s.props>.25){
    const x=12+bend,y=yHand+d-3;
    fill(local,bl,[x,y-8],[x+5,y-8],[x+5,y-4],[x+9,y+1],[x+8,y+5],[x-3,y+5],[x-5,y+2],[x,y-4]);
    fill(local,glasses,[x+1,y-7],[x+4,y-7],[x+4,y-3],[x+8,y+1],[x+7,y+4],[x-2,y+4],[x-4,y+2],[x+1,y-3]);
    const wave=Math.round(Math.sin(s.time*6)*.8);
    local(x-2,y+1+wave,"#b5b964",9,2);
    local(x,y+3,"#809f78",7,1);
    local(x-2,y,shine,2,2);local(x+1,y-6,shine,1,2);
    local(x-1,y-8,cream,7,1);
    for(let i=0;i<3;i++){
      const age=((s.time*.97+i*.33)%1);
      const u=x+2+Math.sin(age*5+i)*2,v=y-9-age*11;
      local(u,v,i%2?shine:"#ced29a",age<.55?2:1,1);
    }
  }
}

/** Draw the scientist alone; the map and its pointer hit areas are separate. */
export function renderLabScientist(canvas:HTMLCanvasElement,timeSeconds:number,reducedMotion=false):void{
  const {width,height}=scientistLayer;
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const context=canvas.getContext("2d");
  if(!context)return;
  context.imageSmoothingEnabled=false;
  context.clearRect(0,0,width,height);
  const pen:Pen=(x,y,c,w=1,h=1)=>{
    if(w<=0||h<=0)return;
    const px=Math.round(x),py=Math.round(y),x0=Math.max(0,px),y0=Math.max(0,py);
    const x1=Math.min(width,px+Math.max(1,Math.round(w))),y1=Math.min(height,py+Math.max(1,Math.round(h)));
    if(x1<=x0||y1<=y0)return;
    context.fillStyle=c;context.fillRect(x0,y0,x1-x0,y1-y0);
  };
  const s=stagePose(Number.isFinite(timeSeconds)?timeSeconds:0,reducedMotion);
  const shadow=14-s.lift*.37;
  for(let y=-2;y<=2;y++){
    const dx=Math.sqrt(1-(y/3)**2)*shadow;
    pen(s.x-dx,s.y+1+y,s.lift>4?"#202a2d42":"#202a2d70",dx*2+1);
  }
  scientist(pen,s);
}
