import {choiceFocus,choiceFor,stepChoice,syncFootballChoices} from "./menu-choices.js?v=pixel1";
import { skillCards } from "./match-cards.js?v=carte1";
import { createFieldRadar } from "./match-field-radar.js?v=tempo2";
import { createMatchPointer } from "./match-pointer.js?v=pixel1";
import { clubs as catalog, roles, formations, clubPlayer, bodyLabel } from "./match-rosters.js?v=fisico2";
import { localNations, localKits, localPlayer } from "./local-rosters.js?v=traiettoria1";
import { localGrounds, localFormations, localPlans } from "./local-grounds.js?v=traiettoria1";
import { playerOverall, teamOverall } from "./match-overall.js?v=ovr1";
import { skillHex, meanSkills } from "../skill-hex.js?v=esa1";
import { masterKits } from "./master-rosters.js?v=carriera2";
import { masterStyles, defensiveLines, mentalities, normalizeMasterPlan } from "./master-plan.js?v=tattiche1";
import { stadiumFor } from "./stadium-intro.js?v=stadi1";
import { createMatchAudio } from "./match-audio.js?v=amichevole2";

const $=s=>document.querySelector(s);
const fill=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
const phaseText={1:"INGRESSO IN CAMPO",2:"CALCIO D’INIZIO",3:"GOL",4:"RIMESSA LATERALE",
  5:"CALCIO D’ANGOLO",6:"RINVIO DAL FONDO",7:"CALCIO DI PUNIZIONE",
  8:"CALCIO DI RIGORE",9:"INTERVALLO",10:"FINE PARTITA"};
const timeText=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const crestURL=c=>(localMatch||masterMatch)&&c.badge?c.badge:"./football/match/"+c.crest+".svg";
const crest=c=>'<img alt="" src="'+crestURL(c)+'">';
const audio=createMatchAudio();
const setup=$("#match-setup"), tv=$("#match-scoreboard"), end=$("#match-fulltime"), banner=$("#match-call");
const teams=$("#match-team-toggle"), pitch=$("#match-tactical"), scout=$("#match-scout"), roster=$("#match-roster");
const formation=$("#match-formation"), tactic=$("#match-tactic"), difficulty=$("#match-difficulty");
const masterControls=["#master-tactics-style","#master-tactics-line","#master-tactics-intent"].map($);
const masterGroup=$("#master-tactics"), saveMasterPlan=$("#master-save-plan");
for(const [i,entries] of [masterStyles.map(([label],idx)=>[idx,label]),defensiveLines,mentalities].entries())
  masterControls[i].replaceChildren(...entries.map(([key,label])=>new Option(label,String(key))));
const readMasterPlan=()=>normalizeMasterPlan(Object.fromEntries(["style","line","intent"].map((key,i)=>[key,+masterControls[i].value])));
function masterPlanNote(){
  const p=readMasterPlan(), note=$("#master-tactics-note");
  fill(note,masterStyles[p.style][1]);
}
function paintMasterPlan(plan){
  const p=normalizeMasterPlan(plan);
  for(const [i,k] of ["style","line","intent"].entries())masterControls[i].value=String(p[k]);
  masterPlanNote();
}
function masterPanel(){
  setup.toggleAttribute("data-master",masterMatch);
  masterGroup.hidden=!masterMatch;$("#match-legacy-tactics").hidden=masterMatch;
  saveMasterPlan.hidden=!masterMatch||editing;
}
function configureMasterPlan(engine,enabled,plan){
  const {style,line,intent}=normalizeMasterPlan(plan);
  engine._football_lab_master_tactics?.(enabled?1:0,style,line,intent);
}
for(const control of masterControls)control.addEventListener("change",masterPlanNote);

const rules=$("#match-rules"), duration=$("#match-duration");
const radarCanvas=$("#match-pitch-radar"), liveStamina=$("#match-stamina"), meter=$("#match-stamina-meter");
const cpuPanel=$("#match-cpu-panel"), cpuName=$("#match-cpu-player");
const radar=createFieldRadar(radarCanvas), pointer=createMatchPointer($("#match-pointer"),$("#match-pointer-options"),$("#football"));
const teamPick=$("#match-team-pick"), nextTeam=$("#match-team-next"), formationStep=$("#match-formation-step"), eleven=$("#match-eleven");
const localBoard=$("#match-local-team-board"), localGrid=$("#match-local-team-grid"), localPreview=$("#match-local-team-preview");
const localFlag=$("#local-preview-flag"), localName=$("#local-preview-name"), localState=$("#local-preview-state"), localPlayers=$("#local-preview-players");
const footballHexLabels=roles.map((name,i)=>({name,short:["VEL","FOR","TIR","DIF","TEC","INT"][i]}));
const localOverview=document.createElement("div");
localOverview.className="local-team-hex";
localPreview.querySelector("header").append(localOverview);
const ratingInk=color=>"#"+color.slice(1).match(/../g).map(ch=>
  Math.round(parseInt(ch,16)*.59+255*.41).toString(16).padStart(2,"0")).join("");
let seenLocalPreview=null, localPointerCard=null;
const groundPick=$("#match-ground-pick"), groundGrid=$("#match-ground-grid");
const patternNote=$("#match-pattern-note");
const grouping=[0,2,3,5,1,4,6,7,8,9];
const regularPlans=[...tactic.options].map(opt=>[opt.textContent,""]);
let masterMatch=false, masterFive=false, masterBase=null, localMatch=false, practiceMatch=false, ground=localGrounds[0];
const fiveGround=localGrounds.find(g=>g.kind==="park");
const smallSide=()=>localMatch||masterFive;
const activeGround=()=>masterFive?fiveGround:ground;
const savedModes={};
const listOf=()=>localMatch?localNations:catalog;
const shapeOf=side=>(smallSide()?localFormations:formations)[shapes[side]];
const footballer=id=>practiceMatch?clubPlayer(id):masterMatch?(id>=200?clubs[1].roster[id-200]:id>=100?clubs[0].roster[id-100]:null):localMatch?localPlayer(id):clubPlayer(id);
const slotCount=()=>elevens[0].length;
const lastSlot=()=>slotCount()-1;

let setupStep="home";
const speed=$("#match-speed");
const fullName=c=>localMatch||masterMatch?c.label:c.label+" "+c.edition;
const clubs=[catalog[0],catalog[1]];
const shortName=c=>c.code??c.label.slice(0,3).toUpperCase();
const lighter=k=>k===3||k===4||k===5;
function kits(){
  if(localMatch)return localKits(...clubs);
  if(masterMatch)return masterKits(...clubs);
  const home=clubs[0].kit??0, away=clubs[1].kit??1;
  const sameHue=home===away||[1,2].includes(home)&&[1,2].includes(away)||
    [0,6].includes(home)&&[0,6].includes(away)||[3,4].includes(home)&&[3,4].includes(away);
  return [home,sameHue?(lighter(home)?8:7):away];
}
function speedLabel(){fill($("#match-speed-value"),Number(speed.value).toFixed(1).replace(".",","));}
speed.addEventListener("input",speedLabel);
function durationLabel(){fill($("#match-duration-note"),"Due tempi · "+(Number(duration.value)/30)+" minuti di gioco");}
duration.addEventListener("change",durationLabel);
durationLabel();
const speedTenths=()=>Math.round(Number(speed.value)*10);
const changeCall=$("#match-change-call");
const MAX_CHANGES=5;
let editing=false,saved=null,live=null,benchUsed=[],stamina=[],matchShapes,matchPlan,matchMasterPlan,substitutions=0,previousSubs=0,noticeUntil=0;
const edits=()=>live?elevens[0].filter((v,i)=>v!==live[i]).length:0;
const available=()=>MAX_CHANGES-substitutions;
const staminaFor=(i)=>editing?(live[i]===elevens[0][i]?stamina[i]:100):null;
let elevens=clubs.map(c=>[...c.starters]), shapes=clubs.map(c=>c.formation), team=0, slot=10;
let controller=null, radarMode=null, previous=-1, prevAudio=[0,0,0,0], still=false;
function svgRadar(p,color){
  const center=[98,83], radius=58;
  const vertices=(r,i)=>[center[0]+r*Math.sin(Math.PI*i/3),center[1]-r*Math.cos(Math.PI*i/3)];
  const poly=(r)=>Array.from({length:6},(_,i)=>vertices(r,i).join(",")).join(" ");
  const points=p.ratings.map((n,i)=>vertices(n*radius/99,i).join(",")).join(" ");
  return '<svg class="match-radar" viewBox="0 0 196 166" aria-label="Esagono delle caratteristiche" role="img">'+
    [radius,radius*.75,radius*.50,radius*.25].map(r=>'<polygon points="'+poly(r)+'" fill="none" stroke="#795638"/>').join("")+
    Array.from({length:6},(_,i)=>{const [x,y]=vertices(radius,i),[X,Y]=vertices(radius+14,i);
      return '<path d="M98 83L'+x+' '+y+'" stroke="#795638"/><text x="'+X+'" y="'+(Y+4)+'" text-anchor="middle" fill="#eedec2" font-size="12">'+p.ratings[i]+'</text>';
    }).join("")+'<polygon points="'+points+'" fill="'+color+'" fill-opacity=".29" stroke="'+color+'" stroke-width="2"/>'+
    p.ratings.map((n,i)=>{const [x,y]=vertices(n*radius/99,i);return '<circle cx="'+x+'" cy="'+y+'" r="2.5" fill="'+color+'"/>';}).join("")+'</svg>';
}
function formationTokens(side){
  const lineup=shapeOf(side).lines;
  const rotate=smallSide()&&shapes[side]===3;
  const tokens=[[.5,.9]];
  lineup.forEach((count,row)=>{
    for(let i=0;i<count;i++){
      let lane=(i+1)/(count+1);
      if(lineup[0]===3&&row===0)lane=.29+i*.21;
      if(lineup[0]===3&&row===1&&(i===0||i===count-1))lane=i===0?.09:.91;
      if(rotate)lane=row===0?.34+i*.41:.18+i*.41;
      tokens.push([lane,.69-row*(lineup.length===4?.175:.24)-(rotate&&i===1?.06:0)]);
    }
  });
  const down=editing?Boolean(controller._football_lab_match_get(21,side)):side===1;
  return {down,points:tokens.map(([x,y])=>down?[1-x,1-y]:[x,y])};
}
function pitchDraw(){
  pitch.style.setProperty("--team",clubs[team].color);
  const {down,points}=formationTokens(team);
  const focus=document.activeElement?.closest("#match-eleven,#match-tactical"), selected=document.activeElement?.dataset.slot;
  pitch.innerHTML='<i class="match-pitch-lines"></i><b class="match-attack-direction">ATTACCO '+(down?"↓":"↑")+'</b>'+points.map(([x,y],i)=>{
    const p=clubs[team].roster[elevens[team][i]], surname=p.name.split(" ").slice(1).join(" ")||p.name;
    const fitness=staminaFor(i), wait=editing&&live[i]!==elevens[0][i];
    const bar=fitness===null?"":'<em title="'+fitness+'%"><i style="width:'+fitness+'%"></i></em>';
    return '<button data-keeper="'+(i===0)+'" data-tired="'+(fitness!==null&&fitness<48)+'" data-pending="'+wait+'" aria-label="'+p.name+'" type="button" class="match-shirt" data-slot="'+i+'" style="left:'+x*100+'%;top:'+y*100+'%" aria-pressed="'+(i===slot)+'"><span>'+p.number+'</span><small>'+surname+'</small>'+bar+'</button>';
  }).join("");
  eleven.innerHTML=elevens[team].map((id,i)=>{
    const p=clubs[team].roster[id], fitness=staminaFor(i);
    return '<button type="button" aria-pressed="'+(i===slot)+'" data-slot="'+i+'"><b>'+p.number+'</b><span>'+p.name+'</span><small>'+p.role+(editing?" · "+fitness+"%":"")+'</small>'+overallChip(playerOverall(p),'formation-player-overall',false)+'</button>';
  }).join("");
  if(selected!==undefined)focus?.querySelector('[data-slot="'+selected+'"]')?.focus({preventScroll:true});

}

function scoutCards(p){
  const cards=skillCards(p.skillMask);
  if(!cards.length)return "";
  return '<section class="match-skill-cards" aria-label="Carte abilità"><h4>CARTE ABILITÀ</h4><ul>'+
    cards.map(({bit,icon,label,detail})=>'<li data-skill="'+bit+'"><span class="match-skill-icon" aria-hidden="true">'+icon+'</span><div><strong>'+label+'</strong><span>'+detail+'</span></div></li>').join("")+'</ul></section>';
}
function scoutDraw(){
  const club=clubs[team], p=club.roster[elevens[team][slot]];
  scout.innerHTML='<div class="match-scout-name"><div><span class="kicker">'+p.role+' · SCOUTING</span><h3>'+p.name+'</h3></div>'+overallChip(playerOverall(p),'formation-scout-overall')+'</div>'+
    '<p class="match-ratings-note">Fisico · '+bodyLabel(p.body)+'</p>'+svgRadar(p,club.color)+'<dl>'+roles.map((name,i)=>'<div><dt>'+name+'</dt><dd>'+p.ratings[i]+'</dd></div>').join("")+'</dl>'+scoutCards(p);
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
      const fits=(p.role==="POR")===(slot===0)&&(p.available!==false||active||chosen);
      if(!active&&!chosen&&(!takeExtra||!fits||benchUsed[i]||usedElsewhere))return [];
      return ['<option value="'+i+'"'+(chosen?' selected':'')+'>'+p.role+' · ' +p.name+' · OVR '+playerOverall(p)+(active?' (in campo)':' (entra)')+'</option>'];
    });
    roster.innerHTML=options.join("");
    roster.disabled=options.length<2;
    fill($("#match-setup-hint"),edits()+" cambi in attesa · "+(available()-edits())+" disponibili. I cambi entrano alla prima interruzione.");
    return;
  }
  roster.disabled=false;
  roster.innerHTML=club.roster.map((p,i)=>{
    const onField=elevens[team].includes(i), fits=(p.role==="POR")===(slot===0)&&(p.available!==false||i===selected);
    return fits?'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+p.role+' · ' +p.name+' · OVR '+playerOverall(p)+(i!==selected?(onField?' (scambia)':' (panchina)'):'')+'</option>':"";
  }).join("");
}
const activePickSide=()=>setupStep==="away"?1:0;
const localCard=target=>target?.closest?.(".local-team-choice");
const starterPlayers=(c,indices=c.starters)=>indices.map(id=>c.roster[id]);
function overallChip(value,cls="",withLabel=true){
  return '<span class="football-overall '+cls+'" aria-label="Overall '+value+' su 100">'+
    (withLabel?'<small aria-hidden="true">OVR</small>':'')+'<b aria-hidden="true">'+value+'</b></span>';
}
function previewTeam(index){
  if(localBoard.hidden||teamPick.hidden)return;
  const c=listOf()[index];
  if(!c)return;
  const side=activePickSide(), confirmed=c===clubs[side], lineup=confirmed?elevens[side]:c.starters;
  const key=index+":"+confirmed+":"+lineup.join(",");
  if(key===seenLocalPreview)return;
  seenLocalPreview=key;
  for(const button of localGrid.children)button.toggleAttribute("data-previewed",Number(button.dataset.club)===index);
  localPreview.style.setProperty("--nation",c.color);
  localFlag.src=crestURL(c);
  fill(localName,fullName(c));
  fill(localState,confirmed?(side===0?"LA TUA SQUADRA":"AVVERSARIA"):"ANTEPRIMA");
  localState.toggleAttribute("data-confirmed",confirmed);
  const label={POR:"POR",DC:"DIF",CC:"CEN",ATT:"ATT"};
  const players=starterPlayers(c,lineup), color=ratingInk(c.color);
  const average=meanSkills(players.map(p=>p.ratings));
  localOverview.innerHTML=overallChip(teamOverall(players),'rating-team-overall')+skillHex(average,{
    color,labels:footballHexLabels,title:"Media titolari "+fullName(c),compact:true
  });
  localPlayers.replaceChildren(...players.map(p=>{
    const item=document.createElement("li"), name=document.createElement("strong");
    const role='<span class="local-position">'+(label[p.role]??p.role)+'</span>';
    const value=overallChip(playerOverall(p),'rating-player-overall',localMatch);
    if(localMatch){
      item.innerHTML='<div class="local-player-hex"><b aria-hidden="true">'+String(p.number).padStart(2,"0")+'</b>'+
        skillHex(p.ratings,{color,labels:footballHexLabels,title:"Valori di "+p.name,compact:true})+
        '</div><div class="preview-player-meta">'+role+value+'</div>';
    }else{
      item.innerHTML='<b class="preview-shirt-number" aria-hidden="true">'+p.number+'</b>'+role+value;
    }
    name.textContent=p.name;
    item.append(name);
    return item;
  }));
}
function paintPickers(){
  const side=activePickSide(), pool=listOf();
  for(const button of localGrid.children) {
    const c=pool[Number(button.dataset.club)];
    const chosen=c===clubs[side];
    button.setAttribute("aria-pressed",String(chosen));
    button.disabled=Boolean(localMatch&&side===1&&c===clubs[0]);
    const overall=teamOverall(starterPlayers(c,chosen?elevens[side]:c.starters));
    fill(button.querySelector(".football-overall b"),String(overall));
    button.querySelector(".football-overall").setAttribute("aria-label","Overall "+overall+" su 100");
    button.setAttribute("aria-label",fullName(c)+", Overall "+overall);
  }
  localGrid.setAttribute("aria-label",side===1?"Scegli la squadra avversaria":"Scegli la tua squadra");
  const target=localPointerCard??localCard(document.activeElement);
  previewTeam(target&&!target.disabled?Number(target.dataset.club):pool.indexOf(clubs[side]));
}
localGrid.addEventListener("pointerover",e=>{
  if(e.pointerType!=="mouse")return;
  const button=localCard(e.target);
  if(button&&!button.disabled)previewTeam(Number(button.dataset.club));
});
localGrid.addEventListener("pointerleave",e=>{
  if(e.pointerType==="mouse")paintPickers();
});
localGrid.addEventListener("focusin",e=>{
  const button=localCard(e.target);
  if(button&&!button.disabled)previewTeam(Number(button.dataset.club));
});
localGrid.addEventListener("click",e=>{
  const button=localCard(e.target);
  if(button&&!button.disabled)commitClub(activePickSide(),Number(button.dataset.club));
});
// Right-stick hover animates the cursor without moving keyboard focus.
new MutationObserver(()=>{
  const button=localGrid.querySelector(".is-pointer-over:not(:disabled)");
  if(button===localPointerCard)return;
  localPointerCard=button;
  paintPickers();
}).observe(localGrid,{attributes:true,attributeFilter:["class"],subtree:true});

function redraw(){
  if(!teamPick.hidden)paintPickers();
  Array.from(teams.children).forEach((el,i)=>{
    const c=clubs[i], name=fullName(c);
    el.setAttribute("aria-pressed",i===team);
    const img=el.querySelector("img");img.src=crestURL(c);
    fill(el.querySelector("strong"),name);
    fill(el.querySelector("small"),(i===0?"TU":"CPU")+" · "+c.coach+(c.styleLabel?" · "+c.styleLabel:""));
    el.querySelector(".football-overall").outerHTML=overallChip(teamOverall(starterPlayers(c,elevens[i])),"formation-team-overall");
  });
  formation.value=String(shapes[team]);
  fill($("#match-style-note"),masterMatch?"Istruzioni di squadra e caratteristiche individuali si combinano.":clubs[team].styleNote??"");
  if(smallSide()){
    const note=shapeOf(team).note;
    const plan=masterMatch?null:localPlans[Number(tactic.value)]?.[1];
    fill(patternNote,note+(team===0&&plan?" "+plan:""));
  }
  pitchDraw();scoutDraw();syncFootballChoices(setup);
}
teams.innerHTML=clubs.map((c,i)=>'<button type="button" class="match-club" data-team="'+i+'" aria-pressed="false">'+crest(c)+
  '<span class="formation-team-name"><strong></strong><small></small></span>'+overallChip(0,"formation-team-overall")+'</button>').join("");
function mountPickers(){
  const pool=listOf(), order=localMatch?pool.map((_,i)=>i):grouping;
  localGrid.innerHTML=order.map(i=>{
    const c=pool[i];
    return '<button type="button" class="local-team-choice" data-club="'+i+'" style="--nation:'+c.color+'">'+
      '<small aria-hidden="true">'+(localMatch?c.code:c.edition)+'</small>'+crest(c)+'<strong>'+c.label+'</strong>'+
      overallChip(teamOverall(starterPlayers(c)),"team-card-overall")+'<i aria-hidden="true">✓</i></button>';
  }).join("");
  fill($("#team-pick-label"),localMatch?"SELEZIONE NAZIONALI":"SELEZIONE CLUB");
  fill($("#team-preview-lineup"),localMatch?"QUINTETTO TITOLARE":"UNDICI TITOLARI");
}
function setMode(local){
  if(local===localMatch)return;
  savedModes[localMatch]={clubs:[...clubs],elevens,shapes,difficulty:difficulty.value,duration:duration.value,plan:tactic.value};
  localMatch=local;
  const pool=listOf(), snapshot=savedModes[localMatch];
  clubs.splice(0,2,...(snapshot?.clubs??pool.slice(0,2)));
  elevens=snapshot?.elevens??clubs.map(c=>[...c.starters]);
  shapes=snapshot?.shapes??clubs.map(c=>c.formation);
  team=0;slot=lastSlot();
  difficulty.value=snapshot?.difficulty??"1";
  duration.value=snapshot?.duration??"180";
  mountTactics();
  tactic.value=snapshot?.plan??"0";
  durationLabel();speedLabel();
  paintSize();
  mountPickers();
}
function paintSize(){
  const five=smallSide();
  setup.toggleAttribute("data-local",five);
  rules.setAttribute("aria-label",five?"Regole del calcio a cinque":"Regole della partita");
  patternNote.hidden=!five;
  eleven.setAttribute("aria-label",five?"Cinque titolari":"Undici titolari");
  fill($("#formation-board-label"),five?"5 TITOLARI · CAMPO TATTICO":"11 TITOLARI · CAMPO TATTICO");
}
function commitClub(side,index){
  if(editing)return;
  const pool=listOf(), c=pool[index];
  if(!c||localMatch&&side===1&&c===clubs[0])return;
  if(c!==clubs[side]){
    if(localMatch&&side===0&&c===clubs[1]){
      clubs[1]=clubs[0];elevens[1]=[...clubs[1].starters];shapes[1]=clubs[1].formation;
    }
    clubs[side]=c;elevens[side]=[...c.starters];shapes[side]=c.formation;team=side;slot=lastSlot();
  }
  if(!setup.hidden&&setupStep===(side===0?"home":"away")){
    if(side===0)stage("away");
    else{
      redraw();pointer.reset();
      nextTeam.focus({preventScroll:true});
    }
  }else redraw();
}
mountPickers();
function paintGround(){
  for(const button of groundGrid.querySelectorAll("button"))button.setAttribute("aria-pressed",String(Number(button.dataset.ground)===ground.id));
}
groundGrid.innerHTML=localGrounds.map(g=>'<button type="button" data-ground="'+g.id+'" data-surface="'+g.kind+'"><i class="ground-preview" aria-hidden="true"><i></i></i><small>'+g.tag+'</small><strong lang="en">'+g.name+'</strong><span>'+g.note+'</span></button>').join("");
groundGrid.addEventListener("click",ev=>{
  const id=Number(ev.target.closest("[data-ground]")?.dataset.ground);
  const picked=localGrounds.find(g=>g.id===id);
  if(!picked||setupStep!=="ground")return;
  ground=picked;
  stage("home");
});
speedLabel();
function mountTactics(){
  formation.innerHTML=(smallSide()?localFormations:formations).map((f,i)=>'<option value="'+i+'">'+f.name+'</option>').join("");
  tactic.innerHTML=(localMatch?localPlans:regularPlans).map(([label],i)=>'<option value="'+i+'">'+label+'</option>').join("");
}
mountTactics();
teams.addEventListener("click",e=>{const b=e.target.closest("[data-team]");if(b){team=Number(b.dataset.team);redraw();}});
for(const board of [pitch,eleven]) board.addEventListener("click",e=>{
  const b=e.target.closest("[data-slot]");if(!b)return;
  slot=Number(b.dataset.slot);redraw();
});
formation.addEventListener("change",()=>{shapes[team]=Number(formation.value);redraw();});
tactic.addEventListener("change",()=>{if(localMatch)redraw();});
roster.addEventListener("change",()=>{
  const xi=elevens[team], newcomer=Number(roster.value);
  if(clubs[team].roster[newcomer]?.available===false&&newcomer!==xi[slot])return;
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
function leaveMaster(){
  if(!masterMatch)return;
  ({elevens,shapes}=masterBase);
  clubs.splice(0,2,...masterBase.teams);
  difficulty.value=masterBase.difficulty;duration.value=masterBase.duration;
  const previousTactic=masterBase.tactic;
  masterMatch=false;masterFive=false;masterBase=null;
  mountTactics();paintSize();tactic.value=previousTactic;durationLabel();
  teams.children[1].disabled=false;masterPanel();
}
function openMaster(home,away,format=11){
  leaveMaster();
  setMode(false);
  masterBase={teams:[...clubs],elevens,shapes,difficulty:difficulty.value,duration:duration.value,tactic:tactic.value};
  masterMatch=true;masterFive=format===5;mountTactics();paintSize();
  const nativeClub=(c,side)=>({...c,roster:c.roster.map((p,i)=>({...p,persistentId:p.id,id:(side+1)*100+i}))});
  clubs.splice(0,2,nativeClub(home,0),nativeClub(away,1));
  elevens=clubs.map(c=>[...c.starters]);
  shapes=clubs.map(c=>c.formation);
  team=0;slot=lastSlot();editing=false;
  paintMasterPlan(home.gamePlan);masterPanel();
  speed.value="1.8";speedLabel();
  difficulty.value="1";duration.value="180";tactic.value="0";durationLabel();
  fill($("#match-start"),"▶ ENTRA IN CAMPO");
  fill($("#match-setup-hint"),"Scegli modulo, titolari e piano di gioco. Puoi salvare senza iniziare.");
  teams.children[1].disabled=true;
  setup.hidden=false;stage("formation");
}
function open(inGame=false, local=false){
  if(!inGame){leaveMaster();setMode(local);speed.value="1.8";speedLabel();}
  editing=inGame;
  if(inGame){
    const read=controller._football_lab_match_get;
    saved={elevens,shapes,team,slot,plan:tactic.value,pace:speed.value,master:readMasterPlan()};
    live=Array.from({length:slotCount()},(_,i)=>clubs[0].roster.findIndex(p=>p.id===read(16,i)));
    const proposed=live.map((v,i)=>{
      const id=read(15,i);
      return id<0?v:clubs[0].roster.findIndex(p=>p.id===id);
    });
    stamina=Array.from({length:slotCount()},(_,i)=>read(14,i));
    benchUsed=clubs[0].roster.map(p=>Boolean(read(18,p.id)));
    substitutions=read(17,0);
    elevens=[proposed,[...elevens[1]]]; shapes=[...matchShapes]; tactic.value=matchPlan;
    if(masterMatch)paintMasterPlan(matchMasterPlan);
    team=0;
    const i=controller._football_lab_match_selected_slot();
    slot=i>=0&&i<slotCount()?i:lastSlot();
    document.body.dataset.matchEdit="";
    teams.children[1].hidden=true;
    difficulty.disabled=duration.disabled=true;rules.hidden=true;
  }
  masterPanel();
  fill($("#match-start"),inGame?"✓ CONFERMA":"▶ ENTRA IN CAMPO");
  if(!inGame)fill($("#match-setup-hint"),"Scegli un titolare per vedere i suoi valori o cambiarlo.");
  setup.hidden=false;
  stage(inGame?"formation":localMatch?"ground":"home");
}
function stage(which){
  pointer.reset();setupStep=which;
  const choosing=which==="home"||which==="away", away=which==="away", onGround=which==="ground";
  groundPick.hidden=!onGround;
  teamPick.hidden=!choosing;
  formationStep.hidden=which!=="formation";
  localBoard.hidden=!choosing;
  localPointerCard=null;
  seenLocalPreview=null;
  const title=onGround?"Scegli il campo":away?"Squadra avversaria":choosing?"La tua squadra":"Formazioni";
  fill($("#match-setup-title"),title);
  const stages=localMatch?["ground","home","away","formation"]:["home","away","formation"];
  const step=String(stages.indexOf(which)+1).padStart(2,"0");
  fill($("#match-setup-kicker"),editing?"IN PAUSA · "+fullName(clubs[0]):masterMatch?"MASTER LEAGUE "+(masterFive?"5v5":"11v11")+" · "+clubs[0].label+" / "+clubs[1].label:(localMatch?"LOCAL GROUNDS":"AMICHEVOLE")+" · "+step+" / 0"+stages.length);
  fill($("#match-back"),editing?"← PAUSA":masterMatch?"← CAMPIONATO":onGround?"← MENU":away?"← LA TUA SQUADRA":choosing?(localMatch?"← CAMPO":"← MENU"):"← AVVERSARIA");
  fill($("#match-step-note"),away?"Tu: "+fullName(clubs[0])+" · Scegli chi affrontare.":"Scegli la tua squadra per continuare.");
  fill(nextTeam,away?"FORMAZIONI ▶":"AVVERSARIA ▶");
  if(onGround)paintGround();else redraw();
  window.scrollTo(0,0);
  if(editing)eleven.querySelector('[data-slot="'+slot+'"]').focus({preventScroll:true});
  else if(onGround)groundGrid.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  else if(choosing)localGrid.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  else teams.children[0].focus({preventScroll:true});
}
function enterFormation(){
  team=0;slot=lastSlot();stage("formation");
}
nextTeam.addEventListener("click",()=>{
  if(setupStep==="home")stage("away");
  else if(setupStep==="away")enterFormation();
});
function close(apply=false){
  pointer.reset();setup.hidden=true;
  if(editing){
    if(apply){
      controller._football_lab_match_speed(speedTenths());
      controller._football_lab_match_clear_queue();
      for(const [i,index] of elevens[0].entries()){
        if(live[i]===index)continue;
        const p=clubs[0].roster[index];
        controller._football_lab_match_queue(i,p.id,...p.ratings,...p.look,...p.body,p.skillMask);
      }
      matchShapes=[...shapes];matchPlan=tactic.value;
      controller._football_lab_match_config(...matchShapes,+matchPlan);
      if(masterMatch){
        matchMasterPlan=readMasterPlan();
        configureMasterPlan(controller,true,matchMasterPlan);
      }
    }
    ({elevens,shapes,team,slot}=saved);
    if(!apply){speed.value=saved.pace;speedLabel();}
    tactic.value=saved.plan;paintMasterPlan(saved.master);saved=null;
    difficulty.disabled=duration.disabled=false;rules.hidden=false;
    editing=false;live=null;masterPanel();teams.children[1].hidden=false;
    teams.children[1].disabled=masterMatch;
    delete document.body.dataset.matchEdit;
  }
}
function options(){
  const controls=!groundPick.hidden?[...groundGrid.querySelectorAll("button")]:teamPick.hidden
    ?[...teams.children,difficulty,duration,formation,tactic,speed,...masterControls,...eleven.querySelectorAll("button"),roster,saveMasterPlan,$("#match-start")]
    :[...localGrid.querySelectorAll("button"),nextTeam];
  return [$("#match-back"),...controls].map(choiceFocus).filter(el=>el?.getClientRects().length&&!el.disabled);
}
function navigate(delta,change){
  if(pointer.navigatePopup(delta))return;
  pointer.hide();
  const els=options(), focused=document.activeElement;
  const i=els.indexOf(choiceFocus(focused));
  if(change&&focused===speed){
    speed.value=String((speedTenths()+delta)/10);speedLabel();return;
  }
  if(change&&choiceFor(focused)){
    const source=choiceFor(focused);
    if(stepChoice(source,delta))choiceFocus(source)?.focus({preventScroll:true});
    return;
  }
  if(!teamPick.hidden&&localGrid.contains(focused)&&!change){
    const cards=[...localGrid.children];
    const columnCount=getComputedStyle(localGrid).gridTemplateColumns.split(" ").length;
    const candidate=cards[cards.indexOf(focused)+delta*columnCount];
    const fallback=delta<0?$("#match-back"):nextTeam;
    (candidate?.disabled?fallback:(candidate??fallback)).focus({preventScroll:true});
    return;
  }
  const grid=focused.closest(".match-ground-grid");
  const increment=!change&&grid?getComputedStyle(grid).gridTemplateColumns.split(" ").length:1;
  els[(Math.max(0,i)+delta*increment+els.length)%els.length]?.focus({preventScroll:false});
}
function accept(){
  if(pointer.accept())return;
  const el=document.activeElement;
  if(el.tagName==="BUTTON")el.click();
}
function advance(){
  if(!groundPick.hidden){
    const focused=document.activeElement?.closest("#match-ground-grid button");
    (focused??groundGrid.querySelector('[aria-pressed="true"]'))?.click();
    return;
  }
  (teamPick.hidden?$("#match-start"):nextTeam).click();
}

const progressionFields=["speed","acceleration","stamina","strength","control","dribbling","passing",
  "shotAccuracy","shotPower","finishing","curve","setPieces","tackling","positioning","goalkeeping"];
const telemetryFields=["minutes","started","goals","assists","passes","dribbles","recoveries","tackles","saves","yellow","red"];
function developmentStats(){
  if(!masterMatch||!controller?._football_lab_development_get)return [];
  const half=Math.max(1,controller._football_lab_match_half_seconds?.()||180);
  return clubs.flatMap(c=>c.roster.flatMap(p=>{
    const v=controller._football_lab_development_get(p.id,0);
    if(v<=0)return [];
    return [{id:p.persistentId,...Object.fromEntries(telemetryFields.map((k,i)=>[k,i===0?Math.min(90,v*45/(half*1000)):i===1?!!controller._football_lab_development_get(p.id,i):controller._football_lab_development_get(p.id,i)]))}];
  }));
}
function configure(engine,{fixture=null,practice=null}={}){
  practiceMatch=Boolean(practice);
  if(typeof engine._football_lab_match_speed!=="function"||typeof engine._football_lab_match_kits!=="function"||
     typeof engine._football_lab_match_style!=="function"||typeof engine._football_lab_match_switch!=="function"||
     typeof engine._football_lab_match_duration!=="function"||
     smallSide()&&typeof engine._football_lab_match_ground!=="function")return false;
  const matchClubs=practice?catalog.slice(0,2):clubs;
  const matchGround=!practice&&smallSide()?activeGround().id:0;
  engine._football_lab_match_ground?.(matchGround);
  engine._football_lab_match_style(matchClubs[0].style,matchClubs[1].style,+difficulty.value);
  engine._football_lab_match_duration(Number(duration.value));
  engine._football_lab_match_speed(practice?18:speedTenths());
  const matchKits=practice?[0,1]:kits();
  engine._football_lab_match_kits(...matchKits);
  const stadiumHost=fixture&&!fixture.milanHome?matchClubs[1]:matchClubs[0];
  const venue=stadiumFor(stadiumHost,matchGround);
  engine._football_lab_set_venue?.(venue.id);
  engine._football_lab_set_venue_host?.(stadiumHost===matchClubs[1]?1:0);
  engine._football_lab_freekick_practice?.(...(practice?[practice.distance,practice.angle,practice.taker,practice.wall]:[0,0,0,0]));
  engine._football_lab_development?.(masterMatch&&!practice?1:0);
  matchMasterPlan=readMasterPlan();
  configureMasterPlan(engine,masterMatch&&!practice,matchMasterPlan);
  if(masterMatch&&!practice)for(const c of clubs)for(const p of c.roster){
    const attrs=p.attributes;
    if(!attrs)continue;
    engine._football_lab_development_player?.(p.id,Math.round((p.startingEnergy??1)*100),
      ...progressionFields.map(k=>Math.round(attrs[k]??65)),p.dominantFoot==="left"?-1:1);
  }
  radarMode=matchGround?{ground:matchGround, colors:clubs.map((c,i)=>matchKits[i]===7?"#f8e9c1":matchKits[i]===8?"#b484d8":c.color)}:null;
  engine._football_lab_match_config(...(practice?matchClubs.map(c=>c.formation):shapes),practice?0:+tactic.value);
  const lineups=practice?matchClubs.map(c=>c.starters):elevens;
  for(const [side,xi] of lineups.entries())xi.forEach((index,i)=>{
    const p=matchClubs[side].roster[index];
    engine._football_lab_match_player(side,i,p.id,...p.ratings,...p.look,...p.body,p.skillMask);
  });
  matchShapes=[...shapes];matchPlan=tactic.value;
  for(const [side,c] of matchClubs.entries()){
    const label=fullName(c);
    const box=tv.querySelector(side===0?".match-score-home":".match-score-away");
    const img=box.querySelector("img");
    img.src=crestURL(c);box.title=label;
    fill(box.querySelector("b"),shortName(c)+(clubs[0].label===clubs[1].label?" "+c.edition.slice(2):""));
    const finalArt=end.querySelectorAll(".match-final-line img")[side];
    finalArt.src=img.src;finalArt.alt=label;
    fill(end.querySelectorAll(".match-final-goals div>b")[side],label);
  }
  fill($("#match-full-title"),"FISCHIO FINALE · "+(masterMatch?"MASTER LEAGUE":localMatch?"LOCAL GROUNDS":"AMICHEVOLE"));
  fill($("#match-replay"),masterMatch?"TORNA AL CAMPIONATO":localMatch?"NUOVA PARTITA":"NUOVA AMICHEVOLE");
  $("#match-exit").hidden=masterMatch;
  $("#master-match-reward").hidden=true;
  controller=engine;previous=-1;prevAudio=[0,0,0,0];
  previousSubs=0;noticeUntil=0;
  return {venue,home:stadiumHost,away:stadiumHost===matchClubs[0]?matchClubs[1]:matchClubs[0],round:fixture?.competition==="cup"?fixture.name:fixture?.day};
}
function show(isMatch){
  tv.hidden=!isMatch;banner.hidden=true;end.hidden=true;
  radarCanvas.hidden=liveStamina.hidden=changeCall.hidden=cpuPanel.hidden=true;
  if(!isMatch){practiceMatch=false;close(false);audio.stop();controller=null;fill($("#match-live-player"),"");}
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
  const player=footballer(controller._football_lab_match_selected());
  fill($("#match-live-player"),player?player.number+" · "+player.name:"");
  const n=controller._football_lab_match_selected_slot(), now=performance.now();
  radarCanvas.hidden=phase===1||phase===10||(phase===7&&read(41,0)===1);
  if(!radarCanvas.hidden)radar.paint(controller,n,now,radarMode);
  liveStamina.hidden=n<0||phase===1||phase===10;
  if(!liveStamina.hidden){
    const value=read(14,n);
    meter.value=value;fill($("#match-stamina-value"),value+"%");
  }
  const cpu=footballer(controller._football_lab_match_cpu_player?.()??-1);
  fill(cpuName,cpu?cpu.number+" · "+cpu.name:"");
  cpuPanel.hidden=!cpu||phase===1||phase===9||phase===10;
  const currentSubs=read(17,0);
  if(currentSubs!==previousSubs){
    noticeUntil=now+3800;
    const n=currentSubs-previousSubs;
    fill(changeCall,n>1?n+" sostituzioni":(footballer(read(20,0))?.name??"")+" → "+(footballer(read(19,0))?.name??""));
    previousSubs=currentSubs;
  }
  changeCall.hidden=phase===10||now>=noticeUntil;
  const owner=read(4,0), person=read(11,0), cause=person>=0?footballer(person):null;
  banner.hidden=phase===0||phase===10;
  banner.dataset.phase=String(phase);
  let text=phaseText[phase]??"", message="";
  if(phase===1){text=masterMatch?"MASTER LEAGUE "+(masterFive?"5v5":"11v11"):localMatch?"LOCAL GROUNDS":"AMICHEVOLE";message=clubs.map(fullName).join(" vs ")+(localMatch?" · "+ground.name:"");}
  if(phase===3)message=(footballer(read(12,0))?.name??"")+(person===1?" · autogol":"");
  if(phase===9)message=home+" : "+away+" · Cambio campo";
  if(phase===2||phase>=4&&phase<=8){
    message=fullName(clubs[owner])+(cause?" · Fallo di "+cause.name:"");
    if(read(25,0)===0)message+=" · I giocatori si schierano…";
    else if(owner===0)message+=phase===7?" · Mira con LS · Rilascia per battere":" · LS mira · L2 / R2 effetto · × batti";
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
        li.textContent=timeText(read(7,j))+"  "+(footballer(read(6,j))?.name??"")+(sideAndOwn&2?" (aut.)":"");
        list.append(li);
      }
      if(!list.children.length){const li=document.createElement("li");li.textContent="Nessun marcatore";list.append(li);}
    });
    $("#match-replay").focus({preventScroll:true});
  }
  previous=phase;
}
export const matchUI={open,openMaster,leaveMaster,developmentStats,
  get practicePlayers(){return catalog[0].starters.map(i=>catalog[0].roster[i]);},
  takerName:id=>footballer(id)?.name??"",
  get isMaster(){return masterMatch;},
  get masterLineup(){return {starters:[...elevens[0]],formation:shapes[0],plan:readMasterPlan()};},close,navigate,accept,advance,configure,show,animate,pause,pointer,
  returnToTeams:()=>{
    if(masterMatch||editing||setupStep==="ground"||setupStep==="home"&&!localMatch)return false;
    stage(setupStep==="formation"?"away":setupStep==="away"?"home":"ground");return true;
  },
  get isLocal(){return localMatch;},get ground(){return ground;},
  get editing(){return editing;},finished:()=>previous===10,
  get isOpen(){return !setup.hidden;},audio};
