import type { Entry } from "./catalog";
import { amberPress, mothPost, seamRider } from "./oddities/daily-games";

import { antTrail, dragonfly, dungRoll } from "./oddities/insect-lab";

const rome = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const releases = [
  { date: "2026-12-01", cart: amberPress, mechanic: "TIMED PRESSURE RELEASE" },
  { date: "2026-12-02", cart: mothPost, mechanic: "SHUTTER TIMING" },
  { date: "2026-12-02", cart: antTrail, mechanic: "PHEROMONE TRAIL" },
  { date: "2026-12-02", cart: dragonfly, mechanic: "PREDICTIVE INTERCEPTION" },
  { date: "2026-12-02", cart: dungRoll, mechanic: "MASS AND INERTIA" },
  { date: "2026-12-03", cart: seamRider, mechanic: "THREAD MATCHING" },
] as const;

export function romeDate(now = new Date()) {
  const parts = rome.formatToParts(now);
  const part = (key: string) => parts.find(({ type }) => type === key)!.value;
  return [part("year"), part("month"), part("day")].join("-");
}

export function dailyEdition(now = new Date()) {
  const date = romeDate(now);
  return releases.filter((release) => release.date <= date).at(-1);
}

export function releasedGames(now = new Date()): Entry[] {
  const date = romeDate(now);
  return releases
    .filter((release) => release.date <= date)
    .map(({ cart, mechanic }) => ({ ...cart, cart, mechanic }));
}
