import { describe, expect, it } from "vitest";
import { RecipeGraph } from "../../src/domain/RecipeGraph";
import { fixtureData, recipe } from "../fixture";

const ids = (recipes: readonly { id: string }[]) => recipes.map((r) => r.id).sort();

describe("RecipeGraph", () => {
  const graph = RecipeGraph.fromData(fixtureData());

  it("throws on invalid data", () => {
    const data = fixtureData();
    expect(() =>
      RecipeGraph.fromData({ ...data, recipes: [recipe("refining", [["nope", 1]], ["copper", 1])] }),
    ).toThrow(/unknown item "nope"/);
  });

  it("gives every recipe a content-based id", () => {
    expect(graph.recipes.map((r) => r.id)).toContain("refining:copper*2=>chromatic_metal*1");
  });

  it("indexes recipes by output (OR: several ways to make an item)", () => {
    expect(ids(graph.recipesProducing("chromatic_metal"))).toEqual([
      "refining:carbon*1+copper*1=>chromatic_metal*1",
      "refining:copper*2=>chromatic_metal*1",
    ]);
    expect(graph.recipesProducing("copper")).toEqual([]);
  });

  it("indexes recipes by input", () => {
    expect(ids(graph.recipesUsing("carbon"))).toEqual([
      "refining:carbon*1+copper*1=>chromatic_metal*1",
      "refining:carbon*2=>condensed_carbon*1",
    ]);
    expect(graph.recipesUsing("antimatter")).toEqual([]);
  });

  it("finds items by part of the name, ignoring case", () => {
    expect(graph.findItemsByName("CARBON").map((i) => i.id)).toEqual(["carbon", "condensed_carbon"]);
    expect(graph.findItemsByName("  ")).toEqual([]);
  });

  it("resolves a recipe's items", () => {
    const resolved = graph.resolve(graph.recipesProducing("antimatter")[0]);
    expect(resolved.output).toEqual({ item: graph.requireItem("antimatter"), quantity: 1 });
    expect(resolved.inputs.map((i) => [i.item.name, i.quantity])).toEqual([
      ["Chromatic Metal", 25],
      ["Condensed Carbon", 20],
    ]);
  });

  it("cannot be modified", () => {
    expect(Object.isFrozen(graph.items)).toBe(true);
    expect(Object.isFrozen(graph.recipes)).toBe(true);
    expect(Object.isFrozen(graph.recipes[0])).toBe(true);
  });
});
