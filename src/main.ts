import { renderLabSet } from "./lab-set";
import { circuitLandmark, circuitMapTarget, drawLabCircuit } from "./lab-circuito";
import { groupLabCatalog, moveLabSection, type LabCatalogSection } from "./lab-catalog";
import { drawLabStadium, footballStadium, footballTriggerEdge, stadiumMapTarget } from "./lab-stadium";
import { renderLabScientist } from "./lab-scientist";
import { createMenuMusic } from "./menu-music";
import {
  catalogDirection,
  catalogRepeat,
} from "./catalog-navigation";
import { controlGuide } from "./control-guide";
import { labMapPoints, renderLabMap, type HabitatKey } from "./lab-map";
import { fieldGames, habitatOf, habitatLabels } from "./lab-guide";
import { drawLabIcon } from "./lab-icons";
import { advanceMapCursor, drawMapCursor, mapChromeHidden, mapStickActive, mapTarget } from "./lab-pointer";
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
const mapCanvas = document.querySelector<HTMLCanvasElement>("#lab-map")!;
const roomLayer = document.querySelector<HTMLCanvasElement>("#lab-set")!;
const scientistLayer = document.querySelector<HTMLCanvasElement>("#lab-scientist")!;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const menuMusic = createMenuMusic(document.querySelector<HTMLAudioElement>("#menu-theme")!);
let lastScientistPaint = -Infinity;
const mapHabitat = document.querySelector<HTMLElement>("#map-habitat")!;
const previewCanvas = document.querySelector<HTMLCanvasElement>("#selected-preview")!;
const previewPixels = new Pixels(previewCanvas.getContext("2d", {alpha:false})!);
const selectionBio = document.querySelector<HTMLElement>("#selected-inspiration")!;
const alternateGuide = document.querySelector<HTMLDetailsElement>("#alternate-guide")!;
const selectionAlternate = document.querySelector<HTMLElement>("#selected-alternate")!;
const mapPins = document.querySelector<HTMLElement>("#map-pins")!;
const stadiumLink = document.querySelector<HTMLAnchorElement>("#football-stadium")!;
const circuitLink=document.querySelector<HTMLAnchorElement>("#driving-circuit")!;
for(const [link,landmark] of [[stadiumLink,footballStadium],[circuitLink,circuitLandmark]] as const) {
  link.style.left=`${landmark.x*100/480}%`;
  link.style.top=`${landmark.y*100/270}%`;
  link.style.width=`${landmark.width*100/480}%`;
  link.style.height=`${landmark.height*100/270}%`;
}
drawLabStadium(stadiumLink.querySelector<HTMLCanvasElement>("canvas")!);
drawLabCircuit(circuitLink.querySelector<HTMLCanvasElement>("canvas")!);
const mapPointer = document.querySelector<HTMLElement>("#map-pointer")!;
const mapPointerName = document.querySelector<HTMLElement>("#map-pointer-name")!;
const mapModeButton = document.querySelector<HTMLButtonElement>("#map-mode")!;
const mapModeButtonLabel = document.querySelector<HTMLElement>("#map-mode-label")!;
const nativeControls = document.querySelector<HTMLElement>("#native-controls-copy")!;
const nativeResume = document.querySelector<HTMLButtonElement>("#native-resume")!;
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
// Same-origin terrariums can reuse the user-activated context, with their own
// output bus. This avoids needing a second click inside every new room.
Object.defineProperty(window, Symbol.for("moonybaboon.lab.audioContext"), {
  value: () => audio.sharedContext,
});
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
audio.volume = Number.isFinite(settings.volume) ? clamp(settings.volume, 0, 1) : .65;
audio.muted = !!settings.muted;
audio.apply();
menuMusic.setPreferences({volume:audio.volume,muted:audio.muted});
window.addEventListener("storage", event=>{
  if(event.key!=="moonybaboon.micro.audio") return;
  const state=read("moonybaboon.micro.audio",{volume:.65,muted:false});
  audio.volume = Number.isFinite(state.volume) ? clamp(state.volume,0,1) : .65;
  audio.muted=Boolean(state.muted);
  audio.apply();
  menuMusic.setPreferences({volume:audio.volume,muted:audio.muted});
});

let scene: Scene = "catalog";
menuMusic.sync(true);
const startThemeOnGesture = (event:Event) => {if(event.isTrusted && scene === "catalog") menuMusic.unlock();};
window.addEventListener("pointerdown",startThemeOnGesture,{capture:true,passive:true});
window.addEventListener("pointerup",startThemeOnGesture,{capture:true,passive:true});
window.addEventListener("keydown",startThemeOnGesture,{capture:true});
window.addEventListener("pagehide",event=>{ if (!event.persisted) menuMusic.dispose(); });
let selection = 0,
  game: Game,
  record: Save;
const currentEntry = () => entries[selection];
const currentCart = () => currentEntry().cart!;
type Terrarium = Pick<Entry, "name" | "goal" | "palette" | "preview"> & {
  terrarium: number;
  bio: string;
  controls: string;
  cart?: never;
  classic?: never;
};
type CatalogEntry = Entry | Terrarium;
let entries: CatalogEntry[] = [];
let habitats: HabitatKey[] = [];
let catalogSections:LabCatalogSection[]=[];
let catalogOrder:number[]=[];
const stadiumSelection=()=>entries.length;
const stadiumSaveKey="lab:stadium";
const stadiumName="Stadio";
const circuitSelection=()=>entries.length+1;
const circuitSaveKey="lab:circuit";
const circuitName="Circuito";
let markerPoints: ReadonlyArray<{x:number;y:number}> = [];
let pinButtons: HTMLButtonElement[] = [];
let mapCursor = {x:240,y:135};
let mapMode = false;
let mapMoving = false;
let manualMap = false;
let mapHot = -1;
let stadiumHot=false;
let circuitHot=false;
let landmarkOpening=false;
let lastMapMove = 0;
let habitatPadGuide = (_id:number, fallback:string) => fallback;

function syncMapChrome() {
  const hidden = mapChromeHidden(mapMode,mapMoving,mapHot,manualMap);
  catalogScreen.toggleAttribute("data-map-hidden",hidden);
  catalogScreen.toggleAttribute("data-map-manual",mapMode && manualMap);
  mapModeButton.setAttribute("aria-pressed",String(mapMode && hidden));
  mapModeButtonLabel.textContent = hidden && manualMap ? "Torna al menu" : "Mappa libera";
  const target = entries[mapHot];
  mapPointerName.hidden = !(target || stadiumHot || circuitHot) || !hidden;
  mapPointerName.textContent = stadiumHot ? "Stadio · Calcio" : circuitHot ? "Circuito · Motori" : target ? titleOf(target) : "";
  stadiumLink.toggleAttribute("data-hot", stadiumHot);
  circuitLink.toggleAttribute("data-hot",circuitHot);
}
function paintMapPointer() {
  mapPointer.style.left = `${mapCursor.x * 100 / 480}%`;
  mapPointer.style.top = `${mapCursor.y * 100 / 270}%`;
  mapPointer.dataset.edge=mapCursor.x<70?"left":mapCursor.x>410?"right":"center";
}
function setMapMode(active:boolean) {
  mapMode = active;
  if (!active) {
    mapMoving = false;
    manualMap = false;
    stadiumHot = false;
    circuitHot = false;
  }
  catalogScreen.toggleAttribute("data-map-mode",active);
  mapPointer.hidden = !active;
  syncMapChrome();
  if (active) paintMapPointer();
}
function pointAt(index:number) {
  const stadium=index===stadiumSelection(), circuit=index===circuitSelection();
  const pos = stadium ? footballStadium : circuit ? circuitLandmark : markerPoints[index];
  if (!pos) return;
  mapCursor = {x:pos.x,y:pos.y};
  mapHot = stadium || circuit ? -1 : index;
  stadiumHot = stadium;
  circuitHot = circuit;
  paintMapPointer();
  syncMapChrome();
}
function moveMapCursor(now:number, rx:number, ry:number) {
  const dt = lastMapMove ? Math.min((now-lastMapMove)/1000,.045) : 1/60;
  lastMapMove = now;
  const active = mapStickActive(rx,ry);
  if (!active) {
    if (mapMoving) {
      mapMoving = false;
      syncMapChrome();
    }
    return;
  }
  manualMap = false;
  mapMoving = true;
  mapCursor = advanceMapCursor(mapCursor,rx,ry,dt);
  mapHot = mapTarget(mapCursor,markerPoints);
  stadiumHot = mapHot < 0 && stadiumMapTarget(mapCursor);
  circuitHot = mapHot < 0 && !stadiumHot && circuitMapTarget(mapCursor);
  if (!mapMode) setMapMode(true);
  if (mapHot >= 0 && mapHot !== selection) selectCard(mapHot,false,true);
  paintMapPointer();
  syncMapChrome();
}
mapModeButton.addEventListener("click",()=>{
  if (mapMode && catalogScreen.hasAttribute("data-map-hidden")) setMapMode(false);
  else {
    manualMap = true;
    setMapMode(true);
    pointAt(selection);
  }
  catalogScreen.focus({preventScroll:true});
});
drawMapCursor(document.querySelector<HTMLCanvasElement>("#arrow-cursor")!);
let currentPlate = "";
let lastMapPaint = -Infinity;
const collator = new Intl.Collator("it", {sensitivity:"base"});
const titleOf = (entry:CatalogEntry) => isTerrarium(entry) ? entry.name : fieldGames[entry.name]?.title ?? entry.name;
const guideOf = (entry:CatalogEntry) => {
  if (isTerrarium(entry)) return {
    goal:entry.terrarium===0 ? "Arrampicati e tendi un filo. Raggiungi il bozzolo e torna a tessere quando arriva un altro moscerino." : entry.goal, bio:entry.bio, pad:habitatPadGuide(entry.terrarium, entry.controls),
    alternate:entry.controls,
  };
  return fieldGames[entry.name] ?? {goal:entry.goal,bio:"",pad:controlGuide(entry),alternate:""};
};
function sectionLabel(index:number) {
  return catalogSections.find(section=>section.indices.includes(index))?.label??habitatLabels[habitats[index]];
}
function isTerrarium(entry: CatalogEntry): entry is Terrarium {
  return "terrarium" in entry;
}
function terrariumOpen() {
  return scene === "classic" && isTerrarium(currentEntry());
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
  catalogButton.textContent = "○ Catalogo";
  labButton.textContent = scene === "lab" ? "DONE" : "LAB";
  const flying = scene === "classic" && classicTouchScene === "flight";
  const running = scene === "classic" && classicTouchScene === "crowd";
  document.querySelector<HTMLElement>("#touch-left .touch-caption")!.textContent =
    scene === "play" && currentCart().name === "PARITY OAR" ? "ZAMPA SINISTRA" : "MUOVI";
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
                : { axis: "both", aim: "MIRA", a: "ATTIRA", b: "RESPINGI", pressure: true }
            : currentCart().name === "SHEEPDOG"
              ? { axis: "both", a: "ABBAIA" }
              : currentCart().name === "ORBITA DI LUCE"
              ? { axis: "both", a: "ATTIRA", b: "RESPINGI", pressure: true }
              : currentCart().name === "PARITY OAR"
              ? { axis: "vertical", aim: "ZAMPA DESTRA" }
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
  audio.setScene(!document.hidden && (scene === "play" || scene === "result"));
});
function openLab() {
  if (terrariumOpen()) return;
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
  Home: "home",
  End: "end",
  KeyL: "lab",
  KeyF: "football",
  KeyG: "circuit",
  KeyI: "aimUp",
  KeyJ: "aimLeft",
  KeyK: "aimDown",
  KeyO: "aimRight",
  Enter: "enter",
  Escape: "esc",
  Backspace: "back",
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
  if (scene === "catalog" && next !== "catalog") storedScroll = gridScroll.scrollTop;
  audio.setScene(!document.hidden && (next === "play" || next === "result"));
  const returning = scene !== "catalog" && next === "catalog";
  scene = next;
  menuMusic.sync(next === "catalog");
  pending.clear();
  held.clear();
  padHeld.clear();
  reveal = 0.16;
  canvas.hidden = next === "classic";
  canvas.setAttribute("aria-label", currentEntry() ? titleOf(currentEntry()) : "Moonybaboon LAB");
  nativeControls.textContent = currentEntry() && !isTerrarium(currentEntry())
    ? guideOf(currentEntry()).pad + (next === "play" ? " Options / Esc: pausa." : "")
    : "";
  nativeResume.hidden = !["ready","paused","result"].includes(next);
  nativeResume.textContent = next === "result" ? "✕ Riprova" : next === "ready" ? "✕ Inizia" : "✕ Riprendi";
  if (next === "catalog" && returning) {setMapMode(false);pointAt(selection);}

  catalogScreen.hidden = next !== "catalog";
  gameStage.hidden = next === "catalog";
  document.body.toggleAttribute("data-catalog", next === "catalog");
  document.body.toggleAttribute("data-terrarium", terrariumOpen());
  labButton.disabled =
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
function launch(instant = false) {
  if (currentEntry().classic || isTerrarium(currentEntry())) {
    openClassic();
    return;
  }
  const cart = currentCart();
  values = { ...defaults, ...dials[cart.name] };
  mixedRun = !defaultRun();
  game = cart.create({ effect, sound: (kind, n) => audio.play(kind, n) });
  record = scores[cart.name] ?? { best: 0, cleared: false };
  level = game.level?.() ?? 1;
  shake = stop = evolutionFlash = 0;
  particles.length = 0;
  accumulator = 0;
  view(instant ? "play" : "ready");
}
function openClassic() {
  const entry = currentEntry();
  view("classic");
  values = { ...defaults, ...dials[tuningId()] };
  cabinet.title = titleOf(entry);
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
async function startCatalog() {
  const localModule = (path: string) =>
    import(/* @vite-ignore */ new URL(path, document.baseURI).href);
  playButton.disabled = true;
  let terrariums: Terrarium[] = [];
  try {
    const [data, art, web, reference, animals, classicArt, packs, sharedGuide] = await Promise.all([
      localModule("insect/specimens.js"),
      localModule("insect/art.js"),
      localModule("insect/web.js"),
      localModule("insect/spider-vs-fly/hunt-render.js"),
      localModule("insect/small-animals.js"),
      localModule("insect/classic-habitat-art.js"),
      localModule("insect/collections/index.js"),
      localModule("insect/playstation-guide.js"),
    ]);
    habitatPadGuide = sharedGuide.habitatPadGuide;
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
    terrariums = (data.specimens as string[][]).map(
      ([name, bio, goal, controls], index) => {
        const kind = data.specimenKinds[index];
        const animal = packs.collectionAnimals[kind] ?? animals.smallAnimals[kind] ?? classicArt.classicHabitatPreviews[kind];
        const shade = animal?.shade ?? art.pigments[kind][1];
        return {
          name,
          goal,
          bio,
          controls,
          terrarium: kind,
          palette: ["#142329", shade, shade, "#eff3c8", "#eff3c8"],
          preview(d, time) {
            if (animal) {
              drawSmallPreview(d.c, 320, 180, animal, time);
            } else if (kind === 0) {
              d.c.imageSmoothingEnabled = false;
              d.c.drawImage(source, 0, 0, 320, 180);
            } else {
              art.habitat(d.c, 320, 180, kind, time);
              if (kind === 10)
                art.drawFly(
                  d.c,
                  { x: 160, y: 90, z: 5, wings: true, angle: 0 },
                  time,
                );
              else art.bug(d.c, 160, 90, kind, time);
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
  entries = [...terrariums, ...fullCatalog.filter(entry=>Object.hasOwn(fieldGames,entry.name))]
    .sort((a,b)=>collator.compare(titleOf(a),titleOf(b)));
  habitats = entries.map(entry=>isTerrarium(entry)?habitatOf(entry.terrarium):fieldGames[entry.name].habitat);
  markerPoints = labMapPoints(habitats);
  catalogSections=groupLabCatalog(entries.map((entry,i)=>({title:titleOf(entry),habitat:habitats[i]})),habitatLabels);
  catalogOrder=catalogSections.flatMap(section=>section.indices);
  const savedName=read<string>("moonybaboon.micro.selection.v1","");
  const savedIndex=savedName===stadiumSaveKey?stadiumSelection():savedName===circuitSaveKey?circuitSelection():entries.findIndex(entry=>entry.name===savedName);
  selection=savedIndex>=0?savedIndex:catalogOrder[0]??stadiumSelection();
  pointAt(selection);
  const oldLink = new URL(location.href);
  if (oldLink.searchParams.has("sezione")) {
    oldLink.searchParams.delete("sezione");
    history.replaceState(null,"",oldLink);
  }
  playButton.disabled = false;
  view("catalog");
  requestAnimationFrame(frame);
}

function openLandmark(url:string) {
  if (scene !== "catalog" || landmarkOpening) return;
  landmarkOpening=true;
  window.location.assign(url);
}
const openFootball=()=>openLandmark(footballStadium.url);
const openCircuit=()=>openLandmark(circuitLandmark.url);
window.addEventListener("pageshow",()=> {landmarkOpening=false; stadiumTriggers=undefined;});

function launchSelected() {
  if (scene !== "catalog") return;
  if (selection===stadiumSelection()) {openFootball(); return;}
  if (selection===circuitSelection()) {openCircuit();return;}
  if (!currentEntry()) return;
  audio.unlock();
  launch(true);
}
playButton.addEventListener("click", launchSelected);
nativeResume.addEventListener("click",()=>menuInput("enter"));
document
  .querySelector("#back")!
  .addEventListener("click", () => view("catalog"));

function menuInput(key: string) {
  const accept = key === "enter" || key === "a";
  const back = key === "esc" || key === "s" || key === "back";
  if (scene === "catalog") {
    if (back && mapMode) {setMapMode(false); selectCard(selection,true); return;}
    if (key === "home" || key === "end") {
      setMapMode(false);
      selectCard((key === "home" ? catalogOrder[0] : catalogOrder.at(-1)) ?? selection, true);
      return;
    }
    if (key === "left" || key === "right" || key === "up" || key === "down") {
      if (catalogOrder.length) {
        setMapMode(false);
        const cols = Number(getComputedStyle(gameGrid).getPropertyValue("--tile-columns")) || 4;
        selectCard(moveLabSection(selection,key,catalogSections.map(section=>section.indices),cols),true);
      }
      return;
    }
    if (key === "football" || (accept && mapMode && stadiumHot)) {
      openFootball();
      return;
    }
    if (key === "circuit" || (accept && mapMode && circuitHot)) {
      openCircuit();
      return;
    }
    if (accept && catalogOrder.length && (!mapMode || mapHot>=0)) launchSelected();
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
  else if (scene === "play" && key === "back") view("catalog");
}
function keyDown(key: string) {
  if ((key === "football" || key === "circuit") && scene !== "catalog") return;
  if (key === "lab" && scene !== "lab") {
    openLab();
    return;
  }
  if (held.has(key)) return;
  if (scene === "catalog" && key.startsWith("aim")) {
    held.add(key);
    return;
  }
  if (scene === "play" && key === "back") { view("catalog"); return; }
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
              event.code === "End" || /^Key[FGIJKO]$/.test(event.code))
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
let stadiumTriggers: {left:boolean;right:boolean}|undefined;
function gamepad(now: number) {
  let pad: Gamepad | undefined;
  try {
    pad =
      Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected) ??
      undefined;
  } catch {}
  const triggerValue=(index:number)=>Math.max(pad?.buttons[index]?.value??0,Number(!!pad?.buttons[index]?.pressed));
  if (pad) {
    const {state,open}=footballTriggerEdge(stadiumTriggers,triggerValue(6),triggerValue(7),scene==="catalog");
    stadiumTriggers=state;
    if (open) {openFootball(); return;}
  } else stadiumTriggers=undefined;
  if (scene === "classic") {
    repeatDirection(undefined, now);
    padMove = undefined;
    padKeys = [];
    return;
  }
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
    if (pad.buttons[0]?.pressed) keys.push("a");
    if (scene === "play" && ["CHAIN", "REEF AMBUSH"].includes(currentCart().name)) {
      if (pad.buttons[7]?.pressed) keys.push("a");
      if (pad.buttons[5]?.pressed) keys.push("s");
    }
    if (pad.buttons[1]?.pressed) keys.push("back");

    if (pad.buttons[2]?.pressed && scene !== "catalog") keys.push("d");
    if (pad.buttons[9]?.pressed) keys.push("esc");
  }
  const move = repeatDirection(
    scene === "catalog" ? catalogDirection(pad) : undefined,
    now,
  );
  if (move) menuInput(move);
  if (scene === "catalog") {
    const rx = padAxes.rx || Number(held.has("aimRight")) - Number(held.has("aimLeft"));
    const ry = padAxes.ry || Number(held.has("aimDown")) - Number(held.has("aimUp"));
    moveMapCursor(now,rx,ry);
  }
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
    } else if (scene === "play" && key !== "esc" && key !== "lab" && key !== "back") {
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
  const microcosm = currentCart().name === "GRAVITY";
  const analogMove = lightOrbit || microcosm || currentCart().name === "SHEEPDOG";
  const input: Controls = {
    held: isHeld,
    pressed: (key) => pending.has(key) || touch.pressed.has(key),
    x: analogMove && touch.state.move.x ? touch.state.move.x * values.steering : direction("right", "left", padMove?.x),
    y: currentCart().name === "PARITY OAR"
      ? (touch.state.move.y || padMove?.y || Number(held.has("down")) - Number(held.has("up")))
      : analogMove && touch.state.move.y ? touch.state.move.y * values.steering : direction("down", "up", padMove?.y),
    power: values.power,
    rx:
      touch.state.aim.x ||
      padAxes.rx ||
      Number(held.has("aimRight")) - Number(held.has("aimLeft")),
    ry:
      touch.state.aim.y ||
      padAxes.ry ||
      Number(held.has("aimDown")) - Number(held.has("aimUp")),
    leftTrigger: lightOrbit || microcosm
      ? Math.max(padAxes.left, touch.pressure.b, Number(held.has("s")))
      : Math.max(padAxes.left, Number(isHeld("a"))),
    rightTrigger:
      lightOrbit || microcosm ? Math.max(padAxes.right, touch.pressure.a, Number(held.has("a")))
      : Math.max(padAxes.right, Number(isHeld("s"))),
  };
  game.step(dt, input);
  if (currentCart().name === "SHEEPDOG" && !mixedRun && game.score() > 0) {
    // Endless rounds never set outcome(). Preserve the original storage key.
    const best = Math.max(record.best, game.score());
    const cleared = record.cleared || Boolean(game.completedRounds?.());
    if (best !== record.best || cleared !== record.cleared) {
      record = {best,cleared};
      scores[currentCart().name] = record;
      store("moonybaboon.micro.records.v1", scores);
    }
  }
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
function selectCard(index: number, focus = false, viaMap = false) {
  const entry = entries[index];
  const stadium=index===stadiumSelection(), circuit=index===circuitSelection();
  if (!entry && !stadium && !circuit) return;
  const changed = selection !== index;
  selection = index;
  for (const [j, card] of cards.entries()) {
    card.tabIndex = j === index ? 0 : -1;
    card.toggleAttribute("data-selected", j === index);
    if (j === index) card.setAttribute("aria-current","true");
    else card.removeAttribute("aria-current");
  }
  for (const [j, pin] of pinButtons.entries()) {
    pin.toggleAttribute("data-selected",j === index);
    if (j === index) pin.setAttribute("aria-current","true");
    else pin.removeAttribute("aria-current");
  }
  if (!viaMap && (changed || focus)) pointAt(index);
  positionText.textContent = `${catalogOrder.indexOf(index) + 1} / ${catalogOrder.length}`;
  stadiumLink.toggleAttribute("data-selected",stadium);
  circuitLink.toggleAttribute("data-selected",circuit);
  if (stadium && currentPlate!==stadiumSaveKey) {
    currentPlate=stadiumSaveKey;
    selectionName.textContent=stadiumName;
    selectionGoal.textContent="Allenamento libero, Set Pieces, Attack e altre situazioni: scegli la prova e torna in campo.";
    selectionBio.textContent="Un campo in miniatura per isolare un gesto alla volta.";
    selectionControls.textContent="✕ per entrare. Dal catalogo puoi usare anche L2 o R2.";
    selectionAlternate.textContent="Invio o F per entrare. Su touch, tocca lo stadio sulla mappa o il tasto Calcio.";
    alternateGuide.hidden=false;
    alternateGuide.open=false;
    mapHabitat.textContent="Calcio";
    mapCanvas.setAttribute("aria-label","Mappa del laboratorio. Stadio degli esperimenti di calcio.");
    mapCanvas.dataset.entry=stadiumName;
    mapCanvas.dataset.habitat="calcio";
    lastMapPaint=-Infinity;
    previewCanvas.setAttribute("aria-label","Anteprima dello stadio");
    previewCanvas.dataset.entry=stadiumName;
    previewPixels.rect(0,0,320,180,"#263d35");
    previewPixels.c.imageSmoothingEnabled=false;
    previewPixels.c.drawImage(stadiumLink.querySelector<HTMLCanvasElement>("canvas")!,52,18,216,144);
    document.querySelector("#catalog-detail")?.scrollTo({top:0});
  } else if (circuit && currentPlate!==circuitSaveKey) {
    currentPlate=circuitSaveKey;
    selectionName.textContent=circuitName;
    selectionGoal.textContent="Entra negli esperimenti di guida del Lab. In Parcheggio prova le manovre tra spazi stretti.";
    selectionBio.textContent="Una per volta, le sensazioni della guida e il controllo a bassa velocità.";
    selectionControls.textContent="✕ per entrare nella sezione Motori.";
    selectionAlternate.textContent="Invio o G per entrare. Su touch, tocca il Circuito sulla mappa oppure seleziona la tessera e premi Avvia.";
    alternateGuide.hidden=false;
    alternateGuide.open=false;
    mapHabitat.textContent="Motori";
    mapCanvas.setAttribute("aria-label","Mappa del laboratorio. Circuito degli esperimenti di guida.");
    mapCanvas.dataset.entry=circuitName;
    mapCanvas.dataset.habitat="motori";
    lastMapPaint=-Infinity;
    previewCanvas.setAttribute("aria-label","Anteprima del circuito");
    previewCanvas.dataset.entry=circuitName;
    previewPixels.rect(0,0,320,180,"#3d4641");
    previewPixels.c.imageSmoothingEnabled=false;
    previewPixels.c.drawImage(circuitLink.querySelector<HTMLCanvasElement>("canvas")!,52,22,216,136);
    document.querySelector("#catalog-detail")?.scrollTo({top:0});
  } else if (entry && currentPlate !== entry.name) {
    currentPlate = entry.name;
    const title = titleOf(entry), guide = guideOf(entry), habitat = habitats[index];
    selectionName.textContent = title;
    selectionGoal.textContent = guide.goal;
    selectionBio.textContent = guide.bio;
    selectionControls.textContent = guide.pad;
    selectionAlternate.textContent = guide.alternate;
    alternateGuide.hidden = !guide.alternate;
    alternateGuide.open = false;
    mapHabitat.textContent = sectionLabel(index);
    mapCanvas.setAttribute("aria-label", `Mappa del laboratorio. ${title}: ${sectionLabel(index)}.`);
    mapCanvas.dataset.entry = entry.name;
    mapCanvas.dataset.habitat = habitat;
    lastMapPaint = -Infinity;
    previewCanvas.setAttribute("aria-label", `Anteprima giocabile: ${title}`);
    previewCanvas.dataset.entry = entry.name;
    previewPixels.rect(0,0,320,180,entry.palette[0]);
    if (entry.cart) entry.cart.create({effect(){},sound(){}}).draw(previewPixels);
    else entry.preview(previewPixels, .7);
    document.querySelector("#catalog-detail")?.scrollTo({top:0});
  }
  selectionRecord.hidden = true;
  if (changed) store("moonybaboon.micro.selection.v1",stadium ? stadiumSaveKey : circuit ? circuitSaveKey : entry.name);
  if (focus) {
    cards[index]?.focus({ preventScroll: true });
  }
  if (focus || viaMap) {
    const card = cards[index];
    if (card) {
      const rect = card.getBoundingClientRect();
      const bounds = gridScroll.getBoundingClientRect();
      if (rect.top < bounds.top || rect.height > bounds.height) gridScroll.scrollTop -= bounds.top - rect.top + 3;
      else if (rect.bottom > bounds.bottom) gridScroll.scrollTop += rect.bottom - bounds.bottom + 3;
    }
  }
}

function catalog(stamp:number) {
  if (catalogChanged) {
    catalogChanged = false;
    cards = entries.map((entry, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "game-card";
      const heading = document.createElement("strong");
      heading.textContent = titleOf(entry);
      if (heading.textContent.split(/\s+/).some(word=>word.length>9)) heading.dataset.tight = "";
      const icon = document.createElement("canvas");
      icon.setAttribute("aria-hidden","true");
      drawLabIcon(icon,isTerrarium(entry)?entry.terrarium:entry.name);
      card.append(icon,heading);
      card.addEventListener("focus", () => selectCard(index));
      card.addEventListener("click", () => {setMapMode(false);selectCard(index,true);});
      card.addEventListener("dblclick", launchSelected);
      return card;
    });
    for(const landmark of [
      {name:stadiumName,key:"stadium",index:stadiumSelection,draw:drawLabStadium},
      {name:circuitName,key:"circuit",index:circuitSelection,draw:drawLabCircuit},
    ]) {
      const card=document.createElement("button"),title=document.createElement("strong"),icon=document.createElement("canvas");
      card.type="button";
      card.className="game-card";
      card.dataset[landmark.key]="";
      title.textContent=landmark.name;
      icon.setAttribute("aria-hidden","true");
      landmark.draw(icon);
      card.append(icon,title);
      card.addEventListener("focus",()=>selectCard(landmark.index()));
      card.addEventListener("click",()=>{setMapMode(false);selectCard(landmark.index(),true);});
      card.addEventListener("dblclick",launchSelected);
      cards.push(card);
    }
    gameGrid.replaceChildren(...catalogSections.map(({key,label,indices})=>{
      const section=document.createElement("section"),heading=document.createElement("h3"),grid=document.createElement("div");
      section.className="catalog-section";
      section.setAttribute("aria-labelledby","catalog-section-"+key);
      heading.className="catalog-section-title";
      heading.id="catalog-section-"+key;
      heading.textContent=label;
      grid.className="catalog-section-grid";
      grid.append(...indices.map(index=>cards[index]));
      section.append(heading,grid);
      return section;
    }));
    if (!pinButtons.length) {
      pinButtons = entries.map((entry,index)=>{
        const pos = markerPoints[index], title = titleOf(entry);
        const pin = document.createElement("button"), icon = document.createElement("canvas");
        pin.type = "button";
        pin.className = "map-pin";
        pin.tabIndex = -1;
        pin.setAttribute("aria-label",title);
        pin.dataset.name = title;
        pin.toggleAttribute("data-terra",sectionLabel(index)==="Terra");
        pin.style.left = `${pos.x * 100 / 480}%`;
        pin.style.top = `${pos.y * 100 / 270}%`;
        drawLabIcon(icon,isTerrarium(entry)?entry.terrarium:entry.name);
        icon.setAttribute("aria-hidden","true");
        pin.append(icon);
        pin.addEventListener("click",()=>{
          manualMap = false;
          pointAt(index);
          selectCard(index,false,true);
          catalogScreen.focus({preventScroll:true});
        });
        pin.addEventListener("dblclick",launchSelected);
        return pin;
      });
      mapPins.replaceChildren(...pinButtons);
    }
    if (restoreScroll) {
      restoreScroll = false;
      cards[selection]?.focus({ preventScroll: true });
      gridScroll.scrollTop = storedScroll;
    }
    selectCard(selection);
    if (!storedScroll && selection) selectCard(selection,true);
  }
  const habitat = habitats[selection] ?? (selection===stadiumSelection() ? "prato" : selection===circuitSelection() ? "montagna" : undefined);
  if (habitat && stamp - lastMapPaint >= 90) {
    lastMapPaint = stamp;
    const t = reduceMotion.matches ? 0 : stamp / 1000;
    renderLabMap(mapCanvas,habitat,t,selection,habitats,{markers:false});
    renderLabSet(roomLayer,t);
  }
  if (stamp - lastScientistPaint >= 31) {
    lastScientistPaint = stamp;
    renderLabScientist(scientistLayer,2.1 + stamp / 1000,reduceMotion.matches);
  }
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

function drawGame() {
  const p = currentCart().palette;
  d.rect(0,0,320,180,p[0]);
  d.c.save();
  if (shake > 0 && scene === "play")
    d.c.translate(Math.round(rand(-shake,shake)),Math.round(rand(-shake,shake)));
  game.draw(d);
  for (const spark of particles) d.rect(spark.x,spark.y,spark.size,spark.size,spark.color);
  d.c.restore();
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
  if (scene === "catalog") catalog(stamp);
  else if (scene === "lab") drawLab();
  else if (scene !== "classic") drawGame();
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
