import { GameDataSource, Item, ItemType, RecipeSource } from "../src/domain/types";

export function item(id: string, name: string, value: number | null = 10, type: ItemType = "resource"): Item {
  return {
    id,
    name,
    type,
    itemSpecialKind: "Test",
    typeLabel: "Test",
    value,
    image: `${id}.png`,
    wikiPath: null,
    usedFor: [],
  };
}

export function recipe(type: RecipeSource["type"], inputs: [string, number][], output: [string, number]): RecipeSource {
  return {
    type,
    inputs: inputs.map(([item, quantity]) => ({ item, quantity })),
    output: { item: output[0], quantity: output[1] },
  };
}

/**
 * Small data set with the interesting cases:
 * - chromatic_metal has two recipes, both using copper (one link copper→chromatic_metal, two recipes)
 * - carbon ⇄ condensed_carbon is a cycle (two links, one per direction)
 * - sodium_nitrate is both input and output of one recipe (catalyst, no self-link)
 */
export function fixtureData(): GameDataSource {
  return {
    items: [
      item("copper", "Copper", 41),
      item("chromatic_metal", "Chromatic Metal", 245),
      item("carbon", "Carbon", 12),
      item("condensed_carbon", "Condensed Carbon", 24),
      item("antimatter", "Antimatter", 5233, "product"),
      item("sodium", "Sodium", 41),
      item("sodium_nitrate", "Sodium Nitrate", null),
    ],
    recipes: [
      recipe("refining", [["copper", 2]], ["chromatic_metal", 1]),
      recipe(
        "refining",
        [
          ["copper", 1],
          ["carbon", 1],
        ],
        ["chromatic_metal", 1],
      ),
      recipe("refining", [["carbon", 2]], ["condensed_carbon", 1]),
      recipe("refining", [["condensed_carbon", 1]], ["carbon", 2]),
      recipe(
        "crafting",
        [
          ["chromatic_metal", 25],
          ["condensed_carbon", 20],
        ],
        ["antimatter", 1],
      ),
      recipe(
        "refining",
        [
          ["sodium", 1],
          ["sodium_nitrate", 1],
        ],
        ["sodium_nitrate", 2],
      ),
    ],
  };
}
