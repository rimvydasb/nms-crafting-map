import { ItemId } from "./types.ts";

/**
 * Where and how an item can be acquired in the game, other than by crafting or refining
 * (those come from the recipes). Hand-curated in data/acquisition.json.
 */

/** Star system kinds. Star colours are the classes the game names; "dissonant" is a Sentinel-corrupted system. */
export const SYSTEMS = {
  yellow: "Yellow star",
  red: "Red star",
  green: "Green star",
  blue: "Blue star",
  purple: "Purple star",
  dissonant: "Dissonant system",
} as const;

/** Planet types (biomes and special worlds). */
export const WORLDS = {
  lush: "Lush",
  toxic: "Toxic",
  radioactive: "Radioactive",
  scorched: "Scorched",
  frozen: "Frozen",
  desert: "Desert",
  barren: "Barren",
  dead: "Dead",
  exotic: "Exotic",
  volcanic: "Volcanic",
  swamp: "Swamp",
  ocean: "Ocean",
  "gas-giant": "Gas giant",
  stormy: "Extreme weather",
  ruined: "Ruined world",
  "titan-worm": "Titan worm world",
  any: "Any planet",
} as const;

/** Where on (or off) the planet. */
export const LOCATIONS = {
  surface: "Surface",
  caves: "Caves",
  underground: "Underground",
  underwater: "Underwater",
  atmosphere: "Atmosphere",
  asteroids: "Asteroid fields",
  space: "Space",
  "derelict-freighter": "Derelict freighter",
  "space-hulk": "Space hulk wreck",
  "space-station": "Space station",
  "abandoned-building": "Abandoned buildings",
  farm: "Base farm",
} as const;

/** How the item is collected. Label for the chip and a longer explanation for its tooltip. */
export const METHODS = {
  mined: ["Mined", "Mining Laser on deposits, rocks or plants"],
  picked: ["Picked", "Collected by hand (interact)"],
  farmed: ["Farmed", "Grown from seeds in a base or Hydroponics Tray"],
  dug: ["Dug", "Terrain Manipulator, digging into the ground"],
  "ship-mined": ["Ship-mined", "Starship weapons on asteroids"],
  extracted: ["Extracted", "Base extractor or Atmosphere Harvester"],
  creature: ["From creatures", "Feeding, harvesting or scanning creatures"],
  looted: ["Looted", "Dropped by enemies when destroyed"],
  salvaged: ["Salvaged", "Found in wrecks, containers or buried technology"],
  bought: ["Bought", "Trade terminals and traders"],
  rewarded: ["Reward", "Missions, expeditions or exchanges"],
} as const satisfies Record<string, readonly [string, string]>;

export type SystemKind = keyof typeof SYSTEMS;
export type WorldKind = keyof typeof WORLDS;
export type LocationKind = keyof typeof LOCATIONS;
export type AcquisitionMethod = keyof typeof METHODS;

export type Acquisition = {
  /** How it is collected. Crafting and refining are not listed here: they come from the recipes. */
  readonly methods?: readonly AcquisitionMethod[];
  /** Star systems it is found in. Absent: any system. */
  readonly systems?: readonly SystemKind[];
  /** Planet types it is found on. Absent: not planet-bound or not specific. */
  readonly worlds?: readonly WorldKind[];
  readonly locations?: readonly LocationKind[];
  /** Free-text hint where to look. */
  readonly note?: string;
  /** True when the game text does not confirm the entry; it comes from community knowledge. */
  readonly unverified?: boolean;
};

export type AcquisitionData = Readonly<Record<ItemId, Acquisition>>;

type Issue = { readonly path: string; readonly message: string };

/** Checks the acquisition data against the vocabularies above and the known item ids. */
export function validateAcquisition(data: AcquisitionData, itemIds: ReadonlySet<ItemId>): Issue[] {
  const issues: Issue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return [{ path: "acquisition", message: "must be an object keyed by item id" }];
  }
  const checkList = (path: string, list: unknown, vocab: object, required: boolean) => {
    if (list === undefined && !required) {
      return;
    }
    if (!Array.isArray(list) || list.length === 0) {
      add(path, "must be a non-empty list");
      return;
    }
    list.forEach((v, i) => {
      if (typeof v !== "string" || !Object.hasOwn(vocab, v)) {
        add(`${path}[${i}]`, `unknown value ${JSON.stringify(v)} (allowed: ${Object.keys(vocab).join(", ")})`);
      }
    });
    if (new Set(list).size !== list.length) {
      add(path, "has duplicates");
    }
  };
  Object.entries(data).forEach(([id, acq]) => {
    const path = `acquisition.${id}`;
    if (id === "$comment") {
      return;
    }
    if (!itemIds.has(id)) {
      add(path, `unknown item "${id}"`);
    }
    if (acq.methods === undefined && acq.note === undefined) {
      add(path, "needs methods or a note");
    }
    checkList(`${path}.methods`, acq.methods, METHODS, false);
    checkList(`${path}.systems`, acq.systems, SYSTEMS, false);
    checkList(`${path}.worlds`, acq.worlds, WORLDS, false);
    checkList(`${path}.locations`, acq.locations, LOCATIONS, false);
    if (acq.note !== undefined && (typeof acq.note !== "string" || !acq.note.trim())) {
      add(`${path}.note`, "note must be a non-empty string");
    }
    if (acq.unverified !== undefined && typeof acq.unverified !== "boolean") {
      add(`${path}.unverified`, "must be true or false");
    }
  });
  return issues;
}
