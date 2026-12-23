import { describe, expect, it } from "vitest";
import { RecipeGraph } from "../../src/domain/RecipeGraph";
import { ALL_ITEM_TYPES, preferredMode, selectSubgraph } from "../../src/domain/selection";
import { fixtureData } from "../fixture";

const graph = RecipeGraph.fromData(fixtureData());

describe("selectSubgraph", () => {
  it("selects everything when there is no search", () => {
    const s = selectSubgraph(graph, { search: " ", mode: "recipe", types: ALL_ITEM_TYPES });
    expect(s.itemIds).toHaveLength(graph.items.length);
    expect(s.recipes).toHaveLength(graph.recipes.length);
    expect(s.matchedItemIds.size).toBe(0);
  });

  it("recipe mode: recipes that make the item, and their ingredients", () => {
    const s = selectSubgraph(graph, { search: "chromatic", mode: "recipe", types: ALL_ITEM_TYPES });
    expect([...s.matchedItemIds]).toEqual(["chromatic_metal"]);
    expect(s.recipes.map((r) => r.output.item)).toEqual(["chromatic_metal", "chromatic_metal"]);
    expect([...s.itemIds].sort()).toEqual(["carbon", "chromatic_metal", "copper"]);
  });

  it("usage mode: recipes that use the item, and what they make", () => {
    const s = selectSubgraph(graph, { search: "chromatic", mode: "usage", types: ALL_ITEM_TYPES });
    expect(s.recipes.map((r) => r.id)).toEqual(["crafting:chromatic_metal*25+condensed_carbon*20=>antimatter*1"]);
    expect([...s.itemIds].sort()).toEqual(["antimatter", "chromatic_metal", "condensed_carbon"]);
  });

  it("matches several items and does not repeat recipes", () => {
    const s = selectSubgraph(graph, { search: "carbon", mode: "usage", types: ALL_ITEM_TYPES });
    expect([...s.matchedItemIds].sort()).toEqual(["carbon", "condensed_carbon"]);
    expect(new Set(s.recipes).size).toBe(s.recipes.length);
    expect(s.recipes).toHaveLength(4);
  });

  it("hides items of unticked types, and the recipes that make them", () => {
    const s = selectSubgraph(graph, { search: "", mode: "recipe", types: new Set(["resource"]) });
    expect(s.itemIds).not.toContain("antimatter");
    expect(s.itemIds).toHaveLength(graph.items.length - 1);
    expect(s.recipes.map((r) => r.output.item)).not.toContain("antimatter");
  });

  it("does not match items of unticked types", () => {
    const s = selectSubgraph(graph, { search: "antimatter", mode: "recipe", types: new Set(["resource"]) });
    expect(s.itemIds).toEqual([]);
    expect(s.recipes).toEqual([]);
  });

  it("shows all recipes and usages of a match, with items of unticked types", () => {
    const recipe = selectSubgraph(graph, { search: "antimatter", mode: "recipe", types: new Set(["product"]) });
    expect([...recipe.matchedItemIds]).toEqual(["antimatter"]);
    expect([...recipe.itemIds].sort()).toEqual(["antimatter", "chromatic_metal", "condensed_carbon"]);
    expect(recipe.recipes).toHaveLength(1);

    const usage = selectSubgraph(graph, { search: "chromatic", mode: "usage", types: new Set(["resource"]) });
    expect([...usage.itemIds].sort()).toEqual(["antimatter", "chromatic_metal", "condensed_carbon"]);
  });

  it("returns nothing for a search without matches", () => {
    const s = selectSubgraph(graph, { search: "xyz", mode: "recipe", types: ALL_ITEM_TYPES });
    expect(s.itemIds).toEqual([]);
    expect(s.recipes).toEqual([]);
  });
});

describe("preferredMode", () => {
  it("shows recipes for an item that nothing uses", () => {
    expect(preferredMode(graph, "antimatter", "usage")).toBe("recipe");
  });

  it("shows usages for an item that nothing makes", () => {
    expect(preferredMode(graph, "copper", "recipe")).toBe("usage");
  });

  it("keeps the current mode for an item that has both", () => {
    expect(preferredMode(graph, "chromatic_metal", "usage")).toBe("usage");
    expect(preferredMode(graph, "chromatic_metal", "recipe")).toBe("recipe");
  });
});
