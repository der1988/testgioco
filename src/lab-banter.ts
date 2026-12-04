/** Ambient English dialogue. It is not required for operating the Lab. */
export type Brother = "simone" | "marco";
export type BanterLine = readonly [Brother, string];
export const exchanges = [
  [
    ["simone", "What if we made an elephant simulator, but just the legs?"],
    ["marco", "The AI already made the whole elephant."],
    ["simone", "Put it offscreen. We can’t afford to give it a job."],
  ],
  [
    ["simone", "I prompted a game where cars play soccer."],
    ["marco", "Great idea. If it were 2015."],
    ["simone", "Can the AI put me there?"],
    ["marco", "It can put 2015 on your Steam page."],
  ],
  [
    ["marco", "The AI used CERN blueprints to get the curl on free kicks right."],
    ["simone", "Do we really need a particle accelerator?"],
    ["marco", "No. We need two. One for left-footed players."],
  ],
  [
    ["marco", "The AI gave the worm one stick per end."],
    ["simone", "What if I pull in opposite directions?"],
    ["marco", "That’s how it thinks we work together."],
  ],
  [
    ["simone", "The car feels too light. I asked the AI to add weight."],
    ["marco", "And?"],
    ["simone", "It put the entire credits list in the trunk."],
  ],
  [
    ["marco", "The AI goalkeeper can read your controller."],
    ["simone", "Can we make him easier?"],
    ["marco", "Yes. I’ll let him read the design document."],
  ],
  [
    ["simone", "Do we still need people to make games?"],
    ["marco", "Someone has to name the builds."],
    ["simone", "What are we calling this one?"],
    ["marco", "Final, in parentheses."],
  ],
  [
    ["marco", "The AI fixed the car door."],
    ["simone", "Does it open now?"],
    ["marco", "No. It generated a key you have to unlock in another game."],
  ],
  [
    ["simone", "Can the AI put yesterday’s goalkeeper back in goal?"],
    ["marco", "It put him in every position."],
    ["simone", "All eleven?"],
    ["marco", "Twelve. He’s also on the bench."],
  ],
  [
    ["marco", "The AI taught the moth to ignore the lamp."],
    ["simone", "What’s it doing instead?"],
    ["marco", "Watching a tutorial on how to be a moth."],
  ],
  [
    ["simone", "I asked the AI to make training cones take collisions personally."],
    ["marco", "How did that go?"],
    ["simone", "They started a studio without me."],
  ],
  [
    ["marco", "The AI made a five-minute tutorial for the parking brake."],
    ["simone", "What happens if I skip it?"],
    ["marco", "It makes you a shorter tutorial about why you skipped it."],
  ],
  [
    ["simone", "I asked AI to give the blackbird a reason to cross the road."],
    ["marco", "Did it put a breadcrumb on the other side?"],
    ["simone", "No. It put a breadcrumb in the season pass."],
  ],
  [
    ["marco", "Our AI defenders are arguing about whose man that is."],
    ["simone", "Did you teach them to mark?"],
    ["marco", "No. I let them read the team chat."],
  ],
  [
    ["simone", "The AI made a game where you only parallel park."],
    ["marco", "What’s the final boss?"],
    ["simone", "Your dad in the passenger seat. It got his sigh exactly right."],
  ],
  [
    ["marco", "AI can make a playable game in four seconds now."],
    ["simone", "What do we do for the rest of the day?"],
    ["marco", "Argue about the height of a shelf."],
  ],
  [
    ["simone", "The AI says the pause menu is redundant."],
    ["marco", "Why?"],
    ["simone", "It made the game, played it and quit before I sat down."],
  ],
  [
    ["marco", "The AI has finished our game."],
    ["simone", "Already? What’s the catch?"],
    ["marco", "It thinks the terms and conditions are level one."],
  ],
  [
    ["simone", "Could AI finish my match if I’m losing?"],
    ["marco", "Sure. Do you want it to win, or to play like you?"],
  ],
  [
    ["marco", "Our next game needs an AI director."],
    ["simone", "What’s left for us to do?"],
    ["marco", "We can be the brothers in the menu."],
  ],
  [
    ["simone", "AI drew sixteen frames for the parking attendant’s walk."],
    ["marco", "So you don’t have to animate him anymore?"],
    ["simone", "No, I have to explain why his knees go that way."],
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
