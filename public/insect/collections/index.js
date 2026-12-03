import { entries as mammiferi } from "./mammiferi.js";
import { entries as insetti } from "./insetti.js";
import { entries as rettili } from "./rettili.js";
import { entries as micro } from "./micro.js";
import { entries as funghi } from "./funghi.js";

export const collections = [
  { key: "mammiferi", label: "Piccoli mammiferi", description: "Peso, presa e slancio tra tane e rami.", entries: mammiferi },
  { key: "insetti", label: "Insetti", description: "Ali, vibrazioni e piccoli lavori di precisione.", entries: insetti },
  { key: "rettili", label: "Rettili", description: "Appoggi, planate e corpi che fanno leva.", entries: rettili },
  { key: "micro", label: "Micromondi", description: "Correnti, membrane e forme immaginarie al microscopio.", entries: micro },
  { key: "funghi", label: "Funghi", description: "Crescita, gocce e forme che cambiano col tempo.", entries: funghi },
];

export const collectionEntries = collections.flatMap(({key, entries}) =>
  entries.map((entry) => ({...entry, collection: key})),
);
export const collectionAnimals = Object.fromEntries(collectionEntries.map(({id, animal}) => [id, animal]));
