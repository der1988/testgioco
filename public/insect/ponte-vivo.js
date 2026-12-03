import { disk, line, rect } from "./art.js";

const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const origin=80, tip=151, bank=177, shelf=106, floor=161;
const zones=8;
const fraction=x=>clamp((x-origin)/(tip-origin),0,1);
const terrain=(s,x)=>124+(s.tipY-124)*fraction(x)**1.43;
const newPlant=()=>({damage:Array(zones).fill(0), tipY:139, rigidity:1, broken:false, fall:0, v:0, regrow:0});
const initial=()=>({...newPlant(), rearX:89,rearY:126, headX:111,headY:129,
  span:0, phase:"crawl", lift:false, biting:false, vy:0, time:0, jaw:0, crumbs:[]});

function snap(s,x) {
  s.rearX=x;s.headX=Math.min(tip,x+22);
  s.rearY=terrain(s,x);s.headY=terrain(s,s.headX);
}
function scatter(s,x,y,tough=false){
  for(let i=0;i<6;i++) s.crumbs.push({x,y,vx:(i-2.5)*12,vy:-19-i*2.7,
    life:.28+i*.035,ink:tough?"#ac895f":i%2?"#a8b576":"#799951"});
}
function alive(s,dt) {
  if(s.broken) {
    s.fall+=dt*(34+s.fall*6);
    if((s.regrow+=dt)>3.15)Object.assign(s,newPlant());
    return;
  }
  let load=0, rootLoss=0;
  for(let i=0;i<zones;i++){
    const f=(i+.5)/zones;
    load+=s.damage[i]*f*f;
    if(i<3)rootLoss+=s.damage[i]*[.96,.79,.34][i];
  }
  s.rigidity=clamp(1-rootLoss,.05,1);
  if(s.rigidity<.29){
    s.broken=true; s.regrow=0;
    scatter(s,85,124,true);
    if(["crawl","reach"].includes(s.phase)||(s.phase==="bridged"&&s.rearX<bank)){
      s.phase="fall";s.vy=2;
    }
    return;
  }
  const flex=139-load*32 + (1-s.rigidity)*19;
  s.v+=((clamp(flex,87,152)-s.tipY)*36-s.v*8)*dt;
  s.tipY+=s.v*dt;
}
function bite(s){
  if(s.broken||!(s.phase==="crawl"||s.phase==="reach"))return;
  if(s.headX<origin-1||s.headX>tip+2)return;
  const leafY=terrain(s,s.headX);
  if(Math.abs(s.headY-leafY)>5.5)return;
  const i=Math.min(zones-1,Math.floor(fraction(s.headX)*zones));
  if(s.damage[i]>.99)return;
  s.damage[i]=Math.min(1,s.damage[i]+.35);
  s.jaw=.26;
  scatter(s,s.headX,leafY);
}

export function createPonteVivo(){
  const state=initial(),s=state;
  return {state,step(dt,{x=0,y=0,pressure,secondary,action=false,fix=false}={}){
    dt=clamp(dt,0,.05);
    if(!dt)return;
    const axis=Math.abs(x)>.1?clamp(x,-1,1):0, vert=Math.abs(y)>.1?clamp(y,-1,1):0;
    const hold=(pressure??Number(action))>.16;
    const chewing=fix||(secondary??0)>.44;
    if(chewing&&!s.biting)bite(s);
    s.biting=chewing;
    s.time+=dt;
    s.jaw=Math.max(0,s.jaw-dt);
    alive(s,dt);
    for(const p of s.crumbs){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=78*dt;p.life-=dt;}
    s.crumbs=s.crumbs.filter(p=>p.life>0);

    if(s.phase==="crawl"){
      if(s.broken){s.phase="fall";s.vy=0;}
      else if(hold)s.phase="reach";
      else snap(s,clamp(s.rearX+axis*37*dt,origin-9,tip-6));
    }
    if(s.phase==="reach"){
      s.rearY=terrain(s,s.rearX);
      if(hold){
        const lift=clamp(pressure??1,.16,1);
        const low=Math.max(74,s.rearY-(13+13*lift));
        s.headY=clamp(s.headY+vert*(31+21*lift)*dt,low,s.rearY+12);
        const range=43-Math.abs(s.headY-s.rearY)*.24;
        s.headX=clamp(s.headX+axis*56*dt,s.rearX+3,s.rearX+range);
      }else if(s.headX>=bank && s.headY>=shelf-18 && s.headY<=shelf+3&&s.rigidity>.32){
        s.headY=shelf;s.phase="bridged";
      }else{
        s.phase="crawl";snap(s,s.rearX);
      }
    } else if(s.phase==="bridged"){
      if(axis<-.1){s.phase="reach";s.headX=bank-2;s.headY=shelf-3;}
      else if(axis>0){
        s.rearX+=axis*39*dt;
        s.headX=Math.min(208,Math.max(s.headX,s.rearX+22));
        s.rearY=s.rearX<=tip?terrain(s,s.rearX):
          terrain(s,tip)+(shelf-terrain(s,tip))*clamp((s.rearX-tip)/(bank-tip),0,1);
        if(s.rearX>=bank){s.phase="right";s.rearY=shelf;}
      }
    } else if(s.phase==="right"){
      s.rearX=clamp(s.rearX+axis*34*dt,167,270);s.headX=s.rearX+22;
      s.headY=s.rearY=shelf;
      if(s.rearX<bank-3){s.phase="fall";s.vy=0;}
    } else if(s.phase==="fall"){
      s.vy+=167*dt;
      s.rearX=clamp(s.rearX+axis*24*dt,18,284);s.headX=clamp(s.headX+axis*24*dt,36,305);
      s.rearY=Math.min(floor,s.rearY+s.vy*dt);s.headY=Math.min(floor,s.headY+s.vy*dt);
      if(s.rearY===floor&&s.headY===floor){s.phase="ground";s.headX=s.rearX+22;s.vy=0;}
    } else if(s.phase==="ground"){
      s.rearX=clamp(s.rearX+axis*38*dt,26,280);s.headX=s.rearX+22;
      if(s.rearX<=63 && vert<0)s.phase="climb";
    } else if(s.phase==="climb"){
      s.rearX=58;s.headX=62;s.rearY=clamp(s.rearY+vert*35*dt,125,floor);
      s.headY=Math.max(117,s.rearY-16);
      if(s.rearY<=125&&!s.broken){s.phase="crawl";snap(s,origin-8);}
      else if(s.rearY>=floor&&vert>0){s.phase="ground";s.headX=s.rearX+22;s.headY=floor;}
    }

    s.lift=hold&&s.phase==="reach";
    s.span+=Math.abs(axis)*dt*18;
  },draw:(g,t)=>paint(g,s,t)};
}

function paint(g,s,t=0){
  rect(g,0,0,320,180,"#4c5844");rect(g,5,5,310,170,"#a4a67a");
  for(let i=0;i<133;i++){
    const x=9+i*89%298,y=9+(i*61+i*i*7)%150;
    rect(g,x,y,1+i%6,1,i%3?"#a9ad82":"#9d9f72");
  }
  for(const [x,y,r] of [[35,49,26],[279,40,25],[26,94,15],[246,142,17],[118,46,16]]){
    disk(g,x,y,r,"#999c71");disk(g,x+3,y-3,r-4,"#9ea279");
  }
  for(let i=0;i<19;i++){
    const x=9+i*17,y=159-i%3, sway=Math.sin(t*.7+i)*2.6;
    line(g,x,y,x+1+sway,y-8-i*17%19,"#778858");
    line(g,x,y-4,x-5+sway,y-10,"#8e9b64");
  }
  rect(g,5,floor,310,14,"#7f704f");
  for(let j=0;j<68;j++)rect(g,7+j*67%301,164+j*43%10,2+j%5,1,j%2?"#8b7b59":"#665d45");
  for(let y=119;y<floor;y++){
    rect(g,43+Math.sin(y*.19)*1.5,y,25,1,y%3?"#786448":"#897454");
    rect(g,43+Math.sin(y*.19)*1.5,y,2,1,"#645239");
    if(y%9===1)rect(g,57,y,10,1,"#554838");
  }
  // Opposite rock ledge has a narrow, readable top.
  for(let x=bank;x<301;x++){
    const depth=12+Math.sin(x*.09)*3+Math.sin(x*.21)*2;
    rect(g,x,shelf,1,depth,"#77765e");
    rect(g,x,shelf,1,2,"#a6a47b");
    if(x%7===1)rect(g,x,shelf+4+x%6,3,1,"#605d4b");
  }
  if(s.phase==="reach"&&s.headX>=bank&&s.headY>=shelf-18&&s.headY<=shelf+3&&s.rigidity>.32){
    const x=clamp(s.headX,bank+1,297);
    rect(g,x-2,shelf,5,1,"#e1d18f");
    rect(g,x,shelf-2,1,1,"#e1d18f");
  }
  // Eight contiguous edible cells: expose loss at the very nibble location.
  for(let x=origin-10;x<=tip;x++){
    const f=fraction(x), i=Math.min(zones-1,Math.floor(f*zones));
    const damage=s.damage[i], y=terrain(s,x)+s.fall;
    if(y>181)continue;
    const thickness=Math.max(1,(4+Math.sin(f*Math.PI)*9)*(1-damage*.9)-
      damage*(.5+.5*Math.sin(x*2.3))*3);
    rect(g,x,y+1,1,thickness,"#647447");
    if(damage<.97||x%3===0)rect(g,x,y,1,1,damage>.5?"#90a16a":"#98ab62");
    if(thickness>5&&x%3===0)rect(g,x,y+3,1,1,"#82965b");
  }
  // A root fibre turns brown when wet tissue collapses after biting here.
  if(!s.broken){
    line(g,65,123,83,124,s.rigidity<.55?"#987e56":"#6c794b");
    line(g,64,126,82,125,"#615f42");
  }
  for(const p of s.crumbs)rect(g,p.x,p.y,1+(p.life>.2),1,p.ink);
  for(let i=0;i<14;i++){
    const f=i/13, x=s.rearX+(s.headX-s.rearX)*f;
    const pose=(s.phase==="reach"||s.phase==="bridged")?-Math.sin(f*Math.PI)*4:0;
    const y=s.rearY+(s.headY-s.rearY)*f-4+pose+Math.sin(s.span-i*.56)*.75;
    const gripping=s.phase!=="fall"&&((s.phase!=="reach"||i<5)&&(s.phase!=="bridged"||i<5||i>11));
    const kick=gripping?Math.sin(s.span-i*.79)*1.3:0;
    line(g,x,y+1,x+kick-1,y+(gripping?4:2),"#4c4932");
    if(i%2===0)rect(g,x+1,y+1,1,2,"#698053");
    disk(g,x,y,i<2?2:2.8,i%2?"#7d9457":"#637b49");
    rect(g,x,y-2,1,2,i%2?"#aec281":"#9daf70");
  }
  const headY=s.headY-5;
  disk(g,s.headX,headY,3,"#63774b");rect(g,s.headX+1,headY-1,1,1,"#e3ce8e");
  line(g,s.headX+2,headY-2,s.headX+5,headY-3+Math.sin(t*5),"#69774e");
  if(s.jaw>0)rect(g,s.headX+2,headY+1+Math.sin(t*25),3,1,"#ceab6c");
  rect(g,5,5,310,1,"#839267");rect(g,5,174,310,1,"#839267");
}
export function drawPonteVivoPreview(g,t=0){
  const s=initial();s.phase="bridged";s.rearX=141;s.rearY=115;s.headX=185;s.headY=106;
  s.damage[6]=.6;s.damage[7]=.7;s.tipY=112;s.span=t*8;
  paint(g,s,t);
}
