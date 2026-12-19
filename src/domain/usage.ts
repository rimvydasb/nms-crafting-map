import { ItemId } from "./types.ts";

/**
 * What an item is used for. Two sources:
 * - game usages: derived from the game files by `npm run data:update`, stored in each item's `usedFor`
 *   (data/items.json). Each one maps to a table or field of the game data, see scripts/lib/convertGameData.ts.
 * - community usages: hand-curated player knowledge, in data/usage.json. The game files cannot say these.
 * Each entry: the chip label and a longer explanation for its tooltip.
 */

/** Usages that the game data defines. The order here is the display order. */
export const GAME_USAGES = {
  crafting: ["Crafting", "Ingredient of a crafted product"],
  technology: ["Technology", "Needed to build or install a technology or upgrade"],
  building: ["Building", "Cost of a base part, space station part or corvette part"],
  refining: ["Refining", "Input of a Refiner recipe"],
  nanites: ["Nanites", "Refines into Nanite Clusters"],
  planting: ["Planting", "A seed: plant it in a planter, Hydroponic Tray or a matching biome"],
  cooking: ["Cooking", "Ingredient in the Nutrient Processor"],
  "creature-bait": ["Creature bait", "Processed into Creature Pellets, to feed and tame creatures"],
  recharge: ["Recharge", "Fuels or recharges a technology, e.g. Life Support, Hazard Protection or a weapon"],
  ammunition: ["Ammunition", "Ammunition for a Multi-Tool weapon"],
  repair: ["Repair", "Repairs a damaged starship or Multi-Tool slot"],
  consumable: ["Consumable", "Used up directly from the inventory"],
  "egg-modifier": ["Pet eggs", "Changes the traits of a companion egg"],
  selling: ["Good to sell", "The game marks it as an item to sell for units"],
} as const satisfies Record<string, readonly [string, string]>;

/** Usages from player knowledge. Not in the game files. */
export const COMMUNITY_USAGES = {
  "money-route": ["Money route", "Step of a known crafting chain that makes a lot of units"],
  "early-game": ["Early game", "Keep a stack from the start: basic fuel, repair or crafting material"],
  "keep-stocked": ["Keep stocked", "Often needed in many recipes or repairs; worth keeping a supply"],
  "sell-only": ["Sell only", "No real use besides selling it"],
  "do-not-sell": ["Do not sell", "A mission or story step needs it later"],
  expedition: ["Expeditions", "Often needed for Expedition milestones or community events"],
} as const satisfies Record<string, readonly [string, string]>;

export type GameUsage = keyof typeof GAME_USAGES;
export type CommunityUsage = keyof typeof COMMUNITY_USAGES;

export const GAME_USAGE_ORDER = Object.keys(GAME_USAGES) as GameUsage[];

/** Sorts usages into display order and drops duplicates. */
export function sortGameUsages(usages: Iterable<GameUsage>): GameUsage[] {
  const set = new Set(usages);
  return GAME_USAGE_ORDER.filter((u) => set.has(u));
}

export type CommunityUsageEntry = {
  readonly uses: readonly CommunityUsage[];
  /** Free text: why, or how to use it. */
  readonly note?: string;
};

export type CommunityUsageData = Readonly<Record<ItemId, CommunityUsageEntry>>;

type Issue = { readonly path: string; readonly message: string };

function checkList(path: string, list: unknown, vocab: object, add: (path: string, message: string) => void) {
  if (!Array.isArray(list)) {
    add(path, "must be a list");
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
}

/** Checks an item's game usages (`usedFor`). */
export function validateGameUsages(path: string, usedFor: unknown): Issue[] {
  const issues: Issue[] = [];
  checkList(path, usedFor, GAME_USAGES, (p, message) => issues.push({ path: p, message }));
  return issues;
}

/** Checks data/usage.json against the vocabulary and the known item ids. */
export function validateCommunityUsage(data: CommunityUsageData, itemIds: ReadonlySet<ItemId>): Issue[] {
  const issues: Issue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return [{ path: "usage", message: "must be an object keyed by item id" }];
  }
  Object.entries(data).forEach(([id, entry]) => {
    if (id.startsWith("$")) {
      return;
    }
    const path = `usage.${id}`;
    if (!itemIds.has(id)) {
      add(path, `unknown item "${id}"`);
    }
    checkList(`${path}.uses`, entry?.uses, COMMUNITY_USAGES, add);
    if (Array.isArray(entry?.uses) && entry.uses.length === 0) {
      add(`${path}.uses`, "must not be empty");
    }
    if (entry?.note !== undefined && (typeof entry.note !== "string" || !entry.note.trim())) {
      add(`${path}.note`, "note must be a non-empty string");
    }
  });
  return issues;
}
