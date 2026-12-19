// Converts game data extracted from the No Man's Sky game files (the JSON databases of the NMSE project)
// into the map's own format. Pure: no network, no file system, so it can be tested.
import { itemIdFromName, recipeId } from "../../src/domain/ids";
import { Ingredient, Item, ItemId, RecipeSource } from "../../src/domain/types";

/** An item as it is in the source JSON files. Only the fields that are used. */
export type SourceItem = {
  readonly Id: string;
  readonly Name?: string | null;
  readonly Icon?: string | null;
  readonly Category?: string | null;
  readonly Group?: string | null;
  readonly BaseValueUnits?: number | null;
  readonly CurrencyType?: string | null;
  readonly DefaultCraftAmount?: number | null;
  readonly CraftAmountMultiplier?: number | null;
  readonly RequiredItems?: readonly { readonly Id: string; readonly Quantity: number }[] | null;
};

/** A recipe as it is in the source Recipes.json. Refiner recipes have Category "Refining". */
export type SourceRecipe = {
  readonly Id: string;
  readonly Category: string;
  readonly Cooking?: boolean;
  readonly Result: { readonly Id: string; readonly Amount: number };
  readonly Ingredients: readonly { readonly Id: string; readonly Amount: number }[];
};

export type Scope = {
  /** Source files (without .json) whose items are put on the map, with their crafting recipes. */
  readonly includeFiles: readonly string[];
  /** More game item ids to put on the map, with their crafting recipes. */
  readonly includeIds: readonly string[];
  /** Game item ids to keep off the map. Recipes that use them are dropped too. */
  readonly excludeIds: readonly string[];
  /**
   * Also put on the map every game item that some crafting recipe needs but that the rules above left off the map
   * (e.g. Convergence Cube, which only the Advanced Translator needs), with every crafting recipe that uses it.
   */
  readonly ingredientUses?: boolean;
  /** Names to use instead of the game's name, by game item id: for broken names and for two items with one name. */
  readonly names?: Readonly<Record<string, { readonly name: string; readonly wikiPage?: string }>>;
};

export type PreviousItem = Pick<Item, "id" | "image" | "wikiPath">;

export type Conversion = {
  readonly items: Item[];
  readonly recipes: RecipeSource[];
  /** Items whose icon must be fetched: their game icon file and the asset file name to save it as. */
  readonly icons: { readonly item: ItemId; readonly icon: string; readonly image: string }[];
  /** Things a person (or agent) should look at. The data is still written. */
  readonly warnings: string[];
};

/**
 * Picks the items and recipes in scope:
 * - every refiner recipe of the game (not cooking), with all its items;
 * - the items of `includeFiles` and `includeIds`;
 * - the crafting recipe of each item on the map, and the items it needs, repeated until nothing new is added;
 * - with `ingredientUses`: each item that a crafting recipe needs but that is not on the map yet, with the recipes
 *   that use it. Their other inputs are then on the map already, or are such items too, so this runs once.
 * Items that end up in no recipe are left out.
 */
export function convertGameData(
  sourceItems: ReadonlyMap<string, { readonly file: string; readonly item: SourceItem }>,
  sourceRecipes: readonly SourceRecipe[],
  scope: Scope,
  previousItems: readonly PreviousItem[],
  imageExists: (image: string) => boolean,
): Conversion {
  const warnings: string[] = [];
  const excluded = new Set(scope.excludeIds);
  const known = (id: string) => {
    if (!sourceItems.has(id)) {
      warnings.push(`unknown game item id ${id}, skipped`);
      return false;
    }
    return !excluded.has(id);
  };

  const inScope = new Set<string>();
  for (const [id, { file }] of sourceItems) {
    if (scope.includeFiles.includes(file) && !excluded.has(id)) {
      inScope.add(id);
    }
  }
  scope.includeIds.filter(known).forEach((id) => inScope.add(id));

  type GameRecipe = { type: "crafting" | "refining"; inputs: Map<string, number>; output: [string, number] };
  const gameRecipes: GameRecipe[] = [];

  for (const r of sourceRecipes) {
    if (r.Category !== "Refining" || r.Cooking) {
      continue;
    }
    const ids = [r.Result.Id, ...r.Ingredients.map((i) => i.Id)];
    if (!ids.every(known)) {
      continue;
    }
    ids.forEach((id) => inScope.add(id));
    gameRecipes.push({
      type: "refining",
      inputs: sumIngredients(r.Ingredients.map((i) => [i.Id, i.Amount])),
      output: [r.Result.Id, r.Result.Amount],
    });
  }

  // Crafting: an item's RequiredItems are for DefaultCraftAmount crafts; each craft makes CraftAmountMultiplier items.
  // e.g. Projectile Ammunition: 2 Ferrite Dust x 25 crafts = 50 Ferrite Dust -> 25 x 50 = 1250 ammunition.
  const crafted = new Set<string>();
  const addCraftingRecipes = (queue: string[]) => {
    while (queue.length) {
      const id = queue.shift() as string;
      const item = sourceItems.get(id)?.item;
      if (!item?.RequiredItems?.length || crafted.has(id)) {
        continue;
      }
      crafted.add(id);
      if (!item.RequiredItems.every((i) => known(i.Id))) {
        continue;
      }
      const crafts = positive(item.DefaultCraftAmount);
      gameRecipes.push({
        type: "crafting",
        inputs: sumIngredients(item.RequiredItems.map((i) => [i.Id, i.Quantity * crafts])),
        output: [id, crafts * positive(item.CraftAmountMultiplier)],
      });
      for (const input of item.RequiredItems) {
        if (!inScope.has(input.Id)) {
          inScope.add(input.Id);
          queue.push(input.Id);
        }
      }
    }
  };
  addCraftingRecipes([...inScope]);

  if (scope.ingredientUses) {
    // On the map so far: the items of the recipes found above. Items in scope but in no recipe are not on it.
    const onMap = new Set(gameRecipes.flatMap((r) => [r.output[0], ...r.inputs.keys()]));
    const missing = new Set<string>();
    for (const { item } of sourceItems.values()) {
      (item.RequiredItems ?? []).forEach((i) => onMap.has(i.Id) || missing.add(i.Id));
    }
    const users = [...sourceItems.values()]
      .map(({ item }) => item)
      .filter(
        (item) => !excluded.has(item.Id) && item.RequiredItems?.some((i) => missing.has(i.Id) && !excluded.has(i.Id)),
      )
      .map((item) => item.Id);
    users.forEach((id) => inScope.add(id));
    addCraftingRecipes(users);
  }

  // Items
  const previous = new Map(previousItems.map((p) => [p.id, p]));
  const idOf = new Map<string, ItemId>();
  const byMapId = new Map<ItemId, string>();
  const items: Item[] = [];
  const icons: Conversion["icons"] = [];
  for (const gameId of [...inScope].sort()) {
    const item = sourceItems.get(gameId)?.item as SourceItem;
    const rename = scope.names?.[gameId];
    const name = rename?.name ?? item.Name?.trim();
    if (!name) {
      warnings.push(`game item ${gameId} has no name, skipped`);
      continue;
    }
    const id = itemIdFromName(name);
    const clash = byMapId.get(id);
    if (clash) {
      warnings.push(`game items ${clash} and ${gameId} are both called "${name}", ${gameId} skipped`);
      continue;
    }
    byMapId.set(id, gameId);
    idOf.set(gameId, id);

    const old = previous.get(id);
    let image = old && imageExists(old.image) ? old.image : `${id}.png`;
    if (!imageExists(image)) {
      if (item.Icon) {
        icons.push({ item: id, icon: item.Icon, image });
      } else {
        warnings.push(`${id} has no icon in the game data`);
        image = old?.image ?? image;
      }
    }
    items.push({
      id,
      name,
      category: item.Category ?? "",
      type: item.Group ?? "",
      value: item.CurrencyType === "Credits" && typeof item.BaseValueUnits === "number" ? item.BaseValueUnits : null,
      image,
      wikiPath:
        old && !rename ? old.wikiPath : `/wiki/${encodeURIComponent((rename?.wikiPage ?? name).replace(/ /g, "_"))}`,
    });
  }

  // Recipes, with map ids. Drop recipes whose items were skipped, and exact duplicates.
  const recipes = new Map<string, RecipeSource>();
  for (const r of gameRecipes) {
    const ids = [r.output[0], ...r.inputs.keys()];
    if (!ids.every((id) => idOf.has(id))) {
      continue;
    }
    const recipe: RecipeSource = {
      type: r.type,
      inputs: [...r.inputs].map(([id, quantity]): Ingredient => ({ item: idOf.get(id) as ItemId, quantity })),
      output: { item: idOf.get(r.output[0]) as ItemId, quantity: r.output[1] },
    };
    recipes.set(recipeId(recipe), recipe);
  }

  // An item in no recipe would be a lone node on the map: leave it out.
  const used = new Set([...recipes.values()].flatMap((r) => [r.output.item, ...r.inputs.map((i) => i.item)]));
  const unused = items.filter((i) => !used.has(i.id));
  if (unused.length) {
    warnings.push(`left out, in no recipe: ${unused.map((i) => `${i.name} (${byMapId.get(i.id)})`).join(", ")}`);
  }

  return {
    items: items.filter((i) => used.has(i.id)).sort((a, b) => a.id.localeCompare(b.id)),
    icons: icons.filter((i) => used.has(i.item)),
    recipes: [...recipes.values()].sort((a, b) => recipeId(a).localeCompare(recipeId(b))),
    warnings,
  };
}

function positive(n: number | null | undefined): number {
  return typeof n === "number" && n > 0 ? n : 1;
}

function sumIngredients(list: [string, number][]): Map<string, number> {
  const sum = new Map<string, number>();
  list.forEach(([id, n]) => sum.set(id, (sum.get(id) ?? 0) + n));
  return sum;
}
