import { D3Renderer, isPinned } from "./D3Renderer";
import { Config } from "../model/config";
import { SearchAction } from "../model/search";
import { MenuProps } from "../UI/menu/menuProps";
import { ItemPanelProps } from "../UI/itemPanel";
import { RecipeGraph } from "../domain/RecipeGraph";
import { ALL_ITEM_TYPES, preferredMode, SelectionQuery, selectSubgraph } from "../domain/selection";
import { ItemType } from "../domain/types";
import { createRecipeGraph } from "../data/loadGameData";
import { ViewModelBuilder, ViewNode } from "./viewModel";
import { decodeUrlState, encodeUrlState, PinPosition } from "../model/urlState";

const INITIAL_QUERY: SelectionQuery = { search: "", mode: "recipe", types: ALL_ITEM_TYPES };

/**
 * Connects the data (RecipeGraph), the search state and the D3 map.
 * The search, mode, shown types and pinned elements are kept in the page URL (see urlState.ts).
 */
export class Graph {
  private readonly renderer: D3Renderer;
  private readonly recipeGraph: RecipeGraph;
  private readonly viewModel: ViewModelBuilder;
  private query: SelectionQuery = INITIAL_QUERY;
  /** The element picked on the map, shown in the item panel. */
  private selected?: ViewNode;

  constructor(
    private readonly domRefresh: () => void,
    private readonly config: Config,
  ) {
    this.renderer = new D3Renderer(config);
    document.body.append(this.renderer.htmlEl);

    this.renderer.on({
      onSelect: (node) => this.select(node),
      onPinned: (node) => {
        this.saveUrl();
        if (node === this.selected) {
          this.domRefresh();
        }
      },
    });

    this.recipeGraph = createRecipeGraph();
    this.viewModel = new ViewModelBuilder(this.recipeGraph);
    this.loadUrl();
    // Only the map here: the menu is rendered by the caller once this object exists.
    this.renderMap();
  }

  get menuProps(): MenuProps {
    return {
      onSearch: (name) => this.triggerAction("SEARCH", name),
      onDirection: () => this.triggerAction("TOGGLE_DIRECTION"),
      onReset: () => this.triggerAction("RESET_SEARCH"),
      onToggleType: (type) => this.triggerAction("TOGGLE_TYPE", type),
      onResetTypes: () => this.triggerAction("RESET_TYPES"),
      search: this.query.search,
      mode: this.query.mode,
      types: this.query.types,
    };
  }

  get itemPanelProps(): ItemPanelProps {
    const node = this.selected;
    if (!node) {
      return {
        item: null,
        acquisition: undefined,
        madeBy: [],
        communityUsage: undefined,
        pinned: false,
        onPin: () => {},
      };
    }
    const id = node.item.id;
    return {
      item: node.item,
      acquisition: this.recipeGraph.acquisition(id),
      madeBy: [...new Set(this.recipeGraph.recipesProducing(id).map((r) => r.type))],
      communityUsage: this.recipeGraph.communityUsage(id),
      pinned: isPinned(node),
      onPin: (pinned) => this.setPinned(node, pinned),
    };
  }

  private triggerAction(action: SearchAction, ...args: unknown[]) {
    switch (action) {
      case "SEARCH":
        this.query = { ...this.query, search: String(args[0] ?? "") };
        this.selected = undefined;
        break;
      case "TOGGLE_DIRECTION":
        this.query = { ...this.query, mode: this.query.mode === "recipe" ? "usage" : "recipe" };
        break;
      case "TOGGLE_TYPE": {
        const types = new Set(this.query.types);
        const type = args[0] as ItemType;
        if (!types.delete(type)) {
          types.add(type);
        }
        this.query = { ...this.query, types };
        if (this.selected && !types.has(this.selected.item.type)) {
          this.selected = undefined;
        }
        break;
      }
      case "RESET_TYPES":
        this.query = { ...this.query, types: ALL_ITEM_TYPES };
        break;
      case "RESET_SEARCH":
        this.query = INITIAL_QUERY;
        this.selected = undefined;
        break;
    }
    this.render();
  }

  /** Restores the query and the pins from the page URL. Pins of unknown items are ignored. */
  private loadUrl() {
    const { query, pins } = decodeUrlState(window.location.search);
    this.query = query;
    pins.forEach((pos, id) => {
      if (this.recipeGraph.item(id)) {
        pinAt(this.viewModel.node(id), pos);
      }
    });
  }

  /** Writes the query and the pins to the page URL, without adding a browser history entry. */
  private saveUrl() {
    const pins = new Map<string, PinPosition>();
    for (const node of this.viewModel.allNodes) {
      if (isPinned(node)) {
        pins.set(node.item.id, { x: node.fx ?? node.x ?? 0, y: node.fy ?? node.y ?? 0 });
      }
    }
    const url = new URL(window.location.href);
    url.search = encodeUrlState({ query: this.query, pins });
    if (url.href !== window.location.href) {
      window.history.replaceState(null, "", url);
    }
  }

  /** Focuses the element and shows its recipes or usages, whichever it has (the current mode if both). */
  private select(node: ViewNode) {
    this.selected = node;
    this.query = {
      ...this.query,
      search: node.item.name,
      mode: preferredMode(this.recipeGraph, node.item.id, this.query.mode),
    };
    this.render();
  }

  private setPinned(node: ViewNode, pinned: boolean) {
    if (pinned) {
      pinAt(node, { x: node.x ?? this.config.width / 2, y: node.y ?? this.config.height / 2 });
    } else {
      node.fx = null;
      node.fy = null;
    }
    this.renderer.updatePins();
    this.saveUrl();
    this.domRefresh();
  }

  private renderMap() {
    this.renderer.refresh(this.viewModel.build(selectSubgraph(this.recipeGraph, this.query)));
  }

  private render() {
    this.renderMap();
    this.saveUrl();
    this.domRefresh();
  }
}

/** Fixes the node at a position; it also starts there, so the simulation does not pull it across the map. */
function pinAt(node: ViewNode, { x, y }: PinPosition) {
  node.fx = node.x = x;
  node.fy = node.y = y;
}
