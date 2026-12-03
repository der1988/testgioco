import { entries as insetti } from "./insetti.js";
import { entries as micro } from "./micro.js";
import { entries as funghi } from "./funghi.js";

// Keep the source experiments for later iterations, but expose only the
// curated rooms here. Both the arcade and the standalone lab use this list.
const keep = (entries, ids) => ids.map((id) => {
  const entry = entries.find((candidate) => candidate.id === id);
  if (!entry) throw new Error(`Missing curated Nature room ${id}`);
  return entry;
});

export const collections = [
  { key: "insetti", label: "Insetti", description: "Atterraggi in equilibrio fra foglie e acqua.", entries: keep(insetti, [118]) },
  { key: "micro", label: "Micromondi", description: "Vortici, ciglia, membrane e una coda che nuota.", entries: keep(micro, [134, 136, 137, 139]) },
  { key: "funghi", label: "Funghi", description: "Gocce di pioggia e traiettorie minuscole.", entries: keep(funghi, [144]) },
];
export const retiredCollections = ["mammiferi", "rettili"];

export const collectionEntries = collections.flatMap(({key, entries}) =>
  entries.map((entry) => ({...entry, collection: key})),
);
export const collectionAnimals = Object.fromEntries(collectionEntries.map(({id, animal}) => [id, animal]));
