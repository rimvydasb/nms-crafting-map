import { describe, expect, it } from "vitest";
import { itemSpecialKindLabel } from "../../src/domain/itemKind";

describe("itemSpecialKindLabel", () => {
  it("maps known kinds, splits unknown ones and hides empty ones", () => {
    expect(itemSpecialKindLabel("AllShipsExceptAlien")).toBe("Starship technology (not living ships)");
    expect(itemSpecialKindLabel("SomeNewKind")).toBe("Some New Kind");
    expect(itemSpecialKindLabel("")).toBeNull();
  });
});
