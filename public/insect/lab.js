import { flyTargeting } from "./targeting.js";
import { aquarium, beetleArena, gnats, stickHunter } from "./nature.js";
import { samplePlayStation } from "./spider-vs-fly/pad-controls.js";
import {
  beetleWorld,
  birdWorld,
  branches,
  flyWorld,
  stickWorld,
} from "./simulation.js";
import { specimens, specimenKinds } from "./specimens.js";
import { habitat, bug, pigments, line, rect, isSideView } from "./art.js";
import { dioramaBackdrop, meadowGrass, shelf, branch, material, rollingBall, aquariumPlants, ellipse } from "./habitat-dioramas.js";
import { beetle, stickInsect, grasshopper, birdDiorama, flyDiorama, rasbora } from "./diorama-animals.js";
import { spiderWorld, WIDTH, HEIGHT } from "./web.js";
import { renderSpiderDiorama } from "./spider-diorama.js";
import { hopWorld, ledges } from "./jump.js";
import { labSound } from "./sound.js";
import { padMenuIntent } from "./navigation.js";
const audio = labSound();
const $ = (id) => document.getElementById(id),
  grid = $("grid"),
  stage = $("stage"),
  c = $("screen"),
  g = c.getContext("2d"),
  keys = new Set();
const route =
  typeof location === "undefined"
    ? null
    : new URLSearchParams(location.search).get("specimen");
const specimen = route !== null && /^\d+$/.test(route) ? Number(route) : -1;
const embedded =
  specimenKinds.includes(specimen) && window.parent && window.parent !== window;
if (embedded) document.body.classList.add("embedded");
let id = -1;
let last = 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let selected = 0;
const buttons = [];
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
  aimPointer,
  spiderShoulders,
  padState = {};
const aimPad = $("touch-direction");
function aimTouch(event) {
  const box = aimPad.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * 2 - 1;
  const y = ((event.clientY - box.top) / box.height) * 2 - 1;
  if (Math.hypot(x, y) > 0.18) touchDirection = { x, y };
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
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  aimPad.addEventListener?.(type, (event) => {
    if (event.pointerId === aimPointer) {
      aimPointer = undefined;
      if (id === 1 || id === 5 || id === 10) touchDirection = undefined;
    }
  });
$("sound").onclick = () => {
  audio.enable();
  $("sound").textContent = audio.toggle() ? "SUONO OFF" : "SUONO ON";
};
select(0);
const touchKeys = new Set();
for (const button of document.querySelectorAll("[data-key]")) {
  const code = button.dataset.key;
  button.onpointerdown = (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touchKeys.add(code);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    button.addEventListener(type, () => touchKeys.delete(code));
}
const held = (code) => keys.has(code) || touchKeys.has(code);
function reset() {
  targeting = flyTargeting();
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
  animal =
    id === 4
      ? beetleArena()
      : id === 5
        ? stickWorld()
        : id === 10
          ? flyWorld()
          : id === 11
            ? aquarium()
            : undefined;
  touchDirection = undefined;
  aimPointer = undefined;
  hopStride = 0;
}
function open(index) {
  const k = specimenKinds[index];
  id = k;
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
  const aimLabel =
    k === 1 ? "TIRA / RILASCIA" : k === 5 || k === 11 ? "ORIENTA" : k === 10 ? "QUOTA" : "MIRA";
  $("touch-direction").hidden = k === 4;
  $("touch-direction").textContent = aimLabel;
  $("touch-direction").setAttribute("aria-label", aimLabel);
  $("jump").hidden = k !== 0 && k !== 11 && k !== 10;
  $("jump").textContent = k === 10 ? "TARGET" : k === 11 ? "FLIP" : "SALTO";
  $("spider-hud").hidden = k !== 0;
  $("action").hidden = k === 5;
  $("action").textContent =
    k === 0
      ? "FILO"
      : k === 1
        ? "TIENI: BASSO"
        : k === 4
          ? "FRENA"
          : k === 11
            ? "SPINTA"
            : "ALI";
  reset();
  grid.hidden = true;
  stage.hidden = false;
  $("name").textContent = specimens[index][0];
  $("view").textContent = isSideView(k) ? "Vista laterale" : "Vista dall’alto";
  $("controls").textContent = specimens[index][3];
  $("bio").textContent = "BIOLOGIA — " + specimens[index][1];
  $("mechanic").textContent = "ESPERIMENTO — " + specimens[index][2];
}
function back() {
  if (embedded) {
    window.parent.postMessage("moonybaboon:arcade", location.origin);
    return;
  }
  id = -1;
  grid.hidden = false;
  stage.hidden = true;
  keys.clear();
  touchKeys.clear();
  select(selected, true);
}
$("back").onclick = back;
$("reset").onclick = reset;
window.onkeydown = (e) => {
  if (
    [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "KeyX",
      "KeyZ",
      "KeyR",
      "KeyP",
      "Escape",
      "Enter",
    ].includes(e.code) ||
    (id >= 0 && id !== 4 && /^Key[WASD]$/.test(e.code))
  ) {
    e.preventDefault();
    audio.enable();
    if (id < 0 && !e.repeat) {
      if (e.code === "Enter" || e.code === "KeyZ") open(selected);
      else if (e.code.startsWith("Arrow"))
        navigate(
          Number(e.code === "ArrowRight") - Number(e.code === "ArrowLeft"),
          Number(e.code === "ArrowDown") - Number(e.code === "ArrowUp"),
        );
      else if (e.code === "Escape" && window.location)
        window.location.href = "./";
      return;
    }
    keys.add(e.code);
    if (e.code === "KeyR" && !e.repeat && id >= 0) reset();
    if (e.code === "KeyP" && !e.repeat && id === 0)
      spiderPaused = !spiderPaused;
    if (e.code === "Escape") back();
  }
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => {
  keys.clear();
  touchKeys.clear();
  touchDirection = undefined;
};
function loop(ms) {
  requestAnimationFrame(loop);
  let dt = last ? Math.min(id === 0 ? 0.05 : 0.033, (ms - last) / 1000) : 0;
  last = ms;
  audio.chase(id === 10 && Boolean(targeting.state.target) && !targeting.state.selecting && !document.hidden);
  let pad;
  try {
    pad = Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected);
  } catch {}
  const options = Boolean(pad?.buttons[9]?.pressed);
  if (id === 0 && options && !optionsHeld) spiderPaused = !spiderPaused;
  optionsHeld = options;
  const intent = padMenuIntent(pad, padState);
  padState = intent.state;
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
      +(held("ArrowRight") || pad?.buttons[15]?.pressed === true) -
      +(held("ArrowLeft") || pad?.buttons[14]?.pressed === true) +
      (Math.abs(pad?.axes[0] || 0) > 0.15 ? pad.axes[0] : 0),
    y =
      +(held("ArrowDown") || pad?.buttons[13]?.pressed === true) -
      +(held("ArrowUp") || pad?.buttons[12]?.pressed === true) +
      (Math.abs(pad?.axes[1] || 0) > 0.15 ? pad.axes[1] : 0);
  x = clamp(x, -1, 1);
  y = clamp(y, -1, 1);
  const fire =
    held("KeyX") ||
    Boolean(pad?.buttons[7]?.pressed) ||
    (pad?.buttons[7]?.value ?? 0) > 0.12;
  if (id < 0) {
    if (Math.floor(ms / 90) !== Math.floor((ms - dt * 1000) / 90))
      previews.forEach((ctx, index) => {
        const k = specimenKinds[index];
        if (k === 0) {
          habitat(ctx, 120, 66, k, ms / 1000);
          line(ctx, 29, 11, 70, 53, pigments[k][2]);
          bug(ctx, 60, 34, k, ms / 1000);
          return;
        }
        ctx.save();
        ctx.scale(120 / 320, 66 / 180);
        const t = ms / 1000;
        dioramaBackdrop(ctx, k);
        if(k===1){meadowGrass(ctx,t);grasshopper(ctx,{x:160,y:162,angle:0,facing:1,support:"floor"},0);}
        if(k===4){material(ctx,{x:186,y:76,r:20,type:"pit"});rollingBall(ctx,{x:167,y:112,radius:12,roll:0});beetle(ctx,143,112,0,0);}
        if(k===5){branch(ctx,...branches[0],t);branch(ctx,...branches[2],t);stickInsect(ctx,167,71,0,.15);}
        if(k===10)flyDiorama(ctx,{x:163,y:106,z:20,wings:true,angle:0},t);
        if(k===11){aquariumPlants(ctx,t);rasbora(ctx,{x:166,y:85,angle:0,stride:t});}
        ctx.restore();
      });
    return;
  }
  let t = ms / 1000,
    k = id;
  if (k !== 0) dioramaBackdrop(g, k);
  audio.play(k, "ambient");
  const padAim = { x: pad?.axes[2] || 0, y: pad?.axes[3] || 0 };
  const keyAim = {
    x: +held("KeyD") - +held("KeyA"),
    y: +held("KeyS") - +held("KeyW"),
  };
  const aim =
    Math.hypot(padAim.x, padAim.y) >= 0.22
      ? padAim
      : keyAim.x || keyAim.y
        ? keyAim
        : touchDirection;
  if (k <= 1) {
    if (k === 1) {
      meadowGrass(g, t);
      const was = { x: hopper.state.x, y: hopper.state.y };
      hopper.step(dt, { x, y, aim, lowJump: fire }, (event) =>
        audio.play(k, event),
      );
      const hop = hopper.state;
      for (const [a, b, w] of ledges) {
        shelf(g, a, b, w, 5);
      }
      if (hop.support) {
        if (Math.hypot(hop.x - was.x, hop.y - was.y) > 0.2)
          audio.play(k, "step");
      }
      if (hop.lowJump) {
        g.fillStyle = "#243c2d";
        g.font = "8px monospace";
        g.fillText("SALTO BASSO · 1/2", 14, 18);
      }
      const captured = swarm.collected;
      swarm.step(dt, hop, t, !hop.support);
      if (swarm.collected > captured) audio.play(k, "delivery");
      for (const mote of swarm.motes)
        if (!mote.cool) {
          ellipse(g, mote.x, mote.y, 1.15, .55, "#38453b");
          ellipse(g, mote.x - .7, mote.y - .7, .69, .35, "#f5e8bd");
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
      birdDiorama(g, predator, t);
      grasshopper(g, hop, hopStride);
      meadowGrass(g, t, true);
      return;
    }
    const originPad = pad ? samplePlayStation(pad, spiderShoulders) : undefined;
    spiderShoulders = originPad?.shoulders;
    const dx = +held("ArrowRight") - +held("ArrowLeft");
    const dy = +held("ArrowDown") - +held("ArrowUp");
    if (!spiderPaused && !document.hidden)
      web.step(dt, {
        x: dx || originPad?.movement.x || 0,
        y: dy || originPad?.movement.y || 0,
        aim: originPad?.aim ?? aim,
        action: held("KeyX"),
        jump: held("KeyZ"),
        firePressed: originPad?.fire,
        jumpPressed: originPad?.jump,
      });

    const { hunt, spider, aim: castDirection } = web.run;
    renderSpiderDiorama(g, hunt, spider, castDirection);
    const hud = $("spider-hud");
    hud.hidden = !spiderPaused;
    const status = spiderPaused ? "Pausa · Start / P per riprendere" : "";
    if (hud.textContent !== status) hud.textContent = status;
    return;
  }
  const state = animal.state;
  const before = { x: state.x, y: state.y };
  let flyInput = { x, y, aim };
  if (k === 10) {
    const scale = targeting.step(dt, Boolean(pad?.buttons[5]?.pressed) || held("KeyZ"), aim,
      state, swarm.motes);
    dt *= scale;
    flyInput = targeting.assist(x, y, targeting.state.selecting ? { x: 0, y: 0 } : aim, state);
  }
  animal.step(
    dt,
    {
      ...flyInput,
      action: fire,
      flip: Boolean(pad?.buttons[5]?.pressed) || held("KeyZ"),
    },
    (event) => audio.play(k, event),
  );
  const p = pigments[k];
  timeAlive += dt;
  if (k === 4) {
    const { ball, crumbs } = animal;
    for (const terrain of animal.terrain) material(g, terrain);
    const rival = animal.enemy;
    rollingBall(g, rival.ball);
    beetle(g, rival.state.x, rival.state.y, rival.state.stride,
      rival.state.angle + (rival.state.pushing ? Math.PI : 0), true);
    for (const crumb of crumbs)
      if (!crumb.collected) ellipse(g, crumb.x, crumb.y, 1, .61, "#77553c");
    rollingBall(g, ball);
    beetle(g, state.x, state.y, state.stride, state.angle + (state.pushing ? Math.PI : 0));
  } else if (k === 5) {
    for (const b of branches) branch(g, ...b, t);
    if (hunter.step(dt, state, (event) => audio.play(k, event))) {
      state.x = 68;
      state.y = 50;
      state.camouflaged = false;
    }
    birdDiorama(g, hunter.state, t);
    if (state.camouflaged) g.globalAlpha = 0.6;
    stickInsect(g, state.x, state.y, state.stride, state.angle);
    g.globalAlpha = 1;
  } else if (k === 11) {
    aquariumPlants(g, t);
    for (const flake of animal.food)
      if (!flake.cool) ellipse(g, flake.x, flake.y, .95, .53, "#cc996a");
    rasbora(g, state);
  } else {
    const captured = swarm.collected;
    swarm.step(dt, state, timeAlive, true, targeting.state.target);
    if (swarm.collected > captured) audio.play(k, "delivery");
    if (state.wings) audio.play(k, "buzz");
    for (const mote of swarm.motes)
      if (!mote.cool) {
        const yy = mote.y - mote.z;
        ellipse(g, mote.x, mote.y, 1.6, .48, "#20303344");
        ellipse(g, mote.x, yy, 1.18, .64, "#304743");
        ellipse(g, mote.x -.4, yy -.65, .71, .35, "#eae8cf");
      }
    for (const crumb of flyFood) {
      crumb.cool = Math.max(0, crumb.cool - dt);
      if (crumb.cool) continue;
      ellipse(g, crumb.x, crumb.y, .87, .65, "#b38957");
      if (state.z < 3 && Math.hypot(state.x - crumb.x, state.y - crumb.y) < 7) {
        crumb.cool = 6;
        audio.play(k, "delivery");
      }
    }
    flyDiorama(g, state, timeAlive);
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
      g.fillStyle = "#243c2d"; g.font = "8px monospace";
      g.fillText("SLOW · MIRA · RILASCIA R1", 75, 171);
    }
    g.fillStyle = p[3];
    g.font = "9px monospace";
    g.fillText(state.wings ? "ALI ON" : "ALI OFF", 14, 18);
    g.fillText("QUOTA " + Math.round(state.z), 232, 18);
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
requestAnimationFrame(loop);
