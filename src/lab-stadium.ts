/** A small active landmark in the clearing between the habitat zones. */
export const footballStadium = { x: 315, y: 165, width: 54, height: 36, url: "./football-lab.html" } as const;

type Point = readonly [number, number];
type Ctx = CanvasRenderingContext2D;

function pixel(g:Ctx, color:string, x:number,y:number,w=1,h=1) {
  g.fillStyle=color;
  g.fillRect(x,y,w,h);
}

function line(g:Ctx,color:string,a:Point,b:Point) {
  const count=Math.max(1,Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));
  for(let i=0;i<=count;i++) pixel(g,color,Math.round(a[0]+(b[0]-a[0])*i/count),Math.round(a[1]+(b[1]-a[1])*i/count));
}

function plate(g:Ctx,color:string,x:number,y:number,w:number,h:number,corner:number) {
  for(let dy=0;dy<h;dy++){
    const cut=Math.max(0,corner-dy,corner-(h-1-dy));
    pixel(g,color,x+cut,y+dy,w-cut*2);
  }
}

/** Draw the stadium in its exact click box, not into the map or any of the 45 game icons. */
export function drawLabStadium(canvas:HTMLCanvasElement) {
  const g=canvas.getContext("2d");
  if(!g) return;
  canvas.width=footballStadium.width;
  canvas.height=footballStadium.height;
  g.imageSmoothingEnabled=false;
  g.clearRect(0,0,canvas.width,canvas.height);
  plate(g,"#274037",3,11,48,22,6);
  plate(g,"#393447",1,7,51,24,7);
  plate(g,"#69556b",3,7,48,20,6);
  plate(g,"#d4aa79",4,6,46,19,6);
  plate(g,"#927264",6,7,42,16,5);
  plate(g,"#354743",8,8,38,14,4);
  // Four spectator rows around a familiar two-tone pitch.
  plate(g,"#6b8e63",11,10,32,12,2);
  for(let x=14;x<42;x+=5) pixel(g,"#628157",x,11,2,10);
  pixel(g,"#bdc9a0",14,11,26);pixel(g,"#bdc9a0",14,20,26);
  pixel(g,"#bdc9a0",14,11,1,10);pixel(g,"#bdc9a0",39,11,1,10);
  pixel(g,"#bdc9a0",26,12,1,8);
  pixel(g,"#c9d6a5",24,14,5,1);pixel(g,"#c9d6a5",24,17,5,1);
  pixel(g,"#c9d6a5",23,15,1,2);pixel(g,"#c9d6a5",29,15,1,2);
  pixel(g,"#f0e2ac",12,14,2,4);pixel(g,"#f0e2ac",40,14,2,4);
  for(let x=10;x<46;x+=3) {
    pixel(g,x%2?"#dfba8c":"#a87872",x,7,2);
    pixel(g,x%2?"#c8927b":"#ddb487",x,24,1);
    if(x>12&&x<43)pixel(g,"#4f4752",x,26,2,3);
  }
  pixel(g,"#302b40",20,26,14,4);pixel(g,"#b58e79",21,26,12);
  for(let i=0;i<4;i++) pixel(g,"#7f6a64",23+i*2,30,1);
  line(g,"#353845",[7,18],[7,4]);line(g,"#353845",[46,18],[46,3]);
  pixel(g,"#ddc9a0",4,3,7,2);pixel(g,"#ddc9a0",43,2,7,2);
  pixel(g,"#fcf2ba",5,3,4);pixel(g,"#fcf2ba",44,2,4);
}

type TriggerState = {left:boolean;right:boolean};
/** Track each trigger outside the catalogue too, so a held play input can never navigate on return. */
export function footballTriggerEdge(previous:TriggerState|undefined,left:number,right:number,inCatalog:boolean) {
  const pressed=(value:number,wasPressed:boolean)=>Number.isFinite(value)&&value>=(wasPressed ? .26 : .48);
  const state={left:pressed(left,previous?.left??false),right:pressed(right,previous?.right??false)};
  return {state,open:!!previous&&inCatalog&&((state.left&&!previous.left)||(state.right&&!previous.right))};
}

export function stadiumMapTarget(cursor:{x:number;y:number}) {
  const x=(cursor.x-footballStadium.x)/(footballStadium.width*.43);
  const y=(cursor.y-footballStadium.y)/(footballStadium.height*.38);
  return x*x+y*y<=1;
}
