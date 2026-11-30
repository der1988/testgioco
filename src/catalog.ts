import { carts as original } from "./games";
import { impactGames } from "./experiments/impact";
import { fieldGames } from "./experiments/fields";
import { rigGames } from "./experiments/rigs";
import { routeGames } from "./experiments/routes";
import { signalGames } from "./experiments/signals";
import { boardGames } from "./experiments/boards";

const pick = (...ids: number[]) => ids.map((id) => original[id - 1]);
export const sections = [
  {
    name: "IMPACT",
    loop: "AIM / COMMIT / COLLIDE",
    games: [...pick(1, 2, 7, 11), ...impactGames],
  },
  {
    name: "FIELDS",
    loop: "DRAW IN / STORE / RELEASE",
    games: [...pick(4, 6, 10, 15), ...fieldGames],
  },
  {
    name: "RIGS",
    loop: "READ INERTIA / SHIFT A CONSTRAINT",
    games: [...pick(9, 14, 16, 19), ...rigGames],
  },
  {
    name: "ROUTES",
    loop: "READ A GAP / MOVE / RECOVER",
    games: [...pick(5, 12), ...routeGames],
  },
  {
    name: "SIGNALS",
    loop: "TRIGGER / PROPAGATE / INTERFERE",
    games: [...pick(8, 13, 18, 20), ...signalGames],
  },
  {
    name: "BOARDS",
    loop: "COMPARE / COMBINE / REORDER",
    games: [...pick(3, 17), ...boardGames],
  },
];

export const powerLabel: Record<string, string> = {
  "WRECKING BALL": "RELEASE FORCE",
  SAWFALL: "REVERSAL KICK",
  HAMMER: "DIVE POWER",
  KNIFE: "DIVE POWER",
  "RICOCHET RAIL": "FLIP FORCE",
  "GLASS DROP": "DROP FORCE",
  "COMET BRAKE": "LAUNCH FORCE",
  "RAM RAIL": "DASH FORCE",
  MAGNET: "EJECTION FORCE",
  GRAVITY: "ATTRACTION",
  AVALANCHE: "JUMP IMPULSE",
  INFLATE: "INFLATE RATE",
  "ORBIT GARDEN": "CAPTURE RANGE",
  "TIDE GATE": "FLOW RANGE",
  BLOOM: "PULSE RANGE",
  "POLAR DRIFT": "FIELD RANGE",
  CHAIN: "LINK REACH",
  YOYO: "THROW FORCE",
  SPRING: "COMPRESSION",
  PENDULUM: "REEL SPEED",
  LOOM: "RING TOLERANCE",
  SLACKLINE: "BALANCE FORCE",
  "GYRO SAIL": "SAIL REACH",
  COUNTERWEIGHT: "TARGET WINDOW",
  SPIN: "DASH FORCE",
  DRILL: "CUTTING RATE",
  SLIPSTREAM: "GATE WIDTH",
  "BEACON WALK": "LAMP RADIUS",
  "REWIND DASH": "GATE WIDTH",
  TOLLGATE: "OPEN TIME",
  "ICE COURIER": "DROP TOLERANCE",
  "ONE BRAKE": "GATE WIDTH",
  VOLTAGE: "SPARK SPEED",
  DOMINO: "CHAIN SPEED",
  FUSE: "BURN SPEED",
  ECHO: "WAVE STRENGTH",
  RELAY: "LINK RANGE",
  OVERTONE: "WAVE REACH",
  "SEED SPARK": "WAVE REACH",
  CAPACITOR: "CHARGE FORCE",
  MULTIPLY: "SPLIT KICK",
  PAINT: "SPLASH SIZE",
  STACK: "ALIGNMENT",
  "PAIR PULSE": "REVEAL TIME",
  PATCHWORK: "TOGGLE RATE",
  SWITCHYARD: "DROP SPACING",
  "SPLIT CURRENT": "RING TOLERANCE",
  "SAND SIFTER": "CATCH WIDTH",
};
