const rome = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// Slot order is part of the calendar. Add dated editions below to publish new experiments.
const games = [
  "SHEEPDOG",
  "KNIFE",
  "PAPER HARBOR",
  "DOMINO",
  "ECHO",
  "HAMMER",
  "INK DEBT",
  "MELT CLOCK",
];
const rules = [
  { title: "QUICK SHIFT", pace: 1.2, steering: 1, power: 1 },
  { title: "SOFT TOUCH", pace: 1, steering: 1, power: 0.8 },
  { title: "HEAVY HAND", pace: 1, steering: 1, power: 1.25 },
  { title: "SLOW MOTION", pace: 0.8, steering: 1, power: 1 },
] as const;

type Edition = {
  game: string;
  title: string;
  pace: number;
  steering: number;
  power: number;
};
const datedEditions: Record<string, Edition> = {};

export function dailyEdition(now = new Date()) {
  const parts = rome.formatToParts(now);
  const part = (key: string) => parts.find(({ type }) => type === key)!.value;
  const date = [part("year"), part("month"), part("day")].join("-");
  const day = Date.parse(date) / 86400000;
  const modulo = (value: number, size: number) =>
    ((value % size) + size) % size;
  const index = modulo(day, games.length);
  const rule =
    rules[modulo(Math.floor(day / games.length) + index, rules.length)];
  return { date, ...(datedEditions[date] ?? { game: games[index], ...rule }) };
}
