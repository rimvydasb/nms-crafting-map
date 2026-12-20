// Converts game data extracted from the No Man's Sky game files (the JSON databases of the NMSE project)
// into the map's own format. Pure: no network, no file system, so it can be tested.
import { itemIdFromName, recipeId } from "../../src/domain/ids";
import { Ingredient, Item, ItemId, ItemType, RecipeSource } from "../../src/domain/types";
import { GameUsage, sortGameUsages } from "../../src/domain/usage";

/** An item as it is in the source JSON files. Only the fields that are used. */
export type SourceItem = {
  readonly Id: string;
  readonly Name?: string | null;
  readonly Icon?: string | null;
  readonly Category?: string | null;
  /** Product records: Component, Consumable, Tradeable, Curiosity, BuildingPart, CustomisationPart... */
  readonly ProductCategory?: string | null;
  readonly Group?: string | null;
  readonly BaseValueUnits?: number | null;
  readonly CurrencyType?: string | null;
  readonly DefaultCraftAmount?: number | null;
  readonly CraftAmountMultiplier?: number | null;
  readonly RequiredItems?: readonly { readonly Id: string; readonly Quantity: number }[] | null;
  /** Present on technology records only. */
  readonly Teach?: boolean | null;
  /** Technology: the items that recharge or refuel it. */
  readonly ChargeBy?: readonly string[] | null;
  /** Weapon technology: its ammunition item. */
  readonly AmmoId?: string | null;
  readonly Consumable?: boolean | null;
  readonly GoodForSelling?: boolean | null;
  readonly EggModifierIngredient?: boolean | null;
};

/** A recipe as it is in the source Recipes.json. Refiner recipes have Category "Refining". */
export type SourceRecipe = {
  readonly Id: string;
  readonly Category: string;
  readonly Cooking?: boolean;
  /** E.g. "UI_COOK_BAIT" for the Nutrient Processor recipes that make Creature Pellets. */
  readonly RecipeType?: string;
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
  /**
   * Source files read only to find what items are used for (e.g. Station: space station parts). Their items never
   * go on the map.
   */
  readonly usageFiles?: readonly string[];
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

  const usageOnly = new Set(scope.usageFiles ?? []);
  const mapItems = [...sourceItems.values()].filter(({ file }) => !usageOnly.has(file)).map(({ item }) => item);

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
    for (const item of mapItems) {
      (item.RequiredItems ?? []).forEach((i) => onMap.has(i.Id) || missing.add(i.Id));
    }
    const users = mapItems
      .filter(
        (item) => !excluded.has(item.Id) && item.RequiredItems?.some((i) => missing.has(i.Id) && !excluded.has(i.Id)),
      )
      .map((item) => item.Id);
    users.forEach((id) => inScope.add(id));
    addCraftingRecipes(users);
  }

  const usages = gameUsages(sourceItems, sourceRecipes, excluded);

  // Items
  const previous = new Map(previousItems.map((p) => [p.id, p]));
  const idOf = new Map<string, ItemId>();
  const byMapId = new Map<ItemId, string>();
  const items: Item[] = [];
  const icons: Conversion["icons"] = [];
  for (const gameId of [...inScope].sort()) {
    const { file, item } = sourceItems.get(gameId) as { file: string; item: SourceItem };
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
      type: itemTypeOf(file, item),
      itemSpecialKind: item.Category ?? "",
      typeLabel: item.Group ?? "",
      value: item.CurrencyType === "Credits" && typeof item.BaseValueUnits === "number" ? item.BaseValueUnits : null,
      image,
      wikiPath:
        old && !rename ? old.wikiPath : `/wiki/${encodeURIComponent((rename?.wikiPage ?? name).replace(/ /g, "_"))}`,
      usedFor: sortGameUsages(usages.get(gameId) ?? []),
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

/** Files whose items are technologies; technology records in other files have a `Teach` field. */
const TECHNOLOGY_FILES = new Set(["Technology", "Technology Module", "Upgrades", "Constructed Technology", "Exocraft"]);
/** Files whose items are base, space station or corvette parts. */
const BUILDING_FILES = new Set(["Buildings", "Station", "Corvette"]);
/** Product categories of things the player keeps or collects rather than uses up or builds. */
const CURIOSITY_CATEGORIES = new Set(["Curiosity", "SpaceSalvage", "ExhibitBone"]);
/** Groups of seeds and plants: products the player carries and plants, though the game files them as BuildingPart. */
const PLANT_GROUPS = new Set(["Plantable Seed", "Orb Plant"]);
/** Technology categories of objects placed in the world (sunken chests, locks) rather than installed. */
const PLACED_TECHNOLOGY = "Maintenance";

/**
 * The map's item type, from the game's tables:
 * - Food and Trade files: food and trade goods;
 * - Corvette file: technology (engines, stabilisers and other modules fitted to a corvette);
 * - seeds and plants (groups Plantable Seed, Orb Plant): products;
 * - technologies (technology files without a product category, or records with a `Teach` field): technology, except
 *   maintenance objects, which are placed like buildings;
 * - products, by ProductCategory: BuildingPart is building; Curiosity, SpaceSalvage and ExhibitBone are curiosities;
 *   Tradeable is a product in the Products file (crafted goods such as Circuit Board) and a trade good elsewhere;
 *   Component, Consumable, CustomisationPart and the rest are products;
 * - everything else is a substance: resource.
 */
export function itemTypeOf(file: string, item: SourceItem): ItemType {
  if (file === "Food") {
    return "food";
  }
  if (file === "Trade") {
    return "trade-good";
  }
  if (file === "Corvette") {
    return "technology";
  }
  if (item.Group && PLANT_GROUPS.has(item.Group)) {
    return "product";
  }
  const product = item.ProductCategory && item.ProductCategory !== "None" ? item.ProductCategory : null;
  if (file === "Technology Module" || (!product && (TECHNOLOGY_FILES.has(file) || item.Teach != null))) {
    return item.Category === PLACED_TECHNOLOGY ? "building" : "technology";
  }
  if (!product) {
    return "resource";
  }
  if (product === "BuildingPart") {
    return "building";
  }
  if (CURIOSITY_CATEGORIES.has(product)) {
    return "curiosity";
  }
  if (product === "Tradeable") {
    return file === "Products" ? "product" : "trade-good";
  }
  return "product";
}

/** The game's damaged starship and Multi-Tool slots: their RequiredItems are the repair cost. */
const DAMAGED_SLOT = /^(SHIP|WEAP)(SLOT|SENT|EASY)_DMG\d+$/;
const NANITE_CLUSTER = "TECHFRAG";
const PLANTABLE_SEED = "Plantable Seed";

/**
 * What each game item is used for, by game id, from every source file (not only the items on the map):
 * - RequiredItems of another item: repair (damaged slots), technology, building or crafting, by the kind of that item;
 * - Recipes.json: refining (and nanites when the result is Nanite Cluster), cooking, creature bait (Creature Pellets);
 * - ChargeBy and AmmoId of technologies: recharge and ammunition;
 * - the item's group "Plantable Seed": planting;
 * - the item's own flags Consumable, EggModifierIngredient and GoodForSelling.
 * Excluded items do not count as users, except damaged slots.
 */
export function gameUsages(
  sourceItems: ReadonlyMap<string, { readonly file: string; readonly item: SourceItem }>,
  sourceRecipes: readonly SourceRecipe[],
  excluded: ReadonlySet<string> = new Set(),
): Map<string, Set<GameUsage>> {
  const usages = new Map<string, Set<GameUsage>>();
  const add = (id: string, usage: GameUsage) => {
    const set = usages.get(id) ?? new Set<GameUsage>();
    set.add(usage);
    usages.set(id, set);
  };

  for (const { file, item } of sourceItems.values()) {
    const repair = DAMAGED_SLOT.test(item.Id);
    if (excluded.has(item.Id) && !repair) {
      continue;
    }
    const isTech = TECHNOLOGY_FILES.has(file) || item.Teach != null;
    const use: GameUsage = repair
      ? "repair"
      : isTech
        ? "technology"
        : BUILDING_FILES.has(file)
          ? "building"
          : "crafting";
    (item.RequiredItems ?? []).forEach((i) => add(i.Id, use));
    (item.ChargeBy ?? []).forEach((id) => add(id, "recharge"));
    if (item.AmmoId) {
      add(item.AmmoId, "ammunition");
    }
    if (item.Group === PLANTABLE_SEED) {
      add(item.Id, "planting");
    }
    if (item.Consumable) {
      add(item.Id, "consumable");
    }
    if (item.EggModifierIngredient) {
      add(item.Id, "egg-modifier");
    }
    if (item.GoodForSelling) {
      add(item.Id, "selling");
    }
  }

  for (const r of sourceRecipes) {
    if (excluded.has(r.Result.Id)) {
      continue;
    }
    const uses: GameUsage[] =
      r.Category === "Refining" && !r.Cooking
        ? r.Result.Id === NANITE_CLUSTER
          ? ["refining", "nanites"]
          : ["refining"]
        : r.RecipeType === "UI_COOK_BAIT"
          ? ["creature-bait"]
          : ["cooking"];
    r.Ingredients.forEach((i) => uses.forEach((u) => add(i.Id, u)));
  }
  return usages;
}

function positive(n: number | null | undefined): number {
  return typeof n === "number" && n > 0 ? n : 1;
}

function sumIngredients(list: [string, number][]): Map<string, number> {
  const sum = new Map<string, number>();
  list.forEach(([id, n]) => sum.set(id, (sum.get(id) ?? 0) + n));
  return sum;
}
