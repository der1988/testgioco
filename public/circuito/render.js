import {drawRallyHabitat,drawRallySurface,drawRallyObstacle,drawRallyGate,paintRallyMotion} from "./rally-art.js?v=tecnica1";
/** Native top-down pixels: world units are pixels, and the camera denotes the viewport center. */
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const ink="#202b30";
const absent={};
const colorCache=new Map();
const rallyBackdrops=new WeakMap();
const sparkColors=["#fff0c7","#f2ca87","#db9967","#a5684d"];
function shade(color,f){
  const key=color+"@"+f;
  if(colorCache.has(key))return colorCache.get(key);
  const a=/^#[\da-f]{6}$/i.test(color)?color:"#819292";
  const rgb=[1,3,5].map(i=>parseInt(a.slice(i,i+2),16));
  const result="#"+rgb.map(v=>Math.round(clamp(f>=1?v+(255-v)*(f-1):v*f,0,255)).toString(16).padStart(2,"0")).join("");
  colorCache.set(key,result);
  return result;
}
const finite=(n,d=0)=>Number.isFinite(n)?n:d;
function painter(ctx,left,top,w,h){
  const q=(x,y,n,m,c)=>{
    x=Math.round(x);y=Math.round(y);n=Math.max(1,Math.round(n));m=Math.max(1,Math.round(m));
    if(x>=w||y>=h||x+n<=0||y+m<=0)return;
    const x0=Math.max(0,x),y0=Math.max(0,y),x1=Math.min(w,x+n),y1=Math.min(h,y+m);
    ctx.fillStyle=c;ctx.fillRect(x0,y0,x1-x0,y1-y0);
  };
  const rect=(x,y,n,m,c)=>q(x-left,y-top,n,m,c);
  const line=(x,y,X,Y,c,thickness=1)=>{
    if(Math.min(x,X)>=left+w||Math.min(y,Y)>=top+h||Math.max(x,X)<left-thickness||Math.max(y,Y)<top-thickness)return;
    const t=Math.max(1,Math.ceil(Math.abs(x-X)),Math.ceil(Math.abs(y-Y)));
    for(let i=0;i<=t;i++)rect(x+(X-x)*i/t,y+(Y-y)*i/t,thickness,thickness,c);
  };
  const poly=(points,c)=>{
    if(points.length<3)return;
    const a=points.map(([x,y])=>[x-left,y-top]);
    const min=Math.max(0,Math.ceil(Math.min(...a.map(p=>p[1]))));
    const max=Math.min(h-1,Math.floor(Math.max(...a.map(p=>p[1]))));
    for(let y=min;y<=max;y++){
      const knots=[];
      for(let i=0;i<a.length;i++){
        const [u,v]=a[i],[U,V]=a[(i+1)%a.length];
        if(v<=y&&y<V||V<=y&&y<v)knots.push(u+(U-u)*(y-v)/(V-v));
      }
      knots.sort((q,r)=>q-r);
      for(let i=1;i<knots.length;i+=2){
        const x=Math.ceil(knots[i-1]),end=Math.floor(knots[i]);
        if(end>=x)q(x,y,end-x+1,1,c);
      }
    }
  };
  const oval=(x,y,rx,ry,c)=>{
    rx=Math.max(.2,rx);ry=Math.max(.2,ry);
    const lo=Math.max(Math.ceil(y-ry),Math.floor(top)-1),hi=Math.min(Math.floor(y+ry),Math.ceil(top+h)+1);
    for(let v=lo;v<=hi;v++){
      const u=Math.floor(rx*Math.sqrt(Math.max(0,1-((v-y)/ry)**2)));
      rect(x-u,v,u*2+1,1,c);
    }
  };
  const image=(source,x,y)=>ctx.drawImage(source,Math.round(x-left),Math.round(y-top));
  return {rect,line,poly,oval,image,left,top,w,h};
}
function at(origin,u,v){
  const c=Math.cos(origin.angle??0),s=Math.sin(origin.angle??0);
  return [origin.x+u*c-v*s,origin.y+u*s+v*c];
}
function orient(g,o){
  return {
    shape:(c,...points)=>g.poly(points.map(p=>at(o,...p)),c),
    edge:(c,u,v,U,V,w=1)=>g.line(...at(o,u,v),...at(o,U,V),c,w),
    dot:(c,u,v,w=1,h=1)=>g.rect(...at(o,u,v),w,h,c),
  };
}
function itemNear(g,o,pad=65){return o.x>=g.left-pad&&o.x<=g.left+g.w+pad&&o.y>=g.top-pad&&o.y<=g.top+g.h+pad;}

function terrain(g,lot,t) {
  const {left,top,w,h}=g;
  g.rect(left,top,w,h,"#26322c");
  g.rect(0,0,lot.width,lot.height,"#3e4a4b");
  g.rect(4,4,lot.width-8,lot.height-8,"#495657");
  for(let y=Math.max(9,Math.floor(top/4)*4);y<Math.min(lot.height-8,top+h);y+=4)
    if((y>>2)%11===0)g.rect(6,y,lot.width-12,1,"#425051");
  for(let gy=Math.max(0,Math.floor(top/5)-1);gy<Math.min(Math.ceil(lot.height/5),Math.ceil((top+h)/5)+1);gy++)
    for(let gx=Math.max(0,Math.floor(left/6)-1);gx<Math.min(Math.ceil(lot.width/6),(left+w)/6+1);gx++){
      const key=(Math.imul(gx+83,1597334677)^Math.imul(gy+159,3812015801))>>>0;
      const x=gx*6+(key>>4&3),y=gy*5+(key>>7&3);
      if(x<6||y<6||x>lot.width-7||y>lot.height-7)continue;
      if(key%5<=2)g.rect(x,y,1+(key%3===0),1,["#3f4b4c","#4f5c59","#53605f","#476060"][key%4]);
    }
  for(const [x,y,n,m] of [[4,4,lot.width-8,3],[4,lot.height-7,lot.width-8,3],[4,7,3,lot.height-14],[lot.width-7,7,3,lot.height-14]]){
    g.rect(x,y,n,m,"#627168");
    if(m===3){g.rect(x,y,n,1,"#7f8a78");g.rect(x,y+2,n,1,"#374747");}
    else {g.rect(x,y,1,m,"#7f8a78");g.rect(x+2,y,1,m,"#374747");}
  }
  for(const lamp of lot.lamps??[]){
    if(!itemNear(g,lamp,70))continue;
    const r=finite(lamp.radius,35),xx=lamp.x+finite(lamp.ox,7),yy=lamp.y+finite(lamp.oy,3);
    g.oval(xx,yy,r,r*.79,"#bca26b1c");
    g.oval(xx,yy,r*.73,r*.58,"#e1bd7b18");
    for(let i=0;i<36;i++){
      const a=i*2.399963,dr=r*Math.sqrt((i+.5)/36),pulse=Math.sin(t*.57+i);
      if(pulse<.82)g.rect(xx+Math.cos(a)*dr,yy+Math.sin(a)*dr*.78,1,1,i%4?"#c3ab743b":"#cdb98355");
    }
  }
}
function marks(g,lot) {
  const stripes="#acaf95";
  for(const m of lot.markings??[]){
    const c=m.color??(m.kind==="yellow"||m.kind==="access"?"#bba16e":m.kind==="stop"?"#d1c9a0":m.kind==="lane"?"#9aa68e":stripes);
    const x=m.x??m.x1??m.from?.x??m[0],y=m.y??m.y1??m.from?.y??m[1];
    const X=m.x2??m.to?.x??m[2],Y=m.y2??m.to?.y??m[3];
    if(!Number.isFinite(x)||!Number.isFinite(y))continue;
    if(Number.isFinite(X)&&Number.isFinite(Y)){
      if(m.dash){
        const d=Math.hypot(X-x,Y-y),on=typeof m.dash==="number"?m.dash:8;
        for(let l=0;l<d;l+=on+6){
          const a=l/d,b=Math.min(d,l+on)/d;
          g.line(x+(X-x)*a,y+(Y-y)*a,x+(X-x)*b,y+(Y-y)*b,c,m.thickness??1);
        }
      } else g.line(x,y,X,Y,c,m.thickness??(m.kind==="stop"?2:1));
    }else if(Number.isFinite(m.length)&&Number.isFinite(m.width)){
      const q=orient(g,m);
      q.shape(c,[-m.length/2,-m.width/2],[m.length/2,-m.width/2],[m.length/2,m.width/2],[-m.length/2,m.width/2]);
    }else g.rect(x,y,finite(m.w,1),finite(m.h,1),c);
  }
  for(const k of lot.stains??[]){
    if(itemNear(g,k,12))g.oval(k.x,k.y,finite(k.rx,4),finite(k.ry,2),"#28363774");
  }
}

const roofProfiles={
  compact:{rear:-.49,front:.46,glass:.49,roof:.39,corners:1.55,base:"#789ea7"},
  sedan:{rear:-.40,front:.45,glass:.48,roof:.37,corners:1.08,base:"#83988f"},
  sport:{rear:-.53,front:.39,glass:.43,roof:.31,corners:2.55,base:"#b37e6b"},
  suv:{rear:-.59,front:.53,glass:.63,roof:.55,corners:.85,base:"#879c79"},
  van:{rear:-.73,front:.59,glass:.72,roof:.62,corners:.62,base:"#c1b599"},
};
function vehicle(g,car,parked=false,ground=null) {
  const L=finite(car.length,22),W=finite(car.width,12), l=L/2, w=W/2;
  const shape=roofProfiles[car.type]??roofProfiles.compact;
  const angle=finite(car.angle), base=car.color??shape.base;
  const p=car.panels??absent, intact=k=>p[k]===undefined||p[k]>.05;
  const roll=parked?0:clamp(finite(car.roll),-1,1), pitch=parked?0:clamp(finite(car.pitch),-1,1);
  const face=orient(g,{...car,angle});
  const shadow=orient(g,{...car,angle,x:(ground?.x??car.x)+2.35,y:(ground?.y??car.y)+2.55});
  shadow.shape(ground?"#26382b93":"#202b308c",[-l-1,-w-.4],[l,-w-.4],[l+1,w+.6],[-l-1,w+1]);
  const bright=shade(base,1.30),mid=shade(base,1.07),dark=shade(base,.70),cut=shade(base,.51);
  const shell=orient(g,{...car,angle,
    x:car.x+Math.cos(angle)*pitch*.82-Math.sin(angle)*roll*1.14,
    y:car.y+Math.sin(angle)*pitch*.82+Math.cos(angle)*roll*1.14});
  for(const front of [-1,1])for(const side of [-1,1]){
    const [x,y]=at(car,front*l*.61,side*(w-.6));
    const wheel=orient(g,{x,y,angle:angle+(front>0?clamp(finite(car.steer),-1,1)*.52:0)});
    wheel.shape("#1d262b",[-3,-1.7],[3,-1.7],[3,1.7],[-3,1.7]);
    wheel.edge(side>0?"#4c5758":"#697270",-2,side*.95,2,side*.95);
    wheel.dot("#83908b",.1,side*1);
  }
  const frontEnd=intact("frontBumper")?l-.35:l-1.6,rearEnd=intact("rearBumper")?-l+.35:-l+1.6;
  face.shape("#323a3c",[rearEnd,-w+1],[frontEnd,-w+1],[frontEnd,w-1],[rearEnd,w-1]);
  const corner=shape.corners;
  shell.shape(ink,[rearEnd,-w+corner],[rearEnd+corner,-w+.2],[frontEnd-corner,-w+.2],[frontEnd,-w+corner],
    [frontEnd,w-corner],[frontEnd-corner,w-.2],[rearEnd+corner,w-.2],[rearEnd,w-corner]);
  // Low fenders and frame are always present, even after the four outer panels go.
  for(const side of [-1,1]){
    shell.edge(roll*side>.34?cut:mid,rearEnd+2,side*(w-1.1),frontEnd-2,side*(w-1.1));
    shell.edge("#35454a",rearEnd+1,side*(w-2.0),frontEnd-1,side*(w-2.0));
  }
  const hatch=l*shape.rear,hood=l*shape.front;
  if(intact("hood")){
    shell.shape(mid,[hood,-w+1.4],[frontEnd-1,-w+1.2],[frontEnd-.3,w-1.2],[hood,w-1.4]);
    shell.edge(bright,hood+.45,-w+2.25,frontEnd-1.4,-w+2.25);
    shell.edge(dark,hood+.3,w-1.8,frontEnd-1,w-1.8);
    shell.edge(shade(base,.90),frontEnd-.65,-w+2,frontEnd-.65,w-2);
  } else {
    shell.shape("#2e383a",[hood-1,-w+1.7],[frontEnd,-w+1.3],[frontEnd,w-1.3],[hood-1,w-1.7]);
    shell.edge("#82908c",frontEnd-.45,-w+1.5,frontEnd-.45,w-1.5);
    shell.shape("#677579",[hood,-2],[frontEnd-1.1,-2],[frontEnd-1.1,2.4],[hood,2.4]);
    shell.edge("#a3ae9f",hood+.6,-.6,frontEnd-1.5,-.6);
    shell.edge("#a07958",hood+.4,3.8,frontEnd-.8,3.1);
  }
  if(intact("trunk")){
    shell.shape(base,[rearEnd,-w+1.3],[hatch,-w+1.3],[hatch,w-1.3],[rearEnd,w-1.3]);
    shell.edge(mid,rearEnd+1.3,-w+1.5,hatch-.3,-w+1.5);
    shell.edge(dark,rearEnd+1,-w+2.3,rearEnd+1,w-2);
  } else {
    shell.shape("#303e40",[rearEnd,-w+1.6],[hatch+.5,-w+1.8],[hatch+.5,w-1.8],[rearEnd,w-1.6]);
    shell.edge("#848e82",rearEnd+1.2,-w+2,rearEnd+1.2,w-2);
    shell.edge("#5f716e",hatch-1.4,-2,hatch-1.4,2);
  }
  for(const [side,key,mirror] of [[-1,"leftDoor","leftMirror"],[1,"rightDoor","rightMirror"]]){
    if(intact(key)){
      shell.shape(side*roll>.13?dark:base,[hatch,side*(w-1.24)],[hood,side*(w-1.24)],
        [hood-.8,side*w*.52],[hatch+.6,side*w*.54]);
      shell.edge(bright,hatch+.6,side*(w-1.6),hood-.45,side*(w-1.7));
      shell.dot("#c4c6a9",hatch+1.1,side*(w-1.8));
    } else {
      shell.shape("#374b50",[hatch+.5,side*(w-.75)],[hood-1,side*(w-.75)],[hood-1.8,side*w*.51],[hatch+1.1,side*w*.5]);
      shell.edge("#9a9e85",hatch+.5,side*(w-.8),hood-1,side*(w-.8));
      shell.dot("#b58563",hatch+1.4,side*(w-1));
    }
    if(intact(mirror)){
      shell.edge(dark,hood-.8,side*(w-.7),hood-.15,side*(w+1),1);
      shell.dot(bright,hood-.15,side*(w+1.1),1,1);
    }
  }
  const glass=w*shape.glass, roof=w*shape.roof;
  shell.shape(parked?"#415a60":"#44646c",[hatch+.1,-glass*.9],[hood+.5,-glass],[hood+.5,glass],[hatch+.1,glass*.9]);
  shell.shape("#6f9394",[hood-.7,-glass*.97],[hood+.4,-glass],[hood+.4,glass],[hood-.7,glass*.91]);
  shell.edge("#acc1b0",hood-.27,-glass*.79,hood-.27,glass*.7);
  shell.edge("#809990",hatch+.1,-glass*.73,hatch+.1,glass*.7);
  shell.shape(shade(base,parked?.98:1.10),[hatch+1.1,-roof],[hood-2.1,-roof],[hood-2.1,roof],[hatch+1.1,roof]);
  shell.edge(bright,hatch+1.35,-roof*.87,hood-2.5,-roof*.87);
  if(car.type==="van"){
    shell.edge(shade(base,.7),hatch+2,0,hood-2.2,0);
    shell.edge(bright,hatch+2,roof*.85,hood-2.7,roof*.85);
    shell.edge(shade(base,.77),hatch-.2,-roof*.74,hatch-.2,roof*.74);
  }
  if(car.type==="suv"){
    for(const side of [-1,1])shell.edge(bright,hatch+.8,side*(roof+.45),hood-1.8,side*(roof+.45));
  }
  if(car.type==="sport"&&intact("trunk")){
    shell.edge(bright,rearEnd+.55,-w+1.5,rearEnd+.55,w-1.5);
    shell.edge(dark,hood+1.1,-1.0,frontEnd-1.9,-1.0);
    shell.edge(dark,hood+1.1,1.0,frontEnd-1.9,1.0);
  }
  for(const [side,sign] of [[-1,-1],[1,1]]) {
    shell.dot(intact("frontBumper")?"#e9d9a8":"#b9a889",frontEnd-.7,sign*(w-2.05));
    shell.dot(car.brake>.28?"#f3a18a":"#a96862",rearEnd+.3,side*(w-2.25));
  }
  if(intact("frontBumper"))shell.edge("#74827e",frontEnd-.05,-w+2.3,frontEnd-.05,w-2.3);
  if(intact("rearBumper"))shell.edge("#687672",rearEnd,-w+2.3,rearEnd,w-2.3);
  if(!parked){
    for(const [name,u,v] of [
      ["frontBumper",frontEnd-.8,-2],["rearBumper",rearEnd+.7,1.8],
      ["hood",hood+1.3,-1.2],["trunk",hatch-1.6,1.2],
      ["leftDoor",-.7,-w+1.4],["rightDoor",.8,w-1.4],
    ]){
      if(finite(p[name],1)<.88&&intact(name)){
        shell.dot(cut,u,v,1,1);
        if(p[name]<.57){shell.dot("#b58662",u+1,v+.45,1,1);shell.dot(dark,u-1.2,v+1,1,1);}
      }
    }
  }
  if(!parked&&finite(car.condition,1)<.86){
    const damage=1-clamp(car.condition,0,1);
    for(let i=0;i<Math.round(damage*19);i++){
      const u=(i*17%19-9)*L/25,v=((i*43)%9-4)*W/13;
      if(Math.abs(u)>l*.44||Math.abs(v)>w*.28)shell.dot(i%3?"#635c51":"#a7886f",u,v);
    }
  }
}

function boundaryItem(g,o,t) {
  const shape=orient(g,o), l=finite(o.length,8)/2,w=finite(o.width,8)/2;
  const span=(c,inset=0)=>shape.shape(c,[-l+inset,-w+inset],[l-inset,-w+inset],[l-inset,w-inset],[-l+inset,w-inset]);
  if(o.kind==="post"){
    shape.shape("#303e3b",[-l,-w],[l+5,-w],[l+7,w+3],[-l,w+1]);
    span("#526369");span("#a49574",1);
    shape.edge("#bfb493",-l,-w+1,l-1,-w+1);
    return;
  }
  if(o.kind==="island"){
    span("#6f796c");
    if(l>2.5&&w>2.5)span("#495946",1.3);
    if(l>5&&w>4)span("#52634e",2.4);
    for(let i=0;i<58;i++){
      const u=-l+3+(i*29%101)/101*Math.max(0,l*2-6);
      const v=-w+3+(i*43%97)/97*Math.max(0,w*2-6);
      if(Math.abs(u)<l-2&&Math.abs(v)<w-2)
        shape.dot(i%3?"#627156":"#414e41",u,v,i%6===0?2:1,1);
    }
    for(let i=-l+3;i<l-2;i+=8)
      shape.edge("#879682",i,-w+1,i+5,-w+1);
  } else {
    span(o.color??(o.kind==="wall"?"#697268":"#808579"));
    shape.edge("#a3a18a",-l,-w+.2,l,-w+.2);
    shape.edge("#4a5b57",-l,w-.6,l,w-.6);
    for(let i=-l+4;i<l-4;i+=5){
      const frac=i/(l||1);
      const hi=o.kind==="wall"?"#858e7a":Math.round(frac*13)%3?"#909082":"#978b74";
      shape.dot(hi,i,w*.15,3,1);
    }
  }
}
function drawTree(g,o,t) {
  const r=finite(o.r,8),x=o.x,y=o.y;
  g.oval(x+3,y+3,r+1,r*.75,"#283a34b3");
  const dendrite=[[-1,0,1.02],[4,2,.75],[-4,-3,.74],[2,-4,.71]];
  for(const [u,v,k] of dendrite)g.oval(x+u*r*.18,y+v*r*.18,r*k,r*.64*k,k===1.02?"#4a624e":"#557157");
  for(let i=0;i<24;i++){
    const a=i*2.39996,rr=r*Math.sqrt((i+.4)/26),wind=Math.sin(i+t*.7)*.7;
    const px=x+Math.cos(a)*rr+wind,py=y+Math.sin(a)*rr*.68;
    g.rect(px,py,1+Number(i%4===0),1,i%3?"#627959":"#718767");
  }
  g.rect(x-1,y+1,2,2,"#566052");
}
function drawLamp(g,lamp){
  const x=lamp.x,y=lamp.y;
  g.line(x+1,y+2,x+10,y+6,"#34413b",2);
  g.rect(x-2,y-2,5,5,"#5e675d");
  g.rect(x-1,y-2,3,3,"#a39c77");
  g.line(x,y,x+6,y-4,"#283d3e");
  g.rect(x+4,y-5,5,2,"#b19b6d");
  g.rect(x+5,y-5,2,1,"#e4c185");
  g.rect(x+6,y-5,1,1,"#f1dca2");
}
function drawPart(g,part,base) {
  const q=orient(g,part), partInk=part.age>3?"#5c706f":shade(base,.87), hi=shade(base,1.25);
  const name=part.name;
  if(name==="frontBumper"||name==="rearBumper"){
    q.shape("#323c3e",[-1.4,-5.7],[.9,-5.5],[1.5,4.4],[-1.5,5.6]);
    q.edge("#83918d",0,-4,0,4,.8);
    q.dot(name==="frontBumper"?"#bcb48b":"#b27b70",0,-4);q.dot(name==="frontBumper"?"#bcb48b":"#b27b70",0,4);
  }else if(name==="hood"||name==="trunk"){
    const L=name==="hood"?3:2.5;
    q.shape("#293639",[-L-1,-4.5],[L+.8,-4.5],[L+1,4.5],[-L-1,4.5]);
    q.shape(partInk,[-L,-4.1],[L,-3.9],[L,3.8],[-L,4.2]);
    q.edge(hi,-L+.7,-3.1,L,-3);
    q.edge("#455756",L-.1,-3,L-.1,3);
  }else if(name==="leftDoor"||name==="rightDoor"){
    q.shape("#293639",[-4,-1.7],[3.3,-1.7],[4,1.4],[-3.4,1.8]);
    q.shape(partInk,[-3.6,-1.05],[3,-1],[3.3,1],[-3.1,1]);
    q.edge(hi,-2,-1,2,-1);
  }else{
    q.edge("#313d3c",-1.7,-1,1.6,1);
    q.dot(hi,1.3,.75,2,1);
  }
}
function drawTires(g,tracks,rally=false) {
  for(const tr of tracks){
    if(!itemNear(g,tr,8))continue;
    const life=finite(tr.life,10),fade=finite(tr.age)/Math.max(.01,life);
    const q=orient(g,tr), Length=finite(tr.length,2.4), width=finite(tr.width,1.15);
    const tint=tr.mud?(fade<.33?"#49372cc8":fade<.66?"#503c30a0":"#57423458"):rally?(fade<.33?"#554430ae":fade<.66?"#6550378e":"#705b3d58"):
      fade<.33?"#253537b4":fade<.66?"#24333782":"#2534374c";
    if(tr.mud)q.edge("#99836585",-Length*.5,1.3,Length*.5,1.3,.7);
    q.edge(tint,-Length*.5,0,Length*.5,0,width);
  }
}
function drawSparks(g,sparks) {
  for(const spark of sparks){
    if(!itemNear(g,spark,15))continue;
    const age=finite(spark.age),life=Math.max(.02,finite(spark.life,.5));
    const s=clamp(age/life,0,.99);
    const x=spark.x,y=spark.y;
    const length=.022+.03*(1-s);
    g.line(x-finite(spark.vx)*length,y-finite(spark.vy)*length,x,y,sparkColors[Math.min(3,Math.floor(s*4)+1)]);
    g.rect(x,y,s<.24?2:1,1,sparkColors[Math.floor(s*4)]);
    if(s<.23)g.rect(x-1,y-1,1,1,"#e1ac73");
  }
}
function drawBag(g,o){
  const q=orient(g,o);
  q.shape("#655847",[-1.8,-1.55],[1.55,-1.6],[2,1.6],[-1.6,1.6]);
  q.shape("#ba9d70",[-1.3,-1.1],[1.3,-1.1],[1.5,1.15],[-1.1,1.15]);
  q.edge("#d7bd88",-1.1,-.8,1.2,-.8);
  q.dot("#9b815b",1,1);
}
function drawCart(g,o){
  const q=orient(g,o);
  const x=o.x,y=o.y;
  g.oval(x+1.4,y+1.5,4.5,2,"#222f33a0");
  for(const side of [-1,1])for(const forward of [-1,1])
    q.dot("#243035",forward*2.7,side*2.25,1,1);
  q.shape("#44585a",[-3.1,-2.1],[3.3,-2.1],[3.2,2.1],[-3.0,2.1]);
  q.shape("#617777",[-2.65,-1.55],[2.65,-1.55],[2.65,1.55],[-2.65,1.55]);
  q.edge("#c2b9a2",-3.03,-1.9,3.15,-1.9);
  q.edge("#889b92",3.1,-1.8,3.1,1.8);
  q.edge("#889b92",-3.05,1.8,2.9,1.8);
  q.edge("#9caa9d",-3.05,-1.8,-3.05,1.8);
  q.edge("#bb9780",-4.1,-2,-4.1,2);
  q.edge("#879790",-1.3,-1.25,-1.3,1.35);
  q.edge("#879790",1.3,-1.25,1.3,1.35);
}
function drawPerson(g,o){
  const coat=o.coat??"#b69c79";
  const fall=clamp(finite(o.fall),0,1), walking=Number(!fall), phase=finite(o.phase);
  const actor={...o,angle:finite(o.angle)+fall*.58};
  const q=orient(g,actor);
  const color=shade(coat,.92), light=shade(coat,1.24);
  g.oval(o.x+1.3,o.y+1.5,2.5+fall*2.7,2.1,"#243332aa");
  // Four alternating pixels are enough for a readable gait at native scale.
  for(const sign of [-1,1]){
    const pace=Math.sin(phase+(sign>0?Math.PI:0))*1.65*walking;
    q.edge("#303838",-1.15,sign*.84,-2.8+pace-fall*2,sign*(1.15+fall*.8));
    q.dot("#554e48",-2.75+pace-fall*2,sign*(1.2+fall*.8));
  }
  const ux=-fall*.7;
  q.shape(color,[ux-1.8,-1.6],[ux+1.4,-1.6],[ux+2+fall,-1],[ux+2+fall,1],
    [ux+1.3,1.6],[ux-1.8,1.6]);
  q.edge(light,ux-1,-1.35,ux+1.45,-1.1);
  for(const sign of [-1,1]){
    const wave=Math.sin(phase+(sign>0?0:Math.PI))*1.1*walking;
    q.edge(shade(coat,.75),ux+.9,sign*1.1,ux+wave+fall*.4,sign*(2+fall*1.7));
    q.dot("#b78e73",ux+wave+fall*.4,sign*(2.25+fall*1.7));
  }
  q.dot("#4a413d",2.05+fall,0,2,2);
  q.dot("#c7a185",2.8+fall,.34);
  if(o.carry==="cart"){
    const fallback=at(o,6,0);
    const cart=o.cart??{x:fallback[0],y:fallback[1],angle:o.angle};
    q.edge(shade(coat,.85),1.1,-1.25,2.7,-1.7);
    q.edge(shade(coat,.85),1.1,1.25,2.7,1.7);
    drawCart(g,cart);
  }else if(o.carry==="bag"){
    const [x,y]=at(o,.35,3.25);
    drawBag(g,{x,y,angle:finite(o.angle)+Math.sin(phase)*.24});
  }
}
function stains(g,items){
  for(const p of items){
    if(!itemNear(g,p,12))continue;
    const spread=.46+.54*(1-Math.exp(-p.age*2.7)),r=p.radius*spread;
    g.oval(p.x,p.y,r,r*.75,"#532d30");
    g.oval(p.x-.5,p.y-.5,r*.80,r*.55,"#702e35");
    g.oval(p.x-1,p.y-1,r*.48,r*.28,"#874049");
    for(let i=0;i<5;i++){
      const a=i*2.39+p.seed*.12,d=r*(.85+(i*3%7)*.09);
      g.rect(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d*.82,1,1,i%2?"#7d3840":"#5f2e36");
    }
  }
}
function footActor(g,p,foot){
  const angle=foot?.angle??p.angle,kind=foot?.equipped??0,q=orient(g,{...p,angle});
  drawPerson(g,{...p,angle});
  if(kind===1||kind===2){
    q.edge("#292c2d",2.5,1.3,kind===1?6:8,1.3,1.25);
    q.edge("#a3a99a",3.3,1,kind===1?5.8:7.6,1);
    q.dot("#c7a185",3.1,1.9);
  }else if(kind===3)q.dot("#929f66",2,2,2,2);
  else if((foot?.flash??0)>.02)q.dot("#e0bc99",4.4,1.3,2,2);
  const x=p.x+Math.cos(angle)*16,y=p.y+Math.sin(angle)*16;
  const color=foot?.flash>0?"#ffe68e":"#d2d7b1";
  g.rect(x-3,y,2,1,color);g.rect(x+2,y,2,1,color);
  g.rect(x,y-3,1,2,color);g.rect(x,y+2,1,2,color);
}
function footEffects(g,foot){
  if(!foot)return;
  for(const p of foot.throws){
    const lift=Math.sin(Math.PI*Math.min(1,p.age/(p.fuse*.63)))*9;
    g.oval(p.x,p.y,2,1,"#24342f");
    g.rect(p.x-1,p.y-lift-1,3,3,"#576852");
    g.rect(p.x,p.y-lift-1,1,1,Math.floor(p.age*16)%2?"#edd58c":"#ad6d56");
  }
  for(const p of foot.fx){
    const u=p.age/p.life;
    if(p.kind==="trace"){
      if(u<.55)g.line(p.x,p.y,p.xx,p.yy,"#e9bd7a",1);
      if(p.stop)g.rect(p.xx,p.yy,2,2,u<.55?"#ffe9a8":"#ad8671");
    }else if(p.kind==="burst"){
      const r=5+u*18;
      for(let i=0;i<14;i++){
        const a=i*Math.PI/7,d=r*(.75+i%3*.17);
        g.rect(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,i%2?2:3,2,u<.38?"#ffdb95":u<.72?"#be9070":"#756862");
      }
      if(u<.31)g.oval(p.x,p.y,4+u*9,3+u*7,"#ffdfaa");
    }else if(p.kind==="hand"){
      g.line(p.x+(p.xx-p.x)*.58,p.y+(p.yy-p.y)*.58,p.xx,p.yy,"#d4b28e",1);
    }
  }
}
function accentVehicle(g,car){
  const q=orient(g,car), l=finite(car.length,22)/2+1.7,w=finite(car.width,12)/2+2;
  for(const h of [-1,1])for(const s of [-1,1]){
    q.edge("#bfcda9",h*(l-2.2),s*w,h*l,s*w);
    q.edge("#829f91",h*l,s*w,h*l,s*(w-1.8));
  }
}
function cachedRally(g,ctx,layout,t){
  if(typeof ctx.drawImage!=="function"){
    drawRallyHabitat(g,layout,t);return;
  }
  let layer=rallyBackdrops.get(layout);
  if(layer===undefined){
    const W=Math.ceil(layout.width),H=Math.ceil(layout.height);
    if(W<=0||H<=0||W>1600||H>1300)layer=null;
    else {
      layer=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(W,H):
        (typeof document!=="undefined"?document.createElement("canvas"):null);
      if(layer){
        layer.width=W;layer.height=H;
        const backdrop=layer.getContext("2d",{alpha:false});
        if(backdrop)drawRallyHabitat(painter(backdrop,0,0,W,H),layout,0);
        else layer=null;
      }
    }
    rallyBackdrops.set(layout,layer);
  }
  if(layer){
    g.rect(g.left,g.top,g.w,g.h,"#45604a");
    g.image(layer,0,0);
    drawRallySurface(g,layout,t);
  }else drawRallyHabitat(g,layout,t);
}
function rallyTruck(g,car,ground){
  const q=orient(g,car), d=orient(g,ground);
  const l=finite(car.length,24)/2, w=finite(car.width,14)/2, base=car.color??"#f5b04e";
  const stripe="#fff0bd", dark=shade(base,.62), hi=shade(base,1.31);
  const lift=Math.max(0,finite(car.z)), roll=clamp(finite(car.roll),-1,1);
  d.shape(lift>2?"#47302294":"#38271fa8",[-l,-w+1],[l+5,-w+2],[l+7,w+5],[-l+2,w+5]);
  for(const z of [-1,1]) for(const f of [-1,1]){
    const x=f*l*.57, y=z*(w-1), lean=z*roll*.76;
    q.shape("#241d21",[x-3.6,y-2.45+lean],[x+3.6,y-2.45+lean],[x+3.6,y+2.45+lean],[x-3.6,y+2.45+lean]);
    q.edge("#756853",x-2.8,y-1.6+lean,x+2.6,y-1.6+lean,1);
  }
  q.shape("#352027",[-l,-w+1],[-l+1,-w],[l-1,-w],[l,-w+2],[l,w-2],[l-1,w],[-l+1,w],[-l,w-1]);
  q.shape(base,[-l+1.4,-w+1.4],[l-1.4,-w+1.4],[l-1.4,w-1.4],[-l+1.4,w-1.4]);
  q.shape(dark,[-l+1.8,w-2.8],[l-1.15,w-2.8],[l-1.15,w-1.2],[-l+1.8,w-1.2]);
  q.edge(hi,-l+2,-w+1.9,l-2,-w+1.9,1);
  if(car.nitroGlow>.08&&lift<1){
    const flame=4+car.nitroGlow*8+Math.sin(car.x*.71+car.y*.58)*1.5;
    q.shape("#c05d43",[-l+.4,-2.5],[-l-flame,-.6],[-l+.4,2.1]);
    q.shape("#ff9d55",[-l+.4,-1.7],[-l-flame*.74,.1],[-l+.4,1.3]);
    q.edge("#ffe8a6",-l-.9,0,-l-flame*.55,0,1.25);
  }
  // Open pickup bed and a bright roof remain recognizable with all four trucks in view.
  q.shape("#3e3030",[-l+2,-w+3.15],[-2,-w+3.15],[-2,w-3],[-l+2,w-3]);
  q.edge(shade(dark,1.2),-l+2.5,-w+3.5,-2.8,-w+3.5,1);
  q.edge("#716053",-l+3,0,-3.3,0,1);
  q.shape("#292c39",[-2.8,-w+2.1],[l*.56,-w+2.2],[l*.64,w-2.2],[-2.8,w-2.1]);
  q.shape(hi,[-1.4,-w+2.8],[l*.30,-w+2.8],[l*.30,w-2.8],[-1.4,w-2.8]);
  q.edge("#a3c4c0",l*.57,-w+3.25,l*.63,w-3.25,1);
  q.edge(stripe,l-1.1,-w+2.2,l-1.1,-w+4.4,1);
  q.edge(stripe,l-1.1,w-4.4,l-1.1,w-2.2,1);
  for(const z of [-1,1])q.dot(car.brake>.28?"#ff9877":"#972727",-l+1.05,z*(w-2.2),1.6,1.6);
}

function vehicleAtHeight(g,car,parked,rally){
  const air=rally?Math.max(0,finite(car.z)):0;
  if(rally&&car.type==="rally")rallyTruck(g,air>.2?{...car,y:car.y-air}:car,car);
  else if(air>0.2)vehicle(g,{...car,y:car.y-air},parked,car);
  else vehicle(g,car,parked);
}

/** Renders the field only; all UI/controls are supplied by the section. */
export function drawParking(ctx,state,layout,camera){
  const {car}=state, origin=car??state.player??layout.spawn??{x:0,y:0};
  const w=camera?.width??ctx.canvas?.width??320,h=camera?.height??ctx.canvas?.height??180;
  const g=painter(ctx,finite(camera?.x,origin.x)-w/2,finite(camera?.y,origin.y)-h/2,w,h);
  const t=finite(state.time), fleet=Array.isArray(state.vehicles)?state.vehicles:null;
  const rally=Array.isArray(layout.track)||layout.kind==="rally";
  if(rally){cachedRally(g,ctx,layout,t);drawRallyGate(g,layout,state);}
  else {terrain(g,layout,t);marks(g,layout);}
  drawTires(g,state.tracks??[],rally);
  if(!rally)stains(g,state.stains??[]);
  const layers=[];
  const place=(o,paint,pad=40)=>{if(itemNear(g,o,pad))layers.push([o.y,paint]);};
  for(const o of layout.obstacles??[]){
    if(o.kind==="car"){
      if(!fleet)place(o,()=>vehicle(g,o,true));
    }else if(itemNear(g,o,85)){
      if(rally&&["tree","pine"].includes(o.kind))place(o,()=>drawTree(g,o,t),35);
      else if(!rally||!drawRallyObstacle(g,o))boundaryItem(g,o,t);
    }
  }
  for(const tree of layout.trees??[])place(tree,()=>drawTree(g,tree,t),35);
  for(const lamp of layout.lamps??[])place(lamp,()=>drawLamp(g,lamp),35);
  for(const part of state.parts??[])
    place(part,()=>drawPart(g,part,part.color??car?.color??"#789ea7"),20);
  for(const prop of state.props??[])place(prop,()=>prop.kind==="cart"?drawCart(g,prop):drawBag(g,prop),20);
  for(const person of state.people??[])place(person,()=>drawPerson(g,person),22);
  if(fleet){
    for(const o of fleet){
      const active=car&&(o===car||car.id!==undefined&&o.id===car.id);
      const visible=active&&o!==car?{...o,...car}:o;
      place(visible,()=>{
        vehicleAtHeight(g,visible,!active&&!rally,rally);
        if(state.player&&state.nearVehicle!==undefined&&o.id===state.nearVehicle)accentVehicle(g,visible);
        if(rally&&active){
          const y=visible.y-Math.max(0,finite(visible.z))-Math.max(14,visible.length*.64);
          g.poly([[visible.x-5,y-6],[visible.x+5,y-6],[visible.x,y+1]],"#422820");
          g.poly([[visible.x-3,y-5],[visible.x+3,y-5],[visible.x,y-1]],"#fff2ac");
        }
      });
    }
  }else if(car)place(car,()=>vehicleAtHeight(g,car,false,rally),rally?85:40);
  if(state.player)place(state.player,()=>footActor(g,state.player,state.foot),22);
  layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
  if(rally)paintRallyMotion(g,state);
  drawSparks(g,state.sparks??[]);
  if(!rally)footEffects(g,state.foot);
}


// A fixed, slightly tilted orthographic view: world edges are never cropped.
export function rallyProjection(width,height,layout){
  const tilt=.79, padding=Math.max(2,Math.round(width*.008));
  const scale=Math.min((width-2*padding)/layout.width,(height-2*padding)/(layout.height*tilt));
  return {x:(width-layout.width*scale)*.5,y:(height-layout.height*scale*tilt)*.5,sx:scale,sy:scale*tilt};
}
export function drawRallyOverview(ctx,state,layout){
  const {width,height}=ctx.canvas;
  const {x,y,sx,sy}=rallyProjection(width,height,layout);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.fillStyle="#261e24";
  ctx.fillRect(0,0,width,height);
  ctx.translate(x,y);
  ctx.scale(sx,sy);
  drawParking(ctx,state,layout,{x:layout.width/2,y:layout.height/2,width:layout.width,height:layout.height});
  ctx.restore();
}
