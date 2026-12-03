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
import { smallAnimals, smallAnimalPreviewRenderer } from "./small-animals.js";
import { readPressures, touchPressure } from "./pressure.js";
import {
  habitat,
  bug,
  pigments,
  line,
  disk,
  rect,
  isSideView,
  drawFly,
  drawBird,
  drawFish,
  drawGrasshopper,
  drawMeadow,
} from "./art.js";
import { spiderWorld, WIDTH, HEIGHT } from "./web.js";
import { renderHunt, drawPlatform } from "./spider-vs-fly/hunt-render.js";
import { hopWorld, hopperBounds, ledges, ledgeHeight } from "./jump.js";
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
const drawSmallPreview = smallAnimalPreviewRenderer(document.createElement("canvas"));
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
$("sound").onclick = () => {
  audio.enable();
  $("sound").textContent = audio.toggle() ? "SUONO OFF" : "SUONO ON";
};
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
      if (type !== "pointerup") trigger.pending = 0;
      element.style?.setProperty("--pressure", "0%");
    });
});
const touchKeys = new Set();
let tapAction = false;
let tapFix = false;
for (const button of document.querySelectorAll("[data-key]")) {
  const code = button.dataset.key;
  button.onpointerdown = (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touchKeys.add(code);
    if (code === "KeyX" && smallAnimals[id]?.tapAction) tapAction = true;
    if (code === "KeyZ" && smallAnimals[id]?.fix) tapFix = true;
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    button.addEventListener(type, () => touchKeys.delete(code));
}
const held = (code) => keys.has(code) || touchKeys.has(code);
function reset() {
  targeting = flyTargeting();
  tapAction = false;
  tapFix = false;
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
      ? beetleArena()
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
  leftPad.setAttribute("aria-label", critter?.dual ? "Levetta sinistra del lombrico" : "Levetta del movimento");
  $("touch-arrows").hidden = Boolean(analogMove || critter?.stationary);
  $("touch-up").hidden = Boolean(critter?.horizontal);
  $("touch-down").hidden = Boolean(critter?.horizontal);
  $("touch-direction").textContent = aimLabel;
  $("touch-direction").setAttribute("aria-label", critter?.dual ? "Levetta destra del lombrico" : aimLabel);
  $("jump").hidden = k !== 0 && k !== 11 && k !== 10 && !critter?.fix;
  $("jump").textContent = critter?.fix ?? (k === 10 ? "TARGET" : k === 11 ? "FLIP" : "SALTO");
  $("spider-hud").hidden = k !== 0;
  $("action").hidden = k === 5 || Boolean(critter?.dual || critter?.noAction || critter?.pressure);
  touchPads[0].hidden = !critter?.pressure;
  touchPads[1].hidden = !critter?.secondary;
  if (critter?.pressure) {
    touchPads[0].textContent = critter.pressure;
    touchPads[0].setAttribute("aria-label", critter.pressure + ": tocca più in alto per aumentare l’intensità");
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
  $("name").textContent = specimens[index][0];
  $("view").textContent = critter?.view ?? (isSideView(k) ? "Vista laterale" : "Vista dall’alto");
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
      "KeyC",
      "KeyZ",
      "KeyR",
      "KeyP",
      "Escape",
      "Enter",
    ].includes(e.code) ||
    (id >= 0 && id !== 4 && /^Key[WASD]$/.test(e.code)) ||
    (smallAnimals[id]?.fix && /^Key[IJKO]$/.test(e.code))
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
    if (!e.repeat && smallAnimals[id]?.fix) {
      if (e.code === "KeyA" || e.code === "KeyX") tapAction = true;
      if (e.code === "KeyS" || e.code === "KeyZ") tapFix = true;
    }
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
  tapAction = false;
  tapFix = false;
  clearPressure();
  touchDirection = undefined;
  touchLeft = undefined;
  aimPointer = leftPointer = undefined;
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
        if (smallAnimals[k]) {
          drawSmallPreview(ctx, 120, 66, smallAnimals[k], ms / 1000);
          return;
        }
        habitat(ctx, 120, 66, k, ms / 1000);
        if (k === 0) line(ctx, 29, 11, 70, 53, pigments[k][2]);
        if (k === 10)
          drawFly(
            ctx,
            { x: 60, y: 40, z: 8, wings: true, angle: 0 },
            ms / 1000,
          );
        else bug(ctx, 60, 34, k, k === 5 ? 0 : ms / 1000);
      });
    return;
  }
  let t = ms / 1000,
    k = id;
  const padAim = { x: pad?.axes[2] || 0, y: pad?.axes[3] || 0 };
  const keyAim = smallAnimals[k]?.fix
    ? { x: +held("KeyO") - +held("KeyJ"), y: +held("KeyK") - +held("KeyI") }
    : { x: +held("KeyD") - +held("KeyA"), y: +held("KeyS") - +held("KeyW") };
  const aim =
    Math.hypot(padAim.x, padAim.y) >= (smallAnimals[k]?.fix ? 0.12 : 0.22)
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
          { right: held("KeyX"), left: held("KeyC") }, dt, pressures);
        input.pressure = pressures.right;
        input.secondary = pressures.left;
        input.action ||= pressures.right > .12;
        touchTriggers.forEach(trigger => { trigger.pending = 0; });
      }
      if (critter.fix) {
        input.action = held("KeyA") || held("KeyX") || tapAction;
        input.pressure = pad?.buttons[7]?.value ?? Number(Boolean(pad?.buttons[7]?.pressed));
        input.fix = tapFix || held("KeyZ") || held("KeyS") || Boolean(pad?.buttons[5]?.pressed);
        animal.step(dt, input, event => audio.play(k, event === "bounce" ? "action" : event === "power" ? "fix" : event));
      } else {
        animal.step(dt, input);
      }
      tapAction = false;
      tapFix = false;
    }
    animal.draw(g, t);
    return;
  }
  if (k !== 0) habitat(g, 320, 180, k, t);
  audio.play(k, "ambient");
  if (k <= 1) {
    if (k === 1) {
      const { left, right, ceiling, floor } = hopperBounds;
      const [, frame, edge] = pigments[1];
      rect(g, left - 3, ceiling - 3, right-left+6, 3, frame);
      rect(g, left - 3, ceiling, 3, floor-ceiling, frame);
      rect(g, right, ceiling, 3, floor-ceiling, frame);
      line(g, left, ceiling - 1, right, ceiling - 1, edge);
      line(g, left - 1, ceiling, left - 1, floor, edge);
      line(g, right, ceiling, right, floor, edge);
      drawMeadow(g, t);
      const was = { x: hopper.state.x, y: hopper.state.y };
      hopper.step(dt, { x, y, aim, lowJump: fire }, (event) =>
        audio.play(k, event),
      );
      const hop = hopper.state,
        p = pigments[k];
      for (const [a, b, w] of ledges) {
        drawPlatform(g, { x: a, y: b, w, h: ledgeHeight }, 0);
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
      drawGrasshopper(g, hop, hopStride);
      drawMeadow(g, t, true);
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
    renderHunt(g, hunt, spider, castDirection, { time: hunt.clock, beat: 0 });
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
    for (const terrain of animal.terrain) {
      disk(
        g,
        terrain.x,
        terrain.y,
        terrain.r,
        terrain.type === "pit" ? "#8b7453" : "#ccb990",
      );
      disk(
        g,
        terrain.x,
        terrain.y,
        terrain.r - 4,
        terrain.type === "pit" ? "#66563e" : "#ddcaa0",
      );
    }
    const rival = animal.enemy;
    disk(
      g,
      rival.ball.x,
      rival.ball.y - rival.ball.z,
      rival.ball.radius,
      "#6b4e38",
    );
    bug(
      g,
      rival.state.x,
      rival.state.y,
      k,
      rival.state.stride,
      rival.state.angle + (rival.state.pushing ? Math.PI : 0),
    );

    for (const crumb of crumbs)
      if (!crumb.collected) rect(g, crumb.x, crumb.y, 2, 2, p[2]);
    disk(g, ball.x + 2, ball.y + 3, ball.radius, p[1]);
    disk(g, ball.x, ball.y - ball.z + ball.stuck * 3, ball.radius, p[3]);
    disk(
      g,
      ball.x - 1,
      ball.y - ball.z - 1 + ball.stuck * 3,
      ball.radius - 2,
      p[2],
    );
    for (let i = 0; i < 3; i++) {
      const angle = ball.roll + i * 2.15;
      rect(
        g,
        ball.x + Math.cos(angle) * ball.radius * 0.58,
        ball.y + Math.sin(angle) * ball.radius * 0.58,
        2,
        2,
        p[0],
      );
    }
    bug(
      g,
      state.x,
      state.y,
      k,
      state.stride,
      state.angle + (state.pushing ? Math.PI : 0),
    );
  } else if (k === 5) {
    for (const [a, b, c, d] of branches) {
      line(g, a, b + 1, c, d + 1, p[3]);
      line(g, a, b, c, d, p[2]);
      for (let i = 1; i < 8; i++) {
        const x = a + ((c - a) * i) / 8,
          y = b + ((d - b) * i) / 8;
        line(g, x, y, x + 8, y - 7, p[2]);
        rect(g, x + 5, y - 8, 6, 2, p[1]);
      }
    }
    if (hunter.step(dt, state, (event) => audio.play(k, event))) {
      state.x = 68;
      state.y = 50;
      state.camouflaged = false;
    }
    drawBird(g, hunter.state, t);
    if (state.camouflaged) g.globalAlpha = 0.6;
    bug(g, state.x, state.y, k, state.stride, state.angle);
    g.globalAlpha = 1;
  } else if (k === 11) {
    for (let i = 0; i < 8; i++) {
      const x = 22 + i * 39,
        y = 164,
        sway = Math.sin(t * 0.8 + i) * 3;
      line(g, x, y, x + sway, y - 35 - (i % 3) * 13, "#5a855d");
      for (let j = 1; j < 5; j++) {
        const h = y - j * 10;
        line(g, x, h, x + 9 + sway, h - 5, "#78a16e");
        line(g, x, h, x - 8 + sway, h - 4, "#78a16e");
      }
    }
    for (let i = 0; i < 12; i++) {
      const x = 18 + ((i * 47) % 280) + Math.sin(t + i) * 2,
        y = 163 - ((t * (8 + (i % 4)) + i * 17) % 147);
      rect(g, x, y, 2, 1, "#dbe6ca");
      rect(g, x - 1, y + 1, 1, 2, "#88b4a1");
    }
    for (const flake of animal.food)
      if (!flake.cool) rect(g, flake.x, flake.y, 2, 1, "#bb8458");
    drawFish(g, state);
  } else {
    const captured = swarm.collected;
    swarm.step(dt, state, timeAlive, true, targeting.state.target);
    if (swarm.collected > captured) audio.play(k, "delivery");
    if (state.wings) audio.play(k, "buzz");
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
    drawFly(g, state, timeAlive);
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
