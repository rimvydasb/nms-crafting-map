import { describe, expect, it } from "vitest";
import {
  convertGameData,
  gameUsages,
  itemTypeOf,
  Scope,
  SourceItem,
  SourceRecipe,
} from "../../scripts/lib/convertGameData";

function sourceItems(entries: [string, SourceItem][]) {
  return new Map(entries.map(([file, item]) => [item.Id, { file, item }]));
}

const ITEMS = sourceItems([
  [
    "Raw Materials",
    {
      Id: "FUEL1",
      Name: "Carbon",
      Group: "Unrefined Organic Element",
      BaseValueUnits: 12,
      CurrencyType: "Credits",
      Icon: "FUEL1.png",
    },
  ],
  [
    "Raw Materials",
    { Id: "LAND1", Name: "Ferrite Dust", BaseValueUnits: 14, CurrencyType: "Credits", Icon: "LAND1.png" },
  ],
  [
    "Raw Materials",
    { Id: "LAND2", Name: "Pure Ferrite", BaseValueUnits: 28, CurrencyType: "Credits", Icon: "LAND2.png" },
  ],
  [
    "Products",
    {
      Id: "AMMO",
      Name: "Projectile Ammunition",
      BaseValueUnits: 1,
      CurrencyType: "Credits",
      Icon: "AMMO.png",
      DefaultCraftAmount: 25,
      CraftAmountMultiplier: 50,
      RequiredItems: [{ Id: "LAND1", Quantity: 2 }],
    },
  ],
  ["Products", { Id: "LONELY", Name: "Lonely Thing", BaseValueUnits: 5, CurrencyType: "Credits", Icon: "LONELY.png" }],
  [
    "Food",
    {
      Id: "BAIT_BASIC",
      Name: "Creature Pellets",
      CurrencyType: "Credits",
      BaseValueUnits: 0,
      Icon: "BAIT.png",
      CraftAmountMultiplier: 5,
      RequiredItems: [{ Id: "FUEL1", Quantity: 60 }],
    },
  ],
  ["Buildings", { Id: "WALL", Name: "Wall", Icon: "WALL.png", RequiredItems: [{ Id: "LAND1", Quantity: 10 }] }],
  [
    "Curiosities",
    {
      Id: "FIENDCORE",
      Name: "Larval Core",
      Group: "Monstrosity",
      BaseValueUnits: 65000,
      CurrencyType: "Credits",
      Icon: "FIENDCORE.png",
    },
  ],
  [
    "Curiosities",
    { Id: "CUBE", Name: "Convergence Cube", BaseValueUnits: 13063, CurrencyType: "Credits", Icon: "C.png" },
  ],
  [
    "Technology",
    {
      Id: "TRANSLATE",
      Name: "Advanced Translator",
      Icon: "T.png",
      RequiredItems: [
        { Id: "CUBE", Quantity: 2 },
        { Id: "LAND1", Quantity: 50 },
      ],
    },
  ],
  ["Curiosities", { Id: "KEY", Name: "Trident Key", Icon: "K.png" }],
  ["Technology", { Id: "LOCK", Name: "Trident Key", Icon: "L.png", RequiredItems: [{ Id: "KEY", Quantity: 1 }] }],
  [
    "Others",
    { Id: "TECHFRAG", Name: "Nanite Cluster", BaseValueUnits: 20, CurrencyType: "Nanites", Icon: "TECHFRAG.png" },
  ],
]);

const RECIPES: SourceRecipe[] = [
  { Id: "R1", Category: "Refining", Result: { Id: "LAND2", Amount: 1 }, Ingredients: [{ Id: "LAND1", Amount: 1 }] },
  {
    Id: "R2",
    Category: "Refining",
    Result: { Id: "TECHFRAG", Amount: 50 },
    Ingredients: [{ Id: "FIENDCORE", Amount: 1 }],
  },
  {
    Id: "R3",
    Category: "Cooking",
    Cooking: true,
    Result: { Id: "FUEL1", Amount: 1 },
    Ingredients: [{ Id: "LAND1", Amount: 1 }],
  },
];

const SCOPE: Scope = { includeFiles: ["Products", "Raw Materials"], includeIds: ["BAIT_BASIC"], excludeIds: [] };

const convert = (scope = SCOPE) => convertGameData(ITEMS, RECIPES, scope, [], () => false);

describe("convertGameData", () => {
  it("scales crafting by the default craft amount and the multiplier", () => {
    const { recipes } = convert();
    expect(recipes).toContainEqual({
      type: "crafting",
      inputs: [{ item: "ferrite_dust", quantity: 50 }],
      output: { item: "projectile_ammunition", quantity: 1250 },
    });
    expect(recipes).toContainEqual({
      type: "crafting",
      inputs: [{ item: "carbon", quantity: 60 }],
      output: { item: "creature_pellets", quantity: 5 },
    });
  });

  it("takes every refiner recipe with its items, and no cooking recipes", () => {
    const { recipes, items } = convert();
    expect(recipes.filter((r) => r.type === "refining")).toHaveLength(2);
    expect(items.map((i) => i.id)).toContain("larval_core");
  });

  it("leaves out items outside the scope, and items in no recipe", () => {
    const { items, warnings } = convert();
    const ids = items.map((i) => i.id);
    expect(ids).not.toContain("wall");
    expect(ids).not.toContain("lonely_thing");
    expect(warnings.join()).toContain("Lonely Thing (LONELY)");
  });

  it("drops excluded items and the recipes that use them", () => {
    const { items, recipes } = convert({ ...SCOPE, excludeIds: ["FIENDCORE"] });
    expect(items.map((i) => i.id)).not.toContain("larval_core");
    expect(recipes.some((r) => r.output.item === "nanite_cluster")).toBe(false);
  });

  it("takes values in units only", () => {
    const byId = new Map(convert().items.map((i) => [i.id, i]));
    expect(byId.get("larval_core")?.value).toBe(65000);
    expect(byId.get("nanite_cluster")?.value).toBeNull();
  });

  it("keeps existing icons and asks for missing ones", () => {
    const { icons, items } = convertGameData(
      ITEMS,
      RECIPES,
      SCOPE,
      [{ id: "carbon", image: "carbon_old.png", wikiPath: "/wiki/Carbon" }],
      (image) => image === "carbon_old.png",
    );
    expect(items.find((i) => i.id === "carbon")?.image).toBe("carbon_old.png");
    expect(icons).toContainEqual({ item: "larval_core", icon: "FIENDCORE.png", image: "larval_core.png" });
    expect(icons.some((i) => i.item === "carbon")).toBe(false);
  });

  it("with ingredientUses, adds items that only other recipes need, with those recipes", () => {
    const without = convert();
    expect(without.items.map((i) => i.id)).not.toContain("convergence_cube");

    const { items, recipes } = convert({ ...SCOPE, ingredientUses: true });
    const ids = items.map((i) => i.id);
    expect(ids).toContain("convergence_cube");
    expect(recipes).toContainEqual({
      type: "crafting",
      inputs: [
        { item: "convergence_cube", quantity: 2 },
        { item: "ferrite_dust", quantity: 50 },
      ],
      output: { item: "advanced_translator", quantity: 1 },
    });
    // Wall needs only Ferrite Dust, which was on the map already: its recipe is not a use of a missing item.
    expect(ids).not.toContain("wall");
  });

  it("renames items by game id, so two items with one name both stay", () => {
    const scope = {
      ...SCOPE,
      ingredientUses: true,
      names: { LOCK: { name: "Trident Key Lock", wikiPage: "Trident Key" } },
    };
    const { items, recipes, warnings } = convert(scope);
    expect(warnings.join()).not.toContain("both called");
    expect(items.find((i) => i.id === "trident_key_lock")?.wikiPath).toBe("/wiki/Trident_Key");
    expect(recipes).toContainEqual({
      type: "crafting",
      inputs: [{ item: "trident_key", quantity: 1 }],
      output: { item: "trident_key_lock", quantity: 1 },
    });
  });

  it("stores each item's game usages, from every source file", () => {
    const byId = new Map(convert().items.map((i) => [i.id, i.usedFor]));
    // Ferrite Dust: crafts ammunition, builds a wall (not on the map), is needed by a technology, refines, cooks.
    expect(byId.get("ferrite_dust")).toEqual(["crafting", "technology", "building", "refining", "cooking"]);
    expect(byId.get("larval_core")).toEqual(["refining", "nanites"]);
    expect(byId.get("pure_ferrite")).toEqual([]);
  });
});

describe("gameUsages", () => {
  const items = new Map<string, { file: string; item: SourceItem }>(
    (
      [
        ["Raw Materials", { Id: "FUEL1", Name: "Carbon" }],
        ["Raw Materials", { Id: "LAND1", Name: "Ferrite Dust" }],
        ["Products", { Id: "AMMO", Name: "Projectile Ammunition", Consumable: true }],
        ["Products", { Id: "SEED", Name: "Frostwort", Group: "Plantable Seed" }],
        ["Curiosities", { Id: "CRYSTAL", Name: "Storm Crystal", GoodForSelling: true, EggModifierIngredient: true }],
        ["Technology", { Id: "LASER", Name: "Mining Beam", ChargeBy: ["FUEL1"] }],
        [
          "Others",
          {
            Id: "BOLT",
            Name: "Boltcaster",
            Teach: true,
            AmmoId: "AMMO",
            RequiredItems: [{ Id: "LAND1", Quantity: 1 }],
          },
        ],
        ["Others", { Id: "SHIPSLOT_DMG3", Name: "Damaged slot", RequiredItems: [{ Id: "CRYSTAL", Quantity: 1 }] }],
        ["Others", { Id: "OBSOLETE", Name: "Obsolete Technology", RequiredItems: [{ Id: "SEED", Quantity: 1 }] }],
        ["Station", { Id: "STA_SIGN", Name: "Satellite Sign", RequiredItems: [{ Id: "FUEL1", Quantity: 1 }] }],
        ["Food", { Id: "BAIT_BASIC", Name: "Creature Pellets" }],
      ] as [string, SourceItem][]
    ).map(([file, item]) => [item.Id, { file, item }]),
  );
  const recipes: SourceRecipe[] = [
    {
      Id: "C1",
      Category: "Cooking",
      Cooking: true,
      RecipeType: "UI_COOK_BAIT",
      Result: { Id: "BAIT_BASIC", Amount: 1 },
      Ingredients: [{ Id: "FUEL1", Amount: 1 }],
    },
  ];
  const usages = gameUsages(items, recipes, new Set(["OBSOLETE", "SHIPSLOT_DMG3"]));
  const of = (id: string) => [...(usages.get(id) ?? [])].sort();

  it("reads recharge and ammunition from technologies, and technologies by their Teach field", () => {
    expect(of("FUEL1")).toEqual(["building", "creature-bait", "recharge"]);
    expect(of("AMMO")).toEqual(["ammunition", "consumable"]);
    expect(of("LAND1")).toEqual(["technology"]);
  });

  it("counts damaged slots as repairs even when excluded, and skips other excluded items", () => {
    expect(of("CRYSTAL")).toEqual(["egg-modifier", "repair", "selling"]);
    expect(of("SEED")).toEqual(["planting"]);
  });
});

describe("itemTypeOf", () => {
  const type = (file: string, item: Partial<SourceItem>) => itemTypeOf(file, { Id: "X", ...item });

  it("reads substances as resources", () => {
    expect(type("Raw Materials", { Category: "Earth" })).toBe("resource");
    expect(type("Curiosities", { Category: "Special" })).toBe("resource");
  });

  it("reads technologies by file or Teach field, and maintenance objects as buildings", () => {
    expect(type("Exocraft", { ProductCategory: "None" })).toBe("technology");
    expect(type("Upgrades", {})).toBe("technology");
    expect(type("Others", { Category: "Mech", Teach: false })).toBe("technology");
    expect(type("Technology", { Category: "Maintenance", Teach: false })).toBe("building");
  });

  it("reads products by their product category", () => {
    expect(type("Buildings", { ProductCategory: "BuildingPart" })).toBe("building");
    expect(type("Products", { ProductCategory: "BuildingPart" })).toBe("building");
    expect(type("Others", { ProductCategory: "SpaceSalvage" })).toBe("curiosity");
    expect(type("Curiosities", { ProductCategory: "Curiosity" })).toBe("curiosity");
    expect(type("Products", { ProductCategory: "Tradeable" })).toBe("product");
    expect(type("Curiosities", { ProductCategory: "Tradeable" })).toBe("trade-good");
    expect(type("Upgrades", { ProductCategory: "Consumable" })).toBe("product");
    expect(type("Others", { ProductCategory: "CustomisationPart" })).toBe("product");
  });

  it("reads corvette parts as technology, and seeds and plants as products", () => {
    expect(type("Corvette", { ProductCategory: "BuildingPart", Group: "Corvette Main Engine" })).toBe("technology");
    expect(type("Products", { ProductCategory: "BuildingPart", Group: "Plantable Seed" })).toBe("product");
    expect(type("Products", { ProductCategory: "BuildingPart", Group: "Orb Plant" })).toBe("product");
  });

  it("reads the Food and Trade files as food and trade goods", () => {
    expect(type("Food", { ProductCategory: "Consumable" })).toBe("food");
    expect(type("Trade", { ProductCategory: "Tradeable" })).toBe("trade-good");
  });
});
