import { disk, line, rect } from "./art.js";
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
const point = (s,u,v) => ({x:s.x+Math.cos(s.angle)*u-Math.sin(s.angle)*v,
  y:s.y+Math.sin(s.angle)*u+Math.cos(s.angle)*v});
const target = (s,i) => point(s,19,i===0?-10:10);
const initial = () => ({x:63,y:87,angle:0,stride:0,grips:[0,0],claws:[null,null],props:[
  {x:87,y:77,type:"stone",angle:0}, {x:87,y:97,type:"twig",angle:0.29},
  {x:202,y:111,type:"stone",angle:0}, {x:235,y:74,type:"twig",angle:1.04},
]});

export function createScorpione(){
  const state=initial(),s=state;
  return {state,step(dt,{x=0,y=0,pressure,secondary=0,action=false}={}){
    dt=clamp(dt,0,.05);
    const input=[secondary,pressure??Number(action)].map(n=>clamp(n,0,1));
    const mag=Math.hypot(x,y);
    if(mag>.04){
      const theta=Math.atan2(y,x)-s.angle;
      s.angle+=Math.atan2(Math.sin(theta),Math.cos(theta))*(1-Math.exp(-11*dt));
      const speed=(s.claws.every(p=>p!==null)?29:43)*Math.min(1,mag);
      s.x=clamp(s.x+x/mag*speed*dt,31,289);
      s.y=clamp(s.y+y/mag*speed*dt,31,149);
      s.stride+=speed*dt*.36;
    }
    for(const i of [0,1]){
      s.grips[i]+=(input[i]-s.grips[i])*(1-Math.exp(-22*dt));
      const p=target(s,i), held=s.claws[i];
      if(input[i]<.18)s.claws[i]=null;
      if(s.claws[i]!==null) {
        const prop=s.props[held];
        prop.x=p.x;prop.y=p.y;
        if(prop.type==="twig")prop.angle=s.angle+(i===0?-.44:.44);
      } else if(input[i]>=.60 && s.grips[i]>.50){
        let near=7.6, candidate=null;
        for(const [j,obj] of s.props.entries()){
          const d=Math.hypot(obj.x-p.x,obj.y-p.y);
          if(d<near&&!s.claws.includes(j)){near=d;candidate=j;}
        }
        if(candidate!==null)s.claws[i]=candidate;
      }
    }
  }, draw:(g,t)=>draw(g,t,s)};
}
function tint(g,p,r,c){disk(g,p.x,p.y,r,c);}
function stroke(g,a,b,c){line(g,a.x,a.y,b.x,b.y,c);}
function shell(g,s){
  const dark="#3c302d",mid="#9e684e",lit="#c89566";
  for(const sign of [-1,1]) for(let i=0;i<4;i++){
    const u=5-i*3.75, wave=Math.sin(s.stride+i*Math.PI+(sign>0?Math.PI:0));
    const a=point(s,u,sign*2),b=point(s,u-4+wave,sign*7),c=point(s,u-7+wave*2.7,sign*(11+(i%2)));
    stroke(g,a,b,dark);stroke(g,b,c,dark);tint(g,b,1,lit);
  }
  for(let i=6;i>=0;i--){
    const p=point(s,-8-i*2.9,Math.sin(i*.42+s.stride*.3)*i*.67);
    tint(g,p,i===6?2:3,dark);
    tint(g,{x:p.x,y:p.y-1},i===6?1:2,i%2?mid:lit);
  }
  for(let i=-6;i<=7;i+=3){
    const p=point(s,i,0);tint(g,p,4,dark);tint(g,{x:p.x,y:p.y-1},3,mid);
    stroke(g,point(s,i-1,-2),point(s,i-1,2),lit);
  }
  for(const i of [0,1]){
    const sign=i===0?-1:1, p=target(s,i), elbow=point(s,10,sign*9);
    stroke(g,point(s,4,sign*2),elbow,dark);stroke(g,elbow,point(s,16,sign*10),mid);
    tint(g,elbow,2,mid);tint(g,point(s,16,sign*10),3,dark);tint(g,point(s,16,sign*10),2,lit);
    const gap=3.1-s.grips[i]*2.7;
    for(const j of [-1,1]){
      const root=point(s,17,sign*10+j*1.7),knuckle=point(s,19,sign*10+j*(gap+1));
      const tip=point(s,22,sign*10+j*gap);
      stroke(g,root,knuckle,dark);stroke(g,knuckle,tip,lit);tint(g,tip,1,mid);
    }
    if(s.claws[i]!==null)tint(g,{x:p.x,y:p.y+1},1,"#e4b47e");
  }
  tint(g,point(s,5,1.8),1,"#34262b");tint(g,point(s,5,-1.8),1,"#34262b");
}
function prop(g,p){
  if(p.type==="stone"){
    tint(g,{x:p.x,y:p.y+2},5,"#5c4d42");
    tint(g,p,4,"#7e7970");tint(g,{x:p.x-1,y:p.y-1},3,"#a5a08a");
    rect(g,p.x-2,p.y-2,3,1,"#b8b39c");
  } else {
    stroke(g,point(p,-8,0),point(p,8,0),"#493b34");
    stroke(g,point(p,-8,-1),point(p,8,-1),"#926949");
    stroke(g,point(p,1,0),point(p,5,4),"#493b34");
    rect(g,p.x,p.y,2,1,"#b48a63");
  }
}
function draw(g,t=0,s){
  rect(g,0,0,320,180,"#514537");rect(g,6,6,308,168,"#9f815c");
  for(let i=0;i<160;i++){
    const x=10+i*149%299,y=9+(i*61+i*i*7)%161;
    rect(g,x,y,1+i*3%5,1,i%3?"#927655":"#ac906b");
  }
  for(const [x,y,r] of [[37,136,18],[285,40,18],[268,141,27],[54,41,17],[284,156,18],[32,155,15]]){
    disk(g,x+1,y+1,r,"#736044");disk(g,x,y-2,r-2,"#83766a");
    line(g,x-r*.59,y-r*.56,x+r*.35,y-r*.51,"#a2917b");
    rect(g,x-4,y,9,2,"#776858");
  }
  for(let i=0;i<11;i++){
    const x=17+i*28,y=i%2?162:30,lean=Math.sin(t*.6+i)*2;
    line(g,x,y,x-5,y-10,"#78694d");line(g,x,y,x+4+lean,y-12,"#8d8058");
    line(g,x,y,x+8,y-6,"#77684a");
  }
  for(const [i,p] of s.props.entries())if(!s.claws.includes(i))prop(g,p);
  shell(g,s);
  for(const i of s.claws)if(i!==null)prop(g,s.props[i]);
  rect(g,5,5,310,1,"#ae956f");rect(g,5,173,310,1,"#ae956f");
}
export function drawScorpionePreview(g,t=0){
  const s=initial();
  s.x=143;s.y=86;s.angle=-.38+Math.sin(t)*.12;s.stride=t*9;s.grips=[1,(1+Math.sin(t*2))*.5];s.claws[0]=0;
  Object.assign(s.props[0],target(s,0));Object.assign(s.props[1],point(s,34,11));
  draw(g,t,s);
}
