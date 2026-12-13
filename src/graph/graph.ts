import { D3Renderer } from "./D3Renderer";
import { Config } from "../model/config";
import { SearchAction } from "../model/search";
import { MenuProps } from "../UI/menu/menuProps";
import { RecipeGraph } from "../domain/RecipeGraph";
import { SelectionQuery, selectSubgraph } from "../domain/selection";
import { createRecipeGraph } from "../data/loadGameData";
import { ViewModelBuilder } from "./viewModel";

const INITIAL_QUERY: SelectionQuery = { search: "", mode: "recipe" };

/** Connects the data (RecipeGraph), the search state and the D3 map. */
export class Graph {
  private readonly renderer: D3Renderer;
  private readonly recipeGraph: RecipeGraph;
  private readonly viewModel: ViewModelBuilder;
  private query: SelectionQuery = INITIAL_QUERY;

  constructor(
    private readonly domRefresh: () => void,
    config: Config,
  ) {
    this.renderer = new D3Renderer(config);
    document.body.append(this.renderer.htmlEl);

    this.renderer.config$((action, ...args) => this.triggerAction(action, ...args));

    this.recipeGraph = createRecipeGraph();
    this.viewModel = new ViewModelBuilder(this.recipeGraph);
    // Only the map here: the menu is rendered by the caller once this object exists.
    this.renderMap();
  }

  get menuProps(): MenuProps {
    return {
      onSearch: (name) => this.triggerAction("SEARCH", name),
      onDirection: () => this.triggerAction("TOGGLE_DIRECTION"),
      onReset: () => this.triggerAction("RESET_SEARCH"),
      search: this.query.search,
      mode: this.query.mode,
    };
  }

  private triggerAction(action: SearchAction, ...args: unknown[]) {
    switch (action) {
      case "SEARCH":
        this.query = { ...this.query, search: String(args[0] ?? "") };
        break;
      case "TOGGLE_DIRECTION":
        this.query = { ...this.query, mode: this.query.mode === "recipe" ? "usage" : "recipe" };
        break;
      case "RESET_SEARCH":
        this.query = INITIAL_QUERY;
        break;
    }
    this.render();
  }

  private renderMap() {
    this.renderer.refresh(this.viewModel.build(selectSubgraph(this.recipeGraph, this.query)));
  }

  private render() {
    this.renderMap();
    this.domRefresh();
  }
}
