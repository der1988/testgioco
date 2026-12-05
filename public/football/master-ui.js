import {masterClubs} from "./master-rosters.js?v=master1";
import {createMasterLeague,loadMasterLeague,saveMasterLeague,masterStandings,masterNext,masterPrice,masterFixtures,canBuyMasterPlayer,
  recordMasterResult,advanceMasterBye,buyMasterPlayer,startMasterSeason,setMasterLineup} from "./master-league.js?v=master1";
import {playerOverall} from "./match-overall.js?v=ovr1";

export function createMasterMenu({prepare,exit,sound}){
  let storage;
  try{storage=window.localStorage;}catch{}
  let league, stored=true, tab="season", seller="all", role="all", affordable=false;
  const panel=document.createElement("section");
  panel.id="master-league";panel.hidden=true;panel.setAttribute("aria-labelledby","master-title");
  const shell=document.querySelector("#match-setup");
  shell.before(panel);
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
  const current=()=>masterNext(league);
  const label=i=>league.clubs[i]?.label??"";
  function open(){
    if(!league){
      try{league=loadMasterLeague(storage,masterClubs);}catch{}
      league??=createMasterLeague(masterClubs);
      stored=saveMasterLeague(storage,league);
    }
    panel.hidden=false;render();
  }
  const focus=id=>panel.querySelector("#"+id)?.focus({preventScroll:true});
  function render(focusId){
    const fixture=current();
    const head=el("header","match-intro");
    const title=el("div");title.append(el("p","kicker","FOOTBALL GAME · CAMPIONATO"),el("h2","","Master League"));
    title.lastChild.id="master-title";
    const purse=el("strong","ml-coins",league.coins+" ◈");purse.setAttribute("aria-label",league.coins+" monete");
    head.append(title,purse,button("← MENU",exit,"pixel-button","master-back"));
    const switcher=el("nav","ml-tabs");
    for(const [id,name] of [["season","Campionato"],["fixtures","Calendario"],["squad","Rosa"],["market","Mercato"]]){
      const control=button(name,()=>{sound("select");tab=id;render("master-tab-"+id);},"pixel-button","master-tab-"+id);
      control.setAttribute("aria-pressed",String(tab===id));switcher.append(control);
    }
    const body=el("div","ml-body");body.id="master-body";
    if(tab==="market")drawMarket(body);
    else if(tab==="squad")drawSquad(body,fixture);
    else if(tab==="fixtures")drawCalendar(body,fixture);
    else drawSeason(body,fixture);
    panel.replaceChildren(head,switcher,body);
    if(!stored)announce("Salvataggio non disponibile in questo browser. I progressi restano solo finché tieni aperta la pagina.");
    focus(focusId??(tab==="season"?"master-next":"master-tab-"+tab));
  }
  function fixtureLine(f){
    return f.bye?"Il Milan riposa":label(f.home)+"  vs  "+label(f.away);
  }
  function start(f){
    if(!f||f.bye)return;
    sound("confirm");panel.hidden=true;prepare(league.clubs[0],league.clubs[f.opponentIndex],f);
  }
  function drawSeason(body,f){
    const split=el("div","ml-layout"), block=el("section","ml-box ml-fixture");
    block.append(el("p","kicker",f?"STAGIONE "+f.season+" · GIORNATA "+f.day+" / 30":"STAGIONE "+league.season+" · COMPLETATA"));
    block.append(el("h3","",f?fixtureLine(f):"Fine stagione"));
    block.append(el("p","","Vittoria 3 ◈ · Pareggio 1 ◈ · Sconfitta 0 ◈"));
    let handler=()=>start(f), btn="FORMAZIONE E PARTITA ▶";
    if(f?.bye){btn="AVANZA AL PROSSIMO TURNO ▶";handler=()=>{update(advanceMasterBye(league,f.token));render();};}
    if(!f){
      btn="NUOVA STAGIONE ▶";handler=()=>{update(startMasterSeason(league));render();};
      const final=masterStandings(league), position=final.findIndex(row=>row.index===0);
      block.append(el("p","","Campione: "+label(final[0].index)+" · Milan: "+(position+1)+"° posto"));
    }
    const last=league.archive.at(-1);
    if(last)block.append(el("p","ml-previous","Stagione "+last.season+": "+label(last.champion)+" campione · Milan "+last.milanPosition+"°"));
    block.append(button(btn,handler,"pixel-button prominent","master-next"));
    const recent=el("div","ml-recent");
    const played=league.results.filter(g=>g&&(g.home===0||g.away===0)).slice(-4).reverse();
    if(played.length){
      recent.append(el("h4","","Ultime partite"));
      for(const row of played)recent.append(el("p","",label(row.home)+" "+row.homeGoals+" : "+row.awayGoals+" "+label(row.away)));
      block.append(recent);
    }
    const table=el("table","ml-table");table.setAttribute("aria-label","Classifica");
    const header=el("thead"), hr=el("tr");
    for(const title of ["#","Squadra","G","DR","Pt"])hr.append(el("th","",title));
    header.append(hr);table.append(header);
    const rows=el("tbody");
    masterStandings(league).forEach((row,i)=>{
      const tr=el("tr",row.index===0?"is-milan":"");
      for(const value of [i+1,label(row.index),row.played,row.goalDifference>0?"+"+row.goalDifference:row.goalDifference,row.points])tr.append(el("td","",String(value)));
      rows.append(tr);
    });
    table.append(rows);
    const standings=el("section","ml-box ml-standings");standings.append(el("h3","","Classifica"),table);
    split.append(block,standings);body.append(split);
  }
  function drawCalendar(body,fixture){
    const box=el("section","ml-box");box.append(el("h3","","Calendario del Milan"));
    const list=el("ol","ml-calendar");
    for(let i=0;i<30;i++){
      const game=masterFixtures(i).find(f=>f.home===0||f.away===0);
      const played=league.results.find(f=>f.round===i&&(f.home===0||f.away===0));
      const row=el("li",i===fixture?.round?"is-next":"");
      if(i===fixture?.round)row.setAttribute("aria-current","step");
      row.append(el("b","",String(i+1).padStart(2,"0")),el("span","",game?fixtureLine(game):"Riposo"),
        el("span","ml-calendar-result",played?played.homeGoals+" : "+played.awayGoals:game?"":"—"));
      list.append(row);
    }
    box.append(list);body.append(box);
    requestAnimationFrame(()=>{
      if(tab==="fixtures"&&fixture&&list.isConnected){
        const next=list.querySelector(".is-next");
        if(next)list.scrollTop=next.offsetTop-list.offsetTop-list.clientHeight*.35;
      }
    });
  }
  function drawSquad(body,f){
    const box=el("section","ml-box");box.append(el("h3","","Rosa del Milan"));
    if(f&&!f.bye)box.append(button("MODIFICA FORMAZIONE ▶",()=>start(f),"pixel-button prominent","master-next"));
    const list=el("div","ml-player-list");
    const milan=league.clubs[0];
    const starters=new Set(milan.starters);
    const order=[...milan.starters,...milan.roster.map((_,i)=>i).filter(i=>!starters.has(i))];
    for(const index of order){
      const p=milan.roster[index], row=el("div","ml-player");
      row.append(el("b","",p.name),el("small","",p.role+" · "+(starters.has(index)?"Titolare":"Panchina")),el("span","ml-ovr",String(playerOverall(p))));
      list.append(row);
    }
    box.append(list);body.append(box);
  }
  function selectField(labelText,id,values,value,change){
    const lbl=el("label","",labelText), select=el("select");select.id=id;
    for(const [val,name] of values){const option=el("option","",name);option.value=String(val);select.append(option);}
    select.value=value;
    select.addEventListener("change",()=>{change(select.value);render(id);});
    lbl.append(select);return lbl;
  }
  function drawMarket(body){
    const box=el("section","ml-box ml-market");
    box.append(el("h3","","Mercato"),el("p","","Il prezzo è quello esposto: niente trattative. Gli acquisti entrano in rosa e lasciano il club di partenza."));
    const filters=el("div","ml-filters");
    filters.append(selectField("Squadra","master-seller",[["all","Tutte"],...league.clubs.slice(1).map((c,i)=>[i+1,c.label])],seller,value=>seller=value));
    filters.append(selectField("Ruolo","master-role",[["all","Tutti"],["POR","Portieri"],["D","Difensori"],["C","Centrocampisti"],["A","Attaccanti"]],role,value=>role=value));
    const coinButton=button(affordable?"Solo acquistabili ✓":"Tutte le fasce di prezzo",()=>{
      affordable=!affordable;render("master-affordable");
    },"pixel-button","master-affordable");coinButton.setAttribute("aria-pressed",String(affordable));filters.append(coinButton);
    box.append(filters);
    const selected=league.clubs.flatMap((c,i)=>i===0||seller!=="all"&&Number(seller)!==i?[]:c.roster.map(p=>({p,i,cost:masterPrice(p)})))
      .filter(({p,i})=>(role==="all"||marketRole(p.role)===role)&&(!affordable||canBuyMasterPlayer(league,i,p.id)))
      .sort((a,b)=>a.cost-b.cost||playerOverall(b.p)-playerOverall(a.p)||a.p.name.localeCompare(b.p.name,"it"));
    const list=el("div","ml-player-list");
    for(const {p,i,cost} of selected){
      const row=el("div","ml-player"), details=el("div");
      details.append(el("b","",p.name),el("small","",label(i)+" · "+p.role));row.append(details,el("span","ml-ovr",String(playerOverall(p))));
      const control=button(cost+" ◈",()=>{
        const ok=update(buyMasterPlayer(league,i,p.id));sound(ok?"confirm":"back");
        render("master-seller");
        announce(ok?p.name+" è un giocatore del Milan.":"Acquisto non disponibile: verifica monete e giocatori rimasti.");
      });
      control.setAttribute("aria-label","Compra "+p.name+" per "+cost+" monete");
      control.disabled=!canBuyMasterPlayer(league,i,p.id);
      if(control.disabled)control.title=cost>league.coins?"Monete insufficienti":"La rosa del Milan o del venditore non consente il trasferimento";
      row.append(control);list.append(row);
    }
    if(!selected.length)list.append(el("p","","Nessun giocatore con questi filtri."));
    box.append(list);body.append(box);
  }
  function marketRole(role){
    if(role==="POR")return role;
    if(/^(DC|TD|TS|DF|LIB)$/.test(role))return "D";
    if(/^(ATT|P|SP|PC|CF|AD|AS|SS|ALA|ST)$/.test(role))return "A";
    return "C";
  }
  function announce(s){
    const n=el("p","ml-status",s);n.setAttribute("role","status");panel.querySelector(".ml-box")?.prepend(n);
  }
  return {open,close(){panel.hidden=true;},get isOpen(){return !panel.hidden;},
    lineup(starters,formation){return update(setMasterLineup(league,starters,formation));},
    finish(f,milan,opponent){
      if(!f||!league)return null;
      const before=league.coins;
      const next=recordMasterResult(league,f.token,f.milanHome?milan:opponent,f.milanHome?opponent:milan);
      if(!update(next))return null;
      tab="season";return league.coins-before;
    },
    navigate(delta,pointer){
      if(pointer.navigatePopup(delta))return;
      pointer.hide();
      const items=[...panel.querySelectorAll("button:not(:disabled), select:not(:disabled)")];
      const i=items.indexOf(document.activeElement);
      items[(i<0?(delta>0?0:items.length-1):(i+delta+items.length)%items.length)]?.focus();
    },
    accept(pointer){
      if(pointer.accept())return;
      const target=document.activeElement;
      if(target?.tagName==="SELECT")pointer.open(target);
      else if(target?.tagName==="BUTTON")target.click();
    }};
}
