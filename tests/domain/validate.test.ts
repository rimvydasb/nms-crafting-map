import { describe, expect, it } from "vitest";
import { validateGameData } from "../../src/domain/validate";
import { GameDataSource } from "../../src/domain/types";
import { fixtureData, item, recipe } from "../fixture";

function messages(data: GameDataSource) {
  return validateGameData(data).map((i) => `${i.path}: ${i.message}`);
}

describe("validateGameData", () => {
  it("accepts valid data", () => {
    expect(validateGameData(fixtureData())).toEqual([]);
  });

  it("rejects an unknown item type", () => {
    const data = fixtureData();
    const bad = { ...item("copper", "Copper"), type: "gadget" } as unknown as ReturnType<typeof item>;
    expect(messages({ ...data, items: [bad, ...data.items.slice(1)] })).toEqual([
      'items[0].type: unknown item type "gadget" (use one of resource, product, technology, building, curiosity, trade-good, food)',
    ]);
  });

  it("rejects an unknown item in a recipe", () => {
    const data = fixtureData();
    const result = messages({
      ...data,
      recipes: [...data.recipes, recipe("refining", [["unobtainium", 1]], ["copper", 1])],
    });
    expect(result).toEqual(['recipes[6].inputs[0].item: unknown item "unobtainium"']);
  });

  it("rejects an unknown output item", () => {
    const data = fixtureData();
    expect(messages({ ...data, recipes: [recipe("refining", [["copper", 1]], ["nope", 1])] })).toEqual([
      'recipes[0].output.item: unknown item "nope"',
    ]);
  });

  it("rejects duplicate item ids and names", () => {
    const result = messages({
      items: [item("copper", "Copper"), item("copper", "Copper 2"), item("copper_b", "copper")],
      recipes: [],
    });
    expect(result).toContain('items[1].id: duplicate item id "copper"');
    expect(result).toContain('items[2].name: item name "copper" is also used by "copper"');
  });

  it("rejects ids that are not lower_snake_case", () => {
    expect(messages({ items: [item("Copper Ore", "Copper Ore")], recipes: [] })).toEqual([
      'items[0].id: invalid item id "Copper Ore" (use lower_snake_case)',
    ]);
  });

  it("rejects bad values", () => {
    const bad = { ...item("copper", "Copper"), value: "??" as unknown as number };
    expect(messages({ items: [bad], recipes: [] })).toEqual([
      'items[0].value: value must be a number >= 0 or null, got "??"',
    ]);
  });

  it("rejects bad quantities", () => {
    const data = fixtureData();
    const result = messages({
      ...data,
      recipes: [recipe("refining", [["copper", 0]], ["chromatic_metal", 1.5])],
    });
    expect(result).toEqual([
      "recipes[0].inputs[0].quantity: quantity must be a positive integer, got 0",
      "recipes[0].output.quantity: quantity must be a positive integer, got 1.5",
    ]);
  });

  it("rejects recipes without inputs, with the same input twice, or with an unknown type", () => {
    const data = fixtureData();
    const result = messages({
      ...data,
      recipes: [
        recipe("refining", [], ["copper", 1]),
        recipe(
          "refining",
          [
            ["carbon", 1],
            ["carbon", 1],
          ],
          ["copper", 1],
        ),
        { ...recipe("refining", [["carbon", 1]], ["copper", 1]), type: "smelting" as "refining" },
      ],
    });
    expect(result).toEqual([
      "recipes[0].inputs: recipe has no inputs",
      'recipes[1].inputs[1].item: item "carbon" is listed twice in one recipe',
      'recipes[2].type: unknown recipe type "smelting"',
    ]);
  });

  it("rejects duplicate recipes, even with the inputs in another order", () => {
    const data = fixtureData();
    const result = messages({
      ...data,
      recipes: [
        ...data.recipes,
        recipe(
          "refining",
          [
            ["carbon", 1],
            ["copper", 1],
          ],
          ["chromatic_metal", 1],
        ),
      ],
    });
    expect(result).toEqual(["recipes[6]: duplicate of recipes[1] (refining:carbon*1+copper*1=>chromatic_metal*1)"]);
  });

  it("accepts a recipe whose output is also an input (catalyst)", () => {
    const data = fixtureData();
    expect(data.recipes.some((r) => r.inputs.some((i) => i.item === r.output.item))).toBe(true);
    expect(validateGameData(data)).toEqual([]);
  });
});
