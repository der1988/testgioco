import {mountPlayPause} from "../play-pause.js?v=1";
import { keyboard as K, directions, movement } from "../keyboard-layout.js";
import { flyTargeting } from "./targeting.js";
import { aquarium, beetleRace, gnats, stickHunter } from "./nature.js";
import { samplePlayStation } from "./spider-vs-fly/pad-controls.js";
import {
  birdWorld,
  flyWorld,
  stickWorld,
} from "./simulation.js";
import { specimens, specimenKinds } from "./specimens.js";
import { collectionAnimals } from "./collections/index.js";
import { smallAnimals as originalAnimals, smallAnimalPreviewRenderer } from "./small-animals.js";
import { readPressures, touchPressure } from "./pressure.js";
import {
  habitat,
  line,
  rect,
  drawBird,
  drawMeadow,
} from "./art.js";
import { spiderWorld, WIDTH, HEIGHT } from "./web.js";
import { renderHunt } from "./spider-vs-fly/hunt-render.js";
import { drawAquariumRoom, drawRasbora } from "./aquarium-art.js";
import { drawMeadowRoom, drawMeadowLedge, drawMeadowHopper, drawMeadowForeground } from "./meadow-art.js";
import { drawBeetleRoom } from "./beetle-art.js";
import { drawStickRoom, drawStickAnimal } from "./stick-art.js";
import { drawFlyRoom, drawFlyAnimal } from "./fly-art.js";
import { classicHabitatPreviews } from "./classic-habitat-art.js";
import { hopWorld, ledges, ledgeHeight } from "./jump.js";
import { labSound } from "./sound.js";
import { padMenuIntent } from "./navigation.js";
import { habitatPadGuide } from "./playstation-guide.js";
let borrowedAudio;
try {
  if (window.parent && window.parent !== window)
    borrowedAudio = window.parent[Symbol.for("moonybaboon.lab.audioContext")]?.();
} catch {} // standalone and cross-origin frames create their own audio context
const audio = labSound(undefined, borrowedAudio);
const $ = (id) => document.getElementById(id),
  roomStatus = $("room-status"),
  grid = $("grid"),
  stage = $("stage"),
  c = $("screen"),
  g = c.getContext("2d"),
  keys = new Set();
// Renderer-space cues still work, but all written controls live below the canvas.
g.fillText = g.strokeText = () => {};
const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
const route = params.get("specimen");
const requestedSpecimen = route !== null && /^\d+$/.test(route) ? Number(route) : -1;
// The former mantis shrimp link now opens the unified crustacean habitat.
const specimen = requestedSpecimen === 41 ? 38 : requestedSpecimen;
const smallAnimals = {...originalAnimals, ...collectionAnimals};
const embedded =
  specimenKinds.includes(specimen) && window.parent && window.parent !== window;
if (embedded) document.body.classList.add("embedded");
let id = -1;
let last = 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let selected = 0;
const buttons = [];
const drawSmallPreview = smallAnimalPreviewRenderer(document.createElement("canvas"));
const previewSpider = spiderWorld(42).run;
const previews = specimens.map((v, k) => {
  const button = document.createElement("button"),
    preview = document.createElement("canvas");
  preview.width = 120;
  preview.height = 66;
  preview.setAttribute("aria-hidden", "true");
  button.append(preview, String(k + 1).padStart(2, "0") + " " + v[0]);
  const goal = document.createElement("span");
  goal.textContent = v[2];
  const controls = document.createElement("small");
  controls.textContent = v[3];
  button.append(goal, controls);
  button.onclick = () => {
    select(k);
    open(k);
  };
  button.onfocus = () => select(k);
  buttons.push(button);
  grid.append(button);
  return preview.getContext("2d");
});
function select(index, focus = false) {
  selected = index;
  buttons.forEach((button, j) => {
    button.tabIndex = j === index ? 0 : -1;
    button.classList?.toggle("selected", j === index);
  });
  if (focus) {
    buttons[index].focus?.({ preventScroll: true });
    buttons[index].scrollIntoView?.({ block: "nearest" });
  }
}
function navigate(dx, dy) {
  const count = Math.max(
    1,
    getComputedStyle(grid).gridTemplateColumns.split(" ").length,
  );
  const x = selected % count;
  if (dx) {
    const row = selected - x;
    const columns = Math.min(count, buttons.length - row);
    select(row + ((x + dx + columns) % columns), true);
  } else {
    const rows = Math.ceil(buttons.length / count);
    let next = selected;
    do {
      next = ((Math.floor(next / count) + dy + rows) % rows) * count + x;
    } while (next >= buttons.length);
    select(next, true);
  }
}
let web,
  hopper,
  bird,
  animal,
  swarm,
  hunter,
  timeAlive = 0;
const flyFood = Array.from({ length: 12 }, (_, i) => ({
  x: 30 + ((i * 43) % 260),
  y: 33 + ((i * 31) % 123),
  cool: 0,
}));
let targeting = flyTargeting();
let hopStride = 0;
let spiderPaused = false;
let optionsHeld = false;
let touchDirection,
  touchLeft,
  leftPointer,
  aimPointer,
  spiderShoulders,
  padState = {};
const aimPad = $("touch-direction");
const leftPad = $("touch-left-specimen");
function pointerVector(pad, event, normalized = true) {
  const box = pad.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * 2 - 1;
  const y = ((event.clientY - box.top) / box.height) * 2 - 1;
  const length = Math.hypot(x, y);
  const scale = normalized ? Math.max(1, length) : 1;
  return length > 0.18 ? { x: x / scale, y: y / scale } : undefined;
}
function aimTouch(event) {
  const animal = smallAnimals[id];
  const independent = animal?.dual || animal?.aim;
  const vector = pointerVector(aimPad, event, Boolean(independent));
  if (vector || independent) touchDirection = vector;
}
aimPad.onpointerdown = (event) => {
  event.preventDefault();
  aimPointer = event.pointerId;
  aimPad.setPointerCapture(aimPointer);
  aimTouch(event);
};
aimPad.onpointermove = (event) => {
  if (event.pointerId === aimPointer) aimTouch(event);
};
leftPad.onpointerdown = (event) => {
  event.preventDefault();
  leftPointer = event.pointerId;
  leftPad.setPointerCapture(leftPointer);
  touchLeft = pointerVector(leftPad, event);
};
leftPad.onpointermove = (event) => {
  if (event.pointerId === leftPointer) touchLeft = pointerVector(leftPad, event);
};
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  aimPad.addEventListener?.(type, (event) => {
    if (event.pointerId === aimPointer) {
      aimPointer = undefined;
      if (id === 1 || id === 5 || id === 10 || smallAnimals[id]?.dual || smallAnimals[id]?.aim) touchDirection = undefined;
    }
  });
  leftPad.addEventListener?.(type, (event) => {
    if (event.pointerId === leftPointer) {
      leftPointer = undefined;
      touchLeft = undefined;
    }
  });
}
const soundKey = "moonybaboon.micro.audio";
function syncSoundPreferences() {
  try {
    const value = JSON.parse(localStorage.getItem(soundKey) || "null") ?? {volume:.65,muted:false};
    audio.setPreferences(value);
    return value;
  } catch { return {volume:.65,muted:false}; }
}
syncSoundPreferences();
window.addEventListener?.("storage",(event)=>{ if(event.key===soundKey) syncSoundPreferences(); });
window.addEventListener?.("pagehide",()=>audio.dispose());
select(0);
const touchPads = [$("pressure-r"), $("pressure-l")];
const touchTriggers = touchPads.map(() => ({ value: 0, pending: 0, pointer: undefined }));
let pressures = {};
function clearPressure() {
  pressures = {};
  for (const [j, trigger] of touchTriggers.entries()) {
    trigger.value = trigger.pending = 0;
    trigger.pointer = undefined;
    touchPads[j].style?.setProperty("--pressure", "0%");
  }
}
touchPads.forEach((element, index) => {
  const trigger = touchTriggers[index];
  const update = event => {
    const rect = element.getBoundingClientRect();
    trigger.value = touchPressure(event.clientY, rect.top, rect.height);
    element.style?.setProperty("--pressure", `${trigger.value * 100}%`);
  };
  element.onpointerdown = event => {
    event.preventDefault();
    audio.enable();
    trigger.pointer = event.pointerId;
    element.setPointerCapture(trigger.pointer);
    update(event);
    trigger.pending = trigger.value;
  };
  element.onpointermove = event => {
    if (trigger.pointer === event.pointerId) update(event);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    element.addEventListener?.(type, event => {
      if (trigger.pointer !== event.pointerId) return;
      trigger.pointer = undefined;
      trigger.value = 0;
      if (type === "pointerup") audio.enable();
      else trigger.pending = 0;
      element.style?.setProperty("--pressure", "0%");
    });
});
const touchKeys = new Set();
let tapAction = false;
let tapFix = false;
let tapFlight = false;
for (const button of document.querySelectorAll("[data-key]")) {
  const code = button.dataset.key;
  button.onpointerdown = (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    const key = id === 10 && code === "KeyX" ? "KeyC" : code;
    touchKeys.add(key);
    if (key === "KeyC") tapFlight = true;
    if (code === "KeyX" && smallAnimals[id]?.tapAction) tapAction = true;
    if (code === "KeyZ" && smallAnimals[id]?.fix) tapFix = true;
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    button.addEventListener(type, () => {
      touchKeys.delete(code);
      if (code === "KeyX") touchKeys.delete("KeyC");
    });
}
const key = (code) => keys.has(code);
const actionHeld = () => key(K.r2) || touchKeys.has("KeyX");
const fixHeld = () => key(K.r1) || touchKeys.has("KeyZ");
const flightHeld = () => key(K.l2) || touchKeys.has("KeyC");
function reset() {
  roomStatus.textContent = "";
  roomStatus.hidden = true;
  targeting = flyTargeting();
  tapAction = false;
  tapFix = false;
  tapFlight = false;
  clearPressure();
  audio.chase(false);
  spiderShoulders = undefined;
  spiderPaused = false;
  web =
    id === 0
      ? spiderWorld(undefined, (event) => audio.play(0, event === "catch" ? "caught" : event === "collect" ? "delivery" : event), { simulation: true })
      : undefined;
  hopper = id === 1 ? hopWorld({ sling: true }) : undefined;
  bird = id === 1 ? birdWorld() : undefined;
  swarm = gnats();
  hunter = stickHunter();
  timeAlive = 0;
  animal = smallAnimals[id]?.create() ?? (
    id === 4
      ? beetleRace()
      : id === 5
        ? stickWorld()
        : id === 10
          ? flyWorld()
          : id === 11
            ? aquarium()
            : undefined);
  touchDirection = undefined;
  aimPointer = undefined;
  touchLeft = undefined;
  leftPointer = undefined;
  hopStride = 0;
}
function open(index) {
  const k = specimenKinds[index];
  id = k;
  document.body?.toggleAttribute?.("data-curated-room", Boolean(collectionAnimals[k]));
  c.width = 1920;
  c.height = 1080;
  g.setTransform(
    k === 0 ? 1920 / WIDTH : 1920 / 320,
    0,
    0,
    k === 0 ? 1080 / HEIGHT : 1080 / 180,
    0,
    0,
  );
  g.imageSmoothingEnabled = false;
  audio.enable();
  const critter = smallAnimals[k];
  const analogMove = critter?.dual || critter?.movePad;
  const aimLabel =
    critter?.dual ? "DX" : critter?.aim ?? (k === 1 ? "TIRA / RILASCIA" : k === 5 || k === 11 ? "ORIENTA" : k === 10 ? "QUOTA" : "MIRA");
  $("touch-direction").hidden = k === 4 || (Boolean(critter) && !critter.dual && !critter.aim);
  leftPad.hidden = !analogMove;
  leftPad.textContent = critter?.dual ? "SX" : typeof critter?.movePad === "string" ? critter.movePad : "MUOVI";
  leftPad.setAttribute("aria-label", critter?.dual ? "Levetta sinistra" : "Levetta del movimento");
  $("touch-arrows").hidden = Boolean(analogMove || critter?.stationary);
  $("touch-up").hidden = Boolean(critter?.horizontal);
  $("touch-down").hidden = Boolean(critter?.horizontal);
  $("touch-direction").textContent = aimLabel;
  $("touch-direction").setAttribute("aria-label", critter?.dual ? "Levetta destra" : aimLabel);
  $("jump").hidden = k !== 0 && k !== 10 && !critter?.fix;
  $("jump").textContent = critter?.fix ?? (k === 10 ? "TARGET" : "SALTO");
  $("action").hidden = k === 5 || Boolean((critter?.dual && !critter.action) || critter?.noAction || critter?.pressure);
  touchPads[0].hidden = k !== 10 && !critter?.pressure;
  touchPads[1].hidden = !critter?.secondary;
  if (k === 10 || critter?.pressure) {
    const label = k === 10 ? "ZAMPE" : critter.pressure;
    touchPads[0].textContent = label;
    touchPads[0].setAttribute("aria-label", label + ": tocca più in alto per aumentare l’intensità");
  }
  if (critter?.secondary) {
    touchPads[1].textContent = critter.secondary;
    touchPads[1].setAttribute("aria-label", critter.secondary + ": tocca più in alto per aumentare l’intensità");
  }
  $("action").textContent = smallAnimals[k]?.action ?? (
    k === 0
      ? "FILO"
      : k === 1
        ? "TIENI: BASSO"
        : k === 4
          ? "FRENA"
          : k === 11
            ? "SPINTA"
            : "ALI");
  reset();
  grid.hidden = true;
  stage.hidden = false;
  document.body.classList.add("playing");
  c.setAttribute("aria-label", specimens[index][0]);
  $("controls").textContent = habitatPadGuide(k, specimens[index][3]) + " Tastiera: WASD = LS · frecce = RS · Q/E = L2/R2 · Z/C = L1/R1.";
}
function back() {
  audio.habitat(-1,0);
  audio.suspend(true);
  if (embedded) {
    window.parent.postMessage("moonybaboon:arcade", location.origin);
    return;
  }
  id = -1;
  document.body.classList.remove("playing");
  document.body?.toggleAttribute?.("data-curated-room", false);
  grid.hidden = false;
  stage.hidden = true;
  keys.clear();
  touchKeys.clear();
  select(selected, true);
}
$("back").onclick = back;
$("reset").onclick = reset;
const gameKeys=new Set(Object.values(K));
window.onkeydown = (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === "Enter" && (e.target === $("back") || e.target === $("reset"))) return;
  const code=e.code;
  if(id<0){
    if(![...movement,K.cross,K.circle,"Enter","Escape"].includes(code))return;
    e.preventDefault();
    if(e.repeat)return;
    audio.enable();
    if(code==="Enter"||code===K.cross)open(selected);
    else if(code==="Escape"||code===K.circle)window.location.href="./";
    else {
      const {x,y}=directions(k=>k===code);
      navigate(x,y);
    }
    return;
  }
  if(!gameKeys.has(code)&&code!=="Escape")return;
  e.preventDefault();
  keys.add(code);
  if(e.repeat)return;
  audio.enable();
  if(code===K.l2&&id===10)tapFlight=true;
  if(code===K.r2&&smallAnimals[id]?.tapAction)tapAction=true;
  if(code===K.r1&&smallAnimals[id]?.fix)tapFix=true;
  if(code===K.square)reset();
  if(code==="Escape"&&id===0)spiderPaused=!spiderPaused;
  else if(code==="Escape"||code===K.circle)back();
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => {
  keys.clear();
  touchKeys.clear();
  tapAction = false;
  tapFix = false;
  tapFlight = false;
  clearPressure();
  touchDirection = undefined;
  touchLeft = undefined;
  aimPointer = leftPointer = undefined;
};
function loop(ms) {
  requestAnimationFrame(loop);
  let dt = last ? Math.min(id === 0 ? 0.05 : 0.033, (ms - last) / 1000) : 0;
  last = ms;

  let pad;
  try {
    pad = Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected);
  } catch {}
  if(pause.pad(pad))return;
  const options = Boolean(pad?.buttons[9]?.pressed);
  if (id === 0 && options && !optionsHeld) spiderPaused = !spiderPaused;
  optionsHeld = options;
  audio.suspend(Boolean(document.hidden || id < 0 || (id === 0 && spiderPaused)));
  audio.chase(id === 10 && Boolean(targeting.state.target) && !targeting.state.selecting && !document.hidden);
  const intent = padMenuIntent(pad, padState);
  padState = intent.state;
  if (intent.confirm) audio.enable();
  if (intent.back) {
    if (id >= 0) back();
    else if (window.location) window.location.href = "./";
    return;
  }
  if (intent.reset && id >= 0) reset();
  if (id < 0) {
    if (intent.x || intent.y) navigate(intent.x, intent.y);
    if (intent.confirm) {
      open(selected);
      return;
    }
  }
  let x =
      +((key(K.right)||touchKeys.has("ArrowRight")) || pad?.buttons[15]?.pressed === true) -
      +((key(K.left)||touchKeys.has("ArrowLeft")) || pad?.buttons[14]?.pressed === true) +
      (Math.abs(pad?.axes[0] || 0) > 0.15 ? pad.axes[0] : 0),
    y =
      +((key(K.down)||touchKeys.has("ArrowDown")) || pad?.buttons[13]?.pressed === true) -
      +((key(K.up)||touchKeys.has("ArrowUp")) || pad?.buttons[12]?.pressed === true) +
      (Math.abs(pad?.axes[1] || 0) > 0.15 ? pad.axes[1] : 0);
  x = clamp(x, -1, 1);
  y = clamp(y, -1, 1);
  const fire =
    actionHeld() ||
    Boolean(pad?.buttons[7]?.pressed) ||
    (pad?.buttons[7]?.value ?? 0) > 0.12;
  if (id < 0) {
    if (Math.floor(ms / 90) !== Math.floor((ms - dt * 1000) / 90))
      previews.forEach((ctx, index) => {
        const k = specimenKinds[index];
        const preview = smallAnimals[k] ?? classicHabitatPreviews[k];
        if (preview) drawSmallPreview(ctx, 120, 66, preview, ms / 1000);
        else if (k === 0) drawSmallPreview(ctx, 120, 66, {
          preview(source, time) {
            source.save();
            source.scale(320 / WIDTH, 180 / HEIGHT);
            renderHunt(source, previewSpider.hunt, previewSpider.spider, previewSpider.aim, { time, beat: 0 });
            source.restore();
          }
        }, ms / 1000);
        else habitat(ctx, 120, 66, k, ms / 1000);
      });
    return;
  }
  let t = ms / 1000,
    k = id;
  const padAim = { x: pad?.axes[2] || 0, y: pad?.axes[3] || 0 };
  const keyAim = { x:+key(K.aimRight)-+key(K.aimLeft), y:+key(K.aimDown)-+key(K.aimUp) };
  const aim =
    Math.hypot(padAim.x, padAim.y) >= (smallAnimals[k]?.reefControls ? 0.12 : 0.22)
      ? padAim
      : keyAim.x || keyAim.y
        ? keyAim
        : touchDirection;
  if (smallAnimals[k]) {
    if (!document.hidden) {
      // A quick touch can start and end between animation frames.
      const critter = smallAnimals[k];
      const input = { x: touchLeft?.x ?? x, y: touchLeft?.y ?? y, aim, action: fire || tapAction };
      if (critter.pressure || critter.secondary) {
        pressures = readPressures(pad, touchTriggers[0].value || touchTriggers[0].pending,
          touchTriggers[1].value || touchTriggers[1].pending,
          { right: actionHeld(), left: flightHeld() }, dt, pressures);
        input.pressure = pressures.right;
        input.secondary = pressures.left;
        input.action ||= pressures.right > .12;
        touchTriggers.forEach(trigger => { trigger.pending = 0; });
      }
      if (critter.fix)
        input.fix = tapFix || fixHeld() || Boolean(pad?.buttons[5]?.pressed);
      audio.habitat(k,dt,{moving:Math.hypot(input.x,input.y),action:input.action,pressure:input.pressure,secondary:input.secondary,fix:input.fix});
      if (critter.reefControls) {
        input.action = actionHeld() || tapAction || fire;
        input.pressure = Math.max(Number(actionHeld()), pad?.buttons[7]?.value ?? Number(Boolean(pad?.buttons[7]?.pressed)));

        animal.step(dt, input, event => audio.play(k, event === "bounce" ? "action" : event === "power" ? "fix" : event));
      } else if (critter.shellAudio) {
        animal.step(dt, input, event => audio.shellTap(event));
      } else {
        animal.step(dt, input);
      }
      tapAction = false;
      tapFix = false;
    }
    animal.draw(g, t);
    return;
  }
  audio.habitat(k,dt,{moving:Math.hypot(x,y),action:fire,fix:fixHeld(),paused:k===0&&spiderPaused});
  if (k <= 1) {
    if (k === 1) {
      drawMeadowRoom(g, t);
      drawMeadow(g, t);
      const was = { x: hopper.state.x, y: hopper.state.y };
      hopper.step(dt, { x, y, aim, lowJump: fire }, (event) =>
        audio.play(k, event),
      );
      const hop = hopper.state;
      for (const [a, b, w] of ledges) {
        drawMeadowLedge(g, { x: a, y: b, w, h: ledgeHeight }, t);
      }
      if (hop.support) {
        if (Math.hypot(hop.x - was.x, hop.y - was.y) > 0.2)
          audio.play(k, "step");
      }
      const captured = swarm.collected;
      swarm.step(dt, hop, t, !hop.support);
      if (swarm.collected > captured) audio.play(k, "delivery");
      for (const mote of swarm.motes)
        if (!mote.cool) {
          rect(g, mote.x, mote.y, 2, 1, "#243c2d");
          rect(g, mote.x - 1, mote.y - 1, 1, 1, "#eff3c8");
        }
      const moved = Math.hypot(hop.x - was.x, hop.y - was.y);
      hopStride += moved * 0.017;
      if (bird.step(dt, hop, (event) => audio.play(k, event)))
        hopper = hopWorld({ sling: true });
      const predator = bird.state;
      if (predator.phase === "alert") {
        line(g, predator.x, predator.y, hop.x, hop.y, "#a07e49");
        rect(g, predator.x - 1, predator.y - 11, 2, 4, "#664029");
      }
      drawBird(g, predator, t);
      drawMeadowHopper(g, hop, hopStride, t);
      drawMeadow(g, t, true);
      drawMeadowForeground(g, t);
      return;
    }
    const originPad = pad ? samplePlayStation(pad, spiderShoulders) : undefined;
    spiderShoulders = originPad?.shoulders;
    const dx = +(key(K.right)||touchKeys.has("ArrowRight")) - +(key(K.left)||touchKeys.has("ArrowLeft"));
    const dy = +(key(K.down)||touchKeys.has("ArrowDown")) - +(key(K.up)||touchKeys.has("ArrowUp"));
    if (!spiderPaused && !document.hidden)
      web.step(dt, {
        x: dx || originPad?.movement.x || 0,
        y: dy || originPad?.movement.y || 0,
        aim: originPad?.aim ?? aim,
        action: key(K.r1) || touchKeys.has("KeyX"),
        jump: key(K.l1) || touchKeys.has("KeyZ"),
        firePressed: originPad?.fire,
        jumpPressed: originPad?.jump,
      });

    const { hunt, spider, aim: castDirection } = web.run;
    renderHunt(g, hunt, spider, castDirection, { time: hunt.clock, beat: 0 });
    return;
  }
  const state = animal.state;
  const before = { x: state.x, y: state.y };
  let flyInput = { x, y, aim };
  if (k === 10) {
    const scale = targeting.step(dt, Boolean(pad?.buttons[5]?.pressed) || fixHeld(), aim,
      state, swarm.motes);
    dt *= scale;
    flyInput = targeting.assist(x, y, targeting.state.selecting ? { x: 0, y: 0 } : aim, state);
    pressures = readPressures(pad, touchTriggers[0].value || touchTriggers[0].pending, 0,
      { right: actionHeld(), left: false }, dt, pressures);
    touchTriggers[0].pending = 0;
    flyInput.flight = flightHeld() || tapFlight || Boolean(pad?.buttons[6]?.pressed) ||
      (pad?.buttons[6]?.value ?? 0) > .12;
    flyInput.pressure = pressures.right;
    tapFlight = false;
  }
  animal.step(
    dt,
    {
      ...flyInput,
      action: fire,
    },
    (event) => audio.play(k, event),
  );
  timeAlive += dt;
  if (k === 4) {
    drawBeetleRoom(g, t, animal);
    const result = animal.status?.() ?? "";
    if (roomStatus.textContent !== result) roomStatus.textContent = result;
    roomStatus.hidden = !result;
  } else if (k === 5) {
    drawStickRoom(g, t);
    if (hunter.step(dt, state, (event) => audio.play(k, event))) {
      state.x = 68;
      state.y = 50;
      state.camouflaged = false;
    }
    drawBird(g, hunter.state, t);
    drawStickAnimal(g, { ...state, walking: Math.hypot(state.x - before.x, state.y - before.y) > 0.01 }, t);
  } else if (k === 11) {
    drawAquariumRoom(g, t);
    for (const flake of animal.food)
      if (!flake.cool) rect(g, flake.x, flake.y, 2, 1, "#bb8458");
    drawRasbora(g, state);
  } else {
    drawFlyRoom(g, t);
    const captured = swarm.collected;
    swarm.step(dt, state, timeAlive, true, targeting.state.target);
    if (swarm.collected > captured) audio.play(k, "delivery");
    for (const mote of swarm.motes)
      if (!mote.cool) {
        const yy = mote.y - mote.z;
        rect(g, mote.x - 1, mote.y, 3, 1, mote.z > 30 ? "#a8b68d" : "#819361");
        rect(g, mote.x - 1, yy, 3, 2, "#4c6245");
        rect(g, mote.x, yy - 1, 1, 1, "#eff3c8");
      }
    for (const crumb of flyFood) {
      crumb.cool = Math.max(0, crumb.cool - dt);
      if (crumb.cool) continue;
      rect(g, crumb.x, crumb.y, 2, 2, "#a78253");
      if (state.z < 3 && Math.hypot(state.x - crumb.x, state.y - crumb.y) < 7) {
        crumb.cool = 6;
        audio.play(k, "delivery");
      }
    }
    drawFlyAnimal(g, state, timeAlive);
    const lock = targeting.state;
    if (lock.target && !lock.target.cool) {
      const tx = lock.target.x, ty = lock.target.y - lock.target.z - 5;
      line(g, tx - 3, ty - 3, tx + 3, ty - 3, "#c43c36");
      line(g, tx - 3, ty - 3, tx, ty, "#c43c36");
      line(g, tx + 3, ty - 3, tx, ty, "#c43c36");
    }
    if (lock.selecting) {
      const { x: cx, y: cy } = lock.cursor;
      const ink = lock.candidate ? "#c43c36" : "#eff3c8";
      line(g, cx - 4, cy, cx + 4, cy, ink);
      line(g, cx, cy - 4, cx, cy + 4, ink);
    }
  }
  if (
    k !== 11 &&
    (k !== 10 || state.z === 0) &&
    Math.hypot(state.x - before.x, state.y - before.y) > 0.25
  )
    audio.play(k, "step");
}
const initialIndex = specimenKinds.indexOf(specimen);
if (initialIndex >= 0) open(initialIndex);
const pause=mountPlayPause({active:()=>id>=0,title:()=>specimens[id]?.[0],
  controls:()=>$("controls").textContent,keyboard:"",
  onPause:()=>{window.onblur?.();audio.suspend(true);},
  onResume:()=>{audio.suspend(false);c.focus({preventScroll:true});},
  onRestart:()=>{reset();audio.suspend(false);c.focus({preventScroll:true});},onBack:back});
requestAnimationFrame(loop);
