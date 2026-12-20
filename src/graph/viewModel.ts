import { SimulationNodeDatum } from "d3-force";
import { RecipeGraph } from "../domain/RecipeGraph";
import { Selection } from "../domain/selection";
import { Item, ItemId, ResolvedRecipe } from "../domain/types";

/**
 * Presentation-only objects. D3 writes positions (x, y, vx, vy, fx, fy) onto these,
 * never onto the domain items.
 */
export type ViewNode = SimulationNodeDatum & {
  readonly item: Item;
  focused: boolean;
};

/**
 * One arrow from an ingredient to a product. Always one direction: if A is used to make B and
 * B is used to make A, there are two links (A→B and B→A), drawn as two separate curves.
 */
export type ViewLink = {
  /** "<from item id>-><to item id>" */
  readonly key: string;
  readonly source: ViewNode;
  readonly target: ViewNode;
  /** The recipes in which source is an input and target is the output. */
  readonly recipes: readonly ResolvedRecipe[];
  index?: number;
};

export type ViewData = {
  readonly nodes: ViewNode[];
  readonly links: ViewLink[];
};

export function linkKey(from: ItemId, to: ItemId): string {
  return `${from}->${to}`;
}

/**
 * Turns a selection of the domain graph into nodes and links for D3.
 * Keeps one ViewNode per item between builds, so items stay where they are when the search changes.
 */
export class ViewModelBuilder {
  private readonly nodeCache = new Map<ItemId, ViewNode>();

  constructor(private readonly graph: RecipeGraph) {}

  build(selection: Selection): ViewData {
    const nodes = selection.itemIds.map((id) => {
      const node = this.node(id);
      node.focused = selection.matchedItemIds.has(id);
      return node;
    });

    const shown = new Set(selection.itemIds);
    const links = new Map<string, { source: ViewNode; target: ViewNode; recipes: ResolvedRecipe[] }>();
    selection.recipes.forEach((recipe) => {
      const resolved = this.graph.resolve(recipe);
      const target = this.node(recipe.output.item);
      new Set(recipe.inputs.map((i) => i.item)).forEach((input) => {
        // An item that is both input and output of a recipe (e.g. a catalyst) gets no self-arrow.
        if (input === recipe.output.item) {
          return;
        }
        // With no search, an input of a hidden type has no node, so no arrow.
        if (!shown.has(input)) {
          return;
        }
        const key = linkKey(input, recipe.output.item);
        const link = links.get(key);
        if (link) {
          link.recipes.push(resolved);
        } else {
          links.set(key, { source: this.node(input), target, recipes: [resolved] });
        }
      });
    });

    return {
      nodes,
      links: [...links.entries()].map(([key, l]) => ({ key, ...l })),
    };
  }

  /** Every node made so far, shown on the map or not. */
  get allNodes(): Iterable<ViewNode> {
    return this.nodeCache.values();
  }

  /** The node of an item, the same object in every build. */
  node(id: ItemId): ViewNode {
    let node = this.nodeCache.get(id);
    if (!node) {
      node = { item: this.graph.requireItem(id), focused: false };
      this.nodeCache.set(id, node);
    }
    return node;
  }
}
