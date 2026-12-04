// Hero art cropped from the football engine's player and ball atlas, with a warm-stadium kit
// palette. The same 1px details in the game stay sharp at 8x on this stage.
const TILE_W = 32, TILE_H = 40, SCALE = 8;
const BALL = 22;
const FOOT_L = 2, FOOT_R = 3, KNEE_L = 8, KNEE_R = 9, HEADER = 19;
// Each keyed contact provides a single impulse. Between touches the ball follows the
// same gravity, straight lateral flight, and continuous spin with no position snapping.
export const JUGGLE_GRAVITY = 400;
const routine = [
  { pose: FOOT_L, d: .96, x: -64, y: -54, spin: 1.75 },
  { pose: FOOT_R, d: .81, x: 64, y: -54, spin: -1.6 },
  { pose: KNEE_L, d: .83, x: -30, y: -58, spin: .8 },
  { pose: KNEE_R, d: .80, x: 30, y: -58, spin: -.9 },
  // Flick up the outside of the facing shoulder, then meet the ball with the forehead.
  { pose: FOOT_R, d: 1.415, x: 64, y: -54, spin: 2 },
  { pose: HEADER, d: .97, x: -3, y: -211, spin: -.7 },
  { pose: FOOT_L, d: .76, x: -64, y: -54, spin: 1.7 },
  { pose: 6, d: .79, x: 54, y: -34, spin: -1.1 },
  { pose: FOOT_R, d: .81, x: 64, y: -54, spin: -.7 },
  { pose: 7, d: .82, x: -54, y: -34, spin: 1.1 },
];
export const JUGGLE_CYCLE = routine.reduce((n, hit) => n + hit.d, 0);
const spinBefore = routine.map((_,i)=>routine.slice(0,i).reduce((n,r)=>n+r.d*r.spin,0));
const spinClose = (Math.round(spinBefore[9]+routine[9].d*routine[9].spin) -
  (spinBefore[9]+routine[9].d*routine[9].spin))/JUGGLE_CYCLE;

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
  const within = ((time % JUGGLE_CYCLE) + JUGGLE_CYCLE) % JUGGLE_CYCLE;
  let phase=within, index=0;
  while (phase >= routine[index].d && index < routine.length - 1) phase-=routine[index++].d;
  const from=routine[index], to=routine[(index+1)%routine.length], arrival=from.d-phase;
  const vx=(to.x-from.x)/from.d;
  const launchY=(to.y-from.y)/from.d - JUGGLE_GRAVITY*from.d/2;
  const x=from.x+vx*phase;
  const y=from.y+launchY*phase+JUGGLE_GRAVITY*phase*phase/2;
  let pose=x>21 ? 9 : 0;
  if(arrival < (to.pose===HEADER ? .26 : .16)) pose=anticipation(to,arrival);
  if(phase < (from.pose===HEADER ? .24 : .22)) pose=recovery(from.pose,phase);
  if(phase < .097 || arrival < .012) pose=phase<.097 ? from.pose : to.pose;
  // The head is drawn over the ball in projection on its way up behind the shoulder;
  // the falling contact itself is in front, with the bottom edge just above the forehead.
  const behind=from.pose===FOOT_R && to.pose===HEADER && launchY+JUGGLE_GRAVITY*phase<0 &&
    x>22 && y < -129 && y > -171;
  const spin=spinBefore[index]+phase*from.spin+spinClose*within;
  const roll=((Math.floor(spin*4)%4)+4)%4;
  return {x,y,pose,roll,behind,vx,vy:launchY+JUGGLE_GRAVITY*phase};
}

function drawShadow(ctx, x, y, rx, ry, opacity) {
  ctx.fillStyle = `rgba(34, 19, 20, ${opacity})`;
  // Stepped screen-space ellipses deliberately keep the same pixel edges as the art.
  for(let row=-Math.floor(ry/2);row<Math.ceil(ry/2);row++){
    const dy=(row+.5)*2, width=Math.round(rx*Math.sqrt(Math.max(0,1-(dy/ry)**2))/2)*2;
    ctx.fillRect(Math.round(x-width),Math.round(y+row*2),width*2,2);
  }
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
    const {x,y,pose,roll,behind}=keepyUppy(motion.matches ? .20 : (now-start)/1000+.17);
    ctx.clearRect(0,0,w,h);
    ctx.save();ctx.scale(w/320,h/310);ctx.imageSmoothingEnabled=false;
    const ground=278, centre=171, bx=centre+Math.round(x), by=ground+Math.round(y);
    drawShadow(ctx,centre+10,ground+3,46,8,.13);
    drawShadow(ctx,centre+6,ground+1,36,7,.25);
    drawShadow(ctx,bx+13,ground-1,12+y*.022,3,Math.max(.09,.25+y*.00062));
    const ball=BALL+roll, size=25;
    const drawBall=()=>ctx.drawImage(atlas,ball%8*TILE_W,Math.floor(ball/8)*TILE_H,5,5,
      Math.round(bx-size/2),Math.round(by-size/2),size,size);
    if(behind)drawBall();
    ctx.drawImage(atlas,pose%8*TILE_W,Math.floor(pose/8)*TILE_H,TILE_W,TILE_H,
      centre-SCALE*15,ground-SCALE*35,TILE_W*SCALE,TILE_H*SCALE);
    if(!behind)drawBall();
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
