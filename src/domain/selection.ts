import { RecipeGraph } from "./RecipeGraph";
import { ItemId, Recipe } from "./types";

/** recipe: how the searched items are made. usage: what the searched items are used for. */
export type SelectionMode = "recipe" | "usage";

export type SelectionQuery = {
  readonly search: string;
  readonly mode: SelectionMode;
};

export type Selection = {
  /** Items whose name matches the search. Empty when there is no search. */
  readonly matchedItemIds: ReadonlySet<ItemId>;
  /** Items to show: the matched items and every item in the selected recipes. */
  readonly itemIds: readonly ItemId[];
  readonly recipes: readonly Recipe[];
};

/** Picks the part of the graph to show for a search. With no search, everything is shown. */
export function selectSubgraph(graph: RecipeGraph, { search, mode }: SelectionQuery): Selection {
  if (!search.trim()) {
    return {
      matchedItemIds: new Set(),
      itemIds: graph.items.map((i) => i.id),
      recipes: graph.recipes,
    };
  }

  const matched = graph.findItemsByName(search).map((i) => i.id);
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
