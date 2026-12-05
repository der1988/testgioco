import { skillCards } from "./match-cards.js?v=carte1";
import { createFieldRadar } from "./match-field-radar.js?v=tempo2";
import { createMatchPointer } from "./match-pointer.js?v=squadre2";
import { clubs as catalog, roles, formations, clubPlayer, bodyLabel } from "./match-rosters.js?v=fisico2";
import { localNations, localKits, localPlayer } from "./local-rosters.js?v=traiettoria1";
import { localGrounds, localFormations, localPlans } from "./local-grounds.js?v=traiettoria1";
import { skillHex, meanSkills } from "../skill-hex.js?v=esa1";
import { createMatchAudio } from "./match-audio.js?v=amichevole2";

const $=s=>document.querySelector(s);
const fill=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
const phaseText={1:"INGRESSO IN CAMPO",2:"CALCIO D’INIZIO",3:"GOL",4:"RIMESSA LATERALE",
  5:"CALCIO D’ANGOLO",6:"RINVIO DAL FONDO",7:"CALCIO DI PUNIZIONE",
  8:"CALCIO DI RIGORE",9:"INTERVALLO",10:"FINE PARTITA"};
const timeText=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const crestURL=c=>localMatch?c.badge:"./football/match/"+c.crest+".svg";
const crest=c=>'<img alt="" src="'+crestURL(c)+'">';
const audio=createMatchAudio();
const setup=$("#match-setup"), tv=$("#match-scoreboard"), end=$("#match-fulltime"), banner=$("#match-call");
const teams=$("#match-team-toggle"), pitch=$("#match-tactical"), scout=$("#match-scout"), roster=$("#match-roster");
const formation=$("#match-formation"), tactic=$("#match-tactic"), difficulty=$("#match-difficulty");
const rules=$("#match-rules"), duration=$("#match-duration");
const radarCanvas=$("#match-pitch-radar"), liveStamina=$("#match-stamina"), meter=$("#match-stamina-meter");
const cpuPanel=$("#match-cpu-panel"), cpuName=$("#match-cpu-player");
const radar=createFieldRadar(radarCanvas), pointer=createMatchPointer($("#match-pointer"),$("#match-pointer-options"),$("#football"));
const teamPick=$("#match-team-pick"), nextTeam=$("#match-team-next"), formationStep=$("#match-formation-step"), eleven=$("#match-eleven"), otherSide=$("#match-other-side");
const localBoard=$("#match-local-team-board"), localGrid=$("#match-local-team-grid"), localPreview=$("#match-local-team-preview");
const localFlag=$("#local-preview-flag"), localName=$("#local-preview-name"), localState=$("#local-preview-state"), localPlayers=$("#local-preview-players");
const footballHexLabels=roles.map((name,i)=>({name,short:["VEL","FOR","TIR","DIF","TEC","INT"][i]}));
const localOverview=document.createElement("div");
localOverview.className="local-team-hex";
localPreview.querySelector("header").append(localOverview);
const ratingInk=color=>"#"+color.slice(1).match(/../g).map(ch=>
  Math.round(parseInt(ch,16)*.59+255*.41).toString(16).padStart(2,"0")).join("");
let seenLocalPreview=null, localPointerCard=null;
const groundPick=$("#match-ground-pick"), groundGrid=$("#match-ground-grid"), groundNext=$("#match-ground-next");
const patternNote=$("#match-pattern-note");
const grouping=[0,2,3,5,1,4,6,7,8,9];
const regularPlans=[...tactic.options].map(opt=>[opt.textContent,""]);
let localMatch=false, ground=localGrounds[0];
const savedModes={};
const listOf=()=>localMatch?localNations:catalog;
const shapeOf=side=>(localMatch?localFormations:formations)[shapes[side]];
const footballer=id=>localMatch?localPlayer(id):clubPlayer(id);
const slotCount=()=>elevens[0].length;
const lastSlot=()=>slotCount()-1;

let setupStep="home";
const teamSelects=[$("#match-home-club"),$("#match-away-club")], speed=$("#match-speed");
const fullName=c=>localMatch?c.label:c.label+" "+c.edition;
const clubs=[catalog[0],catalog[1]];
const shortName=c=>c.code??c.label.slice(0,3).toUpperCase();
const lighter=k=>k===3||k===4||k===5;
function kits(){
  if(localMatch)return localKits(...clubs);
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
let editing=false,saved=null,live=null,benchUsed=[],stamina=[],matchShapes,matchPlan,substitutions=0,previousSubs=0,noticeUntil=0;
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
  const rotate=localMatch&&shapes[side]===3;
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
    return '<button type="button" aria-pressed="'+(i===slot)+'" data-slot="'+i+'"><b>'+p.number+'</b><span>'+p.name+'</span><small>'+p.role+(editing?" · "+fitness+"%":"")+'</small></button>';
  }).join("");
  if(selected!==undefined)focus?.querySelector('[data-slot="'+selected+'"]')?.focus({preventScroll:true});
  const rival=1-team, c=clubs[rival], mini=otherSide.querySelector(".match-mini-pitch");
  otherSide.querySelector("figcaption").innerHTML=crest(c)+'<span>'+fullName(c)+'</span><b>'+shapeOf(rival).name+'</b>';
  const {points:other}=formationTokens(rival);
  mini.style.setProperty("--team",c.color);
  mini.setAttribute("aria-label","Disposizione di "+fullName(c));
  mini.innerHTML='<i class="match-mini-lines"></i>'+other.map(([x,y])=>'<i class="match-mini-marker" style="left:'+y*100+'%;top:'+x*100+'%"></i>').join("");
}

function scoutCards(p){
  const cards=skillCards(p.skillMask);
  if(!cards.length)return "";
  return '<section class="match-skill-cards" aria-label="Carte abilità"><h4>CARTE ABILITÀ</h4><ul>'+
    cards.map(({bit,icon,label,detail})=>'<li data-skill="'+bit+'"><span class="match-skill-icon" aria-hidden="true">'+icon+'</span><div><strong>'+label+'</strong><span>'+detail+'</span></div></li>').join("")+'</ul></section>';
}
function scoutDraw(){
  const club=clubs[team], p=club.roster[elevens[team][slot]];
  scout.innerHTML='<div class="match-scout-name"><div><span class="kicker">'+p.role+' · SCOUTING</span><h3>'+p.name+'</h3></div><b style="color:'+club.color+'">'+p.number+'</b></div>'+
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
const activePickSide=()=>setupStep==="away"?1:0;
const localCard=target=>target?.closest?.(".local-team-choice");
function previewNation(index){
  if(!localMatch||localBoard.hidden||teamPick.hidden)return;
  const c=localNations[index];
  if(!c)return;
  const side=activePickSide(), confirmed=c===clubs[side], lineup=confirmed?elevens[side]:c.starters;
  const key=c.code+":"+confirmed+":"+lineup.join(",");
  if(key===seenLocalPreview)return;
  seenLocalPreview=key;
  for(const button of localGrid.children)button.toggleAttribute("data-previewed",Number(button.dataset.club)===index);
  localPreview.style.setProperty("--nation",c.color);
  localFlag.src=c.badge;
  fill(localName,c.label);
  fill(localState,confirmed?(side===0?"LA TUA SQUADRA":"AVVERSARIA"):"ANTEPRIMA");
  localState.toggleAttribute("data-confirmed",confirmed);
  const label={POR:"POR",DC:"DIF",CC:"CEN",ATT:"ATT"};
  const players=lineup.map(id=>c.roster[id]), color=ratingInk(c.color);
  const average=meanSkills(players.map(p=>p.ratings));
  localOverview.innerHTML='<span>MEDIA SQUADRA</span>'+skillHex(average,{
    color,labels:footballHexLabels,title:"Media titolari "+c.label,compact:true
  });
  localPlayers.replaceChildren(...players.map(p=>{
    const item=document.createElement("li"), name=document.createElement("strong");
    item.innerHTML='<div class="local-player-hex"><b aria-hidden="true">'+String(p.number).padStart(2,"0")+'</b>'+
      skillHex(p.ratings,{color,labels:footballHexLabels,title:"Valori di "+p.name,compact:true})+
      '</div><span class="local-position">'+(label[p.role]??p.role)+'</span>';
    name.textContent=p.name;
    item.append(name);
    return item;
  }));
}
function paintLocalPicker(){
  const side=activePickSide();
  for(const button of localGrid.children) {
    const c=localNations[Number(button.dataset.club)];
    button.setAttribute("aria-pressed",String(c===clubs[side]));
    button.disabled=Boolean(side===1&&c===clubs[0]);
  }
  localGrid.setAttribute("aria-label",side===1?"Scegli la nazionale avversaria":"Scegli la tua nazionale");
  const target=localPointerCard??localCard(document.activeElement);
  previewNation(target&&!target.disabled?Number(target.dataset.club):localNations.indexOf(clubs[side]));
}
localGrid.innerHTML=localNations.map((c,i)=>'<button type="button" class="local-team-choice" data-club="'+i+'" style="--nation:'+c.color+'">'+
  '<small aria-hidden="true">'+c.code+'</small><img alt="" src="'+c.badge+'"><strong>'+c.label+'</strong><i aria-hidden="true">✓</i></button>').join("");
localGrid.addEventListener("pointerover",e=>{
  if(e.pointerType!=="mouse")return;
  const button=localCard(e.target);
  if(button&&!button.disabled)previewNation(Number(button.dataset.club));
});
localGrid.addEventListener("pointerleave",e=>{
  if(e.pointerType==="mouse")paintLocalPicker();
});
localGrid.addEventListener("focusin",e=>{
  const button=localCard(e.target);
  if(button&&!button.disabled)previewNation(Number(button.dataset.club));
});
localGrid.addEventListener("click",e=>{
  const button=localCard(e.target);
  if(button&&!button.disabled)commitClub(activePickSide(),Number(button.dataset.club));
});
// The right-stick cursor sets a visual hover class without touching keyboard
// focus. Observe that class to give it the same roster preview as mouse hover.
new MutationObserver(()=>{
  const button=localGrid.querySelector(".is-pointer-over:not(:disabled)");
  if(button===localPointerCard)return;
  localPointerCard=button;
  paintLocalPicker();
}).observe(localGrid,{attributes:true,attributeFilter:["class"],subtree:true});

function paintPickers(){
  if(localMatch){paintLocalPicker();return;}
  for(const [side,host] of [...teamPick.querySelectorAll(".team-picker")].entries()){
    const c=clubs[side];
    host.querySelector(".team-picker-selected").innerHTML=crest(c)+'<div><strong>'+fullName(c)+'</strong><small>'+c.coach+' · '+c.styleLabel+'</small></div>';
    for(const button of host.querySelectorAll("[data-club]")){
      button.setAttribute("aria-pressed",String(Number(button.dataset.club)===Number(teamSelects[side].value)));
      button.disabled=localMatch&&side===1&&Number(button.dataset.club)===Number(teamSelects[0].value);
    }
    for(const option of teamSelects[side].options)option.disabled=localMatch&&side===1&&option.value===teamSelects[0].value;
  }
}
function redraw(){
  if(!teamPick.hidden)paintPickers();
  Array.from(teams.children).forEach((el,i)=>{
    const c=clubs[i], name=fullName(c);
    el.setAttribute("aria-pressed",i===team);
    const img=el.querySelector("img");img.src=crestURL(c);
    fill(el.querySelector("strong"),name);
    fill(el.querySelector("small"),(i===0?"TU":"CPU")+" · "+c.coach+(c.styleLabel?" · "+c.styleLabel:""));
  });
  formation.value=String(shapes[team]);
  fill($("#match-style-note"),clubs[team].styleNote??"");
  if(localMatch){
    const note=shapeOf(team).note;
    const plan=localPlans[Number(tactic.value)]?.[1];
    fill(patternNote,note+(team===0&&plan?" "+plan:""));
  }
  pitchDraw();scoutDraw();
}
teams.innerHTML=clubs.map((c,i)=>'<button type="button" class="match-club" data-team="'+i+'" aria-pressed="false">'+crest(c)+
  '<span><strong></strong><small></small></span></button>').join("");
function mountPickers(){
  const pool=listOf(), order=localMatch?pool.map((_,i)=>i):grouping;
  teamSelects.forEach((select,side)=>{
    const host=teamPick.querySelector('[data-picker="'+side+'"] .team-picker-grid');
    host.innerHTML=order.map(i=>{const c=pool[i];return '<button type="button" data-club="'+i+'" aria-label="'+fullName(c)+'">'+crest(c)+'<span>'+c.label+'</span><small>'+(localMatch?c.code:c.edition)+'</small></button>';}).join("");
    select.innerHTML=order.map(i=>'<option value="'+i+'">'+fullName(pool[i])+(localMatch?"":" · "+pool[i].coach)+'</option>').join("");
    select.value=String(pool.indexOf(clubs[side]));
  });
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
  setup.toggleAttribute("data-local",localMatch);
  rules.setAttribute("aria-label",localMatch?"Regole del calcio a cinque":"Regole dell’amichevole");
  patternNote.hidden=!localMatch;
  eleven.setAttribute("aria-label",localMatch?"Cinque titolari":"Undici titolari");
  fill($("#formation-board-label"),localMatch?"5 TITOLARI · CAMPO TATTICO":"11 TITOLARI · CAMPO TATTICO");
  mountPickers();
}
teamSelects.forEach((select,side)=>{
  const host=teamPick.querySelector('[data-picker="'+side+'"] .team-picker-grid');
  host.addEventListener("click",event=>{
    const button=event.target.closest("[data-club]");
    if(!button||button.disabled)return;
    select.value=button.dataset.club;select.dispatchEvent(new Event("change",{bubbles:true}));
  });
  select.addEventListener("change",()=>commitClub(side,Number(select.value)));
});
function commitClub(side,index){
  if(editing)return;
  const pool=listOf(), c=pool[index];
  if(!c||localMatch&&side===1&&c===clubs[0])return;
  teamSelects[side].value=String(index);
  if(c!==clubs[side]){
    if(localMatch&&side===0&&c===clubs[1]){
      clubs[1]=clubs[0];elevens[1]=[...clubs[1].starters];shapes[1]=clubs[1].formation;
      teamSelects[1].value=String(pool.indexOf(clubs[1]));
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
  if(!id)return;
  ground=localGrounds.find(g=>g.id===id);
  paintGround();
});
groundNext.addEventListener("click",()=>stage("home"));
speedLabel();
function mountTactics(){
  formation.innerHTML=(localMatch?localFormations:formations).map((f,i)=>'<option value="'+i+'">'+f.name+'</option>').join("");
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
function open(inGame=false, local=false){
  if(!inGame){setMode(local);speed.value="1.8";speedLabel();}
  editing=inGame;
  if(inGame){
    const read=controller._football_lab_match_get;
    saved={elevens,shapes,team,slot,plan:tactic.value,pace:speed.value};
    live=Array.from({length:slotCount()},(_,i)=>clubs[0].roster.findIndex(p=>p.id===read(16,i)));
    const proposed=live.map((v,i)=>{
      const id=read(15,i);
      return id<0?v:clubs[0].roster.findIndex(p=>p.id===id);
    });
    stamina=Array.from({length:slotCount()},(_,i)=>read(14,i));
    benchUsed=clubs[0].roster.map(p=>Boolean(read(18,p.id)));
    substitutions=read(17,0);
    elevens=[proposed,[...elevens[1]]]; shapes=[...matchShapes]; tactic.value=matchPlan;
    team=0;
    const i=controller._football_lab_match_selected_slot();
    slot=i>=0&&i<slotCount()?i:lastSlot();
    document.body.dataset.matchEdit="";
    teams.children[1].hidden=true;
    teamSelects.forEach(select=>select.disabled=true);
    difficulty.disabled=duration.disabled=true;rules.hidden=true;
  }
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
  const legacy=teamPick.querySelector(".match-fixture-step");
  legacy.hidden=localMatch;
  localBoard.hidden=!choosing||!localMatch;
  localPointerCard=null;
  seenLocalPreview=null;
  for(const picker of legacy.querySelectorAll(".team-picker"))
    picker.hidden=!choosing||localMatch||Number(picker.dataset.picker)!==Number(away);
  const title=onGround?"Scegli il campo":away?"Squadra avversaria":choosing?"La tua squadra":"Formazioni";
  fill($("#match-setup-title"),title);
  const stages=localMatch?["ground","home","away","formation"]:["home","away","formation"];
  const step=String(stages.indexOf(which)+1).padStart(2,"0");
  fill($("#match-setup-kicker"),editing?"IN PAUSA · "+fullName(clubs[0]):(localMatch?"LOCAL GROUNDS":"AMICHEVOLE")+" · "+step+" / 0"+stages.length);
  fill($("#match-back"),editing?"← PAUSA":onGround?"← MENU":away?"← LA TUA SQUADRA":choosing?(localMatch?"← CAMPO":"← MENU"):"← AVVERSARIA");
  fill($("#match-step-note"),away?"Tu: "+fullName(clubs[0])+" · Scegli chi affrontare.":"Scegli la tua squadra per continuare.");
  fill(nextTeam,away?"FORMAZIONI ▶":"AVVERSARIA ▶");
  if(onGround)paintGround();else redraw();
  window.scrollTo(0,0);
  if(editing)eleven.querySelector('[data-slot="'+slot+'"]').focus({preventScroll:true});
  else if(onGround)groundGrid.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  else if(choosing)(localMatch?localGrid.querySelector('[aria-pressed="true"]')
    :teamPick.querySelector('[data-picker="'+Number(away)+'"] [aria-pressed="true"]'))?.focus({preventScroll:true});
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
    }
    ({elevens,shapes,team,slot}=saved);
    if(!apply){speed.value=saved.pace;speedLabel();}
    tactic.value=saved.plan;saved=null;
    teamSelects.forEach(select=>select.disabled=false);
    difficulty.disabled=duration.disabled=false;rules.hidden=false;
    editing=false;live=null;teams.children[1].hidden=false;
    delete document.body.dataset.matchEdit;
  }
}
function options(){
  const controls=!groundPick.hidden?[...groundGrid.querySelectorAll("button"),groundNext]:teamPick.hidden
    ?[...teams.children,difficulty,duration,formation,tactic,speed,...eleven.querySelectorAll("button"),roster,$("#match-start")]
    :[...(localMatch?localGrid.querySelectorAll("button"):teamPick.querySelectorAll(".team-picker-grid button,select")),nextTeam];
  return [$("#match-back"),...controls].filter(el=>el?.getClientRects().length&&!el.disabled);
}
function navigate(delta,change){
  if(pointer.navigatePopup(delta))return;
  pointer.hide();
  const els=options(), focused=document.activeElement;
  const i=els.indexOf(focused);
  if(change&&focused===speed){
    speed.value=String((speedTenths()+delta)/10);speedLabel();return;
  }
  if(change&&focused.tagName==="SELECT"){
    if(teamSelects.includes(focused)){pointer.open(focused);return;}
    focused.selectedIndex=(focused.selectedIndex+delta+focused.options.length)%focused.options.length;
    focused.dispatchEvent(new Event("change",{bubbles:true}));return;
  }
  const grid=focused.closest(".team-picker-grid,.match-ground-grid,.local-team-grid");
  const increment=!change&&grid?getComputedStyle(grid).gridTemplateColumns.split(" ").length:1;
  els[(Math.max(0,i)+delta*increment+els.length)%els.length]?.focus({preventScroll:false});
}
function accept(){
  if(pointer.accept())return;
  const el=document.activeElement;
  if(el.tagName==="SELECT"){pointer.open(el);return;}
  if(el.tagName==="BUTTON")el.click();
}
function advance(){
  (!groundPick.hidden?groundNext:teamPick.hidden?$("#match-start"):nextTeam).click();
}

function configure(engine){
  if(typeof engine._football_lab_match_speed!=="function"||typeof engine._football_lab_match_kits!=="function"||
     typeof engine._football_lab_match_style!=="function"||typeof engine._football_lab_match_switch!=="function"||
     typeof engine._football_lab_match_duration!=="function"||
     localMatch&&typeof engine._football_lab_match_ground!=="function")return false;
  engine._football_lab_match_ground?.(localMatch?ground.id:0);
  engine._football_lab_match_style(clubs[0].style,clubs[1].style,+difficulty.value);
  engine._football_lab_match_duration(Number(duration.value));
  engine._football_lab_match_speed(speedTenths());
  const matchKits=kits();
  engine._football_lab_match_kits(...matchKits);
  radarMode=localMatch?{ground:ground.id, colors:clubs.map((c,i)=>matchKits[i]===7?"#f8e9c1":matchKits[i]===8?"#b484d8":c.color)}:null;
  engine._football_lab_match_config(...shapes,+tactic.value);
  for(const [side,xi] of elevens.entries())xi.forEach((index,i)=>{
    const p=clubs[side].roster[index];
    engine._football_lab_match_player(side,i,p.id,...p.ratings,...p.look,...p.body,p.skillMask);
  });
  matchShapes=[...shapes];matchPlan=tactic.value;
  for(const [side,c] of clubs.entries()){
    const label=fullName(c);
    const box=tv.querySelector(side===0?".match-score-home":".match-score-away");
    const img=box.querySelector("img");
    img.src=crestURL(c);box.title=label;
    fill(box.querySelector("b"),shortName(c)+(clubs[0].label===clubs[1].label?" "+c.edition.slice(2):""));
    const finalArt=end.querySelectorAll(".match-final-line img")[side];
    finalArt.src=img.src;finalArt.alt=label;
    fill(end.querySelectorAll(".match-final-goals div>b")[side],label);
  }
  fill($("#match-full-title"),"FISCHIO FINALE · "+(localMatch?"LOCAL GROUNDS":"AMICHEVOLE"));
  fill($("#match-replay"),localMatch?"NUOVA PARTITA":"NUOVA AMICHEVOLE");
  controller=engine;previous=-1;prevAudio=[0,0,0,0];
  previousSubs=0;noticeUntil=0;
  return true;
}
function show(isMatch){
  tv.hidden=!isMatch;banner.hidden=true;end.hidden=true;
  radarCanvas.hidden=liveStamina.hidden=changeCall.hidden=cpuPanel.hidden=true;
  if(!isMatch){close(false);audio.stop();controller=null;fill($("#match-live-player"),"");}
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
  if(phase===1){text=localMatch?"LOCAL GROUNDS":"AMICHEVOLE";message=clubs.map(fullName).join(" vs ")+(localMatch?" · "+ground.name:"");}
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
export const matchUI={open,close,navigate,accept,advance,configure,show,animate,pause,pointer,
  returnToTeams:()=>{
    if(editing||setupStep==="ground"||setupStep==="home"&&!localMatch)return false;
    stage(setupStep==="formation"?"away":setupStep==="away"?"home":"ground");return true;
  },
  get isLocal(){return localMatch;},get ground(){return ground;},
  get editing(){return editing;},finished:()=>previous===10,
  get isOpen(){return !setup.hidden;},audio};
