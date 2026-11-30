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
import { sections, powerLabel } from "./catalog";

const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
const classic = document.querySelector<HTMLDivElement>("#classic")!;
const cabinet = document.querySelector<HTMLIFrameElement>("#cabinet")!;
const d = new Pixels(canvas.getContext("2d", { alpha: false })!);
d.c.imageSmoothingEnabled = false;

type Save = { best: number; cleared: boolean };
type Scene =
  | "catalog"
  | "classics"
  | "classic"
  | "ready"
  | "play"
  | "paused"
  | "result"
  | "lab";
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
let section = 0,
  selection = 0,
  classicChoice = 0,
  game: Game,
  record: Save;
const currentCart = () => sections[section].games[selection];
const labButton = document.querySelector<HTMLButtonElement>("#lab")!;
type Dials = { pace: number; steering: number; power: number };
const defaults: Dials = { pace: 1, steering: 1, power: 1 };
const dials = read<Record<string, Dials>>("moonybaboon.prototype.dials.v1", {});
let values = { ...defaults },
  dial = 0,
  mixedRun = false;
let labReturn: Scene = "play";
const dialKeys = ["pace", "steering", "power"] as const;
function tuningId() {
  return scene === "classic" || (scene === "lab" && labReturn === "classic")
    ? classicChoice
      ? "CROSSLINE"
      : "SHOREBIRD"
    : currentCart().name;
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
  KeyQ: "q",
  KeyE: "e",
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
  canvas.style.cursor = "default";
  if (next !== "classic") {
    if (
      cabinet.hasAttribute("src") &&
      !(next === "lab" && labReturn === "classic")
    )
      cabinet.removeAttribute("src");
    canvas.focus({ preventScroll: true });
  }
}
function launch() {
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
  cabinet.src = `./classics.html?game=${classicChoice ? "crossline" : "shorebird"}`;
  cabinet.addEventListener(
    "load",
    () => {
      if (scene === "classic") {
        sendClassic(false);
        cabinet.contentWindow?.focus();
      }
    },
    { once: true },
  );
}
window.addEventListener("message", (event) => {
  if (
    event.origin === location.origin &&
    event.source === cabinet.contentWindow &&
    event.data === "moonybaboon:arcade"
  )
    view("classics");
});
document
  .querySelector("#catalog")!
  .addEventListener("click", () => view("catalog"));
document
  .querySelector("#classics")!
  .addEventListener("click", () => view("classics"));
document
  .querySelector("#back")!
  .addEventListener("click", () => view("classics"));

function menuInput(key: string) {
  const accept = key === "enter" || key === "a";
  const back = key === "esc" || key === "s";
  if (scene === "catalog") {
    const col = selection % 4,
      row = Math.floor(selection / 4);
    if (key === "left") selection = row * 4 + ((col + 3) % 4);
    if (key === "right") selection = row * 4 + ((col + 1) % 4);
    if (key === "up" || key === "down") selection = (selection + 4) % 8;
    if (key === "q" || key === "e") {
      section =
        (section + (key === "q" ? sections.length - 1 : 1)) % sections.length;
      selection = 0;
    }
    if (key === "w") view("classics");
    if (accept) launch();
  } else if (scene === "classics") {
    if (["left", "right", "up", "down"].includes(key))
      classicChoice = 1 - classicChoice;
    if (back || key === "w") view("catalog");
    if (accept) openClassic();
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
  if (scene === "play") view("paused");
  else {
    held.clear();
    pending.clear();
  }
});

function cellAt(event: PointerEvent | MouseEvent) {
  const r = canvas.getBoundingClientRect(),
    x = ((event.clientX - r.left) * 320) / r.width,
    y = ((event.clientY - r.top) * 180) / r.height;
  if (scene === "classics")
    return y >= 51 && y < 145
      ? x >= 22 && x < 156
        ? 0
        : x >= 164 && x < 298
          ? 1
          : -1
      : -1;
  if (y >= 20 && y < 33 && x >= 7 && x < 313)
    return 100 + Math.min(5, Math.floor((x - 7) / 51));
  const col = Math.floor((x - 7) / 77),
    row = Math.floor((y - 47) / 48);
  return col >= 0 &&
    col < 4 &&
    row >= 0 &&
    row < 2 &&
    (x - 7) % 77 < 73 &&
    (y - 47) % 48 < 43
    ? row * 4 + col
    : -1;
}
canvas.addEventListener("pointermove", (event) => {
  if (scene !== "catalog" && scene !== "classics") return;
  const id = cellAt(event);
  canvas.style.cursor = id >= 0 ? "pointer" : "default";
  if (id < 0) return;
  if (scene === "catalog") {
    if (id < 100) selection = id;
  } else classicChoice = id;
});
canvas.addEventListener("click", (event) => {
  canvas.focus();
  audio.unlock();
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
  if (scene !== "catalog" && scene !== "classics") return;
  const id = cellAt(event);
  if (id < 0) return;
  if (scene === "catalog") {
    if (id >= 100) {
      section = id - 100;
      selection = 0;
      return;
    }
    selection = id;
    launch();
  } else {
    classicChoice = id;
    openClassic();
  }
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
    if (pad.buttons[3]?.pressed) keys.push(scene === "catalog" ? "w" : "lab");
    if (pad.buttons[4]?.pressed) keys.push("q");
    if (pad.buttons[5]?.pressed) keys.push("e");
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
  const input: Controls = {
    held: (key) => held.has(key),
    pressed: (key) => pending.has(key),
    x: (Number(held.has("right")) - Number(held.has("left"))) * values.steering,
    y: (Number(held.has("down")) - Number(held.has("up"))) * values.steering,
    power: values.power,
  };
  game.step(dt, input);
  pending.clear();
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
  d.text("PROTOTYPE ARCADE", 312, 9, lime, 1, "right");
  for (const [index, group] of sections.entries()) {
    const x = 7 + index * 51;
    d.rect(x, 20, 48, 12, index === section ? lime : panel);
    d.text(group.name, x + 24, 24, index === section ? ink : pale, 1, "center");
  }
  const group = sections[section];
  d.text(group.loop, 8, 37, "#a9bcb1");
  d.text("Q E  SECTIONS", 312, 37, "#a9bcb1", 1, "right");
  group.games.forEach((cart, id) => {
    const x = 7 + (id % 4) * 77,
      y = 47 + Math.floor(id / 4) * 48,
      selected = id === selection,
      p = cart.palette;
    d.rect(x, y, 73, 43, selected ? lime : line);
    d.rect(x + 1, y + 1, 71, 41, p[0]);
    d.rect(x + 2, y + 2, 69, 22, p[1]);
    d.c.save();
    d.c.beginPath();
    d.c.rect(x + 2, y + 2, 69, 22);
    d.c.clip();
    d.c.translate(x + 11, y - 1);
    d.c.scale(0.87, 0.77);
    cart.preview(d, selected ? time : 0.6 + id * 0.17);
    d.c.restore();
    d.text(String(section * 8 + id + 1).padStart(2, "0"), x + 3, y + 4, p[4]);
    const save = scores[cart.name];
    if (save?.cleared) d.rect(x + 65, y + 4, 4, 3, lime);
    d.text(cart.name, x + 37, y + 27, selected ? pale : p[4], 1, "center");
    d.text(
      "BEST " + (save?.best ?? 0),
      x + 37,
      y + 35,
      selected ? lime : p[3],
      1,
      "center",
    );
  });
  d.text(currentCart().goal, 8, 149, pale);
  d.text("A / ENTER  PLAY", 8, 169, lime);
  d.text("W  CLASSICS", 312, 169, lime, 1, "right");
}

function drawLab() {
  d.rect(0, 0, 320, 180, ink);
  d.text("LAB", 160, 18, lime, 4, "center");
  d.text(tuningId(), 160, 42, pale, 1, "center");
  const special =
    labReturn === "classic"
      ? classicChoice
        ? "GRIP REACH"
        : "ALTITUDE THRUST"
      : powerLabel[currentCart().name];
  for (const [index, key] of dialKeys.entries()) {
    const y = 59 + index * 23;
    const label = ["SIM SPEED", "STEERING", special][index];
    d.rect(43, y, 234, 18, index === dial ? line : panel);
    d.text(label, 53, y + 6, pale);
    d.rect(145, y + 7, 65, 4, ink);
    d.rect(145, y + 7, ((values[key] - 0.5) / 1.1) * 65, 4, lime);
    d.text(values[key].toFixed(1) + "X", 250, y + 6, lime, 1, "right");
  }
  d.text("UP DOWN SELECT   LEFT RIGHT ADJUST", 160, 137, pale, 1, "center");
  d.text("D RESET   ENTER RETURN", 160, 153, lime, 1, "center");
  if (labReturn !== "classic")
    d.text("TUNED RUNS USE PRACTICE SCORING", 160, 167, "#a9bcb1", 1, "center");
}

function drawClassics(time: number) {
  d.rect(0, 0, 320, 180, ink);
  d.text("MOONYBABOON", 160, 16, line, 1, "center");
  d.text("CLASSICS", 160, 28, pale, 3, "center");
  for (let id = 0; id < 2; id++) {
    const x = 22 + id * 142;
    d.rect(x, 51, 134, 94, classicChoice === id ? lime : line);
    d.rect(x + 1, 52, 132, 92, panel);
    d.rect(x + 8, 60, 118, 48, id ? "#294741" : "#839e98");
    if (id) {
      for (let y = 69; y < 104; y += 7) d.rect(x + 102, y, 2, 4, lime);
      for (let j = 0; j < 6; j++) {
        const dx = (time * 13 + j * 16) % 86;
        d.rect(x + 12 + dx, 72 + (j % 3) * 11, 4, 5, j === 0 ? lime : pale);
      }
    } else {
      d.disk(x + 98, 75, 11, "#e8d8a4");
      d.rect(x + 8, 92, 118, 16, "#55797c");
      const bx = x + 61 + Math.sin(time * 2) * 15;
      d.line(bx - 7, 85, bx, 82, pale, 2);
      d.line(bx, 82, bx + 7, 85, pale, 2);
    }
    d.text(id ? "CROSSLINE" : "SHOREBIRD", x + 67, 115, pale, 2, "center");
    d.text(
      id ? "GRAB AND FIND COVER" : "FLY THE QUIET COAST",
      x + 67,
      132,
      lime,
      1,
      "center",
    );
  }
  d.text("A / ENTER  PLAY     S / ESC  CATALOG", 160, 165, pale, 1, "center");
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
    d.text(cart.controls, 160, 99, p[4], 1, "center");
    d.text("A / ENTER  START", 160, 116, lime, 1, "center");
  } else if (scene === "paused") {
    d.text("A / ESC  RESUME", 160, 87, pale, 1, "center");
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
      "A / ENTER  RETRY     S / ESC  CATALOG",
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
  else if (scene === "classics") drawClassics(stamp / 1000);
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
canvas.focus();
requestAnimationFrame(frame);
