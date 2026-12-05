export const labWarGames={name:"War Games",url:"./war-games.html"} as const;
export function drawLabWarGames(canvas:HTMLCanvasElement){
  canvas.width=72;canvas.height=48;
  const c=canvas.getContext("2d");
  if(!c)return;
  const r=(x:number,y:number,w:number,h:number,col:string)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  r(0,0,72,48,"#293c30");r(5,4,62,40,"#506646");r(8,7,56,34,"#657a4e");
  for(let n=0;n<23;n++){const x=9+n*17%52,y=9+n*7%30;r(x,y,2,2,n%3?"#738550":"#405c3e");}
  r(36,7,11,34,"#41716b");r(42,8,2,31,"#648b78");r(31,21,21,7,"#947658");r(32,22,19,4,"#be9b69");
  for(const [x,y] of [[15,14],[25,10],[12,32],[50,29],[55,15],[57,33]]){
    r(x,y,2,7,"#544732");r(x-4,y-3,10,7,"#36583b");r(x-2,y-5,6,6,"#85a15e");
  }
  for(const [x,y] of [[24,25],[20,31],[29,34]]){
    r(x-1,y+4,7,2,"#2b4534");r(x,y,5,5,"#acb96f");r(x+1,y-2,3,2,"#e7d48e");
    r(x+4,y+1,3,1,"#303a31");r(x,y+5,1,1,"#303a31");r(x+3,y+5,1,1,"#303a31");
  }
  r(53,19,4,3,"#d1a26d");r(55,17,1,3,"#ecc782");
}
