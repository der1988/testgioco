const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=n=>{const x=clamp(n,0,1);return x*x*(3-2*x);};

export const FINALE_LENGTH=3.55;

/** Arrival, plant, then release the pole before both fists rise and we push in. */
export function summitShot(finale,time,peak){
  const t=Math.max(0,time-finale.started);
  const approach=ease(t/.82), plant=ease((t-.86)/.53);
  const cheer=ease((t-1.42)/.55);
  const zoom=1+3.16*ease((t-1.84)/1.30);
  const bounce=cheer*(t<2.8?Math.sin((t-1.42)*15)*.85:0);
  return {
    t,x:mix(finale.x,peak.x,approach),y:mix(finale.footY,peak.y,approach),
    approach,plant,cheer,zoom,bounce,planted:t>=1.39,complete:t>=FINALE_LENGTH,
    poleX:peak.x+27,poleY:peak.y,wind:Math.sin(t*7.8),
  };
}
function rect(c,color,x,y,w=1,h=1){
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
}
function shape(c,color,points){
  c.beginPath();c.moveTo(Math.round(points[0][0]),Math.round(points[0][1]));
  for(let i=1;i<points.length;i++)c.lineTo(Math.round(points[i][0]),Math.round(points[i][1]));
  c.closePath();c.fillStyle=color;c.fill();
}
function stroke(c,color,w,...points){
  c.beginPath();c.moveTo(Math.round(points[0][0]),Math.round(points[0][1]));
  for(let i=1;i<points.length;i++)c.lineTo(Math.round(points[i][0]),Math.round(points[i][1]));
  c.lineWidth=w;c.lineCap="square";c.lineJoin="bevel";c.strokeStyle=color;c.stroke();
}
function disc(c,color,x,y,rx,ry){
  for(let dy=-Math.floor(ry);dy<=ry;dy++){
    const dx=Math.sqrt(Math.max(0,1-(dy/ry)**2))*rx;
    rect(c,color,x-dx,y+dy,dx*2+1,1);
  }
}
function drawPole(c,x,y,shot){
  const fly=shot.wind*1.35;
  stroke(c,"#382b3b",3,[x,y+1],[x,y-40]);
  stroke(c,"#edd1a7",1,[x-1,y],[x-1,y-40]);
  rect(c,"#ffe2ac",x-2,y-42,4,3);
  shape(c,"#8a414d",[[x+1,y-39],[x+10,y-38+fly],[x+22,y-40-fly],[x+19,y-32+fly],[x+10,y-31+fly],[x+1,y-29]]);
  shape(c,"#d2705e",[[x+1,y-39],[x+10,y-37+fly],[x+21,y-39-fly],[x+18,y-34+fly],[x+9,y-33+fly],[x+1,y-30]]);
  stroke(c,"#f2b582",1,[x+2,y-38],[x+10,y-36+fly],[x+20,y-38-fly]);
  rect(c,"#edcc92",x+5,y-37+fly*.37,2,3);
}

export function paintSummit(c,shot,cam,strengths){
  const x=shot.x,y=shot.y-cam, degree=shot.cheer,b=shot.bounce;
  if(shot.approach>.92){
    const arrived=shot.poleY-cam;
    disc(c,"#7f9298",x+1,arrived+1,23,3);
    if(shot.plant>.84&&shot.t<1.78){
      const pop=(shot.t-1.31)*19;
      for(let i=0;i<5;i++)rect(c,"#eceddf",shot.poleX+(i-2)*pop*.62,arrived-pop*(.4+i%2*.33),2,1);
    }
  }
  const poleX=mix(x+13,shot.poleX,shot.plant);
  const poleY=mix(y-14,shot.poleY-cam,shot.plant);
  drawPole(c,poleX,poleY,shot);

  const pull=1-shot.approach;
  const hip=[x,y-18-b], neck=[x,y-35-b-pull*2];
  const head=[neck[0],neck[1]-7];
  for(const s of [-1,1]){
    const knee=[x+s*6,y-9+pull*s*3],foot=[x+s*(5+pull*3),y-pull*(s>0?5:1)];
    stroke(c,"#2b3545",6,[hip[0]+s*4,hip[1]],knee,foot);
    stroke(c,"#708b95",3,[hip[0]+s*4,hip[1]],knee,foot);
    stroke(c,"#432c38",3,[foot[0]-3,foot[1]],[foot[0]+3+s,foot[1]]);
    rect(c,"#b77357",foot[0]-2,foot[1]-2,4,1);
  }
  shape(c,"#4f2e3c",[[x-11,neck[1]],[x-6,neck[1]-3],[x+6,neck[1]-3],[x+11,neck[1]],
    [x+8,hip[1]],[x-8,hip[1]]]);
  shape(c,"#ac5b54",[[x-8,neck[1]],[x-4,neck[1]-2],[x+6,neck[1]-2],[x+9,neck[1]+1],
    [x+6,hip[1]-2],[x-6,hip[1]-2]]);
  shape(c,"#cc7764",[[x-8,neck[1]],[x-1,neck[1]-1],[x-2,hip[1]-2],[x-6,hip[1]-2]]);
  stroke(c,"#e69974",1,[x-7,neck[1]],[x-2,neck[1]+1],[x+5,neck[1]]);
  rect(c,"#e6bb85",x-2,neck[1]+6,4,4);
  rect(c,"#3d424f",x-7,hip[1]-1,14,3);
  rect(c,"#c6af8a",x-2,hip[1]-2,4,3);

  for(let i=0;i<2;i++){
    const side=i===0?-1:1, plantedWrist=i===1?[poleX,y-25-shot.plant*6]:[x-12,y-27-pull*17];
    const wrist=[mix(plantedWrist[0],x+side*(21+strengths[i]*.35),degree),
      mix(plantedWrist[1],y-52-b,degree)];
    const shoulder=[x+side*9,neck[1]+1];
    const elbow=[mix((shoulder[0]+plantedWrist[0])*.5+side*3,x+side*30,degree),
      mix((shoulder[1]+plantedWrist[1])*.5+5,y-34-b,degree)];
    const flex=(5.4+strengths[i]*.32)*degree;
    const muscle=[mix(shoulder[0],elbow[0],.52),mix(shoulder[1],elbow[1],.52)-degree*3.2];
    stroke(c,"#6e484b",4+Math.round(flex*.71),elbow,wrist);
    stroke(c,"#dda07a",2+Math.round(flex*.62),elbow,wrist);
    stroke(c,"#6e484b",5+Math.round(flex),shoulder,elbow);
    stroke(c,"#d89471",3+Math.round(flex),shoulder,elbow);
    if(degree>.01){
      disc(c,"#754950",muscle[0],muscle[1],3.7+flex*.76,3.8+flex*.73);
      disc(c,"#df9a73",muscle[0]-side*.5,muscle[1]-.85,3.2+flex*.65,3.2+flex*.61);
      disc(c,"#f2b588",muscle[0]-side*1.2,muscle[1]-1.8,1.9+flex*.46,1.45+flex*.31);
      stroke(c,"#ad665c",1,[elbow[0]-side,elbow[1]+1],[elbow[0]+side,elbow[1]-3]);
    }
    const fist=degree>.42?4:3;
    rect(c,"#6b484c",wrist[0]-fist*.5-1,wrist[1]-3,fist+2,6);
    rect(c,"#ecc199",wrist[0]-fist*.5,wrist[1]-3,fist+1,4);
    rect(c,"#b97966",wrist[0]-1,wrist[1]+1,3,1);
  }
  const [hx,hy]=head;
  rect(c,"#3b2e3f",hx-6,hy-2,12,10);
  rect(c,"#d39576",hx-5,hy,10,7);
  rect(c,"#e8b186",hx-4,hy+1,8,7);
  rect(c,"#c77762",hx-6,hy+3,2,3);rect(c,"#c77762",hx+4,hy+3,2,3);
  rect(c,"#695261",hx-6,hy-3,12,3);
  rect(c,"#d2a162",hx-5,hy-5,10,3);rect(c,"#f3c887",hx-4,hy-6,8,2);
  rect(c,"#80504c",hx-5,hy-1,10,1);
  if(degree>.42){
    rect(c,"#4a3745",hx-3,hy+2,1,1);rect(c,"#4a3745",hx+2,hy+2,1,1);
    rect(c,"#703e45",hx-2,hy+4,4,3);rect(c,"#fff0c9",hx-1,hy+4,2,1);
  }else{
    rect(c,"#56434b",hx+(shot.approach<.5?-3:2),hy+2,2,1);
    rect(c,"#9d5a50",hx+1,hy+5,3,1);
  }
}
