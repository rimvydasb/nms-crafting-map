import { describe, expect, it } from "vitest";
import { ITEM_ID_PATTERN, itemIdFromName, recipeId } from "../../src/domain/ids";
import { recipe } from "../fixture";

describe("itemIdFromName", () => {
  it.each([
    ["Chromatic Metal", "chromatic_metal"],
    ["Di-hydrogen Jelly", "di_hydrogen_jelly"],
    ["Frigate Fuel (50 Tonnes)", "frigate_fuel_50_tonnes"],
    ["  Spaced  Out  ", "spaced_out"],
    ["Ünïcode Ore", "unicode_ore"],
  ])("%s -> %s", (name, id) => {
    expect(itemIdFromName(name)).toBe(id);
    expect(id).toMatch(ITEM_ID_PATTERN);
  });
});

describe("recipeId", () => {
  it("does not depend on the order of the inputs", () => {
    const a = recipe(
      "refining",
      [
        ["gold", 1],
        ["copper", 2],
      ],
      ["chromatic_metal", 1],
    );
    const b = recipe(
      "refining",
      [
        ["copper", 2],
        ["gold", 1],
      ],
      ["chromatic_metal", 1],
    );
    expect(recipeId(a)).toBe(recipeId(b));
    expect(recipeId(a)).toBe("refining:copper*2+gold*1=>chromatic_metal*1");
  });

  it("differs when type, quantity or output differ", () => {
    const base = recipe("refining", [["copper", 2]], ["chromatic_metal", 1]);
    const ids = new Set([
      recipeId(base),
      recipeId({ ...base, type: "crafting" }),
      recipeId(recipe("refining", [["copper", 3]], ["chromatic_metal", 1])),
      recipeId(recipe("refining", [["copper", 2]], ["chromatic_metal", 2])),
      recipeId(recipe("refining", [["copper", 2]], ["gold", 1])),
    ]);
    expect(ids.size).toBe(5);
  });
});
