import { entries as insetti } from "./insetti.js";
import { entries as micro } from "./micro.js";
import { entries as funghi } from "./funghi.js";

// These experiments now belong to Natura's main catalog. Retired experiments
// remain in their source modules but have no public entry or room route.
export const collectionEntries = [
  insetti.find(({id}) => id === 118),
  micro.find(({id}) => id === 134),
  funghi.find(({id}) => id === 144),
];

export const retiredCollections = ["mammiferi", "insetti", "rettili", "micro", "funghi"];
export const collectionAnimals = Object.fromEntries(collectionEntries.map(({id, animal}) => [id, animal]));
