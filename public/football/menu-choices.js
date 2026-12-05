/* Replace every dropdown with inline pixel controls; the form still owns the
 * option values and change events used by the game and by saved careers. */
const controls=new WeakMap(), sources=new WeakMap();
let onSound=()=>{}, observed;
const sourceSelector="select:not([multiple])";
function titleOf(select){
  const label=select.getAttribute("aria-label")||select.labels?.[0]?.firstChild?.textContent||
    select.closest("label")?.firstChild?.textContent||"Valore";
  return label.trim()||"Valore";
}
function optionsOf(select){
  return Array.from(select.options).filter(o=>!o.disabled&&!o.hidden);
}
export function choiceFor(target){
  if(target?.tagName==="SELECT")return target;
  return sources.get(target?.closest?.("[data-inline-choice]"))??null;
}
export function choiceFocus(target){
  const source=choiceFor(target);
  return source?controls.get(source)?.primary??source:target;
}
function changeTo(source,index){
  if(!source||source.disabled)return false;
  const option=source.options[index];
  if(!option||option.disabled||option.hidden||source.selectedIndex===index)return false;
  source.selectedIndex=index;
  onSound("adjust");
  sync(source);
  source.dispatchEvent(new Event("change",{bubbles:true}));
  // A transfer, lineup swap or filter may have rebuilt that very control.
  if(source.isConnected)sync(source);
  return true;
}
export function stepChoice(source,step){
  if(!source||source.disabled||!step)return false;
  const options=optionsOf(source);
  if(options.length<2)return false;
  const i=options.findIndex(o=>o.index===source.selectedIndex);
  const next=i<0?(step>0?0:options.length-1):(i+Math.sign(step)+options.length)%options.length;
  return changeTo(source,options[next].index);
}
function button(document,cls,label){
  const node=document.createElement("button");
  node.type="button";node.className=cls;node.textContent=label;return node;
}
function sync(select){
  if(!select.isConnected)return;
  let instance=controls.get(select);
  if(!instance){
    const wrapper=select.ownerDocument.createElement("span");
    wrapper.className="football-choice";wrapper.setAttribute("data-inline-choice","");
    wrapper.setAttribute("role","group");
    select.after(wrapper);
    select.tabIndex=-1;select.classList.add("football-choice-source");
    select.setAttribute("aria-hidden","true");
    instance={wrapper,signature:"",primary:null};
    controls.set(select,instance);sources.set(wrapper,select);
    wrapper.addEventListener("pointerdown",()=>{if(select.disabled)onSound("disabled");});
    wrapper.addEventListener("keydown",event=>{
      if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
      event.stopPropagation();event.preventDefault();
      if(event.key==="Home"||event.key==="End"){
        const opts=optionsOf(select);
        const next=event.key==="Home"?opts[0]:opts.at(-1);
        if(next)changeTo(select,next.index);
      }else stepChoice(select,event.key==="ArrowLeft"?-1:1);
      if(select.isConnected)choiceFocus(select)?.focus({preventScroll:true});
    });
  }
  const {wrapper}=instance;
  const label=titleOf(select), all=optionsOf(select), doc=select.ownerDocument;
  const direct=select.id!=="match-difficulty"&&all.length>1&&all.length<=3&&
    all.every(o=>o.textContent.trim().length<=10)&&all.reduce((total,o)=>total+o.textContent.trim().length,0)<=22;
  const signature=JSON.stringify([label,direct,all.map(o=>[o.index,o.textContent]),select.disabled]);
  wrapper.hidden=select.hidden||all.length===0;
  if(instance.signature!==signature){
    const at=wrapper.contains(doc.activeElement);
    instance.signature=signature;
    wrapper.setAttribute("aria-label",label);wrapper.dataset.choiceType=direct?"pills":"stepper";
    wrapper.replaceChildren();instance.primary=null;
    if(direct){
      for(const option of all){
        const pill=button(doc,"choice-pill",option.textContent);
        pill.dataset.option=String(option.index);pill.disabled=select.disabled;
        pill.addEventListener("click",event=>{event.preventDefault();changeTo(select,option.index);});
        wrapper.append(pill);
      }
    }else{
      const prev=button(doc,"choice-arrow","◀"), next=button(doc,"choice-arrow","▶");
      const current=button(doc,"choice-current","");
      const name=doc.createElement("span"), count=doc.createElement("small");
      count.setAttribute("aria-hidden","true");current.append(name,count);
      prev.tabIndex=next.tabIndex=-1;
      prev.setAttribute("aria-label",label+": precedente");next.setAttribute("aria-label",label+": successivo");
      for(const [el,d] of [[prev,-1],[next,1],[current,1]]){
        el.disabled=select.disabled||all.length<2;
        el.addEventListener("click",event=>{event.preventDefault();stepChoice(select,d);});
      }
      wrapper.append(prev,current,next);
      instance.primary=current;instance.current=name;instance.count=count;
    }
    instance.restore=at;
  }
  if(direct){
    for(const node of wrapper.children){
      const on=Number(node.dataset.option)===select.selectedIndex;
      node.setAttribute("aria-pressed",String(on));
      node.tabIndex=on?0:-1;
      if(on)instance.primary=node;
    }
    instance.primary??=wrapper.firstElementChild;
  }else if(instance.primary){
    const value=select.selectedOptions[0]?.textContent?.trim()??"—";
    const i=all.findIndex(o=>o.index===select.selectedIndex);
    const counter=all.length>6&&i>=0?(i+1)+"/"+all.length:"";
    if(instance.current.textContent!==value)instance.current.textContent=value;
    if(instance.count.textContent!==counter)instance.count.textContent=counter;
    instance.count.hidden=!counter;
    instance.primary.setAttribute("aria-label",label+": "+value+(counter?" ("+counter+")":""));
    instance.primary.title=value;
  }
  if(instance.restore){instance.restore=false;instance.primary?.focus({preventScroll:true});}
}
export function syncFootballChoices(root=observed){
  if(!root)return;
  if(root.matches?.(sourceSelector))sync(root);
  for(const select of root.querySelectorAll(sourceSelector))sync(select);
}
export function installFootballChoices(root,sound){
  observed=root;if(sound)onSound=sound;
  syncFootballChoices();
  root.addEventListener("change",event=>{
    if(event.target.tagName==="SELECT")sync(event.target);
  });
  const observer=new MutationObserver(records=>{
    if(records.some(r=>!r.target.closest?.("[data-inline-choice]")))syncFootballChoices();
  });
  const panels=root.querySelectorAll("#match-setup,#drill-setup,#freekick-setup,#master-league");
  for(const panel of panels)observer.observe(panel,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","disabled","selected"]});
  return ()=>observer.disconnect();
}
