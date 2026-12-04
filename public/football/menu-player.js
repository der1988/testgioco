// Hero art cropped from the football engine's player and ball atlas, with a warm-stadium kit
// palette. The same 1px details in the game stay sharp at 8x on this stage.
const TILE_W = 32, TILE_H = 40, SCALE = 8;
const BALL = 22;
const FOOT_L = 2, FOOT_R = 3, KNEE_L = 8, KNEE_R = 9, HEADER = 19;
// (Time to next touch, contact x/y relative to the hip/ground, loft, curl).
// Connect contacts, rather than replaying unrelated sprite and ball animations.
const routine = [
  { pose: FOOT_L, d: .74, x: -62, y: -56, loft: 69, curl: -13 },
  { pose: FOOT_R, d: .63, x: 62, y: -56, loft: 59, curl: 9 },
  { pose: KNEE_L, d: .66, x: -27, y: -62, loft: 53, curl: -20 },
  { pose: KNEE_R, d: .71, x: 27, y: -62, loft: 54, curl: 15 },
  { pose: FOOT_R, d: .83, x: 62, y: -56, loft: 87, curl: 35 },
  { pose: HEADER, d: .76, x: -4, y: -214, loft: 74, curl: -91 },
  { pose: FOOT_L, d: .57, x: -62, y: -56, loft: 37, curl: -16 },
  { pose: 6, d: .70, x: 49, y: -36, loft: 65, curl: 26 },
  { pose: FOOT_R, d: .68, x: 62, y: -56, loft: 57, curl: 11 },
  { pose: 7, d: .58, x: -49, y: -36, loft: 48, curl: -23 },
];
const cycle = routine.reduce((n, hit) => n + hit.d, 0);
const snap = (n, grid = 2) => Math.round(n / grid) * grid;

function anticipation(next, untilHit) {
  switch(next.pose){
    case HEADER: return untilHit < .035 ? 18 : untilHit < .065 ? 17 : 16;
    case FOOT_L: return 4;
    case FOOT_R: return 5;
    case KNEE_L: return 10;
    case KNEE_R: return 11;
    case 6: return 14;
    case 7: return 13;
    default: return 0;
  }
}
function recovery(pose, sinceHit) {
  if (pose === HEADER) return sinceHit < .105 ? 20 : sinceHit < .145 ? 19 : sinceHit < .185 ? 18 : 17;
  if (pose === 6) return 15;
  if (pose === 7) return 12;
  if (pose === FOOT_L) return 10;
  if (pose === FOOT_R) return 11;
  return 0;
}
export function keepyUppy(time) {
  let phase = ((time % cycle) + cycle) % cycle;
  let index = 0;
  while (phase >= routine[index].d && index < routine.length - 1) phase -= routine[index++].d;
  const from = routine[index], to = routine[(index + 1) % routine.length];
  const arrival = from.d - phase;
  const k = phase / from.d, arc = k * (1 - k);
  const x = from.x + k * (to.x - from.x) + 4 * arc * from.curl;
  const y = from.y + k * (to.y - from.y) - 4 * arc * from.loft;
  let pose = Math.abs(x) > 40 || Math.sin(k * 8) > .3 ? 0 : 1;
  if (arrival < (to.pose === HEADER ? .22 : .115)) pose = anticipation(to,arrival);
  if (phase < (from.pose === HEADER ? .19 : .17)) pose = recovery(from.pose,phase);
  if (phase < .068 || arrival < .012) pose = phase < .068 ? from.pose : to.pose;
  // A low foot lift rotates the ball faster than a soft header or thigh touch.
  const roll = Math.floor(k * (from.pose === HEADER ? 5 : 8) + index) % 4;
  return {x,y,pose,roll};
}

function drawShadow(ctx, x, y, rx, ry, opacity) {
  ctx.fillStyle = `rgba(34, 19, 20, ${opacity})`;
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);ctx.fill();
}

export function mountMenuPlayer(canvas) {
  const ctx=canvas.getContext("2d");
  if(!ctx)return ()=>{};
  const atlas=new Image();
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  const visibilityRoot=canvas.closest("#drill-list") ?? canvas;
  let id=0, onscreen=true, disposed=false, start=0;
  const draw = now => {
    const {width:w,height:h}=canvas;
    // Keep the entire animation in the canvas, including the high falling header.
    const {x,y,pose,roll}=keepyUppy(motion.matches ? .27 : ((now-start)/1000)+.33);
    ctx.clearRect(0,0,w,h);
    ctx.save();ctx.scale(w/320,h/310);ctx.imageSmoothingEnabled=false;
    const ground=278, centre=171, drift=snap(Math.max(-14,Math.min(14,x*.15)));
    const ox=centre+drift, bx=ox+snap(x), by=ground+snap(y);
    drawShadow(ctx,centre+10,ground+3,46,8,.13);
    drawShadow(ctx,ox+6,ground+1,36,7,.25);
    drawShadow(ctx,bx+13,ground-1,12+y*.022,3,Math.max(.09,.25+y*.00062));
    ctx.drawImage(atlas,pose%8*TILE_W,Math.floor(pose/8)*TILE_H,TILE_W,TILE_H,
      ox-SCALE*15,ground-SCALE*35,TILE_W*SCALE,TILE_H*SCALE);
    const ball=BALL+roll, size=30;
    ctx.drawImage(atlas,ball%8*TILE_W,Math.floor(ball/8)*TILE_H,5,5,
      bx-size/2,by-size/2,size,size);
    ctx.restore();
  };
  const visible=()=>!disposed&&onscreen&&!document.hidden&&Boolean(canvas.getClientRects().length);
  function frame(now){
    id=0;
    if(!visible())return;
    if(!start)start=now;
    draw(now);
    if(!motion.matches)id=requestAnimationFrame(frame);
  }
  function sync(){
    if(id)cancelAnimationFrame(id);
    id=0;
    if(atlas.naturalWidth&&visible()){start=0;id=requestAnimationFrame(frame);}
  }
  const transitions=new MutationObserver(sync);
  transitions.observe(visibilityRoot,{attributes:true,attributeFilter:["hidden"]});
  const intersection=new IntersectionObserver(([entry])=>{
    if(onscreen!==entry.isIntersecting){onscreen=entry.isIntersecting;sync();}
  });
  intersection.observe(canvas);
  document.addEventListener("visibilitychange",sync);
  motion.addEventListener("change",sync);
  atlas.addEventListener("load",sync,{once:true});
  atlas.src=new URL("./menu-player.png",import.meta.url).href;
  return ()=>{
    disposed=true;
    if(id)cancelAnimationFrame(id);
    intersection.disconnect();transitions.disconnect();
    document.removeEventListener("visibilitychange",sync);
    motion.removeEventListener("change",sync);
  };
}
