import {rng,river,riverHalf,bridges,cabins} from "./mission.js?v=3";

const layerCache=new WeakMap();
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const rect=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};
function ellipse(c,x,y,rx,ry,col){
  c.fillStyle=col;
  for(let i=-Math.floor(ry);i<=ry;i++){
    const d=Math.round(rx*Math.sqrt(Math.max(0,1-(i/ry)**2)));
    c.fillRect(Math.round(x)-d,Math.round(y)+i,d*2+1,1);
  }
}
function stroke(c,x,y,X,Y,w,h,col){
  const n=Math.max(Math.abs(Math.round(X-x)),Math.abs(Math.round(Y-y)),1);
  for(let i=0;i<=n;i++)rect(c,x+(X-x)*i/n-w/2,y+(Y-y)*i/n-h/2,w,h,col);
}
function poly(c,p,col){
  const scale=p.map(([x,y])=>[Math.round(x),Math.round(y)]);
  const min=Math.min(...scale.map(k=>k[1])),max=Math.max(...scale.map(k=>k[1]));
  for(let y=min;y<=max;y++){
    const hit=[];
    for(let i=0;i<scale.length;i++){
      const [x0,y0]=scale[i],[x1,y1]=scale[(i+1)%scale.length];
      if(!(y0<=y&&y<y1||y1<=y&&y<y0))continue;
      hit.push(x0+(x1-x0)*(y-y0)/(y1-y0));
    }
    hit.sort((a,b)=>a-b);
    for(let i=0;i+1<hit.length;i+=2)rect(c,Math.ceil(hit[i]),y,Math.max(1,Math.floor(hit[i+1])-Math.ceil(hit[i])+1),1,col);
  }
}
function leaf(c,x,y,X,Y,breadth,a,b,spine){
  const dx=X-x,dy=Y-y,d=Math.hypot(dx,dy)||1;
  const nx=-dy/d*breadth,ny=dx/d*breadth;
  poly(c,[[x,y],[x+dx*.38+nx,y+dy*.38+ny],[x+dx*.68+nx*.65,y+dy*.68+ny*.65],[X,Y],
    [x+dx*.66-nx*.61,y+dy*.66-ny*.61],[x+dx*.36-nx,y+dy*.36-ny]],a);
  poly(c,[[x,y],[x+dx*.4-nx,y+dy*.4-ny],[x+dx*.68-nx*.61,y+dy*.68-ny*.61],[X,Y]],b);
  if(spine)stroke(c,x,y,x+dx*.9,y+dy*.9,1,1,spine);
}

const shades=[
  ["#283e30","#344c35","#43613a","#577543","#738b52","#8b9b5b"],
  ["#243b33","#304d3b","#3b6047","#527354","#669263","#819f68"],
  ["#36442e","#425436","#54683b","#69804b","#819550","#a0a45d"]
];
const species=t=>((t.x*7+t.y*11)%10)<3?"palm":((t.x*3+t.y)%7)<2?"banana":"canopy";
function shapeFor(t){
  const kind=species(t),s=t.s;
  return {kind,top:kind==="palm"?24+s*1.72:kind==="banana"?21+s*.95:23+s*1.15,
    width:kind==="palm"?s*1.15:kind==="banana"?s*.88:s*1.32};
}
export function paintTreeShadow(c,t){
  const {kind,top,width}=shapeFor(t);
  const x=t.x,y=t.y,dx=top*.58,dy=top*.23;
  stroke(c,x,y,x+dx,y+dy,kind==="palm"?2:4,2,"#293c30a0");
  ellipse(c,x+dx,y+dy,width,Math.max(3,width*.31),"#24362c79");
  ellipse(c,x+dx+width*.12,y+dy,width*.78,Math.max(2,width*.2),"#28382e48");
  ellipse(c,x+1,y+1,Math.max(3,t.s*.39),3,"#26352b92");
}
function compose(t){
  const shape=shapeFor(t),{kind,top,width}=shape;
  const tex=document.createElement("canvas");tex.width=112;tex.height=104;
  const c=tex.getContext("2d"), x=56,y=90,seed=(t.x*3571+t.y*7111)>>>0,r=rng(seed);
  const ink=shades[t.v],bend=Math.round((r()-.47)*13),cx=x+bend,cy=y-top;
  if(kind==="palm"){
    stroke(c,x,y,cx,cy,4,2,"#504739");
    stroke(c,x-1,y,cx-1,cy,1,2,"#a18b62");
    for(let i=5;i<top-4;i+=5)rect(c,x+bend*i/top-2,y-i,4,1,"#685640");
    for(let k=0;k<8;k++){
      const phi=k*Math.PI/4+(r()-.5)*.49;
      const rad=width*(.72+r()*.29);
      const tx=cx+Math.cos(phi)*rad,ty=cy+Math.sin(phi)*rad*.61+(r()-.5)*8+6;
      leaf(c,cx,cy,tx,ty,3.8+r()*2,ink[k%2?2:3],ink[k%2?3:4],ink[4]);
      for(let j=2;j<7;j++){
        const f=j/8,vx=cx+(tx-cx)*f,vy=cy+(ty-cy)*f;
        const dl=(1.04-f)*5.5;
        stroke(c,vx,vy,vx-Math.sin(phi)*dl,vy+Math.cos(phi)*dl+1,1,1,ink[2]);
      }
    }
    rect(c,cx-2,cy-3,4,4,ink[5]);rect(c,cx-2,cy+2,3,2,"#706147");
  }else if(kind==="banana"){
    for(let i=0;i<5;i++){
      const dir=(i-2)/2, tx=cx+dir*width*(.75+r()*.32),ty=cy-r()*13+Math.abs(dir)*13;
      stroke(c,x+i-2,y,x+dir*6,y-top*.52,2,2,ink[i===2?3:1]);
      leaf(c,x+dir*6,y-top*.52,tx,ty,4.4+r()*2,ink[2],ink[3],ink[4]);
      for(let j=1;j<5;j++){
        const f=j*.18,dx=tx-(x+dir*6),dy=ty-y+top*.52;
        stroke(c,x+dir*6+dx*f,y-top*.52+dy*f,x+dir*6+dx*f+2,y-top*.52+dy*f-2,1,1,ink[2]);
      }
    }
  }else{
    poly(c,[[x-5,y],[x-3,y-12],[cx-3,cy],[cx+3,cy],[x+4,y-8],[x+5,y+1]],"#544636");
    poly(c,[[x-4,y],[x-3,y-12],[cx-2,cy],[cx,cy],[x,y-8],[x+1,y+1]],"#8b7854");
    for(let i=0;i<6;i++)rect(c,x-1+(i%2),y-i*4,1,3,i%2?"#695139":"#ac9063");
    stroke(c,x-1,y-16,cx-width*.42,cy+5,3,2,"#6e5942");
    stroke(c,x+1,y-23,cx+width*.52,cy+4,3,2,"#5c4d39");
    for(let i=0;i<4;i++)stroke(c,x,y-2,x-7+i*4,y+2,2,1,i%2?"#453f32":"#6a5a45");
    for(let i=0;i<17;i++){
      const phi=i*2.399963,dr=Math.sqrt(i/17),tx=cx+Math.cos(phi)*dr*width*.77,ty=cy+Math.sin(phi)*dr*width*.45;
      const rx=4+r()*4+width*.19,ry=3+r()*3+width*.11;
      ellipse(c,tx+1,ty+1,rx+2,ry+1,ink[0]);
    }
    const blobs=Array.from({length:18},(_,i)=>{
      const phi=i*2.399963,dr=Math.sqrt(i/18);
      return {x:cx+Math.cos(phi)*dr*width*.77,y:cy+Math.sin(phi)*dr*width*.48,rx:4+r()*6+width*.13,ry:3+r()*4+width*.08};
    }).sort((a,b)=>b.y-a.y||b.x-a.x);
    blobs.forEach(({x:tx,y:ty,rx,ry},i)=>{
      ellipse(c,tx,ty,rx,ry,ink[1]);
      ellipse(c,tx-1,ty-1,rx-1,ry-1,ink[i%3===0?3:2]);
      ellipse(c,tx-2,ty-2,rx*.47,Math.max(1,ry*.44),ink[i%4===0?4:3]);
      for(let j=0;j<5;j++)rect(c,tx+(r()-.5)*rx*1.44,ty+(r()-.5)*ry*1.3,1+(j%3===0),1,ink[2+j%3]);
    });
  }
  return {...shape,tex,bend};
}
export function paintTree(c,t,player){
  let s=layerCache.get(t);
  if(!s){s=compose(t);layerCache.set(t,s);}
  const through=player&&Math.abs(player.x-t.x-s.bend)<s.width*.84&&player.y<t.y+2&&player.y>t.y-s.top-s.width*.43;
  if(through){c.save();c.globalAlpha=.42;}
  c.drawImage(s.tex,t.x-56,t.y-90);
  if(through)c.restore();
}
export function forestFloor(c,w,h){
  const data=c.createImageData(w,h),pixels=data.data;
  const R=rng(784);
  const hash=(x,y)=>(Math.sin(x*109.35+y*271.91)*45217.123)%1;
  function noise(x,y,s){
    const u=x/s,v=y/s,X=Math.floor(u),Y=Math.floor(v),fx=u-X,fy=v-Y;
    const a=hash(X,Y),b=hash(X+1,Y),d=hash(X,Y+1),e=hash(X+1,Y+1);
    const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    return (a+(b-a)*sx)*(1-sy)+(d+(e-d)*sx)*sy;
  }
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
    const high=noise(x,y,97),mid=noise(x+11,y+25,31),low=noise(x-3,y+15,9);
    const dust=clamp(high*.65+mid*.23+low*.15,-.6,.6);
    const grain=(R()-.5)*4,patch=dust>0?dust*dust*29:0;
    const value=[59+dust*29+patch+grain,75+dust*22+patch*.47+grain,51+dust*17+grain*.8];
    for(let j=0;j<2&&y+j<h;j++)for(let i=0;i<2&&x+i<w;i++){
      const pos=((y+j)*w+x+i)*4;
      pixels[pos]=value[0];pixels[pos+1]=value[1];pixels[pos+2]=value[2];pixels[pos+3]=255;
    }
  }
  c.putImageData(data,0,0);
}
export function understory(c,w,h,trackY){
  const R=rng(91);
  for(let i=0;i<1160;i++){
    const x=8+R()*(w-16),y=8+R()*(h-16);
    const riverDistance=Math.abs(x-river(y));
    if(riverDistance<riverHalf+5||Math.abs(y-trackY(x))<10||cabins.some(o=>x>o.x-2&&x<o.x+o.w+2&&y>o.y-2&&y<o.y+o.h+2))continue;
    if(riverDistance<riverHalf+21&&bridges.some(b=>Math.abs(y-b.y)<b.h*.5+7))continue;
    const local=riverDistance<riverHalf+21,spread=local?4+R()*5:2+R()*4;
    ellipse(c,x+2,y+2,spread,2,"#2b453045");
    if(i%3===0||local){
      for(let k=0;k<(local?5:3);k++){
        const dx=(R()-.5)*spread*2,dy=(R()*.73+.44)*spread;
        if(i%6===0)leaf(c,x,y,x+dx,y-dy,1.3,"#698654","#4e6d42",undefined);
        else stroke(c,x,y,x+dx,y-dy,1,1,k%2?"#809559":"#556c40");
      }
    }else if(i%4===0){
      ellipse(c,x,y,2,1,"#8a8872");rect(c,x-1,y-1,2,1,"#a09e83");
    }else{
      rect(c,x,y,2,1,i%2?"#768254":"#4d633f");
      rect(c,x+3,y-2,1,1,i%3?"#8b9160":"#b9a878");
    }
  }
}
