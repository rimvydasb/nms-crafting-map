import { describe, expect, it } from "vitest";
import { AcquisitionData, validateAcquisition } from "../../src/domain/acquisition";
import { RecipeGraph } from "../../src/domain/RecipeGraph";
import { validateGameData } from "../../src/domain/validate";
import { fixtureData } from "../fixture";

const ids = new Set(["copper", "carbon"]);

describe("validateAcquisition", () => {
  it("accepts valid entries", () => {
    const data: AcquisitionData = {
      copper: { methods: ["mined"], systems: ["yellow"], worlds: ["any"], locations: ["surface"], note: "Deposits" },
      carbon: { note: "Only a note" },
    };
    expect(validateAcquisition(data, ids)).toEqual([]);
  });

  it("reports unknown items and values, empty lists, duplicates and empty entries", () => {
    const data = {
      gold: { methods: ["mined"] },
      copper: { methods: ["mined", "mined"], systems: ["orange"], worlds: [] },
      carbon: {},
    } as unknown as AcquisitionData;
    expect(validateAcquisition(data, ids).map((i) => i.path)).toEqual([
      "acquisition.gold",
      "acquisition.copper.methods",
      "acquisition.copper.systems[0]",
      "acquisition.copper.worlds",
      "acquisition.carbon",
    ]);
  });

  it("is part of validateGameData", () => {
    const data = { ...fixtureData(), acquisition: { nope: { note: "x" } } };
    expect(validateGameData(data).map((i) => i.path)).toEqual(["acquisition.nope"]);
  });
});

describe("RecipeGraph.acquisition", () => {
  it("returns the entry of an item, or undefined", () => {
    const graph = RecipeGraph.fromData({ ...fixtureData(), acquisition: { copper: { methods: ["mined"] } } });
    expect(graph.acquisition("copper")).toEqual({ methods: ["mined"] });
    expect(graph.acquisition("carbon")).toBeUndefined();
    expect(graph.acquisition("toString")).toBeUndefined();
  });
});
