import { describe, expect, it } from "vitest";
import { RecipeGraph } from "../../src/domain/RecipeGraph";
import { CommunityUsageData, sortGameUsages, validateCommunityUsage } from "../../src/domain/usage";
import { validateGameData } from "../../src/domain/validate";
import { fixtureData, item } from "../fixture";

const ids = new Set(["copper", "carbon"]);

describe("validateCommunityUsage", () => {
  it("accepts valid entries and skips $ keys", () => {
    const data = {
      $comment: "x",
      copper: { uses: ["money-route"], note: "Sells well" },
      carbon: { uses: ["early-game", "keep-stocked"] },
    } as unknown as CommunityUsageData;
    expect(validateCommunityUsage(data, ids)).toEqual([]);
  });

  it("reports unknown items and values, empty lists and duplicates", () => {
    const data = {
      gold: { uses: ["money-route"] },
      copper: { uses: ["money-route", "money-route", "crafting"] },
      carbon: { uses: [] },
    } as unknown as CommunityUsageData;
    expect(validateCommunityUsage(data, ids).map((i) => i.path)).toEqual([
      "usage.gold",
      "usage.copper.uses[2]",
      "usage.copper.uses",
      "usage.carbon.uses",
    ]);
  });

  it("is part of validateGameData, with the items' game usages", () => {
    const base = fixtureData();
    const data = {
      ...base,
      items: [...base.items, { ...item("gold", "Gold"), usedFor: ["trading"] } as never],
      usage: { nope: { uses: ["early-game"] } } as CommunityUsageData,
    };
    expect(validateGameData(data).map((i) => i.path)).toEqual(["items[7].usedFor[0]", "usage.nope"]);
  });
});

describe("sortGameUsages", () => {
  it("puts usages in display order without duplicates", () => {
    expect(sortGameUsages(["selling", "crafting", "refining", "crafting"])).toEqual([
      "crafting",
      "refining",
      "selling",
    ]);
  });
});

describe("RecipeGraph.communityUsage", () => {
  it("returns the entry of an item, or undefined", () => {
    const graph = RecipeGraph.fromData({ ...fixtureData(), usage: { copper: { uses: ["money-route"] } } });
    expect(graph.communityUsage("copper")?.uses).toEqual(["money-route"]);
    expect(graph.communityUsage("carbon")).toBeUndefined();
  });
});
