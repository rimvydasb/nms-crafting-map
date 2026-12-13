import gameData from "virtual:game-data";
import { RecipeGraph } from "../domain/RecipeGraph";

/** Builds the graph from data/, which Vite bundles and validates at build time (scripts/vite-plugin-game-data.ts). */
export function createRecipeGraph(): RecipeGraph {
  return RecipeGraph.fromData(gameData);
}
