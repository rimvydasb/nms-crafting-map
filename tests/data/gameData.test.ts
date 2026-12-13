import { describe, expect, it } from "vitest";
import { RecipeGraph } from "../../src/domain/RecipeGraph";
import { formatIssues, validateGameData } from "../../src/domain/validate";
import { findMissingImages, readSourceData } from "../../scripts/lib/sourceData";

/** Checks the real data in data/, so a bad edit fails the tests before it reaches the site. */
describe("data/", () => {
  const data = readSourceData();

  it("is valid", () => {
    const issues = validateGameData(data);
    expect(issues, formatIssues(issues)).toEqual([]);
  });

  it("has an icon for every item", () => {
    expect(findMissingImages(data).map((i) => i.image)).toEqual([]);
  });

  it("builds a graph in which every recipe can be resolved", () => {
    const graph = RecipeGraph.fromData(data);
    expect(graph.items.length).toBeGreaterThan(0);
    graph.recipes.forEach((r) => expect(() => graph.resolve(r)).not.toThrow());
  });

  it("says where to find every item that no recipe makes", () => {
    const graph = RecipeGraph.fromData(data);
    const missing = graph.items.filter((i) => !graph.recipesProducing(i.id).length && !graph.acquisition(i.id));
    expect(missing.map((i) => i.id)).toEqual([]);
  });
});
