import { carts as original } from "./games";
import { sheepdog } from "./oddities/sheepdog";
import { orbitaLuce } from "./oddities/orbita-luce";
import { slackline, courier, split, bloom } from "./oddities/retained";
import { terrainGames } from "./oddities/terrain";
import { influenceGames } from "./oddities/influence";
import { arrangementGames } from "./oddities/arrangements";
import { environmentGames } from "./oddities/environments";
import { marionette } from "./games/marionette";
import { bikeBalance } from "./games/bike-balance";
import { officeSkater } from "./games/office-skater";
import { potter } from "./games/potter";
import { juggler } from "./games/juggler";
import { blackbird } from "./games/blackbird";
import { flock } from "./games/flock";
import type { Cartridge } from "./kit";

type Card = Pick<Cartridge, "name" | "goal" | "palette" | "preview"> & {
  mechanic: string;
};
export type Entry = Card &
  (
    | { cart: Cartridge; classic?: never }
    | { classic: "shorebird" | "crossline"; cart?: never }
  );

const originalMechanics = [
  "RELEASE TIMING",
  "MATERIAL DESCENT",
  "BALL COLLISIONS",
  "FIELD COLLECTION",
  "SPIN AS FUEL",
  "FIELD COLLECTION",
  "POWERED DIVE",
  "RELEASE TIMING",
  "TETHER SWEEP",
  "ROLL AND ACCUMULATE",
  "POWERED DIVE",
  "MATERIAL DESCENT",
  "CHAIN REACTION",
  "TETHER SWEEP",
  "VOLUME AND BUOYANCY",
  "LOAD AND BOUNCE",
  "BALL COLLISIONS",
  "CHAIN REACTION",
  "SWING AND TRANSFER",
  "RADIUS PULSE",
];
const experiments: [Cartridge[], string[]][] = [
  [
    terrainGames,
    [
      "DELAYED SHADOW",
      "CONSUMABLE FLOOR",
      "MASK YOUR FOOTSTEPS",
      "TERRAIN PHASE",
      "MAP GEOMETRY",
      "REVERSE PICKUP ORDER",
    ],
  ],
  [
    influenceGames,
    [
      "REMOTE STEERING",
      "PIN AND IRRIGATE",
      "ASYMMETRIC STROKES",
      "ROTATE A SCOOP",
      "REMOTE STEERING",
      "DISTANCE BY SOUND",
    ],
  ],
  [
    arrangementGames,
    [
      "UNTANGLE CROSSINGS",
      "ROTATE A TRIPLET",
      "MAP GEOMETRY",
      "BALANCE RESERVOIRS",
      "PRINT AND ERASE",
      "CONNECT WITH A BUDGET",
    ],
  ],
  [
    environmentGames,
    [
      "RELEASE TO ADVANCE",
      "SPEND LIGHT",
      "BUILD TEMPORARY GROUND",
      "WAIT FOR THE TIDE",
      "REPRODUCE AN INTERVAL",
      "DRAW THROUGH A SLOT",
    ],
  ],
  [
    [slackline, courier, split, bloom],
    [
      "BALANCE ON A LINE",
      "COURIER MOMENTUM",
      "MIRRORED CONTROL",
      "RADIUS PULSE",
    ],
  ],
];

const entry = (cart: Cartridge, mechanic: string): Entry => ({
  ...cart,
  cart,
  mechanic,
});
const additions = experiments.flatMap(([games, labels]) =>
  games.map((cart, i) => entry(cart, labels[i])),
);
export const originalCatalog = original.map((cart, i) =>
  entry(cart, originalMechanics[i]),
);
const mixed = originalCatalog.flatMap((card, i) => [card, additions[i]]);
export const catalog: Entry[] = [
  ...mixed,
  ...additions.slice(original.length),
  {
    name: "SHOREBIRD",
    goal: "GLIDE, LAND ON WATER AND TAKE OFF AGAIN",
    mechanic: "ORBITAL FLIGHT",
    classic: "shorebird",
    palette: ["#263538", "#55797c", "#839e98", "#bdc8a2", "#e8d8a4"],
    preview(d, t) {
      d.disk(41, 13, 8, "#e8d8a4");
      d.rect(8, 23, 47, 8, "#55797c");
      const x = 30 + Math.sin(t * 3) * 7;
      d.line(x - 8, 19, x, 15, "#f1eddd", 2);
      d.line(x, 15, x + 7, 19, "#f1eddd", 2);
    },
  },
  {
    name: "CROSSLINE",
    goal: "CROSS THE LINE. GRAB RUNNERS AND USE COVER.",
    mechanic: "GRAB AND COVER",
    classic: "crossline",
    palette: ["#101d22", "#294741", "#526958", "#a0ffd3", "#fff3d4"],
    preview(d, t) {
      for (let y = 9; y < 29; y += 4) d.rect(38, y, 2, 2, "#a0ffd3");
      for (let j = 0; j < 5; j++)
        d.rect(
          15 + ((t * 11 + j * 4) % 21),
          11 + j * 4,
          2,
          3,
          j === 1 ? "#a0ffd3" : "#fff3d4",
        );
    },
  },
  entry(sheepdog, "FLOCK HERDING"),
  entry(orbitaLuce, "INDIRECT LIGHT STEERING"),
];

export const puppetEntry=entry(marionette,"ANALOG STRING CONTROL");
export const jugglerEntry=entry(juggler,"DUAL HAND BALLISTIC TOSS");
export const workshopToyEntries = [
  entry(bikeBalance, "LOW-SPEED BICYCLE BALANCE"),
  entry(officeSkater, "INDEPENDENT FOOT PUSH"),
  entry(potter, "TWO-HAND CLAY FORMING"),
];

export const birdEntries: Entry[] = [
  entry(blackbird, "HOP, RUN AND PERCH"),
  entry(flock, "THREE-DIMENSIONAL FLOCKING"),
];

export const powerLabel: Record<string, string> = {
  "AMBER PRESS": "PRESS RATE",
  "MOTH POST": "POST SPEED",
  "ORBITA DI LUCE": "FORZA DEL CAMPO",
  "SEAM RIDER": "STITCH TOLERANCE",
  SHEEPDOG: "HERDING RANGE",
  "WRECKING BALL": "RELEASE FORCE",
  SAWFALL: "REVERSAL KICK",
  HAMMER: "DIVE POWER",
  KNIFE: "DIVE POWER",
  MAGNET: "EJECTION FORCE",
  GRAVITY: "ATTRACTION",
  AVALANCHE: "JUMP IMPULSE",
  INFLATE: "INFLATE RATE",
  BLOOM: "PULSE RANGE",
  CHAIN: "LINK REACH",
  YOYO: "THROW FORCE",
  SPRING: "COMPRESSION",
  PENDULUM: "REEL SPEED",
  SLACKLINE: "BALANCE FORCE",
  SPIN: "DASH FORCE",
  DRILL: "CUTTING RATE",
  "ICE COURIER": "DROP TOLERANCE",
  VOLTAGE: "SPARK SPEED",
  DOMINO: "CHAIN SPEED",
  FUSE: "BURN SPEED",
  ECHO: "WAVE STRENGTH",
  MULTIPLY: "SPLIT KICK",
  PAINT: "SPLASH SIZE",
  "SPLIT CURRENT": "RING TOLERANCE",
};

Object.assign(powerLabel, {
  "BORROWED STEP": "SHADOW LAG",
  "LEFTOVER SKY": "TILE RECOVERY",
  "QUIET TRAFFIC": "NOISE TOLERANCE",
  "WRONG SEASON": "GATE PAUSE",
  "CUT THE MAP": "SEAM PAUSE",
  "SALVAGE ORDER": "STEP RECOVERY",
  "MOTH LENS": "LAMP PULL",
  "SKY STAPLE": "PIN RANGE",
  "PARITY OAR": "STROKE FORCE",
  "SILT WHEEL": "SCOOP RANGE",
  "PAPER HARBOR": "GUST RANGE",
  "RANGE BELL": "BELL TOLERANCE",
  "KNOT TABLE": "DRAG SPEED",
  TYPECASE: "TURN COOLDOWN",
  "HINGE TOWN": "PANEL COOLDOWN",
  "INK DEBT": "POUR COOLDOWN",
  COUNTERPRINT: "STAMP COOLDOWN",
  "EDGE BUDGET": "BUILD COOLDOWN",
  "STILL ROOM": "BARRIER SPEED",
  "LEAK LANTERN": "FUEL ECONOMY",
  "MELT CLOCK": "ICE LIFETIME",
  "LOW TIDE": "WATER TOLERANCE",
  "INTERVAL ORCHARD": "RIPE WINDOW",
  "GAP DRAFT": "DRAFT DURATION",
});
