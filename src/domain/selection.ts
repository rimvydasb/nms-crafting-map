import { RecipeGraph } from "./RecipeGraph";
import { ITEM_TYPE_IDS, ItemId, ItemType, Recipe } from "./types";

/** recipe: how the searched items are made. usage: what the searched items are used for. */
export type SelectionMode = "recipe" | "usage";

export type SelectionQuery = {
  readonly search: string;
  readonly mode: SelectionMode;
  /**
   * Item types to show. With no search, only items of these types are on the map. With a search, only items of these
   * types match, but their recipes or usages are shown in full, with items of every type.
   */
  readonly types: ReadonlySet<ItemType>;
};

export const ALL_ITEM_TYPES: ReadonlySet<ItemType> = new Set(ITEM_TYPE_IDS);

export type Selection = {
  /** Items whose name matches the search. Empty when there is no search. */
  readonly matchedItemIds: ReadonlySet<ItemId>;
  /** Items to show: the matched items and every item in the selected recipes. */
  readonly itemIds: readonly ItemId[];
  /** With no search, inputs of hidden types are not in itemIds: they get no arrow. */
  readonly recipes: readonly Recipe[];
};

/**
 * Picks the part of the graph to show. With no search: every item of the shown types, and the arrows between them.
 * With a search: the items of the shown types whose name matches, and all their recipes (or usages) with every item
 * in them, of any type, so that a match never looks unused.
 */
export function selectSubgraph(graph: RecipeGraph, { search, mode, types }: SelectionQuery): Selection {
  const shown = (id: ItemId) => types.has(graph.requireItem(id).type);
  if (!search.trim()) {
    return {
      matchedItemIds: new Set(),
      itemIds: graph.items.filter((i) => types.has(i.type)).map((i) => i.id),
      recipes: graph.recipes.filter((r) => shown(r.output.item)),
    };
  }

  const matched = graph
    .findItemsByName(search)
    .filter((i) => types.has(i.type))
    .map((i) => i.id);
  const recipes = new Set<Recipe>();
  matched.forEach((id) => {
    const found = mode === "recipe" ? graph.recipesProducing(id) : graph.recipesUsing(id);
    found.forEach((r) => recipes.add(r));
  });

  const itemIds = new Set<ItemId>(matched);
  recipes.forEach((r) => {
    r.inputs.forEach((i) => itemIds.add(i.item));
    itemIds.add(r.output.item);
  });

  return {
    matchedItemIds: new Set(matched),
    itemIds: [...itemIds],
    recipes: [...recipes],
  };
}

/**
 * Mode to show when an item is picked on the map: recipes when nothing uses the item,
 * usages when nothing makes it, otherwise the mode that was already selected.
 */
export function preferredMode(graph: RecipeGraph, id: ItemId, current: SelectionMode): SelectionMode {
  if (!graph.recipesUsing(id).length) {
    return "recipe";
  }
  if (!graph.recipesProducing(id).length) {
    return "usage";
  }
  return current;
}
