import test from "node:test";
import assert from "node:assert/strict";
import {mountTouchControls} from "../src/touch.ts";

function fixture(){
  const nodes=new Map();
  function node(selector){
    if(nodes.has(selector)) return nodes.get(selector);
    const handlers=new Map(), captures=new Set();
    const el={
      dataset:{}, style:{setProperty(){}},
      addEventListener(type,fn){handlers.set(type,fn);},
      getBoundingClientRect(){return {left:0,top:0,width:100,height:100};},
      setPointerCapture(id){captures.add(id);}, hasPointerCapture(id){return captures.has(id);},
      releasePointerCapture(id){captures.delete(id);}, setAttribute(){}, removeAttribute(){}, toggleAttribute(){},
      querySelector:node,
      send(type,pointerId,clientX=50,clientY=50){
        handlers.get(type)({pointerId,clientX,clientY,button:0,preventDefault(){}});
      },
    };
    nodes.set(selector,el); return el;
  }
  return node;
}
test("a dual-stick game still receives one action edge, including while both sticks are held",()=>{
  const node=fixture();
  const previous=Object.getOwnPropertyDescriptor(globalThis,"document");
  Object.defineProperty(globalThis,"document",{configurable:true,value:{querySelector:node}});
  try{
    const touch=mountTouchControls(()=>{});
    touch.show({axis:"both",aim:"PROFONDITÀ",a:"STORMO"});
    node("#touch-move").send("pointerdown",1,85,50);
    node("#touch-aim").send("pointerdown",2,50,12);
    node("#touch-a").send("pointerdown",3);
    assert(touch.state.move.x>.6 && touch.state.aim.y<-.6);
    assert.deepEqual([...touch.held],["a"]);
    assert.deepEqual([...touch.pressed],["a"]);
    touch.pressed.clear();
    node("#touch-a").send("pointermove",3,49,49);
    assert.equal(touch.pressed.size,0);
    node("#touch-a").send("pointerup",3);
    assert.equal(touch.held.size,0);
    node("#touch-a").send("pointerdown",4);
    assert(touch.pressed.has("a"));
    touch.show({axis:"both",aim:"VOLA",a:"CORRI",pressure:true});
    node("#touch-a").send("pointerdown",5,50,10);
    assert(touch.pressure.a>.85 && touch.held.has("a"));
    node("#touch-a").send("pointerup",5);
    assert.equal(touch.pressure.a,0);
  }finally{
    if(previous)Object.defineProperty(globalThis,"document",previous);else delete globalThis.document;
  }
});
