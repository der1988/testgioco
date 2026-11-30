import { Pixels } from "./pixels";
import { Audio } from "./audio";
import {
  clamp,
  rand,
  species,
  type Game,
  type Tone,
  type Controls,
} from "./kit";
import { catalog as entries, powerLabel } from "./catalog";
import { mountTouchControls, touchLayout } from "./touch";

const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
const classic = document.querySelector<HTMLDivElement>("#classic")!;
const cabinet = document.querySelector<HTMLIFrameElement>("#cabinet")!;
const d = new Pixels(canvas.getContext("2d", { alpha: false })!);
d.c.imageSmoothingEnabled = false;

type Save = { best: number; cleared: boolean };
type Scene =
  "catalog" | "classic" | "ready" | "play" | "paused" | "result" | "lab";
const ink = "#0d151a",
  panel = "#1a2b31",
  line = "#3d5655",
  pale = "#f1eddd",
  lime = "#b7e98b";
const audio = new Audio();
function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
const scores = read<Record<string, Save>>("moonybaboon.micro.records.v1", {});
const settings = read("moonybaboon.micro.audio", {
  volume: 0.65,
  muted: false,
});
audio.volume = clamp(settings.volume, 0, 1);
audio.muted = !!settings.muted;
const volume = document.querySelector<HTMLInputElement>("#volume")!;
const mute = document.querySelector<HTMLButtonElement>("#mute")!;
function syncAudio() {
  audio.apply();
  volume.value = String(Math.round(audio.volume * 100));
  mute.textContent = audio.muted ? "SOUND OFF" : "SOUND ON";
  mute.setAttribute("aria-pressed", String(audio.muted));
  store("moonybaboon.micro.audio", {
    volume: audio.volume,
    muted: audio.muted,
  });
}
syncAudio();
volume.addEventListener("input", () => {
  audio.volume = Number(volume.value) / 100;
  audio.unlock();
  syncAudio();
});
mute.addEventListener("click", () => {
  audio.muted = !audio.muted;
  audio.unlock();
  syncAudio();
  canvas.focus();
});

let scene: Scene = "catalog";
let selection = 0,
  game: Game,
  record: Save;
const currentEntry = () => entries[selection];
const currentCart = () => currentEntry().cart!;
const COLUMNS = 9;
const ROWS = Math.ceil(entries.length / COLUMNS);
const TILE = { x: 8, y: 27, stepX: 34, stepY: 20, width: 31, height: 18 };
const labButton = document.querySelector<HTMLButtonElement>("#lab")!;
const primary = document.querySelector<HTMLButtonElement>("#touch-primary")!;
const secondary =
  document.querySelector<HTMLButtonElement>("#touch-secondary")!;
const catalogButton = document.querySelector<HTMLButtonElement>("#catalog")!;
const coarsePointer = matchMedia("(any-pointer: coarse)");
const touchMenuLabels: Partial<Record<Scene, string>> = {
  ready: "PLAY",
  play: "PAUSE",
  paused: "RESUME",
  result: "RETRY",
  lab: "RESET",
};
const classicTouchMenuLabels: Record<string, string> = {
  flight: "COASTS",
  complete: "FLY AGAIN",
  result: "RETRY",
};
let isTouch = false;
let classicTouchScene = "";
const touch = mountTouchControls(sendClassicTouch);
type Dials = { pace: number; steering: number; power: number };
const defaults: Dials = { pace: 1, steering: 1, power: 1 };
const dials = read<Record<string, Dials>>("moonybaboon.prototype.dials.v1", {});
let values = { ...defaults },
  dial = 0,
  mixedRun = false;
let labReturn: Scene = "play";
const dialKeys = ["pace", "steering", "power"] as const;
function tuningId() {
  return currentEntry().name;
}
function defaultRun() {
  return dialKeys.every((key) => values[key] === 1);
}
function sendClassic(paused: boolean) {
  cabinet.contentWindow?.postMessage(
    { type: "moonybaboon:lab", paused, values },
    location.origin,
  );
}
function sendClassicTouch() {
  if (scene !== "classic" || !isTouch) return;
  cabinet.contentWindow?.postMessage(
    { type: "moonybaboon:touch", ...touch.state },
    location.origin,
  );
}
function classicCommand(action: "confirm" | "back") {
  cabinet.contentWindow?.postMessage(
    { type: "moonybaboon:touch-command", action },
    location.origin,
  );
}
function syncTouchUI() {
  if (!isTouch) return;
  catalogButton.textContent = "ARCADE";
  labButton.textContent = scene === "lab" ? "DONE" : "LAB";
  const flying = scene === "classic" && classicTouchScene === "flight";
  const running = scene === "classic" && classicTouchScene === "crowd";
  touch.show(
    flying
      ? { axis: "both", aim: "CAMERA", a: "RISE", b: "DIVE" }
      : running
        ? { axis: "both", aim: "ARMS", a: "GRAB" }
        : scene === "play"
          ? touchLayout(currentCart().controls)
          : undefined,
  );
  const first =
    (scene === "classic"
      ? classicTouchMenuLabels[classicTouchScene]
      : touchMenuLabels[scene]) ?? "";
  const second =
    scene === "paused"
      ? "RESTART"
      : scene === "classic" && classicTouchScene === "complete"
        ? "COASTS"
        : "";
  primary.hidden = !first;
  secondary.hidden = !second;
  primary.textContent = first;
  secondary.textContent = second;
}
function activateTouch() {
  if (isTouch) return;
  isTouch = true;
  document.body.dataset.touch = "";
  syncTouchUI();
  sendClassicTouch();
}
coarsePointer.addEventListener("change", () => {
  if (coarsePointer.matches) activateTouch();
});
window.addEventListener(
  "pointerdown",
  (event) => {
    if (event.pointerType === "touch") activateTouch();
  },
  { capture: true },
);
matchMedia("(orientation: portrait)").addEventListener("change", () =>
  touch.clear(),
);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) touch.clear();
});
function openLab() {
  if (
    scene !== "play" &&
    scene !== "paused" &&
    scene !== "ready" &&
    scene !== "classic"
  )
    return;
  labReturn = scene;
  dial = 0;
  if (labReturn === "classic") sendClassic(true);
  view("lab");
}
function closeLab() {
  if (labReturn === "classic") sendClassic(false);
  view(labReturn);
  if (labReturn === "classic") cabinet.contentWindow?.focus();
}
labButton.addEventListener("click", () =>
  scene === "lab" ? closeLab() : openLab(),
);

let win = false,
  level = 1,
  shake = 0,
  stop = 0,
  reveal = 0,
  previous = 0,
  accumulator = 0;
let soundAt = 0;
const held = new Set<string>(),
  pending = new Set<string>();
const particles: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}[] = [];
const keyMap: Record<string, string> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  KeyA: "a",
  KeyS: "s",
  KeyD: "d",
  KeyW: "w",
  KeyL: "lab",
  Enter: "enter",
  Escape: "esc",
};

function effect(x: number, y: number, color: string, kind: Tone, weight = 1) {
  if (weight > 1) {
    shake = Math.max(shake, Math.min(4, weight));
    stop = Math.max(stop, Math.min(0.05, 0.014 * weight));
  }
  for (
    let i = 0;
    i < Math.min(16, 6 + weight * 3) && particles.length < 180;
    i++
  )
    particles.push({
      x,
      y,
      vx: rand(-42, 42) * weight,
      vy: rand(-50, 20) * weight,
      life: rand(0.16, 0.45),
      size: Math.random() < 0.25 ? 2 : 1,
      color,
    });
  if (performance.now() > soundAt) {
    audio.play(kind, level);
    soundAt = performance.now() + 37;
  }
}

function view(next: Scene) {
  scene = next;
  pending.clear();
  held.clear();
  reveal = 0.16;
  canvas.hidden = next === "classic";
  labButton.disabled = !["ready", "play", "paused", "lab", "classic"].includes(
    next,
  );
  classic.hidden = next !== "classic";
  if (next !== "classic" && !(next === "lab" && labReturn === "classic"))
    classicTouchScene = "";
  canvas.style.cursor = "default";
  if (next !== "classic") {
    if (
      cabinet.hasAttribute("src") &&
      !(next === "lab" && labReturn === "classic")
    )
      cabinet.removeAttribute("src");
    canvas.focus({ preventScroll: true });
  }
  syncTouchUI();
}
function launch() {
  if (currentEntry().classic) {
    openClassic();
    return;
  }
  const cart = currentCart();
  values = { ...defaults, ...dials[cart.name] };
  mixedRun = !defaultRun();
  game = cart.create({ effect, sound: (kind, n) => audio.play(kind, n) });
  record = scores[cart.name] ?? { best: 0, cleared: false };
  level = game.level?.() ?? 1;
  shake = stop = 0;
  particles.length = 0;
  accumulator = 0;
  view("ready");
}
function openClassic() {
  view("classic");
  values = { ...defaults, ...dials[tuningId()] };
  cabinet.src = `./classics.html?game=${currentEntry().classic}`;
  cabinet.addEventListener(
    "load",
    () => {
      if (scene === "classic") {
        sendClassic(false);
        sendClassicTouch();
        cabinet.contentWindow?.focus();
      }
    },
    { once: true },
  );
}
window.addEventListener("message", (event) => {
  if (
    event.origin !== location.origin ||
    event.source !== cabinet.contentWindow
  )
    return;
  if (event.data === "moonybaboon:arcade") view("catalog");
  else if (
    scene === "classic" &&
    event.data?.type === "moonybaboon:touch-scene"
  ) {
    classicTouchScene = event.data.scene;
    syncTouchUI();
  }
});
catalogButton.addEventListener("click", () => view("catalog"));
document
  .querySelector("#back")!
  .addEventListener("click", () => view("catalog"));

function menuInput(key: string) {
  const accept = key === "enter" || key === "a";
  const back = key === "esc" || key === "s";
  if (scene === "catalog") {
    const col = selection % COLUMNS;
    const row = Math.floor(selection / COLUMNS);
    const count = Math.min(COLUMNS, entries.length - row * COLUMNS);
    if (key === "left" || key === "right") {
      selection =
        row * COLUMNS + ((col + (key === "left" ? count - 1 : 1)) % count);
    }
    if (key === "up" || key === "down") {
      const direction = key === "up" ? ROWS - 1 : 1;
      let next = (row + direction) % ROWS;
      while (next * COLUMNS + col >= entries.length)
        next = (next + direction) % ROWS;
      selection = next * COLUMNS + col;
    }
    if (accept) launch();
  } else if (scene === "ready") {
    if (back) view("catalog");
    else if (accept) view("play");
  } else if (scene === "paused") {
    if (key === "s") view("catalog");
    if (key === "d") {
      launch();
      view("play");
    }
    if (accept || key === "esc") view("play");
  } else if (scene === "lab") {
    if (key === "up" || key === "down")
      dial = (dial + (key === "up" ? 2 : 1)) % 3;
    if (key === "left" || key === "right") {
      const name = dialKeys[dial];
      values[name] =
        Math.round(
          clamp(values[name] + (key === "left" ? -0.1 : 0.1), 0.5, 1.6) * 10,
        ) / 10;
      mixedRun ||= !defaultRun();
    }
    if (key === "d") values = { ...defaults };
    dials[tuningId()] = { ...values };
    store("moonybaboon.prototype.dials.v1", dials);
    if (back || accept || key === "lab") closeLab();
  } else if (scene === "result") {
    if (back) view("catalog");
    if (accept) {
      launch();
      view("play");
    }
  } else if (scene === "play" && key === "esc") view("paused");
}
function keyDown(key: string) {
  if (key === "lab" && scene !== "lab") {
    openLab();
    return;
  }
  if (held.has(key)) return;
  if (scene === "play" && key !== "esc") {
    held.add(key);
    pending.add(key);
  } else menuInput(key);
}
primary.addEventListener("click", () => {
  audio.unlock();
  if (scene === "classic")
    classicCommand(classicTouchScene === "flight" ? "back" : "confirm");
  else menuInput(scene === "play" ? "esc" : scene === "lab" ? "d" : "enter");
});
secondary.addEventListener("click", () => {
  if (scene === "classic") classicCommand("back");
  else menuInput("d");
});
window.addEventListener("keydown", (event) => {
  if (
    scene === "classic" ||
    (event.target instanceof HTMLElement &&
      event.target.closest("button,input"))
  )
    return;
  const key = keyMap[event.code];
  if (!key) return;
  event.preventDefault();
  if (!event.repeat) {
    audio.unlock();
    keyDown(key);
  }
});
window.addEventListener("keyup", (event) => {
  const key = keyMap[event.code];
  if (key) held.delete(key);
});
window.addEventListener("blur", () => {
  touch.clear();
  if (scene === "play") view("paused");
  else {
    held.clear();
    pending.clear();
  }
});

function canvasPoint(event: PointerEvent | MouseEvent) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - r.left) * 320) / r.width,
    y: ((event.clientY - r.top) * 180) / r.height,
  };
}
function cellAt(event: PointerEvent | MouseEvent) {
  const { x, y } = canvasPoint(event);
  const col = Math.floor((x - TILE.x) / TILE.stepX),
    row = Math.floor((y - TILE.y) / TILE.stepY);
  const slot = row * COLUMNS + col;
  return col >= 0 &&
    col < COLUMNS &&
    row >= 0 &&
    slot < entries.length &&
    (x - TILE.x) % TILE.stepX < TILE.width &&
    (y - TILE.y) % TILE.stepY < TILE.height
    ? slot
    : -1;
}
canvas.addEventListener("pointermove", (event) => {
  if (scene !== "catalog") return;
  const id = cellAt(event);
  canvas.style.cursor = id >= 0 ? "pointer" : "default";
  if (id < 0) return;
  selection = id;
});
canvas.addEventListener("click", (event) => {
  canvas.focus();
  audio.unlock();
  if (scene === "lab" && isTouch) {
    const { x, y } = canvasPoint(event);
    const row = Math.floor((y - 57) / 23);
    if (row >= 0 && row < dialKeys.length && x >= 43 && x < 277) {
      dial = row;
      if (x < 74 || x > 246) menuInput(x < 74 ? "left" : "right");
    }
    return;
  }
  if (scene === "ready") {
    view("play");
    return;
  }
  if (scene === "paused") {
    view("play");
    return;
  }
  if (scene === "result") {
    launch();
    view("play");
    return;
  }
  if (scene !== "catalog") return;
  const id = cellAt(event);
  if (id < 0) return;
  selection = id;
  launch();
});

let padKeys: string[] = [];
function gamepad() {
  if (scene === "classic") return;
  let pad: Gamepad | undefined;
  try {
    pad =
      Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected) ??
      undefined;
  } catch {}
  const keys: string[] = [];
  if (pad) {
    if ((pad.axes[0] || 0) < -0.46 || pad.buttons[14]?.pressed)
      keys.push("left");
    if ((pad.axes[0] || 0) > 0.46 || pad.buttons[15]?.pressed)
      keys.push("right");
    if ((pad.axes[1] || 0) < -0.46 || pad.buttons[12]?.pressed) keys.push("up");
    if ((pad.axes[1] || 0) > 0.46 || pad.buttons[13]?.pressed)
      keys.push("down");
    if (pad.buttons[0]?.pressed) keys.push("a");
    if (pad.buttons[1]?.pressed) keys.push(scene === "play" ? "s" : "esc");
    if (pad.buttons[3]?.pressed) keys.push("lab");
    if (pad.buttons[9]?.pressed) keys.push("esc");
  }
  for (const old of padKeys) if (!keys.includes(old)) held.delete(old);
  for (const key of keys) if (!padKeys.includes(key)) keyDown(key);
  padKeys = keys;
}
function update(dt: number) {
  reveal = Math.max(0, reveal - dt);
  if (scene !== "play") return;
  if (stop > 0) {
    stop -= dt;
    return;
  }
  shake = Math.max(0, shake - dt * 20);
  const isHeld = (key: string) => held.has(key) || touch.held.has(key);
  const input: Controls = {
    held: isHeld,
    pressed: (key) => pending.has(key) || touch.pressed.has(key),
    x: (Number(isHeld("right")) - Number(isHeld("left"))) * values.steering,
    y: (Number(isHeld("down")) - Number(isHeld("up"))) * values.steering,
    power: values.power,
  };
  game.step(dt, input);
  pending.clear();
  touch.pressed.clear();
  const n = game.level?.() ?? 1;
  if (n > level) {
    level = n;
    effect(160, 31, species(n), "power", 2);
  }
  for (let j = particles.length - 1; j >= 0; j--) {
    const p = particles[j];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 62 * dt;
    if (p.life <= 0) {
      particles[j] = particles[particles.length - 1];
      particles.pop();
    }
  }
  const result = game.outcome();
  if (result) {
    win = result === "win";
    if (!mixedRun) {
      record = {
        best: Math.max(record.best, game.score()),
        cleared: record.cleared || win,
      };
      scores[currentCart().name] = record;
      store("moonybaboon.micro.records.v1", scores);
    }
    audio.play(win ? "win" : "lose", level);
    view("result");
  }
}
function catalog(time: number) {
  d.rect(0, 0, 320, 180, ink);
  d.text("MOONYBABOON", 8, 6, pale, 2);
  d.text(entries.length + " PLAYABLE", 312, 9, lime, 1, "right");
  d.text(
    isTouch ? "TAP A GAME" : "ARROWS SELECT    A / ENTER PLAY",
    8,
    19,
    "#b2c9ba",
  );
  for (const [id, card] of entries.entries()) {
    const x = TILE.x + (id % COLUMNS) * TILE.stepX;
    const y = TILE.y + Math.floor(id / COLUMNS) * TILE.stepY;
    const selected = id === selection,
      p = card.palette;
    d.rect(x, y, TILE.width, TILE.height, selected ? lime : line);
    d.rect(x + 1, y + 1, TILE.width - 2, TILE.height - 2, p[0]);
    d.rect(x + 2, y + 7, 27, 9, p[1]);
    d.c.save();
    d.c.beginPath();
    d.c.rect(x + 2, y + 7, 27, 9);
    d.c.clip();
    d.c.translate(x + 1, y + 6);
    d.c.scale(0.49, 0.34);
    card.preview(d, selected ? time : 0.51 + id * 0.16);
    d.c.restore();
    d.text(
      String(id + 1).padStart(2, "0"),
      x + 3,
      y + 2,
      selected ? lime : p[4],
    );
    if (scores[card.name]?.cleared) d.rect(x + 22, y + 2, 3, 2, lime);
  }
  const card = currentEntry();
  d.text(card.name, 8, 152, lime, 1);
  d.text(card.mechanic, 312, 152, "#a9bcb1", 1, "right");
  d.text(card.goal, 8, 163, pale);
  if (!card.classic)
    d.text(
      "BEST " + (scores[card.name]?.best ?? 0),
      312,
      172,
      "#a9bcb1",
      1,
      "right",
    );
}

function drawLab() {
  d.rect(0, 0, 320, 180, ink);
  d.text("LAB", 160, 18, lime, 4, "center");
  d.text(tuningId(), 160, 42, pale, 1, "center");
  const special =
    labReturn === "classic"
      ? currentEntry().classic === "crossline"
        ? "GRIP REACH"
        : "ALTITUDE THRUST"
      : powerLabel[currentCart().name];
  for (const [index, key] of dialKeys.entries()) {
    const y = 59 + index * 23;
    const label = ["SIM SPEED", "STEERING", special][index];
    d.rect(43, y, 234, 18, index === dial ? line : panel);
    d.rect(145, y + 7, 65, 4, ink);
    d.rect(145, y + 7, ((values[key] - 0.5) / 1.1) * 65, 4, lime);
    d.text(label, isTouch ? 76 : 53, y + 6, pale);
    d.text(
      values[key].toFixed(1) + "X",
      isTouch ? 241 : 250,
      y + 6,
      lime,
      1,
      "right",
    );
    if (isTouch) {
      d.rect(44, y + 1, 29, 16, ink);
      d.rect(247, y + 1, 29, 16, ink);
      d.text("-", 58, y + 4, lime, 2, "center");
      d.text("+", 261, y + 4, lime, 2, "center");
    }
  }
  if (isTouch) d.text("TAP - OR + TO ADJUST", 160, 140, pale, 1, "center");
  else {
    d.text("UP DOWN SELECT   LEFT RIGHT ADJUST", 160, 137, pale, 1, "center");
    d.text("D RESET   ENTER RETURN", 160, 153, lime, 1, "center");
  }
  if (labReturn !== "classic")
    d.text("TUNED RUNS USE PRACTICE SCORING", 160, 167, "#a9bcb1", 1, "center");
}

function drawGame(time: number) {
  const cart = currentCart(),
    p = cart.palette;
  d.rect(0, 0, 320, 180, p[0]);
  d.c.save();
  if (shake > 0 && scene === "play")
    d.c.translate(
      Math.round(rand(-shake, shake)),
      Math.round(rand(-shake, shake)),
    );
  game.draw(d);
  for (const spark of particles)
    d.rect(spark.x, spark.y, spark.size, spark.size, spark.color);
  d.c.restore();
  d.rect(0, 0, 320, 24, p[0]);
  d.rect(0, 23, 320, 1, p[1]);
  d.text(cart.name + (mixedRun ? " / LAB" : ""), 8, 5, p[4]);
  d.text(
    "SCORE " + game.score() + "  BEST " + record.best,
    312,
    5,
    pale,
    1,
    "right",
  );
  d.text(game.hud(), 8, 14, pale);
  if (game.level)
    for (let i = 0; i < 10; i++)
      d.rect(244 + i * 7, 15, 5, 3, i < level ? species(level) : p[1]);
  if (scene === "play") return;
  d.rect(23, 48, 274, 86, p[1]);
  d.rect(25, 50, 270, 82, p[0]);
  const title =
    scene === "ready"
      ? cart.name
      : scene === "paused"
        ? "PAUSED"
        : win
          ? "CLEARED"
          : "RUN ENDED";
  d.text(title, 160, 60, p[4], 3, "center");
  if (scene === "ready") {
    d.text(cart.goal, 160, 85, pale, 1, "center");
    const instructions = isTouch
      ? cart.controls.replace(/\bS\b/g, "B").replace(/\bARROWS\b/g, "PAD")
      : cart.controls;
    d.text(instructions, 160, 99, p[4], 1, "center");
    d.text(
      isTouch ? "TAP TO PLAY" : "A / ENTER  START",
      160,
      116,
      lime,
      1,
      "center",
    );
  } else if (scene === "paused") {
    d.text(
      isTouch ? "TAP TO RESUME" : "A / ESC  RESUME",
      160,
      87,
      pale,
      1,
      "center",
    );
    if (!isTouch)
      d.text("D  RESTART     S  CATALOG", 160, 107, lime, 1, "center");
  } else {
    d.text(
      "SCORE " + game.score() + "     BEST " + record.best,
      160,
      89,
      pale,
      1,
      "center",
    );
    d.text(
      isTouch ? "TAP TO RETRY" : "A / ENTER  RETRY     S / ESC  CATALOG",
      160,
      108,
      lime,
      1,
      "center",
    );
  }
  if (scene === "ready") d.rect(68 + ((time * 38) % 179), 126, 6, 1, p[3]);
}

function frame(stamp: number) {
  const dt = Math.min(0.05, (stamp - previous) / 1000);
  previous = stamp;
  gamepad();
  accumulator += dt * (scene === "play" ? values.pace : 1);
  while (accumulator >= 1 / 120) {
    update(1 / 120);
    accumulator -= 1 / 120;
  }
  if (scene === "catalog") catalog(stamp / 1000);
  else if (scene === "lab") drawLab();
  else if (scene !== "classic") drawGame(stamp / 1000);
  if (reveal > 0 && scene !== "classic") {
    const amount = reveal * 5;
    for (let y = 0; y < 180; y += 12)
      for (let x = 0; x < 320; x += 16)
        if (((x * 13 + y * 17 + x * y) % 43) / 43 < amount)
          d.rect(x, y, 16, 12, ink);
  }
  requestAnimationFrame(frame);
}
if (coarsePointer.matches) activateTouch();
canvas.focus();
requestAnimationFrame(frame);
