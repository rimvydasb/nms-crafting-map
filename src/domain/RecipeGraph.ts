import { Acquisition, AcquisitionData } from "./acquisition";
import { recipeId } from "./ids";
import { CommunityUsageData, CommunityUsageEntry } from "./usage";
import { GameDataSource, Item, ItemId, Recipe, ResolvedRecipe } from "./types";
import { formatIssues, validateGameData } from "./validate";

/**
 * Read-only index over items and recipes.
 * An item can be produced by several recipes (OR), and a recipe needs all its inputs (AND).
 * This is the structure that route search works on; it knows nothing about how the map is drawn.
 */
export class RecipeGraph {
  readonly items: readonly Item[];
  readonly recipes: readonly Recipe[];

  private readonly itemsById = new Map<ItemId, Item>();
  private readonly producing = new Map<ItemId, Recipe[]>();
  private readonly using = new Map<ItemId, Recipe[]>();
  private readonly acquisitions: AcquisitionData;
  private readonly usage: CommunityUsageData;

  private constructor(data: GameDataSource) {
    this.items = Object.freeze([...data.items]);
    this.recipes = Object.freeze(data.recipes.map((r) => Object.freeze({ ...r, id: recipeId(r) })));

    this.acquisitions = data.acquisition ?? {};
    this.usage = data.usage ?? {};
    this.items.forEach((item) => this.itemsById.set(item.id, item));
    this.recipes.forEach((recipe) => {
      push(this.producing, recipe.output.item, recipe);
      new Set(recipe.inputs.map((i) => i.item)).forEach((item) => push(this.using, item, recipe));
    });
  }

  /** Builds the graph. Throws when the data is not valid, so broken data never reaches the map. */
  static fromData(data: GameDataSource): RecipeGraph {
    const issues = validateGameData(data);
    if (issues.length) {
      throw new Error(`Invalid game data (${issues.length} problems):\n${formatIssues(issues)}`);
    }
    return new RecipeGraph(data);
  }

  item(id: ItemId): Item | undefined {
    return this.itemsById.get(id);
  }

  requireItem(id: ItemId): Item {
    const item = this.itemsById.get(id);
    if (!item) {
      throw new Error(`Unknown item "${id}"`);
    }
    return item;
  }

  /** Where and how the item can be found or collected, besides crafting and refining. */
  acquisition(id: ItemId): Acquisition | undefined {
    return Object.hasOwn(this.acquisitions, id) ? this.acquisitions[id] : undefined;
  }

  /** What players use the item for, besides the game usages in item.usedFor. */
  communityUsage(id: ItemId): CommunityUsageEntry | undefined {
    return Object.hasOwn(this.usage, id) && !id.startsWith("$") ? this.usage[id] : undefined;
  }

  /** Recipes whose output is the item. */
  recipesProducing(id: ItemId): readonly Recipe[] {
    return this.producing.get(id) ?? [];
  }

  /** Recipes that use the item as an input. */
  recipesUsing(id: ItemId): readonly Recipe[] {
    return this.using.get(id) ?? [];
  }

  /** Items whose name contains the text, ignoring case. */
  findItemsByName(text: string): Item[] {
    const query = text.trim().toLowerCase();
    if (!query) {
      return [];
    }
    return this.items.filter((i) => i.name.toLowerCase().includes(query));
  }

  resolve(recipe: Recipe): ResolvedRecipe {
    return {
      id: recipe.id,
      type: recipe.type,
      inputs: recipe.inputs.map((i) => ({ item: this.requireItem(i.item), quantity: i.quantity })),
      output: { item: this.requireItem(recipe.output.item), quantity: recipe.output.quantity },
    };
  }
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key);
  if (list) {
    list.push(value);
  } else {
    map.set(key, [value]);
  }
}
