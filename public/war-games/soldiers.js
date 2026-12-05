const ink="#222922";
const uniforms=[
  {shade:"#42563c",base:"#708452",light:"#a5ad6a",pants:"#5b6449",skin:["#8b5747","#bf8263","#e6ad83"],cap:"field"},
  {shade:"#375548",base:"#548174",light:"#8aab91",pants:"#485d50",skin:["#633d36","#a8694b","#c99368"],cap:"beret"},
  {shade:"#575845",base:"#858260",light:"#b2a57a",pants:"#65684c",skin:["#8e5e4d","#d29578","#f0bf98"],cap:"stripe"},
  {shade:"#67473d",base:"#8f6350",light:"#b58363",pants:"#51463b",skin:["#4c443b","#756a58","#b3a68a"],cap:"robot"},
  {shade:"#54533c",base:"#8a7652",light:"#d0a76e",pants:"#626c52",skin:["#7b5544","#b8835e","#e8b17a"],cap:"beret"},
];
const px=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);};
const dot=(c,p,s,color)=>px(c,p.x-(s-1)*.5,p.y-(s-1)*.5,s,s,color);
function limb(c,a,b,width,color){
  const n=Math.max(Math.abs(Math.round(b.x-a.x)),Math.abs(Math.round(b.y-a.y)),1);
  for(let i=0;i<=n;i++)dot(c,{x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n},width,color);
}
const around=(x,y,n,f,spread,along)=>({x:x+n.x*spread+f.x*along,y:y+n.y*spread+f.y*along});
const at=(x,y)=>({x,y});
const projections=Array.from({length:8},(_,i)=>({x:Math.cos(i*Math.PI/4),y:Math.sin(i*Math.PI/4)}));
const stepDir=a=>projections[(Math.round(a/(Math.PI/4))+8)%8];
const moving=new WeakMap();

function drawHead(c,x,y,u,f,portrait=false){
  const side=Math.abs(f.x)>.5,flipped=f.x<-.5,dx=side?(flipped?-1:1):0,back=f.y<-.5;
  const [shadow,skin,light]=u.skin;
  px(c,x-4,y-2,9,5,ink);px(c,x-3,y-4,7,9,ink);
  px(c,x-3,y-2,7,5,back?u.shade:shadow);
  if(!back){
    px(c,x-2+dx,y-1,5,4,skin);px(c,x-2+dx,y-1,4,2,light);
    px(c,x+dx*2-1,y,2,1,shadow);px(c,x+dx*2,y,1,1,ink);
    if(!side)px(c,x-2,y,1,1,ink);
    px(c,x+dx,y+2,2,1,shadow);px(c,x-3-dx,y+1,1,2,skin);
    if(portrait)px(c,x-1,y+3,3,1,skin);
  } else px(c,x-1,y+2,3,1,u.base);
  const beret=u.cap==="beret";
  px(c,x-(beret?4:3),y-4,7,4,u.shade);
  px(c,x-(beret?3:2),y-5,6,3,u.base);
  px(c,x-2,y-5,4,1,u.light);
  if(u.cap==="stripe")px(c,x,y-5,1,4,"#e0ca9a");
  if(beret)px(c,x-3,y-3,1,1,"#e5c290");
  if(!back)px(c,x-2+dx,y-2,6,1,u.shade);
  if(u.cap==="robot"){
    px(c,x-2,y-1,5,4,"#47413a");
    if(!back){px(c,x-2+dx,y,4,1,"#f29056");px(c,x+dx,y,1,1,"#ffcf83");}
    else px(c,x-1,y+1,3,2,u.shade);
  }
}
function posture(c,x,y,u,f,feet,phase,jog,portrait=false){
  const hipY=y-5,top=y-12-(jog>.35?Math.round(Math.abs(Math.cos(phase))):0);
  const n={x:-f.y,y:f.x*.65};
  const stride=portrait?0:Math.sin(phase)*jog*4;
  const legN={x:-feet.y,y:feet.x*.65};
  const ground={x:feet.x,y:feet.y*.65};
  const legs=[-1,1].map(side=>({
    base:around(x,hipY,legN,ground,side*1.6,0),
    boot:around(x,y,legN,ground,side*2.35,stride*side),
  })).sort((a,b)=>a.boot.y-b.boot.y);
  for(const l of legs){
    const knee=at(l.base.x*.35+l.boot.x*.65,l.base.y*.4+l.boot.y*.6-1);
    limb(c,l.base,knee,4,ink);limb(c,knee,l.boot,3,ink);
    limb(c,l.base,knee,2,u.pants);limb(c,knee,at(l.boot.x,l.boot.y-1),2,u.shade);
    px(c,l.boot.x-1,l.boot.y-1,3,2,ink);px(c,l.boot.x-1,l.boot.y-1,2,1,"#686857");
  }
  const arms=[-1,1].map(side=>({
    s:side,start:around(x,top+2,n,f,side*4,0),
    elbow:around(x,top+5,n,f,side*5,1.3),
    hand:around(x,top+5,n,f,side*1.5,4.4),
  })).sort((a,b)=>a.start.y-b.start.y);
  function arm(o){
    limb(c,o.start,o.elbow,4,ink);limb(c,o.start,o.elbow,2,u.base);
    limb(c,o.elbow,o.hand,3,ink);limb(c,o.elbow,o.hand,1,u.shade);
    dot(c,o.hand,2,u.skin[1]);
  }
  arm(arms[0]);
  const slim=Math.abs(f.x)>.5?1:0;
  px(c,x-5+slim,top,11-2*slim,6,ink);
  px(c,x-4+slim,top-1,9-2*slim,9,u.shade);
  px(c,x-3+slim,top,7-2*slim,5,u.base);
  px(c,x-3+slim,top,5-2*slim,1,u.light);
  px(c,x-3+slim,top+5,7-2*slim,1,ink);
  px(c,x-1,top+5,2,1,"#b6a879");
  px(c,x+1-slim,top+2,2,2,u.light);
  if(f.y<-.5){
    px(c,x-2,top+1,5,4,u.shade);px(c,x-1,top+2,3,2,u.base);
  }
  if(!portrait){
    const aim={x:f.x,y:f.y*.7};
    const grip=around(x,top+5,n,aim,1,3.8),tip=around(x,top+5,n,aim,1,9.3);
    limb(c,grip,tip,2,ink);limb(c,grip,tip,1,"#646c60");dot(c,tip,1,"#28342e");
  }
  arm(arms[1]);
  px(c,x-2,top-3,5,3,u.skin[0]);
  drawHead(c,x+(Math.abs(f.x)>.5?Math.sign(f.x):0),top-4,u,f,portrait);
}
export function soldier(c,a,index,time,player=false){
  const x=Math.round(a.x),y=Math.round(a.y),u=uniforms[index];
  const old=moving.get(a);let pace=0,facing=a.a;
  if(old&&time>old.time){
    const dx=a.x-old.x,dy=a.y-old.y;
    const run=Math.min(1,Math.hypot(dx,dy)/Math.max(.5,(time-old.time)*59));
    pace=old.pace*.45+run*.55;
    facing=run>.2?Math.atan2(dy,dx):old.facing;
  }else if(old){pace=old.pace;facing=old.facing;}
  moving.set(a,{x:a.x,y:a.y,time,pace,facing});
  px(c,x-5,y+1,11,2,"#293e31");px(c,x-4,y+2,9,2,"#293e31");
  posture(c,x,y,u,stepDir(a.a),stepDir(facing),a.walk*1.35,pace);
  if(player){px(c,x-2,y-24,5,1,"#ffe5a0");px(c,x-1,y-23,3,1,"#ffe5a0");px(c,x,y-22,1,1,"#ffe5a0");}
  if(a.flash>0&&Math.floor(time*24)%2===0)px(c,x-1,y-11,3,3,"#ffdc96");
}
export function portrait(canvas,index){
  const c=canvas.getContext("2d");c.imageSmoothingEnabled=false;
  px(c,0,0,36,32,"#263d32");px(c,2,2,32,28,"#344b3b");
  for(let y=4;y<32;y+=4)px(c,3,y,30,1,"#3d5642");
  px(c,10,26,17,3,"#263a32");
  posture(c,18,26,uniforms[index],stepDir(index===1?Math.PI*.75:Math.PI*.25),stepDir(Math.PI*.5),0,0,true);
  px(c,0,0,7,1,"#7f9268");px(c,0,0,1,7,"#7f9268");px(c,29,31,7,1,"#7f9268");px(c,35,25,1,7,"#7f9268");
}
