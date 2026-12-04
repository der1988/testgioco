/** Ambient English dialogue. It is not required for operating the Lab. */
export type Brother = "simone" | "marco";
export type BanterLine = readonly [Brother, string];
export const exchanges = [
  [
    ["simone", "What if we made an elephant simulator, but just the legs?"],
    ["marco", "I can make each foot take the weight when it hits the ground. What about the rest of the elephant?"],
    ["simone", "Offscreen. We can’t afford it."],
  ],
  [
    ["simone", "I have a brilliant idea."],
    ["marco", "Go on."],
    ["simone", "Soccer. But instead of players, we use cars."],
    ["marco", "Great idea. If it were 2015."],
  ],
  [
    ["marco", "I stole some blueprints from CERN to get the curl on free kicks right."],
    ["simone", "Do we really need a particle accelerator for that?"],
    ["marco", "I don’t know. It’s the only way I know how to do it."],
  ],
  [
    ["marco", "I gave the worm one stick per end."],
    ["simone", "What if I pull them in opposite directions?"],
    ["marco", "Finally, a co-op game where you fight yourself."],
  ],
  [
    ["simone", "Can you make the car feel heavier?"],
    ["marco", "I doubled its mass."],
    ["simone", "It still feels cheap."],
    ["marco", "I can double the price."],
  ],
  [
    ["marco", "The goalkeeper was too good. He could read the controller."],
    ["simone", "So what did you change?"],
    ["marco", "Now he reads the wrong controller."],
  ],
  [
    ["simone", "What if the right stick controls the wind?"],
    ["marco", "And the left stick?"],
    ["simone", "The hat."],
    ["marco", "Finally, a game where I can lose to my own hat."],
  ],
  [
    ["marco", "I fixed the car door."],
    ["simone", "Oh, good. It opens now?"],
    ["marco", "No, but it shuts beautifully."],
  ],
  [
    ["simone", "Could we put yesterday’s goalkeeper in goal?"],
    ["marco", "The older build?"],
    ["simone", "No, the same guy. Just before he knew what offside was."],
  ],
  [
    ["marco", "Your moth has found the lamp."],
    ["simone", "Is it going round it?"],
    ["marco", "No. It’s just sitting there. I think we made a moth."],
  ],
  [
    ["simone", "Can the training cones react if you hit them?"],
    ["marco", "I gave them rigid-body physics."],
    ["simone", "I meant take it personally."],
  ],
  [
    ["marco", "I made a five-minute tutorial for the parking brake."],
    ["simone", "What happens if I skip it?"],
    ["marco", "You can skip it. The car can’t."],
  ],
  [
    ["simone", "The blackbird needs a good reason to cross the road."],
    ["marco", "I can put a breadcrumb on the other side."],
    ["simone", "Great. Delete the cutscene."],
  ],
  [
    ["marco", "The defenders keep arguing about whose man that is."],
    ["simone", "Is that a bug?"],
    ["marco", "No, that’s the first thing they’ve done as a team."],
  ],
  [
    ["simone", "Can we make a driving game where you only parallel park?"],
    ["marco", "Where’s the difficulty curve?"],
    ["simone", "Your dad’s in the passenger seat."],
  ],
  [
    ["marco", "The clay has twenty thousand polygons."],
    ["simone", "Does it look like a bowl?"],
    ["marco", "It looks expensive to drop."],
  ],
  [
    ["simone", "What if the analog stick controls one eyebrow?"],
    ["marco", "What does the other stick do?"],
    ["simone", "Controls how much you regret raising it."],
  ],
  [
    ["marco", "The AI has finished our game."],
    ["simone", "Already? What’s the catch?"],
    ["marco", "It thinks the terms and conditions are level one."],
  ],
  [
    ["simone", "Can we keep the match going until I score?"],
    ["marco", "Sure. I’ll add seasons."],
  ],
  [
    ["marco", "The flock looks better when nobody touches the controller."],
    ["simone", "Can we put that in the tutorial?"],
    ["marco", "I thought we could put it on the controller."],
  ],
  [
    ["simone", "I drew sixteen frames for the parking attendant’s walk."],
    ["marco", "You gave him sixteen frames to walk?"],
    ["simone", "No, eighteen. Two are for judging your parking."],
  ],
  [
    ["marco", "The AI added seven bosses to the pottery game."],
    ["simone", "Are we fighting the pots?"],
    ["marco", "No. They’re fighting over the kiln temperature."],
  ],
] as const satisfies readonly (readonly BanterLine[])[];

type Cue = { start:number; end:number; line:BanterLine; exchange:number };
const introMs=1700, gapMs=160;
const holdMs=(text:string)=>Math.min(5300,Math.max(1350,780+text.length*48));
const scripts=exchanges.map((lines,exchange)=>{
  let t=0;
  const cues:Cue[]=lines.map(line=>{
    const cue={start:t,end:t+holdMs(line[1]),line,exchange};
    t=cue.end+gapMs;
    return cue;
  });
  const duration=Math.min(15000,Math.max(10800 + (exchange%4)*820,t+1000));
  return {cues,duration};
});
export const banterCycleMs=scripts.reduce((ms,{duration})=>ms+duration,0);

/** Shuffle whole exchanges, preserving line order and reading time. */
export function createBanter(random:()=>number=Math.random, previousOpening?:number){
  let order:number[]=[];
  let cues:Cue[]=[];
  let cycle=-1;
  let previous=previousOpening;
  function shuffle(){
    const next=scripts.map((_,i)=>i);
    for(let i=next.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [next[i],next[j]]=[next[j],next[i]];
    }
    // Never open with the same exchange as last time, or repeat the
    // preceding cycle's closing exchange across the seam.
    if(next[0]===previous||next[0]===order[0]){
      const alternatives=next.slice(1).map((id,i)=>({id,index:i+1}))
        .filter(({id})=>id!==previous&&id!==order[0]);
      const {index}=alternatives[Math.floor(random()*alternatives.length)];
      [next[0],next[index]]=[next[index],next[0]];
    }
    previous=next.at(-1);
    order=next;
    let offset=0;
    cues=[];
    for(const id of order){
      const script=scripts[id];
      for(const cue of script.cues){
        cues.push({...cue,start:cue.start+offset,end:cue.end+offset});
      }
      offset+=script.duration;
    }
  }
  return (elapsedMs:number)=>{
    if(!Number.isFinite(elapsedMs)||elapsedMs<introMs)return undefined;
    const time=elapsedMs-introMs;
    const index=Math.floor(time/banterCycleMs);
    if(index!==cycle){shuffle();cycle=index;}
    const within=time%banterCycleMs;
    return cues.find(cue=>within>=cue.start&&within<cue.end);
  };
}
