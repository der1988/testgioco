import { clamp, type Controls, type Game, type Point, type Services } from "../kit";
import type { Pixels } from "../pixels";

export type ToyInput = Pick<Controls,"x"|"y"|"rx"|"ry"|"leftTrigger"|"rightTrigger">;
export const idle: ToyInput = {x:0,y:0};
export const quiet:Services={effect(){},sound(){}};
export const smooth=(from:number,to:number,rate:number,dt:number)=>to+(from-to)*Math.exp(-rate*dt);
export const unit=(n=0)=>clamp(n,-1,1);
export const pedal=(n=0)=>clamp(n,0,1);
export const noise=(n:number)=>{const a=Math.sin(n*95.491+3.1)*70913.3;return a-Math.floor(a);};
export const sandbox = (step:Game["step"],draw:Game["draw"]):Game => ({
  step,draw,sandbox:true,hud:()=>"",score:()=>0,outcome:()=>undefined,
});
export function subdivide(dt:number, work:(h:number)=>void){
  if(!(dt>0)||!Number.isFinite(dt))return;
  const span=Math.min(.1,dt),n=Math.ceil(span*120);
  for(let i=0;i<n;i++)work(span/n);
}
export function shape(d:Pixels,color:string,points:Point[]){
  const min=Math.floor(Math.min(...points.map(p=>p.y))),max=Math.ceil(Math.max(...points.map(p=>p.y)));
  for(let y=min;y<=max;y++){
    const hits:number[]=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      if((a.y<=y&&b.y>y)||(b.y<=y&&a.y>y))hits.push(a.x+(y-a.y)/(b.y-a.y)*(b.x-a.x));
    }
    hits.sort((a,b)=>a-b);
    for(let i=1;i<hits.length;i+=2)d.rect(hits[i-1],y,Math.max(1,hits[i]-hits[i-1]),1,color);
  }
}
export function oval(d:Pixels,x:number,y:number,rx:number,ry:number,color:string){
  const n=Math.max(1,Math.round(ry));
  for(let i=-n;i<=n;i++){
    const w=rx*Math.sqrt(Math.max(0,1-(i/(n+.5))**2));
    d.rect(x-w,y+i,2*w,1,color);
  }
}
