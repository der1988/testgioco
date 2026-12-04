export const labCover={name:"Cover",url:"./cover.html"};

export function drawLabCover(canvas:HTMLCanvasElement) {
  canvas.width=72;canvas.height=48;
  const c=canvas.getContext("2d");
  if(!c)return;
  const r=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h);
  };
  r(0,0,72,48,"#24313e");
  for(let y=2;y<48;y+=5)r(0,y,72,1,"#303d48");
  r(13,40,47,5,"#182631");r(9,43,52,2,"#182631");
  r(18,9,38,34,"#18232e");
  r(21,5,32,8,"#a76756");r(23,4,28,2,"#e4ad75");
  r(21,13,34,19,"#805253");r(22,31,34,9,"#a36b59");
  r(20,40,37,2,"#d39463");r(25,41,5,4,"#192532");r(48,41,5,4,"#192532");
  r(26,14,24,16,"#232b42");r(27,15,22,14,"#4f888e");
  r(27,27,22,1,"#7ab69f");r(28,16,19,1,"#7ab69f");
  for(const [x,y] of [[31,18],[41,19],[45,24],[35,26]])r(x,y,1,1,"#f5dab1");
  r(36,20,4,3,"#f2c487");r(37,18,2,5,"#fff0c1");r(34,22,8,2,"#e7b075");r(37,24,2,2,"#f58e76");
  r(25,32,27,2,"#c18a68");r(29,30,2,6,"#343746");r(28,29,4,3,"#cc7773");
  r(39,34,3,2,"#a8c8a9");r(44,34,3,2,"#f0c083");
  r(27,7,22,3,"#f0bc7f");r(29,8,3,1,"#a56751");r(36,8,3,1,"#a56751");r(43,8,3,1,"#a56751");
}
