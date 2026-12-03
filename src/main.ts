import {
  catalogDirection,
  catalogRepeat,
  moveSelection,
} from "./catalog-navigation";
import { controlGuide } from "./control-guide";
import { dailyEdition, releasedGames, romeDate } from "./daily";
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
import { catalog as fullCatalog, powerLabel, type Entry } from "./catalog";
import { mountTouchControls, touchLayout } from "./touch";

const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
const classic = document.querySelector<HTMLDivElement>("#classic")!;
const cabinet = document.querySelector<HTMLIFrameElement>("#cabinet")!;
const d = new Pixels(canvas.getContext("2d", { alpha: false })!);
d.c.imageSmoothingEnabled = false;
d.c.setTransform(1920 / 320, 0, 0, 1080 / 180, 0, 0);
const catalogScreen = document.querySelector<HTMLElement>("#catalog-screen")!;
const gameGrid = document.querySelector<HTMLElement>("#game-grid")!;
const gameStage = document.querySelector<HTMLElement>("#stage")!;
const gridScroll = document.querySelector<HTMLElement>("#grid-scroll")!;
const positionText = document.querySelector<HTMLElement>("#catalog-position")!;
const selectionName = document.querySelector<HTMLElement>("#selected-name")!;
const selectionGoal = document.querySelector<HTMLElement>("#selected-goal")!;
const selectionControls =
  document.querySelector<HTMLElement>("#selected-controls")!;
const selectionRecord =
  document.querySelector<HTMLElement>("#selected-record")!;
const playButton = document.querySelector<HTMLButtonElement>("#catalog-play")!;
let storedScroll = 0;
let restoreScroll = false;
let cards: HTMLButtonElement[] = [];
let catalogChanged = true;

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
  if (scene === "catalog") catalogScreen.focus();
  else canvas.focus();
});

let scene: Scene = "catalog";
let selection = 0,
  game: Game,
  record: Save;
let daily: ReturnType<typeof dailyEdition> | undefined;
let dailyCard: Entry | undefined;
const currentEntry = () => dailyCard ?? entries[selection];
const currentCart = () => currentEntry().cart!;
type Terrarium = Pick<Entry, "name" | "goal" | "palette" | "preview"> & {
  terrarium: number;
  controls: string;
  collection: string;
  cart?: never;
  classic?: never;
};
type CatalogEntry = Entry | Terrarium;
let terrariums: Terrarium[] = [];
const selectedBasic = new Set([
  "GRAVITY",
  "PARITY OAR",
  "SHEEPDOG",
  "MOTH POST",
  "ORBITA DI LUCE",
]);
let category: "basic" | "natura" = "basic";
let basicEntries: CatalogEntry[] = [];
let collection = "originali";
let collectionOptions = [{ key: "originali", label: "Habitat originali", description: "Le stanze già presenti in Natura." }];
const collectionTabs = document.querySelector<HTMLElement>("#collection-tabs")!;
const collectionShortcut = document.querySelector<HTMLElement>("#collection-shortcut")!;
const collectionState = new Map<string, { name: string; scroll: number }>();
const currentCollection = () => terrariums.filter((entry) => entry.collection === collection);
function syncCollectionTabs(scroll = false) {
  collectionTabs.hidden = category !== "natura";
  collectionShortcut.hidden = category !== "natura";
  for (const button of Array.from(collectionTabs.querySelectorAll<HTMLButtonElement>("button"))) {
    const active = button.dataset.key === collection;
    button.setAttribute("aria-selected", String(active));
    if (active && scroll && !collectionTabs.hidden) {
      const rail = collectionTabs.getBoundingClientRect();
      const bounds = button.getBoundingClientRect();
      if (bounds.left < rail.left) collectionTabs.scrollLeft += bounds.left - rail.left - 4;
      if (bounds.right > rail.right) collectionTabs.scrollLeft += bounds.right - rail.right + 4;
    }
  }
}
function switchCollection(key: string) {
  if (category !== "natura" || key === collection || !collectionOptions.some((tab) => tab.key === key)) return;
  collectionState.set(collection, { name: entries[selection]?.name ?? "", scroll: gridScroll.scrollTop });
  collection = key;
  entries = currentCollection();
  const saved = collectionState.get(collection);
  selection = Math.max(0, entries.findIndex((entry) => entry.name === saved?.name));
  storedScroll = saved?.scroll ?? 0;
  restoreScroll = true;
  catalogChanged = true;
  syncCollectionTabs(true);
  syncCatalogURL();
}
function syncCatalogURL() {
  const url = new URL(location.href);
  if (category === "basic") url.searchParams.delete("sezione");
  else url.searchParams.set("sezione", collection);
  if (url.href !== location.href) history.replaceState(null, "", url);
}
function catalogEntries() {
  return category === "basic" ? basicEntries : currentCollection();
}
let entries: CatalogEntry[] = [];
const categoryState = {
  basic: { name: "", scroll: 0 },
  natura: { name: "", scroll: 0 },
};
const basicTab = document.querySelector<HTMLButtonElement>("#category-basic")!;
const naturaTab =
  document.querySelector<HTMLButtonElement>("#category-natura")!;
function isTerrarium(entry: CatalogEntry): entry is Terrarium {
  return "terrarium" in entry;
}
function terrariumOpen() {
  return scene === "classic" && isTerrarium(currentEntry());
}
function instructions(entry: CatalogEntry) {
  if (isTerrarium(entry)) return entry.controls;
  const guide = controlGuide(entry);
  return entry.cart && /\bS\b/.test(entry.cart.controls)
    ? guide + " · Start / Esc: pausa. Poi B / S per il catalogo."
    : guide;
}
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
  if (scene !== "classic" || terrariumOpen() || !isTouch) return;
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
          ? ["CHAIN", "GRAVITY", "REEF AMBUSH"].includes(currentCart().name)
            ? currentCart().name === "CHAIN"
              ? { axis: "horizontal", aim: "ARM", a: "EXTEND", b: "FIX" }
              : currentCart().name === "REEF AMBUSH"
                ? { axis: "horizontal", aim: "ARM", a: "STRIKE", b: "FIX" }
                : { axis: "both", aim: "ARM", a: "ATTRACT", b: "REPEL" }
            : currentCart().name === "ORBITA DI LUCE"
              ? { axis: "both", a: "ATTIRA", b: "RESPINGI", pressure: true }
              : currentCart().name === "PARITY OAR"
              ? { axis: "vertical", aim: "RIGHT OAR" }
              : touchLayout(currentCart().controls)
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
  if (daily || terrariumOpen()) return;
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
  evolutionFlash = 0,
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
  KeyQ: "category",
  KeyE: "category",
  BracketLeft: "collection-prev",
  BracketRight: "collection-next",
  Home: "home",
  End: "end",
  KeyL: "lab",
  KeyI: "aimUp",
  KeyJ: "aimLeft",
  KeyK: "aimDown",
  KeyO: "aimRight",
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
  if (scene === "catalog" && next !== "catalog")
    storedScroll = gridScroll.scrollTop;
  const returning = scene !== "catalog" && next === "catalog";
  scene = next;
  if (next === "catalog") {
    daily = undefined;
    dailyCard = undefined;
  }
  pending.clear();
  held.clear();
  padHeld.clear();
  reveal = 0.16;
  canvas.hidden = next === "classic";
  catalogScreen.hidden = next !== "catalog";
  gameStage.hidden = next === "catalog";
  document.body.toggleAttribute("data-catalog", next === "catalog");
  document.body.toggleAttribute("data-terrarium", terrariumOpen());
  labButton.disabled =
    Boolean(daily) ||
    terrariumOpen() ||
    !["ready", "play", "paused", "lab", "classic"].includes(next);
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
    if (next === "catalog") {
      catalogChanged = true;
      restoreScroll = returning;
      catalogScreen.focus({ preventScroll: true });
    } else canvas.focus({ preventScroll: true });
  }
  syncTouchUI();
}
function launch() {
  if (currentEntry().classic || isTerrarium(currentEntry())) {
    openClassic();
    return;
  }
  const cart = currentCart();
  values = daily ? { ...defaults } : { ...defaults, ...dials[cart.name] };
  mixedRun = !defaultRun();
  game = cart.create({ effect, sound: (kind, n) => audio.play(kind, n) });
  record = scores[cart.name] ?? { best: 0, cleared: false };
  level = game.level?.() ?? 1;
  shake = stop = evolutionFlash = 0;
  particles.length = 0;
  accumulator = 0;
  view("ready");
}
function openClassic() {
  const entry = currentEntry();
  view("classic");
  values = { ...defaults, ...dials[tuningId()] };
  cabinet.title = entry.name;
  cabinet.src = isTerrarium(entry)
    ? `./insect-lab.html?specimen=${entry.terrarium}`
    : `./classics.html?game=${entry.classic}`;
  cabinet.addEventListener(
    "load",
    () => {
      if (scene === "classic") {
        if (!terrariumOpen()) {
          sendClassic(false);
          sendClassicTouch();
        }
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
let catalogDate = "";
function refreshReleases() {
  const now = new Date();
  const date = romeDate(now);
  if (date === catalogDate) return;
  catalogDate = date;
  const selected = entries[selection]?.name;
  const releases = releasedGames(now);
  basicEntries = [...fullCatalog, ...releases].filter((entry) =>
    selectedBasic.has(entry.name),
  );
  entries = catalogEntries();
  selection = Math.max(
    0,
    entries.findIndex((entry) => entry.name === selected),
  );
  catalogChanged = true;
}

function switchCategory(next: "basic" | "natura") {
  if (next === category || scene !== "catalog") return;
  categoryState[category] = {
    name: entries[selection]?.name ?? "",
    scroll: gridScroll.scrollTop,
  };
  category = next;
  entries = catalogEntries();
  selection = Math.max(
    0,
    entries.findIndex((entry) => entry.name === categoryState[category].name),
  );
  storedScroll = categoryState[category].scroll;
  restoreScroll = true;
  catalogChanged = true;
  basicTab.setAttribute("aria-selected", String(category === "basic"));
  naturaTab.setAttribute("aria-selected", String(category === "natura"));
  syncCollectionTabs(true);
  syncCatalogURL();
  catalogScreen.focus({ preventScroll: true });
}
basicTab.addEventListener("click", () => switchCategory("basic"));
naturaTab.addEventListener("click", () => switchCategory("natura"));

async function startCatalog() {
  const localModule = (path: string) =>
    import(/* @vite-ignore */ new URL(path, document.baseURI).href);
  playButton.disabled = true;
  try {
    const [data, art, web, reference, animals, classicArt, packs] = await Promise.all([
      localModule("insect/specimens.js"),
      localModule("insect/art.js"),
      localModule("insect/web.js"),
      localModule("insect/spider-vs-fly/hunt-render.js"),
      localModule("insect/small-animals.js"),
      localModule("insect/classic-habitat-art.js"),
      localModule("insect/collections/index.js"),
    ]);
    const origin = web.spiderWorld(42).run;
    const source = document.createElement("canvas");
    source.width = web.WIDTH;
    source.height = web.HEIGHT;
    reference.renderHunt(
      source.getContext("2d"),
      origin.hunt,
      origin.spider,
      origin.aim,
      { time: 0, beat: 0 },
    );
    const drawSmallPreview = animals.smallAnimalPreviewRenderer(document.createElement("canvas"));
    type Definition = { id: number; specimen: string[]; collection: string };
    const definitions: Definition[] = [
      ...(data.specimens as string[][]).map((specimen, i) => ({id:data.specimenKinds[i], specimen, collection:"originali"})),
      ...packs.collectionEntries,
    ];
    collectionOptions = [...collectionOptions, ...packs.collections.map(({key,label,description}: {key:string;label:string;description:string}) => ({key,label,description}))];
    const requested = new URLSearchParams(location.search).get("sezione");
    if (requested && packs.retiredCollections.includes(requested)) {
      category = "natura";
      basicTab.setAttribute("aria-selected", "false");
      naturaTab.setAttribute("aria-selected", "true");
      syncCatalogURL();
    }
    terrariums = definitions.map(
      ({id:kind, specimen:[name, , goal, controls], collection}) => {
        const animal = packs.collectionAnimals[kind] ?? animals.smallAnimals[kind] ?? classicArt.classicHabitatPreviews[kind];
        const shade = animal?.shade ?? art.pigments[kind][1];
        return {
          name,
          goal,
          controls,
          terrarium: kind,
          collection,
          palette: ["#142329", shade, shade, "#eff3c8", "#eff3c8"],
          preview(d, time) {
            if (animal) {
              drawSmallPreview(d.c, 60, 32, animal, time);
            } else if (kind === 0) {
              d.c.imageSmoothingEnabled = false;
              d.c.drawImage(source, 0, 0, 60, 32);
            } else {
              art.habitat(d.c, 60, 32, kind, time);
              if (kind === 10)
                art.drawFly(
                  d.c,
                  { x: 29, y: 22, z: 5, wings: true, angle: 0 },
                  time,
                );
              else art.bug(d.c, 29, 18, kind, time);
            }
          },
        };
      },
    );
  } catch (error) {
    console.error("Could not load terrariums", error);
    const link = document.createElement("a");
    link.href = "./insect-lab.html";
    link.textContent = "Apri Insect Lab";
    catalogScreen.querySelector("header")?.append(link);
  }
  const requested = new URLSearchParams(location.search).get("sezione");
  if (requested && collectionOptions.some((option) => option.key === requested)) {
    category = "natura";
    collection = requested;
    basicTab.setAttribute("aria-selected", "false");
    naturaTab.setAttribute("aria-selected", "true");
  }
  for (const {key,label,description} of collectionOptions) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "tab");
    button.dataset.key = key;
    button.title = description;
    const count = document.createElement("span");
    count.textContent = String(terrariums.filter((entry) => entry.collection === key).length);
    button.append(label, count);
    button.addEventListener("click", () => switchCollection(key));
    collectionTabs.append(button);
  }
  syncCollectionTabs(true);
  refreshReleases();
  setInterval(refreshReleases, 1000);
  playButton.disabled = false;
  view("catalog");
  requestAnimationFrame(frame);
}

function launchSelected() {
  audio.unlock();
  launch();
  if (scene === "ready") view("play");
}
playButton.addEventListener("click", launchSelected);
document
  .querySelector("#back")!
  .addEventListener("click", () => view("catalog"));

function menuInput(key: string) {
  const accept = key === "enter" || key === "a";
  const back = key === "esc" || key === "s" || key === "back";
  if (scene === "catalog") {
    if (key === "collection-prev" || key === "collection-next") {
      const current = collectionOptions.findIndex((option) => option.key === collection);
      const offset = key === "collection-prev" ? -1 : 1;
      switchCollection(collectionOptions[(current + offset + collectionOptions.length) % collectionOptions.length].key);
      return;
    }
    if (key === "category") {
      switchCategory(category === "basic" ? "natura" : "basic");
      return;
    }
    if (key === "home" || key === "end") {
      selectCard(key === "home" ? 0 : entries.length - 1, true);
      return;
    }
    if (key === "left" || key === "right" || key === "up" || key === "down") {
      const columns = Math.max(
        1,
        getComputedStyle(gameGrid).gridTemplateColumns.split(" ").length,
      );
      selectCard(moveSelection(selection, key, entries.length, columns), true);
      return;
    }
    if (accept) launchSelected();
  } else if (scene === "ready") {
    if (back) view("catalog");
    else if (accept) view("play");
  } else if (scene === "paused") {
    if (key === "s" || key === "back") view("catalog");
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
  if (
    scene === "play" &&
    key === "s" &&
    !/\bS\b/.test(currentCart().controls)
  ) {
    view("catalog");
  } else if (scene === "play" && key !== "esc") {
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
      (event.target.closest("input") ||
        (event.target.closest("button") &&
          !event.target.closest("#game-grid") &&
          !(
            scene === "catalog" &&
            (event.code.startsWith("Arrow") ||
              event.code === "Home" ||
              event.code === "End" ||
              event.code === "BracketLeft" || event.code === "BracketRight")
          ))))
  )
    return;
  const key = keyMap[event.code];
  if (!key) return;
  event.preventDefault();
  if (
    !event.repeat ||
    (scene === "catalog" &&
      keyMap[event.code] &&
      event.code.startsWith("Arrow"))
  ) {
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
    padHeld.clear();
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
});

let padKeys: string[] = [];
const padHeld = new Set<string>();
let padAxes = { rx: 0, ry: 0, left: 0, right: 0 };
let padMove: { x: number; y: number } | undefined;
const repeatDirection = catalogRepeat();
function gamepad(now: number) {
  if (scene === "classic") {
    repeatDirection(undefined, now);
    padMove = undefined;
    padKeys = [];
    return;
  }
  let pad: Gamepad | undefined;
  try {
    pad =
      Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected) ??
      undefined;
  } catch {}
  padAxes = {
    rx: pad?.axes[2] ?? 0,
    ry: pad?.axes[3] ?? 0,
    left: pad?.buttons[6]?.value ?? 0,
    right: pad?.buttons[7]?.value ?? 0,
  };
  const keys: string[] = [];
  if (pad) {
    if (scene !== "catalog") {
      if ((pad.axes[0] || 0) < -0.46 || pad.buttons[14]?.pressed)
        keys.push("left");
      if ((pad.axes[0] || 0) > 0.46 || pad.buttons[15]?.pressed)
        keys.push("right");
      if ((pad.axes[1] || 0) < -0.46 || pad.buttons[12]?.pressed)
        keys.push("up");
      if ((pad.axes[1] || 0) > 0.46 || pad.buttons[13]?.pressed)
        keys.push("down");
    }
    if (
      scene === "catalog" &&
      (pad.buttons[4]?.pressed || pad.buttons[5]?.pressed)
    )
      keys.push("category");
    if (pad.buttons[0]?.pressed) keys.push("a");
    if (scene === "play" && ["CHAIN", "REEF AMBUSH"].includes(currentCart().name)) {
      if (pad.buttons[7]?.pressed) keys.push("a");
      if (pad.buttons[5]?.pressed) keys.push("s");
    }
    if (scene === "catalog" && category === "natura") {
      if ((pad.buttons[6]?.value ?? 0) > .7) keys.push("collection-prev");
      if ((pad.buttons[7]?.value ?? 0) > .7) keys.push("collection-next");
    }
    if (pad.buttons[1]?.pressed) keys.push("s");
    if (pad.buttons[3]?.pressed && scene !== "catalog") keys.push("lab");
    if (pad.buttons[2]?.pressed && scene !== "catalog") keys.push("d");
    if (pad.buttons[9]?.pressed) keys.push("esc");
  }
  const move = repeatDirection(
    scene === "catalog" ? catalogDirection(pad) : undefined,
    now,
  );
  if (move) menuInput(move);
  const axis = (value: number) =>
    (Math.sign(value) * Math.max(0, Math.abs(value) - 0.18)) / 0.82;
  padMove = pad
    ? {
        x:
          pad.buttons[14]?.pressed || pad.buttons[15]?.pressed
            ? 0
            : axis(pad.axes[0] || 0),
        y:
          pad.buttons[12]?.pressed || pad.buttons[13]?.pressed
            ? 0
            : axis(pad.axes[1] || 0),
      }
    : undefined;
  for (const old of padKeys) if (!keys.includes(old)) padHeld.delete(old);
  for (const key of keys) {
    if (padKeys.includes(key)) continue;
    audio.unlock();
    if (
      scene === "play" &&
      key === "s" &&
      !/\bS\b/.test(currentCart().controls)
    ) {
      view("catalog");
    } else if (scene === "play" && key !== "esc" && key !== "lab") {
      padHeld.add(key);
      pending.add(key);
    } else keyDown(key);
  }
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
  evolutionFlash = Math.max(0, evolutionFlash - dt);
  const direct = (key: string) => held.has(key) || touch.held.has(key);
  const isHeld = (key: string) => direct(key) || padHeld.has(key);
  const direction = (positive: string, negative: string, axis = 0) => {
    const digital = Number(isHeld(positive)) - Number(isHeld(negative));
    const override = direct(positive) || direct(negative);
    return (axis && !override ? axis : digital) * values.steering;
  };
  const lightOrbit = currentCart().name === "ORBITA DI LUCE";
  const input: Controls = {
    held: isHeld,
    pressed: (key) => pending.has(key) || touch.pressed.has(key),
    x: lightOrbit && touch.state.move.x ? touch.state.move.x * values.steering : direction("right", "left", padMove?.x),
    y: currentCart().name === "PARITY OAR"
      ? (touch.state.move.y || padMove?.y || Number(held.has("down")) - Number(held.has("up")))
      : lightOrbit && touch.state.move.y ? touch.state.move.y * values.steering : direction("down", "up", padMove?.y),
    power: values.power,
    rx:
      touch.state.aim.x ||
      padAxes.rx ||
      Number(held.has("aimRight")) - Number(held.has("aimLeft")),
    ry:
      touch.state.aim.y ||
      padAxes.ry ||
      Number(held.has("aimDown")) - Number(held.has("aimUp")),
    leftTrigger: lightOrbit
      ? Math.max(padAxes.left, touch.pressure.b, Number(held.has("s")))
      : Math.max(padAxes.left, Number(isHeld(currentCart().name === "GRAVITY" ? "s" : "a"))),
    rightTrigger:
      lightOrbit ? Math.max(padAxes.right, touch.pressure.a, Number(held.has("a")))
      : currentCart().name === "GRAVITY"
        ? Math.max(padAxes.right, Number(isHeld("a")))
        : Math.max(padAxes.right, Number(isHeld("s"))),
  };
  game.step(dt, input);
  pending.clear();
  touch.pressed.clear();
  const previousLevel = level;
  level = game.level?.() ?? 1;
  if (level > previousLevel) {
    evolutionFlash = 0.4;
    effect(160, 32, species(level), "power", level === 10 ? 3 : 2);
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
function selectCard(index: number, focus = false) {
  selection = index;
  for (const [j, card] of cards.entries()) {
    card.tabIndex = j === index ? 0 : -1;
    card.toggleAttribute("data-selected", j === index);
  }
  const entry = entries[index];
  if (entry) {
    positionText.textContent = `${index + 1} di ${entries.length}`;
    selectionName.textContent = entry.name;
    selectionGoal.textContent = entry.goal;
    selectionControls.textContent = instructions(entry);
    selectionRecord.hidden = !entry.cart || entry.name === "CHAIN";
    selectionRecord.textContent = entry.cart
      ? `Record ${scores[entry.name]?.best ?? 0}`
      : "";
  }
  if (focus) {
    const card = cards[index];
    card?.focus({ preventScroll: true });
    if (card) {
      const rect = card.getBoundingClientRect();
      const bounds = gridScroll.getBoundingClientRect();
      if (rect.top < bounds.top || rect.height > bounds.height)
        gridScroll.scrollTop -= bounds.top - rect.top + 3;
      else if (rect.bottom > bounds.bottom)
        gridScroll.scrollTop += rect.bottom - bounds.bottom + 3;
    }
  }
}

function catalog() {
  if (!catalogChanged) return;
  catalogChanged = false;
  cards = entries.map((entry, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "game-card";
    card.style.setProperty("--card-ink", entry.palette[0]);
    card.style.setProperty("--card-plane", entry.palette[1]);
    card.style.setProperty("--card-light", entry.palette[4]);
    const preview = document.createElement("canvas");
    preview.width = 60;
    preview.height = 32;
    preview.setAttribute("aria-hidden", "true");
    entry.preview(new Pixels(preview.getContext("2d")!), 0.6 + index * 0.19);
    const heading = document.createElement("strong");
    heading.textContent = entry.name;
    card.append(preview, heading);
    if (entry.cart && entry.name !== "CHAIN") {
      const best = document.createElement("small");
      const data = scores[entry.name];
      best.textContent = `BEST ${data?.best ?? 0}${data?.cleared ? " · CLEARED" : ""}`;
      card.append(best);
    }
    card.addEventListener("focus", () => selectCard(index));
    card.addEventListener("click", () => selectCard(index, true));
    card.addEventListener("dblclick", launchSelected);
    return card;
  });
  gameGrid.replaceChildren(...cards);
  if (restoreScroll) {
    restoreScroll = false;
    gridScroll.scrollTop = storedScroll;
    cards[selection]?.focus({ preventScroll: true });
  }
  selectCard(selection);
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
      : (powerLabel[currentCart().name] ?? "POWER");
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
  if (!game.sandbox)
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
    for (let i = 0; i < 10; i++) {
      if (i === level - 1 && evolutionFlash > 0)
        d.rect(243 + i * 7, 14, 7, 5, p[4]);
      d.rect(244 + i * 7, 15, 5, 3, i < level ? species(level) : p[1]);
    }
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
    if (daily)
      d.text(`DAILY RELEASE ${daily.date}`, 160, 76, lime, 1, "center");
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
  gamepad(stamp);
  accumulator += dt * (scene === "play" ? values.pace : 1);
  while (accumulator >= 1 / 120) {
    update(1 / 120);
    accumulator -= 1 / 120;
  }
  if (scene === "catalog") catalog();
  else if (scene === "lab") drawLab();
  else if (scene !== "classic") drawGame(stamp / 1000);
  if (reveal > 0 && !["catalog", "classic"].includes(scene)) {
    const amount = reveal * 5;
    for (let y = 0; y < 180; y += 12)
      for (let x = 0; x < 320; x += 16)
        if (((x * 13 + y * 17 + x * y) % 43) / 43 < amount)
          d.rect(x, y, 16, 12, ink);
  }
  requestAnimationFrame(frame);
}
if (coarsePointer.matches) activateTouch();
void startCatalog();
