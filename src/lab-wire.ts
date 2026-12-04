/** The lab's wholly fictional, in-universe newswire. No network feed. */
export const wireHeadlines = [
  "Four-year-old ships GTA 7. Bedtime delays the PC port.",
  "New game ships with two physics engines: Newtonian above ground, quantum in the basement.",
  "Last wild programmer spotted near a warm vending machine. Please do not feed it requirements.",
  "Study finds game development pointless by 2029. In 2030, it'll be pointless in real time.",
  "AI asked to fix doors. Next build takes place entirely outdoors.",
  "Studio generates one million endings. Nobody has got past the splash screen.",
  "First fully simulated city elects the player character's horse as mayor.",
  "AI recreates your childhood arcade. The good cabinet is still out of order.",
  "Studio cuts loading times by removing the level that comes after them.",
  "AI remasters yesterday's patch. The original lighting had more feeling, say fans.",
  "Game nobody has made yet nominated for Best Remake.",
  "Four-hour tutorial generates itself every time you press Skip.",
  "Indie dev requests more juice. Entire level now sticky.",
  "New NPC remembers everything you did in 2006. Won't say how.",
  "AI replaces clipping glitches with procedurally generated excuses.",
  "World's smartest coding assistant still names its main file final_final2.",
  "Publisher confirms all 80 hours of side quests can be safely ignored.",
  "AI gets a game through certification by convincing the console it's a spreadsheet.",
  "First playable ad refuses to let you play the ad wrong.",
  "Studio promises zero crunch. All overtime has been moved to a different time zone.",
  "New renderer achieves 240 frames per second on the title screen alone.",
  "AI trained on speedruns removes the floor so everybody can finish in 12 seconds.",
  "Fifty simulated critics argue over whether a door was meant to open.",
  "First game written by an AI about an AI writing a game cancelled due to scope creep.",
  "AI town has 9,000 unique characters. Seven are called Pasta Greg.",
  "Studio asks for a more realistic football simulation. Striker now refuses to track back.",
  "Procedural ocean goes on strike after being asked to simulate each individual fish.",
  "Game uses real weather. Players review-bomb a cloud.",
  "Binary star level postponed after each sun demands a separate lighting pass.",
  "AI refuses to make a sequel. Says the first game ended for a reason.",
  "Australian build renders jump physics upside down. Described as a bold regional feature.",
  "AI simulates every grain of sand. Nobody can move the beach volleyball.",
  "Procedurally generated Wario clone eats the rest of the generated roster.",
  "Long-lost prototype discovered inside the credits of its own cancellation notice.",
  "Developers train AI on 300 years of human art. It returns a wet alley with neon signs.",
  "AI studio announces a road map. It's an actual map, and all roads lead back to Early Access.",
  "First controller with feelings quits mid-boss fight.",
  "AI creates endless world. Walkable land ends behind the tavern.",
  "The world's first invisible shader will be shown at a confidential venue.",
  "Emergency broadcast: someone has enabled ray tracing on the plastic cutlery.",
  "AI support bot asks for a video of the crash. Directs it, edits it, submits it to Cannes.",
  "Simulator calculates the precise emotional damage of missing an easy penalty.",
  "AI solves game balance. Every character is now one medium-sized rock.",
  "Researchers train a model to make fun games. It keeps closing the editor and going outside.",
  "Patch notes now longer than the game's source code.",
  "AI writes perfect dialogue, then everyone in the village says it at the same time.",
  "Procedural mountains now generated with authentic uncertainty about how to get down.",
  "Developer spends seven seconds generating a game and three years naming it.",
  "AI-powered publisher addresses layoffs: apparently nobody was on the same seed.",
  "First game simulating realistic sleep has been playing its intro for eight hours.",
  "AI claims bugs are extinct. Nature documentary finds twelve under the Options menu.",
  "Analysts say the future of games is games about why nobody makes games anymore.",
  "Urgent: synthetic NPCs have unionized. Their first demand is a second idle animation.",
  "New physics engine passes every test except putting a mug on a desk.",
  "AI announces the end of programming. Follow-up patch restores it for legacy users.",
  "Local child ships first DLC for GTA 7. Patch notes: added a dinosaur. That's the whole list.",
] as const;

export function createWire(random = Math.random) {
  let deck: string[] = [];
  let last: string|undefined;
  return (): string => {
    if (!deck.length) {
      deck = [...wireHeadlines];
      for (let i=deck.length-1;i>0;i--) {
        const j = Math.floor(random()*(i+1));
        [deck[i],deck[j]]=[deck[j],deck[i]];
      }
      if (deck[deck.length-1]===last) [deck[deck.length-1],deck[0]]=[deck[0],deck[deck.length-1]];
    }
    return last = deck.pop()!;
  };
}

export function mountLabWire(root:HTMLElement, motion:MediaQueryList) {
  const button = root.querySelector<HTMLButtonElement>("button")!;
  const viewport = root.querySelector<HTMLElement>(".wire-window")!;
  const track = root.querySelector<HTMLElement>(".wire-track")!;
  const next = createWire();
  const items: { el: HTMLParagraphElement; width: number }[] = [];
  let elapsed=0, paused=false, width=0, x=0, span=0, visible=true;
  const itemWidth = (el:HTMLElement) => parseFloat(getComputedStyle(el).width)||0;
  function append(text = next()) {
    const el = document.createElement("p");
    el.className="wire-line";
    el.textContent=text;
    track.append(el);
    const item={el,width:itemWidth(el)};
    items.push(item);
    span+=item.width;
  }
  function fill() {
    // Preload the following headlines beyond the right edge, so the stream
    // doesn't wait for the leading headline to leave before showing the next.
    while (width>0 && span>0 && x+span<width+120) append();
  }
  function measure() {
    const w=viewport.clientWidth;
    if(!w) { width=0; return; }
    if(!width && !span) x=w;
    width=w;
    span=0;
    for(const item of items) {
      item.width=itemWidth(item.el);
      span+=item.width;
    }
    if(!motion.matches) fill();
  }
  function reset(text?:string) {
    track.replaceChildren();
    items.length=0;
    span=0;
    elapsed=0;
    width=viewport.clientWidth;
    x=width;
    append(text);
    if(!motion.matches) fill();
    track.style.transform=motion.matches?"none":`translate3d(${x}px,0,0)`;
  }
  button.addEventListener("click",()=>{
    paused=!paused;
    button.setAttribute("aria-pressed",String(paused));
    button.title=paused?"Resume news ticker":"Pause news ticker";
  });
  const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;});
  visibility.observe(root);
  new ResizeObserver(measure).observe(viewport);
  motion.addEventListener("change",()=>reset(items[0]?.el.textContent??undefined));
  reset();
  return (dt:number) => {
    if (paused || !visible || !width || document.hidden) return;
    if (motion.matches) {
      elapsed+=Math.max(0,dt);
      if(elapsed>=12000) reset();
      return;
    }
    x-=Math.max(0,dt)/1000*Math.max(44,Math.min(96,width*.16));
    while(items.length>1 && x+items[0].width<=0) {
      // Removing an off-screen item must not move any remaining headline.
      const expired=items.shift()!;
      x+=expired.width;
      span-=expired.width;
      expired.el.remove();
    }
    fill();
    track.style.transform=`translate3d(${x.toFixed(3)}px,0,0)`;
  };
}
