import { labIsFullscreen, mountLabFullscreen } from "./lab-fullscreen";
import { drawLabWarGames, labWarGames } from "./lab-war-games";
import { attic, atticMonitor, atticStations, atticCurios } from "./lab-attic";
import { monitorFrames, monitorFrameSize } from "./lab-monitor-frames";
import { drawLabCurio, labCurios } from "./lab-curios";
import { circuitLandmark, drawLabCircuit } from "./lab-circuito";
import { groupLabCatalog, groupLabRows, moveLabRail, type LabCatalogSection, type LabCatalogRow } from "./lab-catalog";
import { drawLabAthletics, labAthletics } from "./lab-athletics";
import { drawLabBeachVolley, labBeachVolley } from "./lab-beach-volley";
import { drawLabCover, labCover } from "./lab-cover";
import { drawLabStadium, footballStadium, footballTriggerEdge } from "./lab-stadium";
import { mountLabWire } from "./lab-wire";
import { createBanter } from "./lab-banter";
import { renderLabBrothers } from "./lab-brothers";
import { renderLabScientist } from "./lab-scientist";
import { createMenuMusic } from "./menu-music";
import {
  catalogDirection,
  catalogRepeat,
} from "./catalog-navigation";
import { controlGuide } from "./control-guide";
import { fieldGames, puppetGuide, jugglerGuide, workshopToyGuides } from "./lab-guide";
import { drawLabIcon } from "./lab-icons";
import { advanceMapCursor, drawMapCursor, mapStickActive } from "./lab-pointer";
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
import { birdEntries, puppetEntry, jugglerEntry, workshopToyEntries, catalog as fullCatalog, powerLabel, type Entry } from "./catalog";
import { mountTouchControls, touchLayout } from "./touch";

const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
const classic = document.querySelector<HTMLDivElement>("#classic")!;
const cabinet = document.querySelector<HTMLIFrameElement>("#cabinet")!;
const d = new Pixels(canvas.getContext("2d", { alpha: false })!);
d.c.imageSmoothingEnabled = false;
d.c.setTransform(1920 / 320, 0, 0, 1080 / 180, 0, 0);
const catalogScreen = document.querySelector<HTMLElement>("#catalog-screen")!;
mountLabFullscreen(
  document.querySelector<HTMLButtonElement>("#lab-fullscreen")!,
  document.querySelector<HTMLElement>("#lab-fullscreen-status")!,
);
const gameGrid = document.querySelector<HTMLElement>("#game-grid")!;
const gameStage = document.querySelector<HTMLElement>("#stage")!;
const roomLayer = document.querySelector<HTMLImageElement>("#workshop-art")!;
const scientistLayer = document.querySelector<HTMLCanvasElement>("#lab-scientist")!;
const brothersLayer = document.querySelector<HTMLCanvasElement>("#lab-brothers")!;
const banterCaption = document.querySelector<HTMLElement>("#lab-banter")!;
let banterElapsed=0, lastBanterStamp=0;
const banterOpeningKey="lab.banter-opening";
const banterAt=createBanter(Math.random,read<number|null>(banterOpeningKey,null)??undefined);
let savedBanter:ReturnType<typeof banterAt>;
let savedOpening=false;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const tickLabWire = mountLabWire(document.querySelector<HTMLElement>("#lab-wire")!, reduceMotion);
const canHover = matchMedia("(hover: hover)");
const menuMusic = createMenuMusic(document.querySelector<HTMLAudioElement>("#menu-theme")!);
let lastScientistPaint = -Infinity;
const channelLabel = document.querySelector<HTMLElement>("#lab-channel")!;
const monitor = document.querySelector<HTMLElement>("#catalog-detail")!;
const monitorCopy = document.querySelector<HTMLElement>(".monitor-copy")!;
const workshopStyle=monitor.parentElement!.style;
workshopStyle.setProperty("--crt-left",`${(atticMonitor.x-atticMonitor.width/2)/4.8}%`);
workshopStyle.setProperty("--crt-top",`${(atticMonitor.y-atticMonitor.height/2)/attic.height*100}%`);
workshopStyle.setProperty("--crt-height",`${atticMonitor.height/attic.height*100}%`);
workshopStyle.setProperty("--crt-width",`${atticMonitor.width/4.8}%`);
workshopStyle.setProperty("--glass-top",`${(atticMonitor.y-atticMonitor.height/2)/2.7}%`);
workshopStyle.setProperty("--glass-height",`${atticMonitor.height/2.7}%`);
const expandMonitor = document.querySelector<HTMLButtonElement>("#monitor-expand")!;
function setMonitorExpanded(expanded:boolean) {
  monitor.toggleAttribute("data-expanded",expanded);
  expandMonitor.setAttribute("aria-expanded",String(expanded));
  expandMonitor.textContent=expanded?"Chiudi scheda":"Scheda";
}
expandMonitor.addEventListener("click",()=>{
  setMonitorExpanded(!monitor.hasAttribute("data-expanded"));
  bringMonitorIntoView();
});
const previewCanvas = document.querySelector<HTMLCanvasElement>("#selected-preview")!;
const previewPixels = new Pixels(previewCanvas.getContext("2d", {alpha:false})!);
const recordedScreens = new Image();
function paintRecordedScreen() {
  const name=previewCanvas.dataset.entry;
  if (!name || monitor.hasAttribute("data-curio") || !recordedScreens.naturalWidth || previewCanvas.dataset.recorded===name) return;
  const offset=monitorFrames.get(name);
  if (!offset) return;
  const {w,h}=monitorFrameSize;
  previewPixels.c.imageSmoothingEnabled=false;
  previewPixels.c.drawImage(recordedScreens,offset[0],offset[1],w,h,0,0,320,180);
  previewCanvas.dataset.recorded=name;
  previewCanvas.setAttribute("aria-label",`Schermata di gioco: ${selectionName.textContent}`);
}
recordedScreens.addEventListener("load",paintRecordedScreen);
recordedScreens.src=new URL("./lab/anteprime.webp",document.baseURI).href;
const selectionBio = document.querySelector<HTMLElement>("#selected-inspiration")!;
const alternateGuide = document.querySelector<HTMLDetailsElement>("#alternate-guide")!;
const selectionAlternate = document.querySelector<HTMLElement>("#selected-alternate")!;
const stationList = document.querySelector<HTMLElement>("#workshop-stations")!;
const curioList = document.querySelector<HTMLElement>("#workshop-curios")!;
const pointerElement = document.querySelector<HTMLElement>("#workshop-pointer")!;
const pointerName = document.querySelector<HTMLElement>("#workshop-pointer-name")!;
const closeCurio = document.querySelector<HTMLButtonElement>("#close-curio")!;
const stadiumIcon = document.createElement("canvas");
const circuitIcon = document.createElement("canvas");
const athleticsIcon = document.createElement("canvas");
const warGamesIcon = document.createElement("canvas");
drawLabWarGames(warGamesIcon);
const beachVolleyIcon = document.createElement("canvas");
const coverIcon = document.createElement("canvas");
drawLabStadium(stadiumIcon);
drawLabCircuit(circuitIcon);
drawLabAthletics(athleticsIcon);
drawLabCover(coverIcon);
drawLabBeachVolley(beachVolleyIcon);
const nativeControls = document.querySelector<HTMLElement>("#native-controls-copy")!;
const newClay = document.querySelector<HTMLButtonElement>("#new-clay")!;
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
let catalogSections:LabCatalogSection[]=[];
let catalogOrder:number[]=[];
let catalogRows:LabCatalogRow[]=[];
let railColumn:number|undefined;
const stadiumSelection=()=>entries.length;
const stadiumSaveKey="lab:stadium";
const stadiumName="Stadio";
const circuitSelection=()=>entries.length+1;
const circuitSaveKey="lab:circuit";
const circuitName="Circuito";
const athleticsSelection=()=>entries.length+2;
const athleticsSaveKey="lab:atletica";
const coverSelection=()=>entries.length+3;
const coverSaveKey="lab:cover";
const beachVolleySelection=()=>entries.length+4;
const beachVolleySaveKey="lab:beach-volley";
const warGamesSelection=()=>entries.length+5;
const warGamesSaveKey="lab:war-games";
type StationKey = keyof typeof atticStations;
type Curio = (typeof labCurios)[number];
type BenchBox = {x:number;y:number;width:number;height:number};
const curioSpots:readonly BenchBox[] = atticCurios;
type BenchTarget = {box:BenchBox;label:string;el:HTMLButtonElement;station?:StationKey;curio?:Curio};
const benchTargets:BenchTarget[]=[];
let pointer = {x:214,y:184};
let benchMode = false;
let benchHot:BenchTarget|undefined;
let activeCurio:Curio|undefined;
let landmarkOpening=false;
let lastBenchMove = 0;
let habitatPadGuide = (_id:number, fallback:string) => fallback;

function placeBenchElement(el:HTMLElement,box:BenchBox) {
  el.style.left = `${box.x/4.8}%`;
  el.style.top = `${box.y/2.7}%`;
  el.style.width = `${box.width/4.8}%`;
  el.style.height = `${box.height/2.7}%`;
}
function paintBenchPointer() {
  pointerElement.style.left=`${pointer.x/4.8}%`;
  pointerElement.style.top=`${pointer.y/2.7}%`;
  pointerElement.dataset.side=pointer.x>390?"right":"left";
  for(const target of benchTargets)target.el.toggleAttribute("data-hot",target===benchHot);
  pointerName.textContent=benchHot?.label??"";
  pointerName.hidden=!benchHot?.curio;
}
function setBenchMode(active:boolean) {
  benchMode=active;
  pointerElement.hidden=!active;
  if(!active)benchHot=undefined;
  paintBenchPointer();
}
function moveBenchCursor(now:number,rx:number,ry:number) {
  const dt=lastBenchMove?Math.min((now-lastBenchMove)/1000,.045):1/60;
  lastBenchMove=now;
  if(!mapStickActive(rx,ry))return;
  pointer=advanceMapCursor(pointer,rx,ry,dt);
  pointer.y=Math.min(attic.height-5,pointer.y);
  benchHot=benchTargets.find(({box})=>Math.abs(pointer.x-box.x)<=box.width/2&&Math.abs(pointer.y-box.y)<=box.height/2);
  if(!benchMode)setBenchMode(true);
  else paintBenchPointer();
}
function sectionOf(index:number) {
  return catalogSections.find(section=>section.indices.includes(index));
}
function bringMonitorIntoView() {
  const box=monitor.getBoundingClientRect();
  if(box.top<0||box.bottom>innerHeight)monitor.scrollIntoView({block:"nearest"});
}
function chooseCard(index:number) {
  setBenchMode(false);
  selectCard(index,false);
  bringMonitorIntoView();
}
function selectStation(key:StationKey) {
  setBenchMode(false);
  const section=catalogSections.find(current=>current.key===key);
  if(!section)return;
  chooseCard(section.indices.includes(selection)?selection:section.indices[0]);
}
function showCurio(curio:Curio) {
  setBenchMode(false);
  activeCurio=curio;
  monitor.dataset.curio=curio.id;
  currentPlate="";
  channelLabel.textContent="Reperto del laboratorio";
  selectionName.textContent=curio.label;
  selectionGoal.textContent=curio.lines.join(" ");
  selectionBio.textContent="";
  selectionControls.textContent="";
  alternateGuide.hidden=true;
  delete previewCanvas.dataset.recorded;
  delete previewCanvas.dataset.entry;
  previewCanvas.setAttribute("aria-label",curio.label);
  previewPixels.rect(0,0,320,180,"#1e322f");
  const sample=document.createElement("canvas");
  drawLabCurio(sample,curio.id);
  previewPixels.c.imageSmoothingEnabled=false;
  previewPixels.c.drawImage(sample,94,30,132,120);
  monitorCopy.scrollTop=0;
  playButton.hidden=true;
  closeCurio.hidden=false;
  closeCurio.parentElement!.hidden=false;
  bringMonitorIntoView();
}
closeCurio.addEventListener("click",()=>chooseCard(selection));
drawMapCursor(document.querySelector<HTMLCanvasElement>("#arrow-cursor")!);
let currentPlate = "";
let lastWorkshopPaint = -Infinity;
const collator = new Intl.Collator("it", {sensitivity:"base"});
const otherGuides = new Map<CatalogEntry,typeof puppetGuide>([[puppetEntry,puppetGuide],[jugglerEntry,jugglerGuide],...workshopToyEntries.map(entry=>[entry,workshopToyGuides[entry.name]] as const)]);
const titleOf = (entry:CatalogEntry) => isTerrarium(entry) ? entry.name : (otherGuides.get(entry) ?? fieldGames[entry.name])?.title ?? entry.name;
const guideOf = (entry:CatalogEntry) => {
  if (isTerrarium(entry)) return {
    goal:entry.terrarium===0 ? "Arrampicati e tendi un filo. Raggiungi il bozzolo e torna a tessere quando arriva un altro moscerino." : entry.goal, bio:entry.bio, pad:habitatPadGuide(entry.terrarium, entry.controls),
    alternate:"WASD: levetta sinistra · Frecce: levetta destra · Q/E: L2/R2 · Z/C: L1/R1 · G: □ Riavvia · J: ○ Indietro.",
  };
  return otherGuides.get(entry) ?? fieldGames[entry.name] ?? {goal:entry.goal,bio:"",pad:controlGuide(entry),alternate:""};
};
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
const workshopToyTouch = {
  "OFFICE SKATER": {axis:"both", moveLabel:"PIEDI", a:"SCARPA DX", b:"SCARPA SX", pressure:true},
  POTTER: {axis:"both", moveLabel:"MANO SX", aim:"MANO DX", a:"TORNIO", b:"ACQUA", pressure:true},
} as const;
const isWorkshopToy = () => Object.hasOwn(workshopToyTouch,currentCart().name);
function syncTouchUI() {
  if (!isTouch) return;
  catalogButton.textContent = "○ Catalogo";
  labButton.textContent = scene === "lab" ? "DONE" : "LAB";
  const flying = scene === "classic" && classicTouchScene === "flight";
  const running = scene === "classic" && classicTouchScene === "crowd";
  touch.show(
    flying
      ? { axis: "both", aim: "CAMERA", a: "RISE", b: "DIVE" }
      : running
        ? { axis: "both", aim: "ARMS", a: "GRAB" }
        : scene === "play"
          ? isWorkshopToy()
            ? workshopToyTouch[currentCart().name as keyof typeof workshopToyTouch]
            : currentCart().name === "MARIONETTE"
            ? { axis:"both", aim:"BASCULA", a:"POLSO DX", b:"POLSO SX", pressure:true }
            : currentCart().name === "JUGGLER"
            ? { axis:"both", moveLabel:"MANO SX", aim:"MANO DX", a:"+ PALLINA" }
            : currentCart().name === "BLACKBIRD"
            ? { axis:"both", aim:"VOLA", a:"CORRI", pressure:true }
            : currentCart().name === "FLOCK"
            ? { axis:"both", aim:"PROFONDITÀ", a:"STORMO" }
            : ["CHAIN", "GRAVITY", "REEF AMBUSH"].includes(currentCart().name)
            ? currentCart().name === "CHAIN"
              ? { axis: "horizontal", aim: "ARM", a: "EXTEND", b: "FIX" }
              : currentCart().name === "REEF AMBUSH"
                ? { axis: "horizontal", aim: "ARM", a: "STRIKE", b: "FIX" }
                : { axis: "both", aim: "MIRA", a: "ATTIRA", b: "RESPINGI", pressure: true }
            : currentCart().name === "SHEEPDOG"
              ? { axis: "both", a: "ABBAIA", b: "TIENI RECINTO" }
              : currentCart().name === "ORBITA DI LUCE"
              ? { axis: "both", a: "ATTIRA", b: "RESPINGI", pressure: true }
              : currentCart().name === "PARITY OAR"
              ? { axis: "vertical", moveLabel:"ZAMPA SINISTRA", aim: "ZAMPA DESTRA" }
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
  KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down",
  ArrowLeft: "aimLeft", ArrowRight: "aimRight", ArrowUp: "aimUp", ArrowDown: "aimDown",
  KeyH: "a", KeyJ: "s", KeyG: "d", KeyY: "triangle",
  KeyQ: "l2", KeyE: "r2", KeyZ: "l1", KeyC: "r1",
  Home: "home", End: "end", Enter: "enter", Escape: "esc", Backspace: "back",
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
  if (scene === "catalog" && next !== "catalog") {
    storedScroll=catalogScreen.scrollTop;
    setMonitorExpanded(false);
    lastBanterStamp=0;
    banterCaption.hidden=true;
  }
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
  newClay.hidden = next !== "play" || currentCart().name !== "POTTER";
  nativeResume.hidden = !["ready","paused","result"].includes(next);
  nativeResume.textContent = next === "result" ? "✕ Riprova" : next === "ready" ? "✕ Inizia" : "✕ Riprendi";
  if (next === "catalog" && returning) {setBenchMode(false);}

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
type NativePause={open():boolean;pad(pad?:Gamepad):boolean;readonly paused:boolean};
let nativePause:NativePause|undefined;
const pauseURL=new URL("play-pause.js?v=1",document.baseURI);
void import(/* @vite-ignore */ pauseURL.href).then(({mountPlayPause})=>{
  nativePause=mountPlayPause({
    active:()=>!fullscreenSection&&["play","paused","ready","result"].includes(scene),
    title:()=>currentEntry()?titleOf(currentEntry()):"Moonybaboon LAB",
    controls:()=>currentEntry()?guideOf(currentEntry()).pad:"",
    keyboard:()=>currentEntry()?guideOf(currentEntry()).alternate:"",
    onPause:()=>{held.clear();padHeld.clear();pending.clear();touch.clear();audio.setScene(false);},
    onResume:()=>{
      if(scene==="paused")view("play");
      else {audio.setScene(scene==="play"||scene==="result");canvas.focus({preventScroll:true});}
    },
    onRestart:()=>launch(true),onBack:()=>view("catalog"),
  }) as NativePause;
}).catch(()=>{});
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
    stationList.append(link);
  }
  entries = [...terrariums, ...fullCatalog.filter(entry=>Object.hasOwn(fieldGames,entry.name)), ...birdEntries, ...otherGuides.keys()]
    .sort((a,b)=>collator.compare(titleOf(a),titleOf(b)));
  catalogSections=groupLabCatalog(entries.map(entry=>({title:titleOf(entry),other:otherGuides.has(entry)})));
  const extra=catalogSections.find(section=>section.key==="altro");
  if(extra){
    const after=extra.indices.findIndex(index=>collator.compare(titleOf(entries[index]),labCover.name)>0);
    extra.indices.splice(after<0?extra.indices.length:after,0,coverSelection());
  }else catalogSections.push({key:"altro",label:"Altro",indices:[coverSelection()]});
  catalogRows=groupLabRows(catalogSections);
  catalogOrder=catalogRows.flatMap(row=>row.indices);
  const savedName=read<string>("moonybaboon.micro.selection.v1","");
  const formerNames=new Map([["Milleonisco","Millepiedi"],["Collembolo","Pulce"],["Cane da pastore","Cane pastore"]]);
  const restoredName=formerNames.get(savedName)??savedName;
  const savedIndex=savedName===stadiumSaveKey?stadiumSelection():savedName===circuitSaveKey?circuitSelection()
    :savedName===athleticsSaveKey?athleticsSelection():savedName===coverSaveKey?coverSelection()
    :savedName===beachVolleySaveKey?beachVolleySelection():savedName===warGamesSaveKey?warGamesSelection():entries.findIndex(entry=>entry.name===restoredName);
  selection=savedIndex>=0?savedIndex:catalogOrder[0]??stadiumSelection();
  const oldLink = new URL(location.href);
  if (oldLink.searchParams.has("sezione")) {
    oldLink.searchParams.delete("sezione");
    history.replaceState(null,"",oldLink);
  }
  playButton.disabled = false;
  view("catalog");
  requestAnimationFrame(frame);
}

const sectionFrame=document.querySelector<HTMLIFrameElement>("#lab-section-frame")!;
let fullscreenSection=false;
const homeURL=new URL("./",document.baseURI);
function closeFullscreenSection(){
  if(!fullscreenSection)return;
  fullscreenSection=false;landmarkOpening=false;stadiumTriggers=undefined;
  sectionFrame.hidden=true;sectionFrame.removeAttribute("src");
  catalogScreen.inert=false;
  menuMusic.sync(true);
  cards[selection]?.focus({preventScroll:true});
}
const isLabHome=(url:URL)=>url.origin===homeURL.origin&&(url.pathname===homeURL.pathname||url.pathname===homeURL.pathname+"index.html");
sectionFrame.addEventListener("load",()=>{
  if(!fullscreenSection)return;
  try{
    const url=new URL(sectionFrame.contentWindow?.location.href??"");
    if(isLabHome(url)){closeFullscreenSection();return;}
    sectionFrame.contentDocument?.addEventListener("click",event=>{
      if(!fullscreenSection||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      const anchor=(event.target as Element|null)?.closest?.("a[href]") as HTMLAnchorElement|null;
      if(!anchor||anchor.target==="_blank"||!isLabHome(new URL(anchor.href)))return;
      event.preventDefault();closeFullscreenSection();
    },true);
  }catch{}
  sectionFrame.contentWindow?.focus();
});
function openLandmark(url:string) {
  if (scene !== "catalog" || landmarkOpening) return;
  landmarkOpening=true;
  if(labIsFullscreen()){
    fullscreenSection=true;catalogScreen.inert=true;
    menuMusic.sync(false);
    sectionFrame.title=url===footballStadium.url?"Football Game":url===circuitLandmark.url?"Circuito":selectionName.textContent||"Sezione del Moonybaboon Lab";
    sectionFrame.hidden=false;sectionFrame.src=url;
    return;
  }
  window.location.assign(url);
}
const openFootball=()=>openLandmark(footballStadium.url);
const openCircuit=()=>openLandmark(circuitLandmark.url);
window.addEventListener("pageshow",()=> {landmarkOpening=false; stadiumTriggers=undefined;});

function launchSelected() {
  if (scene !== "catalog" || activeCurio) return;
  if (selection===stadiumSelection()) {openFootball(); return;}
  if (selection===circuitSelection()) {openCircuit();return;}
  if (selection===athleticsSelection()) {openLandmark(labAthletics.url);return;}
  if (selection===coverSelection()) {openLandmark(labCover.url);return;}
  if (selection===beachVolleySelection()) {openLandmark(labBeachVolley.url);return;}
  if (selection===warGamesSelection()) {openLandmark(labWarGames.url);return;}
  if (!currentEntry()) return;
  audio.unlock();
  launch(true);
}
playButton.addEventListener("click", launchSelected);
nativeResume.addEventListener("click",()=>menuInput("enter"));
newClay.addEventListener("click",()=>{if(scene==="play"&&currentCart().name==="POTTER")pending.add("d");});
document
  .querySelector("#back")!
  .addEventListener("click", () => view("catalog"));

function menuInput(key: string) {
  const accept = key === "enter" || key === "a";
  const back = key === "esc" || key === "s" || key === "back";
  if (scene === "catalog") {
    if (back && monitor.hasAttribute("data-expanded")) {setMonitorExpanded(false); return;}
    if (back && (benchMode || activeCurio)) {setBenchMode(false); selectCard(selection,true); return;}
    if (key === "home" || key === "end") {
      setBenchMode(false);
      selectCard((key === "home" ? catalogOrder[0] : catalogOrder.at(-1)) ?? selection, true);
      return;
    }
    if (key === "left" || key === "right" || key === "up" || key === "down") {
      if (catalogOrder.length) {
        setBenchMode(false);
        const next=moveLabRail(selection,key,catalogRows,railColumn);
        selectCard(next.index,true);
        railColumn=next.column;
      }
      return;
    }
    if (key === "football") {
      openFootball();
      return;
    }
    if (key === "circuit") {
      openCircuit();
      return;
    }
    if (accept && benchMode) { benchHot?.el.click(); return; }
    if (accept && catalogOrder.length) launchSelected();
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
  if (scene === "catalog" && (key === "l2" || key === "r2")) {openFootball(); return;}
  if (key === "lab" && scene !== "lab") {
    openLab();
    return;
  }
  if (held.has(key)) return;
  if (scene === "catalog" && key.startsWith("aim")) {
    held.add(key);
    return;
  }
  if (scene === "play" && (key === "back" || key === "s")) { view("catalog"); return; }
  if (scene === "play" && key !== "esc") {
    held.add(key);
    pending.add(key);
    if (key === "r2" && ["CHAIN","REEF AMBUSH"].includes(currentCart().name)) pending.add("a");
    if (key === "r1" && ["CHAIN","REEF AMBUSH"].includes(currentCart().name)) pending.add("s");
  } else menuInput(key);
}
primary.addEventListener("click", () => {
  audio.unlock();
  if (scene === "classic")
    classicCommand(classicTouchScene === "flight" ? "back" : "confirm");
  else if(scene==="play"&&nativePause)nativePause.open();
  else menuInput(scene === "play" ? "esc" : scene === "lab" ? "d" : "enter");
});
secondary.addEventListener("click", () => {
  if (scene === "classic") classicCommand("back");
  else menuInput("d");
});
window.addEventListener("keydown", (event) => {
  if (fullscreenSection||event.altKey || event.metaKey || event.ctrlKey) return;
  if (
    scene === "classic" ||
    (event.target instanceof HTMLElement &&
      (event.target.closest("input") ||
        (event.target.closest("button") &&
          !event.target.closest("#game-grid") &&
          !(
            (scene === "play" || (scene === "catalog" &&
            (event.code.startsWith("Arrow") ||
              event.code === "Home" || event.code === "End" || event.code === "Escape" || /^Key[WASDHJQE]$/.test(event.code))))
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
      /^Key[WASD]$/.test(event.code))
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
  if (scene === "play") {if(!nativePause?.paused&&!nativePause?.open())view("paused");}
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
  if(nativePause?.pad(pad))return;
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
    moveBenchCursor(now,rx,ry);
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
  const legacyShoulders = ["CHAIN","REEF AMBUSH"].includes(currentCart().name);
  const direct = (key: string) => held.has(key) || touch.held.has(key) ||
    (legacyShoulders && (key === "a" && held.has("r2") || key === "s" && held.has("r1")));
  const isHeld = (key: string) => direct(key) || padHeld.has(key);
  const direction = (positive: string, negative: string, axis = 0) => {
    const digital = Number(isHeld(positive)) - Number(isHeld(negative));
    const override = direct(positive) || direct(negative);
    return (axis && !override ? axis : digital) * values.steering;
  };
  const lightOrbit = currentCart().name === "ORBITA DI LUCE";
  const microcosm = currentCart().name === "GRAVITY";
  const blackbird = currentCart().name === "BLACKBIRD";
  const marionette = currentCart().name === "MARIONETTE";
  const workshopToy = isWorkshopToy();
  // The workshop toys rely on balanced resting inputs; avoid drift from an
  // off-center right thumbstick without flattening smaller deliberate motions.
  const rightAxis = (value:number) => workshopToy
    ? Math.sign(value)*Math.max(0,Math.abs(value)-.12)/.88 : value;
  const analogMove = workshopToy || lightOrbit || microcosm || blackbird || marionette || ["SHEEPDOG","FLOCK","JUGGLER"].includes(currentCart().name);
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
      rightAxis(padAxes.rx) ||
      Number(held.has("aimRight")) - Number(held.has("aimLeft")),
    ry:
      touch.state.aim.y ||
      rightAxis(padAxes.ry) ||
      Number(held.has("aimDown")) - Number(held.has("aimUp")),
    leftTrigger: Math.max(padAxes.left, Number(held.has("l2")),
      workshopToy || lightOrbit || microcosm || marionette ? touch.pressure.b : 0),
    rightTrigger: Math.max(padAxes.right, Number(held.has("r2")),
      workshopToy || lightOrbit || microcosm || blackbird || marionette
        ? touch.pressure.a : Number(touch.held.has("s"))),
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
function selectCard(index: number, focus = false) {
  const entry = entries[index];
  const stadium=index===stadiumSelection(), circuit=index===circuitSelection(), athletics=index===athleticsSelection(), cover=index===coverSelection(), beachVolley=index===beachVolleySelection(),warGames=index===warGamesSelection();
  if (!entry && !stadium && !circuit && !athletics && !cover && !beachVolley && !warGames) return;
  const changed = selection !== index;
  selection = index;
  if(changed)railColumn=catalogRows.find(row=>row.indices.includes(index))?.indices.indexOf(index)??0;
  for (const [j, card] of cards.entries()) {
    card.tabIndex = j === index ? 0 : -1;
    card.toggleAttribute("data-selected", j === index);
    if (j === index) card.setAttribute("aria-current","true");
    else card.removeAttribute("aria-current");
  }
  if(activeCurio) {
    activeCurio=undefined; delete monitor.dataset.curio;
    playButton.hidden=false; closeCurio.hidden=true; closeCurio.parentElement!.hidden=true;
  }
  const section=sectionOf(index);
  for(const target of benchTargets)target.el.toggleAttribute("data-selected",target.station===section?.key);
  channelLabel.textContent=section?.label??"Esperimenti";
  positionText.textContent = `${catalogOrder.indexOf(index) + 1} / ${catalogOrder.length}`;
  if (stadium && currentPlate!==stadiumSaveKey) {
    currentPlate=stadiumSaveKey;
    selectionName.textContent=stadiumName;
    selectionGoal.textContent="Allenamento libero e Attack: scegli come tornare in campo.";
    selectionBio.textContent="Un campo in miniatura per isolare un gesto alla volta.";
    selectionControls.textContent="✕ per entrare. Dal catalogo puoi usare anche L2 o R2.";
    selectionAlternate.textContent="H / Invio (oppure Q o E) per entrare. Su touch, seleziona la cartuccia Stadio e premi Avvia.";
    alternateGuide.hidden=false;
    alternateGuide.open=false;
    previewCanvas.setAttribute("aria-label","Anteprima dello stadio");
    delete previewCanvas.dataset.recorded;
    previewCanvas.dataset.entry=stadiumName;
    previewPixels.rect(0,0,320,180,"#263d35");
    previewPixels.c.imageSmoothingEnabled=false;
    previewPixels.c.drawImage(stadiumIcon,52,18,216,144);
    monitorCopy.scrollTop=0;
  } else if (circuit && currentPlate!==circuitSaveKey) {
    currentPlate=circuitSaveKey;
    selectionName.textContent=circuitName;
    selectionGoal.textContent="Parcheggio e Rally sterrato.";
    selectionBio.textContent="Un banco prova per sentire peso, inerzia e aderenza su asfalto e fango.";
    selectionControls.textContent="✕ per entrare nella sezione Motori.";
    selectionAlternate.textContent="H / Invio per entrare. Su touch, seleziona la cartuccia Circuito e premi Avvia.";
    alternateGuide.hidden=false;
    alternateGuide.open=false;
    previewCanvas.setAttribute("aria-label","Anteprima del circuito");
    delete previewCanvas.dataset.recorded;
    previewCanvas.dataset.entry=circuitName;
    previewPixels.rect(0,0,320,180,"#3d4641");
    previewPixels.c.imageSmoothingEnabled=false;
    previewPixels.c.drawImage(circuitIcon,52,22,216,136);
    monitorCopy.scrollTop=0;
  } else if (athletics && currentPlate!==athleticsSaveKey) {
    currentPlate=athleticsSaveKey;
    selectionName.textContent=labAthletics.name;
    selectionGoal.textContent="Pattinaggio libero e arrampicata.";
    selectionBio.textContent="Due gesti, due superfici: il filo delle lame sul ghiaccio e la presa sulla roccia.";
    selectionControls.textContent="✕ per entrare nello Stadio Atletica.";
    selectionAlternate.textContent="Invio o Avvia. I controlli della disciplina sono sempre in basso.";
    alternateGuide.hidden=false;
    alternateGuide.open=false;
    previewCanvas.setAttribute("aria-label","Anteprima dello Stadio Atletica");
    delete previewCanvas.dataset.recorded;
    previewCanvas.dataset.entry=labAthletics.name;
    previewPixels.rect(0,0,320,180,"#263944");
    previewPixels.c.imageSmoothingEnabled=false;
    previewPixels.c.drawImage(athleticsIcon,48,14,224,152);
    monitorCopy.scrollTop=0;
  } else if (beachVolley && currentPlate!==beachVolleySaveKey) {
    currentPlate=beachVolleySaveKey;
    selectionName.textContent=labBeachVolley.name;
    selectionGoal.textContent="Amichevole, torneo tra nazionali e allenamento.";
    selectionBio.textContent="Un lido al tramonto, tra sabbia calda e neon.";
    selectionControls.textContent="✕ per aprire la mappa del lido.";
    selectionAlternate.textContent="H / Invio o Avvia. I controlli sono in basso durante la partita.";
    alternateGuide.hidden=false;
    alternateGuide.open=false;
    previewCanvas.setAttribute("aria-label","Anteprima di Beach Volley");
    delete previewCanvas.dataset.recorded;
    previewCanvas.dataset.entry=labBeachVolley.name;
    previewPixels.c.imageSmoothingEnabled=false;
    previewPixels.c.drawImage(beachVolleyIcon,0,0,320,180);
    monitorCopy.scrollTop=0;
  } else if (warGames && currentPlate!==warGamesSaveKey) {
    currentPlate=warGamesSaveKey;
    selectionName.textContent=labWarGames.name;
    selectionGoal.textContent="Missione 01: Il segnale perduto.";
    selectionBio.textContent="Tre reclute, una giungla e un radiofaro da recuperare.";
    selectionControls.textContent="✕ per aprire il menu missioni.";
    selectionAlternate.textContent="H / Invio o Avvia.";
    alternateGuide.hidden=false;
    alternateGuide.open=false;
    previewCanvas.setAttribute("aria-label","Anteprima di War Games");
    delete previewCanvas.dataset.recorded;
    previewCanvas.dataset.entry=labWarGames.name;
    previewPixels.rect(0,0,320,180,"#293c30");
    previewPixels.c.imageSmoothingEnabled=false;
    previewPixels.c.drawImage(warGamesIcon,25,0,270,180);
    monitorCopy.scrollTop=0;
  } else if (cover && currentPlate!==coverSaveKey) {
    currentPlate=coverSaveKey;
    selectionName.textContent=labCover.name;
    selectionGoal.textContent="Dieci cartucce arcade rifatte da zero.";
    selectionBio.textContent="Dall’allunaggio a Super Sprint: il gesto originale, in un gioco del Lab.";
    selectionControls.textContent="✕ per entrare nella sala Cover.";
    selectionAlternate.textContent="H / Invio o Avvia.";
    alternateGuide.hidden=false;
    alternateGuide.open=false;
    previewCanvas.setAttribute("aria-label","Anteprima della sala Cover");
    delete previewCanvas.dataset.recorded;
    previewCanvas.dataset.entry=labCover.name;
    previewPixels.rect(0,0,320,180,"#24313e");
    previewPixels.c.imageSmoothingEnabled=false;
    previewPixels.c.drawImage(coverIcon,52,18,216,144);
    monitorCopy.scrollTop=0;
  } else if (entry && currentPlate !== entry.name) {
    currentPlate = entry.name;
    const title = titleOf(entry), guide = guideOf(entry);
    selectionName.textContent = title;
    selectionGoal.textContent = guide.goal;
    selectionBio.textContent = guide.bio;
    selectionControls.textContent = guide.pad;
    selectionAlternate.textContent = guide.alternate;
    alternateGuide.hidden = !guide.alternate;
    alternateGuide.open = false;
    previewCanvas.setAttribute("aria-label", `Anteprima giocabile: ${title}`);
    delete previewCanvas.dataset.recorded;
    previewCanvas.dataset.entry = entry.name;
    previewPixels.rect(0,0,320,180,entry.palette[0]);
    if (entry.cart) entry.cart.create({effect(){},sound(){}}).draw(previewPixels);
    else entry.preview(previewPixels, .7);
    monitorCopy.scrollTop=0;
  }
  playButton.setAttribute("aria-label",`Avvia ${selectionName.textContent}`);
  paintRecordedScreen();
  selectionRecord.hidden = true;
  if (changed) store("moonybaboon.micro.selection.v1",stadium ? stadiumSaveKey : circuit ? circuitSaveKey : athletics ? athleticsSaveKey : cover ? coverSaveKey : beachVolley ? beachVolleySaveKey : warGames ? warGamesSaveKey : entry.name);
  if (focus) {
    cards[index]?.focus({ preventScroll: true });
  }
  revealRailCard(cards[index]);
}
function revealRailCard(card?:HTMLButtonElement){
  const rail=card?.parentElement;
  if(!card||!rail)return;
  const outer=rail.getBoundingClientRect(),inner=card.getBoundingClientRect();
  if(inner.left<outer.left+2)rail.scrollLeft-=outer.left+2-inner.left;
  else if(inner.right>outer.right-2)rail.scrollLeft+=inner.right-outer.right+2;
}
function mountBench() {
  if(benchTargets.length)return;
  for(const {key,label} of catalogSections) {
    if(key==="beach-volley"||key==="war-games")continue; // This cart has its own beach hut, not a workshop machine.
    const station=key, box=atticStations[station];
    if(!box)continue;
    const el=document.createElement("button");
    el.type="button"; el.className="workshop-station"; el.dataset.station=station;
    el.setAttribute("aria-label",`Macchinario: ${label}`);
    placeBenchElement(el,box);
    el.addEventListener("click",()=>selectStation(station));
    stationList.append(el); benchTargets.push({box,label,el,station});

  }
  for(const [index,curio] of labCurios.entries()) {
    const box=curioSpots[index]; if(!box)continue;
    const el=document.createElement("button"),icon=document.createElement("canvas");
    el.type="button"; el.className="workshop-curio"; el.dataset.curio=curio.id;
    el.setAttribute("aria-label",curio.label); el.title=curio.label;
    icon.setAttribute("aria-hidden","true"); drawLabCurio(icon,curio.id);
    placeBenchElement(el,box); el.append(icon);
    el.addEventListener("click",()=>showCurio(curio));
    curioList.append(el); benchTargets.push({box,label:curio.label,el,curio});
  }
}

function catalog(stamp:number) {
  if (catalogChanged) {
    catalogChanged = false;
    cards = entries.map((entry, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "game-card";
      const label=titleOf(entry);
      card.title=label;
      card.setAttribute("aria-label",label);
      const icon = document.createElement("canvas");
      icon.setAttribute("aria-hidden","true");
      drawLabIcon(icon,isTerrarium(entry)?entry.terrarium:entry.name);
      card.append(icon);
      card.addEventListener("focus", () => selectCard(index));
      card.addEventListener("click", () => chooseCard(index));
      card.addEventListener("dblclick",()=>{if(canHover.matches)launchSelected();});
      return card;
    });
    for(const landmark of [
      {name:stadiumName,key:"stadium",index:stadiumSelection,draw:drawLabStadium},
      {name:circuitName,key:"circuit",index:circuitSelection,draw:drawLabCircuit},
      {name:labAthletics.name,key:"athletics",index:athleticsSelection,draw:drawLabAthletics},
      {name:labCover.name,key:"cover",index:coverSelection,draw:drawLabCover},
      {name:labBeachVolley.name,key:"beachVolley",index:beachVolleySelection,draw:drawLabBeachVolley},
      {name:labWarGames.name,key:"warGames",index:warGamesSelection,draw:drawLabWarGames},
    ]) {
      const card=document.createElement("button"),icon=document.createElement("canvas");
      card.type="button";
      card.className="game-card";
      card.dataset[landmark.key]="";
      card.title=landmark.name;
      card.setAttribute("aria-label",landmark.name);
      icon.setAttribute("aria-hidden","true");
      landmark.draw(icon);
      card.append(icon);
      card.addEventListener("focus",()=>selectCard(landmark.index()));
      card.addEventListener("click",()=>chooseCard(landmark.index()));
      card.addEventListener("dblclick",()=>{if(canHover.matches)launchSelected();});
      cards.push(card);
    }
    gameGrid.replaceChildren(...catalogRows.map(({key,label,indices})=>{
      const section=document.createElement("section"),heading=document.createElement("h3"),rail=document.createElement("div");
      section.className="catalog-row";
      section.dataset.row=key;
      section.setAttribute("aria-labelledby","catalog-row-"+key);
      heading.className="catalog-row-title";
      heading.id="catalog-row-"+key;
      heading.textContent=label;
      rail.className="catalog-row-track";
      rail.addEventListener("wheel",event=>{
        if(event.ctrlKey||event.shiftKey||Math.abs(event.deltaX)>=Math.abs(event.deltaY))return;
        const max=rail.scrollWidth-rail.clientWidth;
        if(max<=1||(event.deltaY<0?rail.scrollLeft<=0:rail.scrollLeft>=max-1))return;
        event.preventDefault();
        rail.scrollLeft+=event.deltaY*(event.deltaMode===1?18:event.deltaMode===2?rail.clientWidth:1);
      },{passive:false});
      rail.append(...indices.map(index=>cards[index]));
      section.append(heading,rail);
      return section;
    }));
    mountBench();
    if (restoreScroll) {
      restoreScroll = false;
      cards[selection]?.focus({ preventScroll: true });
      catalogScreen.scrollTop = storedScroll;
    }
    selectCard(selection);
    playButton.disabled=false;
  }
  if (stamp - lastWorkshopPaint >= 90) {
    lastWorkshopPaint=stamp;
    const t=reduceMotion.matches?0:stamp/1000;
    if(!reduceMotion.matches)for(const {curio,el} of benchTargets){
      if(curio)drawLabCurio(el.querySelector("canvas")!,curio.id,t);
    }
  }
  if (stamp - lastScientistPaint >= 31) {
    lastScientistPaint = stamp;
    const detailsInUse=monitor.matches(":focus-within,[data-expanded],[data-curio]")||(canHover.matches&&monitor.matches(":hover"));
    const pauseBanter=document.hidden||detailsInUse||benchMode||catalogScreen.scrollTop>roomLayer.clientHeight*.46;
    const dt=lastBanterStamp?Math.min(stamp-lastBanterStamp,100):0;
    lastBanterStamp=stamp;
    if(!pauseBanter)banterElapsed+=dt;
    const quote=pauseBanter?undefined:banterAt(banterElapsed);
    if(quote!==savedBanter){
      savedBanter=quote;
      banterCaption.hidden=!quote;
      if(quote){
        if(!savedOpening){store(banterOpeningKey,quote.exchange);savedOpening=true;}
        banterCaption.dataset.speaker=quote.line[0];
        banterCaption.textContent=quote.line[1];
      }
    } else banterCaption.hidden=!quote;
    renderLabBrothers(brothersLayer,stamp/1000,quote?.line[0],reduceMotion.matches,true);
    renderLabScientist(scientistLayer,3.55 + stamp / 1000,reduceMotion.matches);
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
  if(fullscreenSection){previous=stamp;requestAnimationFrame(frame);return;}
  const dt = Math.min(0.05, (stamp - previous) / 1000);
  previous = stamp;
  gamepad(stamp);
  if(nativePause?.paused){requestAnimationFrame(frame);return;}
  accumulator += dt * (scene === "play" ? values.pace : 1);
  while (accumulator >= 1 / 120) {
    update(1 / 120);
    accumulator -= 1 / 120;
  }
  if (scene === "catalog") { tickLabWire(dt*1000); catalog(stamp); }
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
