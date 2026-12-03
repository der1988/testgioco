const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const width = 320, height = 180, left = 7, right = 313;
const colors = {
  ink: "#243742", water: "#335764", deep: "#487782",
  light: "#5e9d99", spark: "#a8d1b3", band: "#2f5059", bed: "#254654",
};
const rect = (paint, x, y, w, h, color) =>
  paint(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), color);

/** The archive's exact marine glow plate, optionally opened to reveal an air pocket. */
export function drawMarineGlowHabitat(paint, time = 0, surface) {
  const box = (x,y,w,h,c) => rect(paint,x,y,w,h,c);
  const c = colors;
  box(0,0,width,height,c.ink);
  box(6,6,308,168,c.water);
  box(7,9,306,45,c.deep);
  box(8,56,304,1,c.deep);
  for(let i=0;i<45;i++){
    const x=10+i*43%296+Math.sin(time*.6+i)*2,y=10+i*59%159;
    box(x,y,i%6===0?4:1,1,i%12===0?c.light:c.deep);
  }
  box(6,6,308,1,c.light);box(6,173,308,1,c.deep);
  for(const x of [3,314])for(const y of [2,175]){
    box(x,y,3,3,c.deep);box(x+1,y+1,1,1,c.spark);
  }
  box(7,9,306,39,c.band);
  box(8,121,304,51,c.bed);
  for(let i=0;i<34;i++){
    const x=12+i*83%285,y=14+i*67%150;
    box(x+Math.sin(time*.72+i)*3,y,4+i%7,1,i%3?"#395f68":"#456e72");
  }
  if(!Number.isFinite(surface))return;
  const y=clamp(Math.round(surface),11,157);
  // Only the air pocket is repainted. Original underwater bands, dashes and
  // all four corner fixtures remain in their exact places below the shore.
  box(left,7,right-left,y-7,"#182a34");
  if(y>21){
    box(left,8,right-left,5,"#1b303a");
    box(left,y-5,right-left,5,"#1c323b");
  }
  for(let i=0;i<21;i++){
    const x=11+i*103%298,y0=11+i*47%Math.max(1,y-14);
    if(y0<y-3)box(x,y0,i%5===0?3:1,1,i%4?"#213741":"#31464b");
  }
  box(left,y,right-left,1,"#5a9090");
  box(left,y+1,right-left,1,"#416b72");
}

function wetMark(paint,x,y,width,color){
  const px=Math.max(left,Math.round(x));
  const until=Math.min(right,Math.round(x+width));
  if(until>px)rect(paint,px,y,until-px,1,color);
}

/** Sparse surface glints plus expanding impact ripples and short ballistic drops. */
export function drawMarineGlowSurface(paint, time, surface, splashes = []) {
  const y=clamp(Math.round(surface),11,157);
  for(let i=0;i<16;i++){
    const wave=time*1.55+i*2.39996;
    const x=12+i*59%295+Math.sin(wave)*4;
    if(Math.cos(wave)>.15)
      wetMark(paint,x,y,i%4===0?4:2,i%5?"#89b1a1":"#a8c6ae");
    if(i%3===0)wetMark(paint,x+3,y+2,2,"#527e7f");
  }
  for(const hit of splashes){
    if(!Number.isFinite(hit.x)||!Number.isFinite(hit.age)||!Number.isFinite(hit.power)||hit.age<0||hit.age>.65)continue;
    const a=hit.age, strength=clamp(hit.power,0,1), size=3+strength*3+a*(19+strength*46);
    const color=a<.15?"#9dd2bd":a<.32?"#77a9a0":a<.48?"#608f90":"#507e83";
    for(const dir of [-1,1]){
      const x=hit.x+dir*size;
      wetMark(paint,x-(dir<0?3:1),y,3+Math.round(strength*3),color);
      wetMark(paint,hit.x+dir*size*.61-1,y+2+Math.min(3,Math.floor(a*7)),2,color);
    }
    const puffs=2+Math.round(strength*6);
    for(let i=0;i<puffs;i++){
      const sign=i%2?1:-1, speed=19+strength*36+i%4*4;
      const up=28+strength*42+i%3*8;
      const crossing=2*up/244;
      if(a>crossing)continue;
      const xx=hit.x+sign*(i%3+speed*a), yy=y-up*a+122*a*a;
      if(xx<left||xx>=right||yy<8||Math.round(yy)>=y)continue;
      const ink=a<.16?(i%3===0?"#cbe6c5":"#a6cfc0"):"#6ea6a1";
      rect(paint,xx,yy,1,i%3===0&&a<.11?2:1,ink);
    }
    if(a<.17){
      const shape=1+Math.round(Math.sin(Math.PI*Math.min(1,a/.17))*(1+strength*6));
      const x=clamp(Math.round(hit.x),left+1,right-2);
      for(let j=1;j<=shape&&y-j>=7;j++){
        rect(paint,x,y-j,1,1,j===shape?"#b6d9bf":"#8fbab0");
        if(j<shape/2)rect(paint,x-2,y-j,3,1,"#78a8a0");
      }
    }
  }
}
