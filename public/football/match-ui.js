import { clubs, roles, formations, clubPlayer } from "./match-rosters.js";
import { createMatchAudio } from "./match-audio.js";

const $=s=>document.querySelector(s);
const fill=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
const phaseText={1:"INGRESSO IN CAMPO",2:"CALCIO D’INIZIO",3:"GOL",4:"RIMESSA LATERALE",
  5:"CALCIO D’ANGOLO",6:"RINVIO DAL FONDO",7:"CALCIO DI PUNIZIONE",
  8:"CALCIO DI RIGORE",9:"INTERVALLO",10:"FINE PARTITA",11:"FUORIGIOCO"};
const timeText=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const crest=club=>'<img alt="" src="./football/match/'+club.crest+'.svg">';
const audio=createMatchAudio();
const setup=$("#match-setup"), tv=$("#match-scoreboard"), end=$("#match-fulltime"), banner=$("#match-call");
const teams=$("#match-team-toggle"), pitch=$("#match-tactical"), scout=$("#match-scout"), roster=$("#match-roster");
const formation=$("#match-formation"), tactic=$("#match-tactic");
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
  let lineup=formations[shapes[team]].lines;
  const tokens=[[.5,.9]];
  lineup.forEach((count,row)=>{
    for(let i=0;i<count;i++)tokens.push([(i+1)/(count+1),.69-row*(lineup.length===4?.175:.24)]);
  });
  const selected=document.activeElement?.dataset.slot;
  pitch.innerHTML='<i class="match-pitch-lines"></i>'+tokens.map(([x,y],i)=>{
    const p=clubs[team].roster[elevens[team][i]], surname=p.name.split(" ").slice(1).join(" ");
    return '<button aria-label="'+p.name+'" type="button" class="match-shirt" data-slot="'+i+'" style="left:'+x*100+'%;top:'+y*100+'%" aria-pressed="'+(i===slot)+'"><span>'+p.number+'</span><small>'+surname+'</small></button>';
  }).join("");
  if(selected!==undefined)pitch.querySelector('[data-slot="'+selected+'"]')?.focus({preventScroll:true});
}
function scoutDraw(){
  const club=clubs[team], p=club.roster[elevens[team][slot]];
  scout.innerHTML='<div class="match-scout-name"><div><span class="kicker">'+p.role+' · SCOUTING</span><h3>'+p.name+'</h3></div><b style="color:'+club.color+'">'+p.number+'</b></div>'+
    svgRadar(p,club.color)+'<dl>'+roles.map((name,i)=>'<div><dt>'+name+'</dt><dd>'+p.ratings[i]+'</dd></div>').join("")+'</dl>';
  const selected=elevens[team][slot];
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
  const formerSlot=xi.indexOf(newcomer);
  if(formerSlot>=0)xi[formerSlot]=xi[slot];
  xi[slot]=newcomer;redraw();
});
function open(){
  setup.hidden=false;redraw();
  teams.children[team].focus({preventScroll:true});
}
function close(){setup.hidden=true;}
function options(){return [$("#match-back"),...teams.children,formation,tactic,...pitch.querySelectorAll("button"),roster,$("#match-start")];}
function navigate(delta,change){
  const els=options(), focused=document.activeElement;
  let i=els.indexOf(focused);
  if(change&&focused.tagName==="SELECT"){
    focused.selectedIndex=(focused.selectedIndex+delta+focused.options.length)%focused.options.length;
    focused.dispatchEvent(new Event("change",{bubbles:true}));return;
  }
  els[(Math.max(0,i)+delta+els.length)%els.length].focus({preventScroll:false});
}
function accept(){
  const el=document.activeElement;
  if(el.tagName==="SELECT"){navigate(1,true);return;}
  if(el.tagName==="BUTTON")el.click();
}
function configure(engine){
  if(typeof engine._football_lab_match_player!=="function")return false;
  engine._football_lab_match_config(...shapes,+tactic.value);
  for(const [side,xi] of elevens.entries())xi.forEach((index,i)=>{
    const p=clubs[side].roster[index];
    engine._football_lab_match_player(side,i,p.id,...p.ratings,...p.look);
  });
  controller=engine;previous=-1;prevAudio=[0,0,0,0];
  return true;
}
function show(isMatch){
  tv.hidden=!isMatch;banner.hidden=true;end.hidden=true;
  if(!isMatch){audio.stop();controller=null;}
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
  const owner=read(4,0), person=read(11,0), cause=person>=0?clubPlayer(person):null;
  banner.hidden=phase===0||phase===10;
  banner.dataset.phase=String(phase);
  let text=phaseText[phase]??"", message="";
  if(phase===1){text="DERBY DELLE EPOCHE";message="San Siro · Milan 1988/89 vs Inter 2026/27";}
  if(phase===3)message=(clubPlayer(read(12,0))?.name??"")+(person===1?" · autogol":"");
  if(phase===9)message=home+" : "+away+" · Cambio campo";
  if(phase===2||phase>=4&&phase<=8||phase===11){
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
export const matchUI={open,close,navigate,accept,configure,show,animate,pause,finished:()=>previous===10,
  get isOpen(){return !setup.hidden;},audio};
