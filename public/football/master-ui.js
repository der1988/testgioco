import {choiceFocus,choiceFor,stepChoice,syncFootballChoices} from "./menu-choices.js?v=pixel1";
import {masterClubs} from "./master-rosters.js?v=carriera2";
import {createMasterLeague,readMasterLeagueSave,saveMasterLeague,masterStandings,masterNext,masterFixtures,canBuyMasterPlayer,
  recordMasterResult,advanceMasterBye,buyMasterPlayer,startMasterSeason,setMasterLineup,setMasterTactics,masterPlayerProfile,masterRosterForMatch,
  masterDevelopmentReport,masterTeamCondition,masterMarket,masterSalePrice,sellMasterPlayer,canSellMasterPlayer,toggleMasterWatch,
  trainMasterPlayer,masterSeasonStats,masterCup,masterAttributes as attributes} from "./master-league.js?v=formato1";
import {playerOverall} from "./match-overall.js?v=ovr1";

const integer=n=>Math.round(Number(n)||0);
const amount=(n,d=1)=>Number(n||0).toLocaleString("it-IT",{maximumFractionDigits:d});
const formValue=f=>typeof f==="string"?({up:2,down:-2,normal:0,good:1,bad:-1}[f]??(Number(f)||0)):Number(f)||0;
const formMark=f=>formValue(f)>1?"↑":formValue(f)>0?"↗":formValue(f)<-1?"↓":formValue(f)<0?"↘":"→";
const overall=(profile,p)=>profile.overall??playerOverall(p);
const roleGroup=role=>role==="POR"?role:/^(DC|TD|TS|DF|LIB)$/.test(role)?"D":/^(ATT|P|SP|PC|CF|AD|AS|SS|ALA|ST)$/.test(role)?"A":"C";
const tabs=[["season","Campionato"],["fixtures","Calendario"],["squad","Rosa"],["development","Sviluppo"],
  ["training","Allenamento"],["market","Mercato"],["records","Statistiche"]];

export function createMasterMenu({prepare,exit,sound}){
  let storage;
  try{storage=window.localStorage;}catch{}
  let league, stored=true, tab="season", notice="", squadId=null, scoutId=null, compareId=null, devId=null;
  let marketFilters=false, loaded=false, careerScreen="campaign", replacement=null;
  const pages=Object.create(null), detailTabs=Object.create(null);
  const compactLayout=matchMedia("(max-width:620px), (max-height:500px) and (orientation:landscape)");
  let trainingId=null, trainingAttr="control", stat="scorers", archive=false, archiveSeason=null, marketPage=0;
  let seller="all", role="all", affordable=false, age="all", minimum="all", price="all", sort="price", watched=false;
  const panel=document.createElement("section");
  panel.id="master-league";panel.hidden=true;panel.setAttribute("aria-labelledby","master-title");
  document.querySelector("#match-setup").before(panel);
  const el=(tag,cls="",label="")=>{
    const node=document.createElement(tag);node.className=cls;node.textContent=label;return node;
  };
  const button=(label,fn,cls="pixel-button",id="")=>{
    const node=el("button",cls,label);node.type="button";if(id)node.id=id;
    node.addEventListener("click",fn);return node;
  };
  function update(next){
    if(!next||next===league)return false;
    league=next;
    stored=saveMasterLeague(storage,league);
    return true;
  }
  function change(next,success,failure,focusId){
    const ok=update(next);
    sound(ok?"confirm":"back");notice=ok?success:failure;render(focusId);
    return ok;
  }
  const current=()=>masterNext(league), milan=()=>league.clubs[0];
  const label=i=>i===-1?"Svincolati":league.clubs[i]?.label??"—";
  const profile=p=>masterPlayerProfile(league,p);
  const fixtureLine=f=>f.bye?"Il Milan riposa":label(f.home)+"  vs  "+label(f.away);
  const scoreLine=r=>label(r.home)+" "+r.homeGoals+" : "+r.awayGoals+" "+label(r.away);
  const formatLabel=n=>n===5?"5 contro 5":"11 contro 11";
  function open(){
    if(!loaded){
      league=readMasterLeagueSave(storage,masterClubs);
      loaded=true;
    }
    replacement=null;
    careerScreen=league?"campaign":"format";
    panel.hidden=false;render();
  }
  function newCareer(){
    notice="";replacement=null;careerScreen="format";render("master-format-11");
  }
  function cancelCareer(){
    notice="";replacement=null;
    if(league){careerScreen="campaign";render("master-restart");}
    else exit();
  }
  function beginCareer(format){
    const fresh=createMasterLeague(masterClubs,Date.now()>>>0,format);
    const saved=saveMasterLeague(storage,fresh);
    if(league&&stored&&!saved){
      notice="Il salvataggio non è riuscito. La carriera precedente non è stata sostituita.";
      render("master-confirm-restart");return;
    }
    league=fresh;stored=saved;careerScreen="campaign";replacement=null;
    tab="season";notice="";squadId=scoutId=compareId=devId=trainingId=archiveSeason=null;
    stat="scorers";archive=false;marketPage=0;marketFilters=false;
    seller=role=age=minimum=price="all";sort="price";watched=affordable=false;trainingAttr="control";
    for(const k of Object.keys(pages))delete pages[k];
    for(const k of Object.keys(detailTabs))delete detailTabs[k];
    const f=current();
    if(f&&!f.bye)start(f);else render();
  }
  function drawCareerStart(focusId){
    panel.dataset.section="career-start";
    const head=el("header","match-intro ml-header ml-career-header");
    const title=el("div");title.append(el("p","kicker","FOOTBALL GAME · NUOVA CARRIERA"),el("h2","","Master League"));
    title.lastChild.id="master-title";
    head.append(title,button(league?"← CARRIERA":"← MENU",cancelCareer,"pixel-button","master-back"));
    const body=el("section","ml-body ml-career");
    if(replacement!==null){
      body.append(el("h3","","Ricominciare da zero?"),
        el("p","",formatLabel(league.format)+" · Stagione "+league.season+" · "+league.coins+" ◈"),
        el("p","","La nuova carriera "+formatLabel(replacement)+" sostituirà il salvataggio di questo browser."));
      const actions=el("div","ml-career-actions");
      actions.append(button("ANNULLA",()=>{replacement=null;notice="";render("master-format-11");},"pixel-button","master-cancel-restart"),
        button("RICOMINCIA ▶",()=>beginCareer(replacement),"pixel-button prominent","master-confirm-restart"));
      body.append(actions);
    }else{
      body.append(el("h3","","Scegli il formato"),
        el("p","","Parti con il Milan di sconosciuti. Il formato resta lo stesso per tutta la carriera."));
      const cards=el("div","ml-format-choices");
      for(const [size,sub] of [[11,"Campo grande · moduli classici"],[5,"Campo ridotto · moduli da calcio a 5"]]){
        const tile=button("",()=>{
          sound("confirm");
          if(league){replacement=size;render("master-cancel-restart");}else beginCareer(size);
        },"pixel-button ml-format","master-format-"+size);
        const icon=el("span","ml-format-pitch");icon.setAttribute("aria-hidden","true");icon.dataset.format=String(size);
        for(let i=0;i<size;i++)icon.append(el("i"));
        tile.append(icon,el("strong","",formatLabel(size)),el("small","",sub));
        cards.append(tile);
      }
      body.append(cards);
    }
    if(notice){const msg=el("p","ml-status",notice);msg.setAttribute("role","status");body.append(msg);}
    panel.replaceChildren(head,body);
    focus(focusId??(replacement!==null?"master-cancel-restart":"master-format-11"));
  }
  function focus(id){
    const target=panel.querySelector("#"+id);
    const control=choiceFocus(target);
    if(control&&!control.disabled&&control.getClientRects().length)control.focus({preventScroll:true});
    else panel.querySelector("#master-tab-"+tab)?.focus({preventScroll:true});
  }
  function render(focusId){
    if(careerScreen==="format"){drawCareerStart(focusId);return;}
    const fixture=current();
    panel.dataset.section=tab;
    const head=el("header","match-intro ml-header");
    const title=el("div");title.append(el("p","kicker","FOOTBALL GAME · "+formatLabel(league.format).toUpperCase()),el("h2","","Master League"));
    title.lastChild.id="master-title";
    const purse=el("strong","ml-coins",league.coins+" ◈");purse.setAttribute("aria-label",league.coins+" monete");
    const wallet=el("div","ml-wallet");
    const save=button(stored?"SALVATO ✓":"SALVA",()=>{
      stored=saveMasterLeague(storage,league);
      notice=stored?"Progressi salvati in questo browser.":"Salvataggio non disponibile in questo browser.";
      render("master-save");
    },"pixel-button","master-save");
    save.setAttribute("aria-label","Salva la Master League");
    wallet.append(purse,save);
    head.append(title,wallet,button("← MENU",exit,"pixel-button","master-back"));
    const switcher=el("nav","ml-tabs");switcher.setAttribute("aria-label","Sezioni Master League");
    for(const [i,[id,name]] of tabs.entries()){
      const control=button("",()=>{sound("select");tab=id;notice="";render("master-tab-"+id);},"pixel-button","master-tab-"+id);
      const number=el("span","ml-tab-index",String(i+1).padStart(2,"0"));
      number.setAttribute("aria-hidden","true");control.append(number,el("span","ml-tab-label",name));
      control.setAttribute("aria-pressed",String(tab===id));switcher.append(control);
    }
    const body=el("div","ml-body");body.id="master-body";
    if(tab==="market")drawMarket(body);
    else if(tab==="squad")drawSquad(body,fixture);
    else if(tab==="fixtures")drawCalendar(body,fixture);
    else if(tab==="development")drawDevelopment(body);
    else if(tab==="training")drawTraining(body);
    else if(tab==="records")drawRecords(body);
    else drawSeason(body,fixture);
    panel.replaceChildren(head,switcher,body);
    if(notice||!stored){
      const n=el("p","ml-status",notice||"Salvataggio non disponibile. I progressi restano solo finché tieni aperta la pagina.");
      n.setAttribute("role","status");body.prepend(n);
    }
    syncFootballChoices(panel);
    focus(focusId??(tab==="season"?"master-next":"master-tab-"+tab));
  }
  function start(f){
    if(!f||f.bye)return;
    sound("confirm");panel.hidden=true;
    prepare(masterRosterForMatch(league,0),masterRosterForMatch(league,f.opponentIndex),f,league.format);
  }
  function table(title,columns,rows){
    const node=el("table","ml-table");node.setAttribute("aria-label",title);
    const header=el("thead"), hr=el("tr");
    for(const text of columns){const th=el("th","",text);th.scope="col";hr.append(th);}
    header.append(hr);node.append(header);
    const body=el("tbody");
    for(const {values,own} of rows){
      const row=el("tr",own?"is-milan":"");
      for(const value of values)row.append(el("td","",String(value??"—")));
      body.append(row);
    }
    node.append(body);return node;
  }
  const slots=(desktop=8,portrait=6,short=4)=>innerHeight<480&&innerWidth>innerHeight?short:innerWidth<=620?portrait:desktop;
  compactLayout.addEventListener("change",()=>{if(!panel.hidden)render(choiceFor(document.activeElement)?.id||document.activeElement?.id||undefined);});
  function pageSection(key,rows,size,pageBeforeChange){
    const count=Math.max(1,Math.ceil(rows.length/size));
    const page=Math.min(count-1,Math.max(0,pages[key]??0));
    pages[key]=page;
    const controls=el("div","ml-pagination");
    const pageTo=(step,side)=>{
      pages[key]=Math.max(0,Math.min(count-1,page+step));
      pageBeforeChange?.();sound("select");render("ml-page-"+key+"-"+side);
    };
    const previous=button("◀",()=>pageTo(-1,"prev"),"pixel-button","ml-page-"+key+"-prev");
    const next=button("▶",()=>pageTo(1,"next"),"pixel-button","ml-page-"+key+"-next");
    previous.disabled=!page;next.disabled=page===count-1;
    previous.setAttribute("aria-label","Pagina precedente");next.setAttribute("aria-label","Pagina successiva");
    const countText=el("span","",count>1?String(page+1)+" / "+count+" · "+rows.length+" voci":rows.length+" voci");
    countText.setAttribute("aria-live","polite");
    controls.append(previous,countText,next);
    controls.hidden=count<2;
    return {controls,rows:rows.slice(page*size,(page+1)*size),page};
  }
  function drawSeason(body,f){
    const split=el("div","ml-layout"), block=el("section","ml-box ml-fixture");
    const ladder=masterStandings(league),rank=ladder.findIndex(row=>row.index===0);
    const date=f?.competition==="cup"?(f.stageName??f.name):f?"GIORNATA "+f.day+" / 30":"COMPLETATA";
    block.append(el("p","kicker","STAGIONE "+league.season+" · "+date));
    block.append(el("h3","",f?fixtureLine(f):"Fine stagione"));
    block.append(el("p","","Vittoria 3 ◈ · Pareggio 1 ◈ · Sconfitta 0 ◈"));
    let fn=()=>start(f), text="FORMAZIONE E PARTITA ▶";
    if(f?.bye){text="AVANZA AL PROSSIMO TURNO ▶";fn=()=>{update(advanceMasterBye(league,f.token));render();};}
    if(!f){
      text="NUOVA STAGIONE ▶";fn=()=>{update(startMasterSeason(league));render();};
      block.append(el("p","","Campione: "+label(ladder[0].index)+" · Milan: "+(rank+1)+"° posto"));
    }
    block.append(button(text,fn,"pixel-button prominent","master-next"),button("RICOMINCIA",newCareer,"pixel-button","master-restart"));
    const c=masterTeamCondition(league);
    const summary=el("div","ml-cards");
    const card=(title,value)=>{const a=el("div","ml-mini");a.append(el("span","",title),el("b","",value));return a;};
    summary.append(card("Posizione",(rank+1)+"ª · "+ladder[rank].points+" Pt"),card("Affiatamento",amount(c.cohesion)+"%"),
      card("Fatica media",amount(c.fatigue)+"%"),card("Indisponibili",String(c.unavailable??0)));
    block.append(summary);
    const recent=el("div","ml-recent");
    const played=[...league.results,...(masterCup(league).results??[])].filter(g=>g&&(g.home===0||g.away===0))
      .sort((a,b)=>a.round-b.round||Number(b.competition==="cup")-Number(a.competition==="cup")).slice(-5).reverse();
    const form=el("p","ml-recent-summary");form.append(el("b","","Ultimi cinque · "));
    for(const r of played){const margin=(r.home===0?1:-1)*(r.homeGoals-r.awayGoals);form.append(el("span",margin>0?"gain":margin<0?"loss":""," "+(margin>0?"V":margin<0?"S":"P")+" "));}
    if(played.length){recent.append(form);for(const r of played)recent.append(el("p","",scoreLine(r)));}
    else recent.append(el("p","","Nessuna partita disputata."));
    const growth=masterDevelopmentReport(league).filter(r=>r.overall>r.beforeOverall).sort((a,b)=>(b.overall-b.beforeOverall)-(a.overall-a.beforeOverall)).slice(0,3);
    if(growth.length)recent.append(el("p","ml-gain","In crescita: "+growth.map(r=>r.name+" +"+(r.overall-r.beforeOverall)+" OVR").join(", ")));
    const cup=masterCup(league);
    if(cup?.stageName||cup?.champion!=null)recent.append(el("p","","Coppa nazionale · "+(cup.champion!=null?label(cup.champion)+" campione":cup.stageName)));
    block.append(recent);
    const standings=el("section","ml-box ml-standings");standings.append(el("h3","","Classifica"),
      table("Classifica campionato",["#","Squadra","G","DR","Pt"],ladder.map((r,i)=>({own:r.index===0,
        values:[i+1,label(r.index),r.played,(r.goalDifference>0?"+":"")+r.goalDifference,r.points]}))));
    split.append(block,standings);body.append(split);
  }
  function drawCalendar(body,fixture){
    const split=el("div","ml-layout"), box=el("section","ml-box");box.append(el("h3","","Calendario del Milan"));
    const list=el("ol","ml-calendar");
    const days=Array.from({length:30},(_,i)=>i), size=slots(15,8,7);
    pages.calendar??=Math.floor((fixture?.round??0)/size);
    const section=pageSection("calendar",days,size);
    for(const i of section.rows){
      const game=masterFixtures(i).find(f=>f.home===0||f.away===0);
      const played=league.results.find(f=>f.round===i&&(f.home===0||f.away===0));
      const next=i===fixture?.round&&fixture?.competition!=="cup";
      const row=el("li",next?"is-next":"");
      if(next)row.setAttribute("aria-current","step");
      row.append(el("b","",String(i+1).padStart(2,"0")),el("span","",game?fixtureLine(game):"Riposo"),
        el("span","ml-calendar-result",played?played.homeGoals+" : "+played.awayGoals:game?"":"—"));
      list.append(row);
    }
    box.append(section.controls,list);split.append(box);
    const cup=masterCup(league), cupBox=el("section","ml-box");
    cupBox.append(el("h3","","Coppa nazionale"),el("p","kicker",cup?.champion!=null?label(cup.champion)+" CAMPIONE":cup?.stageName??"Non iniziata"));
    if(fixture?.competition==="cup")cupBox.append(el("p","ml-next",fixtureLine(fixture)+" · Prossima partita"));
    const cupResults=(cup?.results??[]).flat().filter(r=>r&&Number.isInteger(r.home)&&Number.isInteger(r.away));
    if(cupResults.length){
      const list=el("ol","ml-calendar ml-cup");
      const section=pageSection("cup",cupResults.slice().reverse(),slots(12,6,6));
      for(const r of section.rows){
        const row=el("li",r.home===0||r.away===0?"is-next":"");
        const winner=r.winner??r.advanced;
        const t=r.homeGoals===r.awayGoals&&winner!=null?scoreLine(r)+" · passa "+label(winner):scoreLine(r);
        row.append(el("small","",r.stageName??r.name??["Ottavi","Quarti","Semifinale","Finale"][r.stage]??"COPPA"),el("b","",t));list.append(row);
      }
      cupBox.append(section.controls,list);
    }else cupBox.append(el("p","","Le partite giocate compariranno qui."));
    split.append(cupBox);body.append(split);
  }
  function statusInfo(p){
    const mark=el("span","ml-form "+(formValue(p.form)>0?"gain":formValue(p.form)<0?"loss":""),formMark(p.form));
    mark.title="Forma";mark.setAttribute("aria-label","Forma "+(formValue(p.form)>0?"positiva":formValue(p.form)<0?"negativa":"stabile"));
    return mark;
  }
  function drawSquad(body,f){
    const split=el("div","ml-layout ml-detail-layout"), box=el("section","ml-box");
    box.append(el("h3","","Rosa del Milan"));
    if(f&&!f.bye)box.append(button("MODIFICA FORMAZIONE ▶",()=>start(f),"pixel-button prominent","master-next"));
    const list=el("div","ml-player-list");
    const club=milan(), starters=new Set(club.starters);
    const order=[...club.starters,...club.roster.map((_,i)=>i).filter(i=>!starters.has(i))];
    const section=pageSection("squad",order,slots(8,6,4));
    const player=section.rows.map(i=>club.roster[i]).find(p=>p.id===squadId)??club.roster[section.rows[0]];
    squadId=player?.id;
    for(const index of section.rows){
      const p=club.roster[index], q=profile(p), row=el("div","ml-player");
      const choose=button(p.name,()=>{squadId=p.id;notice="";render("ml-squad-"+p.id);},"ml-link","ml-squad-"+p.id);
      choose.append(el("small","",p.role+" · "+(starters.has(index)?"Titolare":"Panchina")+" · "+(q.injury>0?"Infortunato":q.suspension>0?"Squalificato":"Fatica "+amount(q.fatigue)+"%")));
      choose.setAttribute("aria-pressed",String(p===player));
      row.append(choose,statusInfo(q),el("span","ml-ovr",String(overall(q,p))));list.append(row);
    }
    box.append(section.controls,list);split.append(box);
    const detail=el("section","ml-box ml-scout");
    if(player){
      detail.append(playerCard(player));
      const canSell=canSellMasterPlayer(league,player.id);
      const fee=masterSalePrice(league,player.id);
      const release=button("VENDI · "+fee+" ◈",()=>confirmSale(detail,player,fee),"pixel-button","master-sell");
      release.disabled=!canSell;
      if(!canSell)release.title="Mantieni una formazione valida";
      detail.append(release);
    }
    split.append(detail);body.append(split);
  }
  function confirmSale(where,p,fee){
    where.querySelector(".ml-confirm")?.remove();
    const confirmation=el("div","ml-confirm");
    confirmation.append(el("p","","Vendere "+p.name+" per "+fee+" monete?"));
    confirmation.append(button("CONFERMA",()=>{
      const next=sellMasterPlayer(league,p.id);
      if(next!==league)squadId=null;
      change(next,p.name+" ceduto per "+fee+" monete.","Cessione non disponibile.","master-tab-squad");
    },"pixel-button prominent","master-confirm-sell"),button("ANNULLA",()=>{confirmation.remove();focus("master-sell");}));
    where.append(confirmation);confirmation.querySelector("button")?.focus({preventScroll:true});
  }
  function historyChart(data){
    if(!data?.length)return el("p","ml-note","Lo storico si aggiorna con partite e allenamenti.");
    const points=data.slice(-36), svgNS="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(svgNS,"svg");
    svg.setAttribute("viewBox","0 0 276 82");svg.setAttribute("role","img");
    svg.setAttribute("aria-label","Storico overall: da "+points[0].overall+" a "+points.at(-1).overall);
    svg.classList.add("ml-history-chart");
    const mk=(tag,attrs)=>{
      const x=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));return x;
    };
    const lo=Math.max(1,Math.min(...points.map(p=>p.overall))-6),hi=Math.min(99,Math.max(...points.map(p=>p.overall))+6);
    const scaled=points.map((p,i)=>[points.length<2?140:25+i*(240/(points.length-1)),69-(p.overall-lo)*55/(hi-lo)]);
    for(const y of [14,41,69])svg.append(mk("path",{d:"M25 "+y+" H265",class:"grid"}));
    for(const [y,value] of [[17,hi],[72,lo]]){const t=mk("text",{x:4,y});t.textContent=value;svg.append(t);}
    svg.append(mk("polyline",{points:scaled.map(p=>p.join(",")).join(" "),class:"line"}));
    const [cx,cy]=scaled.at(-1);svg.append(mk("circle",{cx,cy,r:3,class:"point"}));
    return svg;
  }
  function playerCard(p){
    const q=profile(p), card=el("div","ml-profile"), head=el("div","ml-profile-head");
    const title=el("div");
    title.append(el("h3","",p.name),el("p","ml-note",[p.role,q.age!=null?q.age+" anni":null,q.nationality].filter(Boolean).join(" · ")));
    head.append(title,el("span","ml-ovr","OVR "+overall(q,p)));
    card.append(head);
    if(compactLayout.matches){
      const on=!!detailTabs[tab];
      const buttonText=on?"← PROFILO":"ABILITÀ ▶";
      const toggle=button(buttonText,()=>{detailTabs[tab]=!on;sound("select");render("master-player-detail");},"pixel-button","master-player-detail");
      toggle.setAttribute("aria-label",on?"Mostra profilo giocatore":"Mostra abilità giocatore");
      card.append(toggle);
      if(on){
        card.append(attributeList(q.attributes,q.xp));
        return card;
      }
    }
    card.append(el("p","kicker",q.curve??"Sviluppo regolare"));
    const condition=el("div","ml-profile-conditions");condition.append(statusInfo(q),
      el("small","","Fatica "+amount(q.fatigue)+"%"),el("small","","Morale "+amount(q.morale)+"%"),
      el("small","",q.injury>0?"Infortunio · "+q.injury+" turni":q.suspension>0?"Squalifica · "+q.suspension+" turni":"Disponibile"));
    card.append(condition);
    if(q.potentialHint)card.append(el("p","ml-note","Potenziale: "+q.potentialHint));
    card.append(historyChart(q.history));
    if(!compactLayout.matches)card.append(attributeList(q.attributes,q.xp));
    return card;
  }
  function attributeList(values={},xp={},deltas={}){
    const list=el("ul","ml-attributes");
    for(const [key,name] of Object.entries(attributes)){
      const val=values[key];if(val==null&&!(key in xp)&&!(key in deltas))continue;
      const row=el("li",""), text=el("div","ml-attr-name");
      text.append(el("span","",name));
      const gain=xp[key]??0, delta=deltas[key]??0;
      text.append(el("b","",val==null?"—":String(integer(val))));
      if(gain>0||delta>0)text.append(el("small","ml-gain",[gain>0?"+"+amount(gain,2)+" XP":null,delta>0?"↑ "+amount(delta,2):null].filter(Boolean).join(" · ")));
      const bar=el("meter","ml-meter");bar.min=0;bar.max=val==null?1:99;bar.value=val==null?Math.min(1,gain):val;bar.setAttribute("aria-label",name+" "+(val==null?" — "+amount(gain,2)+" XP":val+" su 99"));
      row.append(text,bar);
      if(val!=null&&gain>0&&delta===0){
        const xpBar=el("meter","ml-meter ml-meter-xp");
        xpBar.min=0;xpBar.max=1;xpBar.value=Math.min(1,gain);
        xpBar.setAttribute("aria-label",name+" esperienza "+amount(gain,2));
        row.append(xpBar);
      }
      list.append(row);
    }
    return list;
  }
  function drawDevelopment(body){
    const split=el("div","ml-layout ml-detail-layout"), left=el("section","ml-box");
    left.append(el("h3","","Sviluppo dopo la partita"));
    const report=masterDevelopmentReport(league);
    if(!report.length){left.append(el("p","","Dopo la prima partita troverai qui minuti, voti e progressi per ogni giocatore."));body.append(left);return;}
    const section=pageSection("development",report,slots(8,6,4));
    const choice=section.rows.find(r=>r.id===devId)??section.rows[0]; devId=choice.id;
    const list=el("div","ml-player-list");
    for(const r of section.rows){
      const row=el("div","ml-player");
      const choose=button(r.name,()=>{devId=r.id;render("ml-dev-"+r.id);},"ml-link","ml-dev-"+r.id);
      choose.setAttribute("aria-pressed",String(choice===r));
      const total=Object.values(r.xp??{}).reduce((a,b)=>a+b,0);
      choose.append(el("small","",amount(r.minutes)+"′ · Voto "+amount(r.rating,1)));
      row.append(choose,el("span","ml-gain","+"+amount(total,2)+" XP"),el("span","ml-ovr",String(r.overall)));
      list.append(row);
    }
    left.append(section.controls,list);split.append(left);
    const box=el("section","ml-box ml-scout"), p=milan().roster.find(p=>p.id===choice.id);
    const q=p?profile(p):null, delta=(choice.overall??0)-(choice.beforeOverall??0);
    box.append(el("h3","",choice.name),el("p","kicker",amount(choice.minutes)+" MIN · VOTO "+amount(choice.rating,1)+" · OVR "+choice.beforeOverall+" → "+choice.overall));
    if(delta>0)box.append(el("strong","ml-gain","↑ "+delta+" OVR"));
    if(q)box.append(historyChart(q.history));
    box.append(attributeList(q?.attributes??{},choice.xp??{},choice.gains??{}));
    split.append(box);body.append(split);
  }
  function selectField(labelText,id,values,value,fn,restore=true){
    const lbl=el("label","",labelText), select=el("select");select.id=id;
    for(const [val,name] of values){const option=el("option","",name);option.value=String(val);select.append(option);}
    select.value=String(value);
    select.addEventListener("change",()=>{fn(select.value);if(restore)render(id);});
    lbl.append(select);return lbl;
  }
  function drawTraining(body){
    const split=el("div","ml-layout"), box=el("section","ml-box ml-training");
    box.append(el("h3","","Allenamento individuale"),el("p","","Una sessione per giornata. L’esperienza si accumula e fa crescere le abilità."));
    const p=milan().roster.find(p=>p.id===trainingId)??milan().roster[0];
    trainingId=p?.id;
    const available=el("div","ml-filters");
    available.append(
      selectField("Giocatore","master-training-player",milan().roster.map(p=>[p.id,p.name]),trainingId,next=>trainingId=Number(next)),
      selectField("Caratteristica","master-training-attr",Object.entries(attributes),trainingAttr,next=>trainingAttr=next),
    );
    box.append(available);
    if(p){
      const q=profile(p);
      box.append(el("p","ml-note",attributes[trainingAttr]+": "+(q.attributes[trainingAttr]??"—")+" · "+amount(q.xp[trainingAttr],2)+" XP"),
        button("ALLENA ▶",()=>{
          const next=trainMasterPlayer(league,p.id,trainingAttr);
          change(next,p.name+" ha lavorato su "+attributes[trainingAttr].toLowerCase()+".","Sessione non disponibile: già svolta o giocatore indisponibile.","master-training-player");
        },"pixel-button prominent","master-train"));
    }
    split.append(box);
    const detail=el("section","ml-box ml-scout");
    if(p)detail.append(playerCard(p));split.append(detail);body.append(split);
  }
  function drawMarket(body){
    const box=el("section","ml-box ml-market");
    const bar=el("div","ml-section-head");
    const filterCount=[seller!=="all",role!=="all",age!=="all",minimum!=="all",price!=="all",affordable,watched].filter(Boolean).length;
    bar.append(el("h3","",marketFilters?"Filtri mercato":"Calciomercato"),
      button(marketFilters?"← RISULTATI":"FILTRI"+(filterCount?" · "+filterCount:"")+" ▶",()=>{
        marketFilters=!marketFilters;sound("select");render("master-market-filters");
      },"pixel-button","master-market-filters"));
    box.append(bar);
    if(marketFilters){
    const filters=el("div","ml-filters");
    const reset=fn=>v=>{marketPage=0;scoutId=null;fn(v);};
    filters.append(
      selectField("Squadra","master-seller",[["all","Tutte"],[-1,"Svincolati"],...league.clubs.slice(1).map((c,i)=>[i+1,c.label])],seller,reset(v=>seller=v)),
      selectField("Ruolo","master-role",[["all","Tutti"],["POR","Portieri"],["D","Difensori"],["C","Centrocampisti"],["A","Attaccanti"]],role,reset(v=>role=v)),
      selectField("Età","master-age",[["all","Tutte"],["22","Fino a 22"],["29","23–29"],["30","30 e oltre"]],age,reset(v=>age=v)),
      selectField("Overall","master-ovr",[["all","Tutti"],["65","65+"],["75","75+"],["85","85+"]],minimum,reset(v=>minimum=v)),
      selectField("Prezzo max","master-price",[["all","Tutti"],["5","5 ◈"],["10","10 ◈"],["18","18 ◈"],["25","25 ◈"],["35","35 ◈"],["45","45 ◈"]],price,reset(v=>price=v)),
      selectField("Ordine","master-sort",[["price","Prezzo"],["ovr","Overall"],["age","Più giovani"],["value","Qualità/prezzo"]],sort,reset(v=>sort=v)),
    );
    const affordableButton=button(affordable?"ACQUISTABILI ✓":"SOLO ACQUISTABILI",()=>{
      affordable=!affordable;scoutId=null;marketPage=0;render("master-affordable");
    },"pixel-button","master-affordable");
    const watchButton=button(watched?"OSSERVATI ✓":"SOLO OSSERVATI",()=>{
      watched=!watched;scoutId=null;marketPage=0;render("master-watched");
    },"pixel-button","master-watched");
    affordableButton.setAttribute("aria-pressed",String(affordable));
    watchButton.setAttribute("aria-pressed",String(watched));
    const toggles=el("div","ml-actions ml-filter-toggles");
    toggles.append(affordableButton,watchButton,button("AZZERA FILTRI",()=>{
      seller=role=age=minimum=price="all";sort="price";watched=affordable=false;marketPage=0;scoutId=null;
      sound("select");render("master-market-filters");
    }));
    box.append(filters,toggles);body.append(box);return;
    }
    const list=masterMarket(league).map(({seller:i,player:p,price:cost})=>({i,p,cost,q:profile(p)}));
    const watchedIds=new Set(league.watchlist??[]);
    const rows=list.filter(({i,p,cost,q})=>
      (seller==="all"||i===Number(seller))&&(role==="all"||roleGroup(p.role)===role)&&
      (age==="all"||(age==="22"?q.age<=22:age==="29"?q.age>=23&&q.age<=29:q.age>=30))&&
      (minimum==="all"||overall(q,p)>=Number(minimum))&&(price==="all"||cost<=Number(price))&&
      (!affordable||canBuyMasterPlayer(league,i,p.id))&&(!watched||watchedIds.has(p.id)));
    rows.sort((a,b)=>(sort==="price"?a.cost-b.cost:sort==="ovr"?overall(b.q,b.p)-overall(a.q,a.p):
      sort==="age"?a.q.age-b.q.age:overall(b.q,b.p)/Math.max(1,b.cost)-overall(a.q,a.p)/Math.max(1,a.cost))||
      b.q.overall-a.q.overall||a.p.name.localeCompare(b.p.name,"it"));
    const pageSize=slots(8,5,4), pages=Math.max(1,Math.ceil(rows.length/pageSize));marketPage=Math.min(marketPage,pages-1);
    const shown=rows.slice(marketPage*pageSize,(marketPage+1)*pageSize), selection=shown.find(r=>r.p.id===scoutId)??shown[0];
    scoutId=selection?.p.id??null;
    const split=el("div","ml-layout ml-detail-layout ml-market-layout");
    const inventory=el("section","ml-box ml-inventory"), results=el("div","ml-player-list"), pagination=el("div","ml-pagination");
    const prev=button("◀",()=>{marketPage--;scoutId=null;sound("select");render("master-page-prev");},"pixel-button","master-page-prev");
    const next=button("▶",()=>{marketPage++;scoutId=null;sound("select");render("master-page-next");},"pixel-button","master-page-next");
    prev.disabled=marketPage<=0;next.disabled=marketPage>=pages-1;
    prev.setAttribute("aria-label","Pagina precedente");next.setAttribute("aria-label","Pagina successiva");
    pagination.append(prev,el("span","",rows.length+" giocatori · "+(marketPage+1)+" / "+pages),next);
    inventory.append(pagination);
    for(const {i,p,cost,q} of shown){
      const row=el("div","ml-player");
      const choose=button((watchedIds.has(p.id)?"★ ":"")+p.name,()=>{scoutId=p.id;notice="";render("ml-market-"+p.id);},"ml-link","ml-market-"+p.id);
      choose.setAttribute("aria-pressed",String(p.id===scoutId));
      choose.append(el("small","",label(i)+" · "+p.role+" · "+q.age+" anni"));
      row.append(choose,el("span","ml-ovr",String(overall(q,p))),el("strong","ml-price",cost+" ◈"));
      results.append(row);
    }
    if(!shown.length)results.append(el("p","","Nessun giocatore con questi filtri."));
    inventory.append(results);split.append(inventory);
    if(selection){
      const {p,i,cost}=selection, detail=el("section","ml-box ml-scout");
      const actions=el("div","ml-actions");
      const buy=button("COMPRA · "+cost+" ◈",()=>{
        const result=buyMasterPlayer(league,i,p.id);
        if(result!==league){scoutId=null;if(compareId===p.id)compareId=null;}
        change(result,p.name+" è un giocatore del Milan.","Acquisto non disponibile: verifica monete e giocatori rimasti.","master-market-filters");
      },"pixel-button prominent","master-buy");
      buy.setAttribute("aria-label","Compra "+p.name+" per "+cost+" monete");
      buy.disabled=!canBuyMasterPlayer(league,i,p.id);
      if(buy.disabled)buy.title=cost>league.coins?"Monete insufficienti":"La rosa del Milan o del venditore non consente il trasferimento";
      const watch=button(watchedIds.has(p.id)?"★ OSSERVATO":"☆ OSSERVA",()=>{
        update(toggleMasterWatch(league,p.id));render("master-watch");
      },"pixel-button","master-watch");
      watch.setAttribute("aria-pressed",String(watchedIds.has(p.id)));
      const compare=button(compareId===p.id?"✕ RIMUOVI CONFRONTO":"CONFRONTA",()=>{
        compareId=compareId===p.id?null:p.id;
        if(compareId)notice="Seleziona un altro giocatore per confrontarlo con "+p.name+".";
        else notice="";
        render("master-compare");
      },"pixel-button","master-compare");
      compare.setAttribute("aria-pressed",String(compareId===p.id));
      actions.append(buy,watch,compare);detail.append(actions,el("p","kicker",label(i)+" · "+cost+" ◈"));
      const target=list.find(({p})=>p.id===compareId);
      if(target&&compareId!==p.id)detail.append(comparePlayers(target.p,p));
      else detail.append(playerCard(p));
      split.append(detail);
    }
    box.append(split);body.append(box);
  }
  function comparePlayers(first,second){
    const a=profile(first), b=profile(second), comparison=el("section","ml-comparison");
    comparison.append(el("h3","","Confronto giocatori"),
      table("Confronto abilità",["Abilità",first.name,second.name],
        [{values:["Overall",overall(a,first),overall(b,second)]},{values:["Età",a.age,b.age]},...Object.entries(attributes).map(([k,name])=>({values:[name,a.attributes[k],b.attributes[k]]}))]));
    return comparison;
  }
  function drawRecords(body){
    const box=el("section","ml-box");
    box.append(el("h3","",archive?"Albo d’oro":"Statistiche stagione "+league.season));
    const filters=el("div","ml-tabs ml-inline-tabs");
    const groups=[["scorers","Marcatori"],["assists","Assist"],["keepers","Portieri"],["rated","Miglior voto"]];
    for(const [key,text] of [...groups,["archive","Archivio"]]){
      const control=button(text,()=>{archive=key==="archive";if(!archive)stat=key;render("master-records-"+key);},"pixel-button","master-records-"+key);
      control.setAttribute("aria-pressed",String(archive?key==="archive":stat===key));filters.append(control);
    }
    box.append(filters);
    if(archive){
      if(!league.archive.length)box.append(el("p","","Le stagioni concluse compariranno qui."));
      else {
        const history=league.archive.slice().reverse(), season=history.find(r=>r.season===archiveSeason)??history[0];
        const archivePart=pageSection("archive",history,slots(9,4,4));
        const rows=archivePart.rows.map(r=>({values:[r.season,label(r.champion),r.points,r.milanPosition+"º · "+r.milanPoints+" Pt",r.cupChampion!=null?label(r.cupChampion):"—"]}));
        box.append(archivePart.controls,table("Albo d’oro",["Stagione","Campione","Pt","Milan","Coppa"],rows));
        const pick=el("div","ml-filters");
        pick.append(selectField("Rivedi stagione","master-history-season",history.map(r=>[r.season,"Stagione "+r.season]),season.season,value=>{archiveSeason=Number(value);pages.archiveResults=0;}));
        box.append(pick);
        const detail=el("div","ml-layout"), summaries=el("section","ml-box");
        summaries.append(el("h3","","Premi individuali"));
        for(const [text,leader] of [["Migliore",season.best],["Capocannoniere",season.scorers?.[0]],["Assist",season.assists?.[0]],["Portiere",season.keepers?.[0]]])
          if(leader)summaries.append(el("p","",""+text+": "+leader.name+" · "+label(leader.club)));
        if(summaries.children.length===1)summaries.append(el("p","","Dati individuali non registrati per questa stagione."));
        const results=el("section","ml-box");results.append(el("h3","","Risultati del Milan"));
        const list=el("ol","ml-calendar");
        const games=[...(season.results??[]),...(season.cupResults??[])].filter(r=>r.home===0||r.away===0)
          .sort((a,b)=>a.round-b.round||Number(b.competition==="cup")-Number(a.competition==="cup"));
        const archiveResults=pageSection("archiveResults",games,slots(10,5,4));
        for(const r of archiveResults.rows){
          const row=el("li","");row.append(el("small","",r.competition==="cup"?"COPPA":String(r.round+1).padStart(2,"0")),
            el("b","",label(r.home)+" – "+label(r.away)),el("span","ml-calendar-result",r.homeGoals+" : "+r.awayGoals));
          list.append(row);
        }
        if(games.length)results.append(archiveResults.controls,list);
        else results.append(el("p","","Risultati non registrati nel vecchio salvataggio."));
        detail.append(summaries,results);box.append(detail);
      }
    }else {
      const field={scorers:"goals",assists:"assists",keepers:"saves",rated:"rating"}[stat], stats=masterSeasonStats(league)?.[stat]??[];
      const records=pageSection("records-"+stat,stats.slice(0,20).map((r,i)=>({own:r.club===0,values:[i+1,r.name,label(r.club),r.appearances,amount(r[field],1)]})),slots(12,9,7));
      if(records.rows.length)box.append(records.controls,table("Classifica "+groups.find(([k])=>k===stat)?.[1],["#","Giocatore","Squadra","G",{scorers:"Gol",assists:"Assist",keepers:"Parate",rated:"Voto"}[stat]],records.rows));
      else box.append(el("p","","Le statistiche si aggiornano dopo ogni giornata."));
    }
    body.append(box);
  }
  return {open,close(){panel.hidden=true;},get isOpen(){return !panel.hidden;},
    lineup(starters,formation,plan){return update(setMasterLineup(league,starters,formation,plan));},
    tactics(plan){return update(setMasterTactics(league,plan));},
    finish(f,milan,opponent,stats=[]){
      if(!f||!league)return null;
      const before=league.coins;
      const next=recordMasterResult(league,f.token,f.milanHome?milan:opponent,f.milanHome?opponent:milan,stats);
      if(!update(next))return null;
      const gain=league.coins-before;
      tab=masterDevelopmentReport(league).length?"development":"season";devId=null;
      notice="Risultato registrato · "+milan+" : "+opponent+" · +"+gain+" ◈";
      return gain;
    },
    navigate(delta,pointer,horizontal=false){
      if(pointer.navigatePopup(delta))return;
      pointer.hide();
      const current=choiceFor(document.activeElement);
      if(horizontal&&current){stepChoice(current,delta);return;}
      const items=[...panel.querySelectorAll("button:not(:disabled), select:not(:disabled)")]
        .map(choiceFocus).filter((e,i,a)=>e&&!e.disabled&&e.getClientRects().length&&a.indexOf(e)===i);
      const i=items.indexOf(choiceFocus(document.activeElement));
      items[(i<0?(delta>0?0:items.length-1):(i+delta+items.length)%items.length)]?.focus();
    },
    accept(pointer){
      if(pointer.accept())return;
      const target=document.activeElement;
      if(target?.tagName==="BUTTON")target.click();
    }};
}
