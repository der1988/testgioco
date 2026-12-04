import { createFieldRadar } from "./match-field-radar.js";
import { createMatchPointer } from "./match-pointer.js";
import { clubs, roles, formations, clubPlayer } from "./match-rosters.js";
import { createMatchAudio } from "./match-audio.js?v=partita4";

const $=s=>document.querySelector(s);
const fill=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
const phaseText={1:"INGRESSO IN CAMPO",2:"CALCIO D’INIZIO",3:"GOL",4:"RIMESSA LATERALE",
  5:"CALCIO D’ANGOLO",6:"RINVIO DAL FONDO",7:"CALCIO DI PUNIZIONE",
  8:"CALCIO DI RIGORE",9:"INTERVALLO",10:"FINE PARTITA"};
const timeText=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const crest=club=>'<img alt="" src="./football/match/'+club.crest+'.svg">';
const audio=createMatchAudio();
const setup=$("#match-setup"), tv=$("#match-scoreboard"), end=$("#match-fulltime"), banner=$("#match-call");
const teams=$("#match-team-toggle"), pitch=$("#match-tactical"), scout=$("#match-scout"), roster=$("#match-roster");
const formation=$("#match-formation"), tactic=$("#match-tactic");
const radarCanvas=$("#match-pitch-radar"), liveStamina=$("#match-stamina"), meter=$("#match-stamina-meter");
const radar=createFieldRadar(radarCanvas), pointer=createMatchPointer($("#match-pointer"),$("#match-pointer-options"),setup);
const changeCall=$("#match-change-call");
const MAX_CHANGES=5;
let editing=false,saved=null,live=null,benchUsed=[],stamina=[],matchShapes,matchPlan,substitutions=0,previousSubs=0,noticeUntil=0;
const edits=()=>live?elevens[0].filter((v,i)=>v!==live[i]).length:0;
const available=()=>MAX_CHANGES-substitutions;
const staminaFor=(i)=>editing?(live[i]===elevens[0][i]?stamina[i]:100):null;
let elevens=clubs.map(c=>[...c.starters]), shapes=clubs.map(c=>c.formation), team=0, slot=10;
let controller=null, previous=-1, prevAudio=[0,0,0,0], still=false;
function svgRadar(p,color){
  const center=[98,83], radius=58;
  const vertices=(r,i)=>[center[0]+r*Math.sin(Math.PI*i/3),center[1]-r*Math.cos(Math.PI*i/3)];
  const poly=(r)=>Array.from({length:6},(_,i)=>vertices(r,i).join(",")).join(" ");
  const points=p.ratings.map((n,i)=>vertices(n*radius/99,i).join(",")).join(" ");
  return '<svg class="match-radar" viewBox="0 0 196 166" aria-label="Esagono delle caratteristiche" role="img">'+
    [radius,radius*.75,radius*.50,radius*.25].map(r=>'<polygon points="'+poly(r)+'" fill="none" stroke="#394a54"/>').join("")+
    Array.from({length:6},(_,i)=>{const [x,y]=vertices(radius,i),[X,Y]=vertices(radius+14,i);
      return '<path d="M98 83L'+x+' '+y+'" stroke="#394a54"/><text x="'+X+'" y="'+(Y+4)+'" text-anchor="middle" fill="#eedec2" font-size="12">'+p.ratings[i]+'</text>';
    }).join("")+'<polygon points="'+points+'" fill="'+color+'" fill-opacity=".29" stroke="'+color+'" stroke-width="2"/>'+
    p.ratings.map((n,i)=>{const [x,y]=vertices(n*radius/99,i);return '<circle cx="'+x+'" cy="'+y+'" r="2.5" fill="'+color+'"/>';}).join("")+'</svg>';
}
function pitchDraw(){
  pitch.style.setProperty("--team",clubs[team].color);
  const shape=shapes[team], lineup=formations[shape].lines;
  const down=editing?Boolean(controller._football_lab_match_get(21,team)):team===1;
  const tokens=[[.5,.9]];
  lineup.forEach((count,row)=>{
    for(let i=0;i<count;i++){
      let lane=(i+1)/(count+1);
      if(shape===2&&row===0)lane=.29+i*.21;
      if(shape===2&&row===1&&(i===0||i===4))lane=i===0?.09:.91;
      tokens.push([lane,.69-row*(lineup.length===4?.175:.24)]);
    }
  });
  const selected=document.activeElement?.dataset.slot;
  pitch.innerHTML='<i class="match-pitch-lines"></i><b class="match-attack-direction">ATTACCO '+(down?"↓":"↑")+'</b>'+tokens.map(([x0,y0],i)=>{
    const x=down?1-x0:x0, y=down?1-y0:y0;
    const p=clubs[team].roster[elevens[team][i]], surname=p.name.split(" ").slice(1).join(" ");
    const fitness=staminaFor(i), wait=editing&&live[i]!==elevens[0][i];
    const bar=fitness===null?"":'<em title="'+fitness+'%"><i style="width:'+fitness+'%"></i></em>';
    return '<button data-keeper="'+(i===0)+'" data-tired="'+(fitness!==null&&fitness<48)+'" data-pending="'+wait+'" aria-label="'+p.name+'" type="button" class="match-shirt" data-slot="'+i+'" style="left:'+x*100+'%;top:'+y*100+'%" aria-pressed="'+(i===slot)+'"><span>'+p.number+'</span><small>'+surname+'</small>'+bar+'</button>';
  }).join("");
  if(selected!==undefined)pitch.querySelector('[data-slot="'+selected+'"]')?.focus({preventScroll:true});
}
function scoutDraw(){
  const club=clubs[team], p=club.roster[elevens[team][slot]];
  scout.innerHTML='<div class="match-scout-name"><div><span class="kicker">'+p.role+' · SCOUTING</span><h3>'+p.name+'</h3></div><b style="color:'+club.color+'">'+p.number+'</b></div>'+
    svgRadar(p,club.color)+'<dl>'+roles.map((name,i)=>'<div><dt>'+name+'</dt><dd>'+p.ratings[i]+'</dd></div>').join("")+'</dl>';
  const selected=elevens[team][slot];
  const pending=editing&&live[slot]!==selected;
  fill($("#match-roster-label"),editing?"Sostituisci dalla panchina":"Cambia giocatore");
  if(editing){
    const incumbent=club.roster[live[slot]], energy=staminaFor(slot);
    const info=document.createElement("p"); info.className="match-ratings-note";
    info.textContent=pending?"In attesa: "+incumbent.name+" → "+p.name:"Stamina: "+energy+"%";
    scout.append(info);
    const takeExtra=pending||edits()<available();
    const options=club.roster.flatMap((p,i)=>{
      const active=i===live[slot], chosen=i===selected;
      const usedElsewhere=elevens[team].some((id,j)=>i===id&&j!==slot);
      const fits=(p.role==="POR")===(slot===0);
      if(!active&&!chosen&&(!takeExtra||!fits||benchUsed[i]||usedElsewhere))return [];
      return ['<option value="'+i+'"'+(chosen?' selected':'')+'>'+p.role+' · '+p.name+(active?' (in campo)':' (entra)')+'</option>'];
    });
    roster.innerHTML=options.join("");
    roster.disabled=options.length<2;
    fill($("#match-setup-hint"),edits()+" cambi in attesa · "+(available()-edits())+" disponibili. I cambi entrano alla prima interruzione.");
    return;
  }
  roster.disabled=false;
  roster.innerHTML=club.roster.map((p,i)=>{
    const onField=elevens[team].includes(i), fits=(p.role==="POR")===(slot===0);
    return fits?'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+p.role+' · '+p.name+(i!==selected?(onField?' (scambia)':' (panchina)'):'')+'</option>':"";
  }).join("");
}
function redraw(){
  Array.from(teams.children).forEach((el,i)=>el.setAttribute("aria-pressed",i===team));
  formation.value=String(shapes[team]);
  pitchDraw();scoutDraw();
}
teams.innerHTML=clubs.map((c,i)=>'<button type="button" class="match-club" data-team="'+i+'" aria-pressed="false">'+crest(c)+
  '<span><strong>'+c.label+'</strong><small>'+c.edition+' · '+c.coach+'</small></span></button>').join("");
formation.innerHTML=formations.map((f,i)=>'<option value="'+i+'">'+f.name+'</option>').join("");
teams.addEventListener("click",e=>{const b=e.target.closest("[data-team]");if(b){team=Number(b.dataset.team);redraw();}});
pitch.addEventListener("click",e=>{const b=e.target.closest("[data-slot]");if(!b)return;
  slot=Number(b.dataset.slot);redraw();
});
formation.addEventListener("change",()=>{shapes[team]=Number(formation.value);pitchDraw();});
roster.addEventListener("change",()=>{
  const xi=elevens[team], newcomer=Number(roster.value);
  if(editing){
    if(newcomer===live[slot]||(!benchUsed[newcomer]&&!xi.includes(newcomer)&&(xi[slot]!==live[slot]||edits()<available()))){
      xi[slot]=newcomer;redraw();
    }
    return;
  }
  const formerSlot=xi.indexOf(newcomer);
  if(formerSlot>=0)xi[formerSlot]=xi[slot];
  xi[slot]=newcomer;redraw();
});
function open(inGame=false){
  editing=inGame;
  if(inGame){
    const read=controller._football_lab_match_get;
    saved={elevens,shapes,team,slot,plan:tactic.value};
    live=Array.from({length:11},(_,i)=>clubs[0].roster.findIndex(p=>p.id===read(16,i)));
    const proposed=live.map((v,i)=>{
      const id=read(15,i);
      return id<0?v:clubs[0].roster.findIndex(p=>p.id===id);
    });
    stamina=Array.from({length:11},(_,i)=>read(14,i));
    benchUsed=clubs[0].roster.map(p=>Boolean(read(18,p.id)));
    substitutions=read(17,0);
    elevens=[proposed,[...elevens[1]]]; shapes=[...matchShapes]; tactic.value=matchPlan;
    team=0;
    const i=controller._football_lab_match_selected_slot();
    slot=i>=0&&i<11?i:10;
    document.body.dataset.matchEdit="";
    teams.children[1].hidden=true;
  }
  fill($("#match-setup-title"),inGame?"Formazione":"Spogliatoio");
  fill($("#match-setup-kicker"),inGame?"PARTITA IN PAUSA · MILAN":"SAN SIRO · DERBY DELLE EPOCHE");
  fill($("#match-back"),inGame?"← PAUSA":"← STADIO");
  fill($("#match-start"),inGame?"✓ CONFERMA":"▶ ENTRA IN CAMPO");
  if(!inGame)fill($("#match-setup-hint"),"Controlli il Milan. Scegli l’undici di entrambe le squadre. Due tempi da 3 minuti.");
  setup.hidden=false;redraw();
  if(inGame)pitch.querySelector('[data-slot="'+slot+'"]').focus({preventScroll:true});
  else teams.children[team].focus({preventScroll:true});
}
function close(apply=false){
  pointer.reset();setup.hidden=true;
  if(editing){
    if(apply){
      controller._football_lab_match_clear_queue();
      for(const [i,index] of elevens[0].entries()){
        if(live[i]===index)continue;
        const p=clubs[0].roster[index];
        controller._football_lab_match_queue(i,p.id,...p.ratings,...p.look);
      }
      matchShapes=[...shapes];matchPlan=tactic.value;
      controller._football_lab_match_config(...matchShapes,+matchPlan);
    }
    ({elevens,shapes,team,slot}=saved);tactic.value=saved.plan;saved=null;
    editing=false;live=null;teams.children[1].hidden=false;
    delete document.body.dataset.matchEdit;
  }
}
function options(){return [$("#match-back"),...teams.children,formation,tactic,...pitch.querySelectorAll("button"),roster,$("#match-start")].filter(el=>!el.hidden&&!el.disabled);}
function navigate(delta,change){
  pointer.reset();
  const els=options(), focused=document.activeElement;
  let i=els.indexOf(focused);
  if(change&&focused.tagName==="SELECT"){
    focused.selectedIndex=(focused.selectedIndex+delta+focused.options.length)%focused.options.length;
    focused.dispatchEvent(new Event("change",{bubbles:true}));return;
  }
  els[(Math.max(0,i)+delta+els.length)%els.length].focus({preventScroll:false});
}
function accept(){
  if(pointer.accept())return;
  const el=document.activeElement;
  if(el.tagName==="SELECT"){navigate(1,true);return;}
  if(el.tagName==="BUTTON")el.click();
}
function configure(engine){
  if(typeof engine._football_lab_match_queue!=="function")return false;
  engine._football_lab_match_config(...shapes,+tactic.value);
  for(const [side,xi] of elevens.entries())xi.forEach((index,i)=>{
    const p=clubs[side].roster[index];
    engine._football_lab_match_player(side,i,p.id,...p.ratings,...p.look);
  });
  matchShapes=[...shapes];matchPlan=tactic.value;
  controller=engine;previous=-1;prevAudio=[0,0,0,0];
  previousSubs=0;noticeUntil=0;
  return true;
}
function show(isMatch){
  tv.hidden=!isMatch;banner.hidden=true;end.hidden=true;
  radarCanvas.hidden=liveStamina.hidden=changeCall.hidden=true;
  if(!isMatch){close(false);audio.stop();controller=null;}
}
function pause(paused){
  still=paused;
  if(paused)audio.stop();
  else if(controller)audio.init();
}
function animate(){
  if(!controller||still||document.hidden)return;
  const read=controller._football_lab_match_get, phase=read(0,0), half=read(1,0), seconds=Math.floor(read(2,0)/1000);
  fill($("#match-clock"),timeText(seconds));
  fill($("#match-period"),half===1?"1° TEMPO":"2° TEMPO");
  const home=read(3,0), away=read(3,1);
  fill($("#match-home-score"),String(home));fill($("#match-away-score"),String(away));
  const player=clubPlayer(controller._football_lab_match_selected());
  fill($("#match-live-player"),player?player.number+" · "+player.name:"");
  const n=controller._football_lab_match_selected_slot(), now=performance.now();
  radarCanvas.hidden=phase===1||phase===10;
  if(!radarCanvas.hidden)radar.paint(controller,n,now);
  liveStamina.hidden=n<0||phase===1||phase===10;
  if(!liveStamina.hidden){
    const value=read(14,n);
    meter.value=value;fill($("#match-stamina-value"),value+"%");
  }
  const currentSubs=read(17,0);
  if(currentSubs!==previousSubs){
    noticeUntil=now+3800;
    const n=currentSubs-previousSubs;
    fill(changeCall,n>1?n+" sostituzioni Milan":(clubPlayer(read(20,0))?.name??"")+" → "+(clubPlayer(read(19,0))?.name??""));
    previousSubs=currentSubs;
  }
  changeCall.hidden=phase===10||now>=noticeUntil;
  const owner=read(4,0), person=read(11,0), cause=person>=0?clubPlayer(person):null;
  banner.hidden=phase===0||phase===10;
  banner.dataset.phase=String(phase);
  let text=phaseText[phase]??"", message="";
  if(phase===1){text="DERBY DELLE EPOCHE";message="San Siro · Milan 1988/89 vs Inter 2026/27";}
  if(phase===3)message=(clubPlayer(read(12,0))?.name??"")+(person===1?" · autogol":"");
  if(phase===9)message=home+" : "+away+" · Cambio campo";
  if(phase===2||phase>=4&&phase<=8){
    message=clubs[owner].label+(cause?" · Fallo di "+cause.name:"");
    if(owner===0)message+=phase===4?" · × Lancia":" · × Batti / □ Tira / ○ Alza";
  }
  fill($("#match-call-title"),text);fill($("#match-call-note"),message);
  for(let i=0;i<4;i++){const value=read(9,i);if(value!==prevAudio[i])audio.event(i);prevAudio[i]=value;}
  audio.step(read(10,0)/100);
  if(phase===10&&previous!==10){
    end.hidden=false;
    fill($("#match-final-score"),home+" : "+away);
    [0,1].forEach(side=>{
      const list=$("#match-finals-"+side);
      list.replaceChildren();
      for(let j=0;j<read(5,0);j++){
        const sideAndOwn=read(8,j);if((sideAndOwn&1)!==side)continue;
        const li=document.createElement("li");
        li.textContent=timeText(read(7,j))+"  "+(clubPlayer(read(6,j))?.name??"")+(sideAndOwn&2?" (aut.)":"");
        list.append(li);
      }
      if(!list.children.length){const li=document.createElement("li");li.textContent="Nessun marcatore";list.append(li);}
    });
    $("#match-replay").focus({preventScroll:true});
  }
  previous=phase;
}
export const matchUI={open,close,navigate,accept,configure,show,animate,pause,pointer,
  get editing(){return editing;},finished:()=>previous===10,
  get isOpen(){return !setup.hidden;},audio};
