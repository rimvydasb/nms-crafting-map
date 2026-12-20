import type { AcquisitionData } from "./acquisition.ts";
import type { CommunityUsageData, GameUsage } from "./usage.ts";

/**
 * Domain model of the crafting data. Pure data: no D3, no DOM, no simulation state.
 * Everything here is read-only so that the presentation layer can never modify it by accident.
 */

/** Stable identifier of an item, e.g. "chromatic_metal". Never derived from the position in a file. */
export type ItemId = string;

export type RecipeType = "crafting" | "refining";
export const RECIPE_TYPES: readonly RecipeType[] = ["crafting", "refining"];

/**
 * What an item is, in the terms players use. Derived from the game's tables (substance, product, technology) and the
 * product's ProductCategory, see itemTypeOf() in scripts/lib/convertGameData.ts.
 */
export const ITEM_TYPES = {
  resource: "Resources",
  product: "Products",
  technology: "Technology",
  building: "Building",
  curiosity: "Curiosities",
  "trade-good": "Trade goods",
  food: "Food (Cooking)",
} as const;

export type ItemType = keyof typeof ITEM_TYPES;
export const ITEM_TYPE_IDS = Object.keys(ITEM_TYPES) as ItemType[];

export function isItemType(value: unknown): value is ItemType {
  return typeof value === "string" && Object.hasOwn(ITEM_TYPES, value);
}

export type Item = {
  readonly id: ItemId;
  readonly name: string;
  /** What the item is: resource, product, technology... */
  readonly type: ItemType;
  /** The game's Category: a substance class (Earth, Stellar...) or where a technology installs (Weapon, AllShipsExceptAlien...). "" for products. */
  readonly itemSpecialKind: string;
  /** The game's descriptive label (its Group), e.g. "Orbital Platform Evaluation Device". */
  readonly typeLabel: string;
  /** Unit value in units ($). null when unknown. */
  readonly value: number | null;
  /** Icon file name, relative to the site's assets/ folder. */
  readonly image: string;
  /** Path on the No Man's Sky wiki, e.g. "/wiki/Chromatic_Metal". null when unknown. */
  readonly wikiPath: string | null;
  /** What the game uses the item for, derived from the game files (see src/domain/usage.ts). */
  readonly usedFor: readonly GameUsage[];
};

export type Ingredient = {
  readonly item: ItemId;
  readonly quantity: number;
};

/** A recipe as it is stored in the data files. The id is derived from the content, see recipeId(). */
export type RecipeSource = {
  readonly type: RecipeType;
  readonly inputs: readonly Ingredient[];
  readonly output: Ingredient;
};

export type Recipe = RecipeSource & {
  readonly id: string;
};

/** The data set as stored in the data files. */
export type GameDataSource = {
  readonly items: readonly Item[];
  readonly recipes: readonly RecipeSource[];
  /** Where items can be found or collected, keyed by item id (data/acquisition.json). */
  readonly acquisition?: AcquisitionData;
  /** Community knowledge of what items are good for, keyed by item id (data/usage.json). */
  readonly usage?: CommunityUsageData;
};

/** A recipe with its item ids resolved to items, for display. */
export type ResolvedIngredient = {
  readonly item: Item;
  readonly quantity: number;
};

export type ResolvedRecipe = {
  readonly id: string;
  readonly type: RecipeType;
  readonly inputs: readonly ResolvedIngredient[];
  readonly output: ResolvedIngredient;
};
