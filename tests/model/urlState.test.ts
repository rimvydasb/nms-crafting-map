import { describe, expect, it } from "vitest";
import { ALL_ITEM_TYPES } from "../../src/domain/selection";
import { decodeUrlState, encodeUrlState, UrlState } from "../../src/model/urlState";

const plain: UrlState = { query: { search: "", mode: "recipe", types: ALL_ITEM_TYPES }, pins: new Map() };

describe("URL state", () => {
  it("leaves defaults out", () => {
    expect(encodeUrlState(plain)).toBe("");
    expect(decodeUrlState("")).toEqual(plain);
  });

  it("round-trips search, mode, types and pins", () => {
    const state: UrlState = {
      query: { search: "chromatic metal", mode: "usage", types: new Set(["resource", "product"]) },
      pins: new Map([
        ["gold", { x: 10, y: -20 }],
        ["copper", { x: 100, y: 200 }],
      ]),
    };
    const text = encodeUrlState(state);
    expect(text).toBe("?q=chromatic+metal&mode=usage&types=resource,product&pin=copper:100:200&pin=gold:10:-20");
    expect(decodeUrlState(text)).toEqual(state);
  });

  it("rounds pin positions", () => {
    const text = encodeUrlState({ ...plain, pins: new Map([["gold", { x: 10.6, y: 3.2 }]]) });
    expect(text).toBe("?pin=gold:11:3");
  });

  it("tells no types from all types", () => {
    const none = { ...plain, query: { ...plain.query, types: new Set<never>() } };
    expect(encodeUrlState(none)).toBe("?types=");
    expect(decodeUrlState("?types=").query.types.size).toBe(0);
    expect(decodeUrlState("?").query.types).toBe(ALL_ITEM_TYPES);
  });

  it("ignores values that make no sense", () => {
    const { query, pins } = decodeUrlState(
      "?mode=sideways&types=resource,spaceship&pin=gold:1&pin=Bad Id:1:2&pin=x:a:2",
    );
    expect(query.mode).toBe("recipe");
    expect([...query.types]).toEqual(["resource"]);
    expect(pins.size).toBe(0);
  });
});
