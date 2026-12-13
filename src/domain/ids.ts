import { ItemId, RecipeSource } from "./types.ts";

export const ITEM_ID_PATTERN = /^[a-z0-9]+(_[a-z0-9]+)*$/;

/** Makes an item id from a display name: "Di-hydrogen Jelly" -> "di_hydrogen_jelly". */
export function itemIdFromName(name: string): ItemId {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Makes a recipe id from the recipe's content, so it stays the same when files are reordered.
 * The order of the inputs does not matter: "refining:copper*1+gold*2=>chromatic_metal*1".
 */
export function recipeId(recipe: RecipeSource): string {
  const inputs = [...recipe.inputs]
    .sort((a, b) => (a.item < b.item ? -1 : a.item > b.item ? 1 : a.quantity - b.quantity))
    .map((i) => `${i.item}*${i.quantity}`)
    .join("+");
  return `${recipe.type}:${inputs}=>${recipe.output.item}*${recipe.output.quantity}`;
}
