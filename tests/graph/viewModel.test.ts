import { describe, expect, it } from "vitest";
import { RecipeGraph } from "../../src/domain/RecipeGraph";
import { ALL_ITEM_TYPES, selectSubgraph } from "../../src/domain/selection";
import { ViewModelBuilder } from "../../src/graph/viewModel";
import { fixtureData } from "../fixture";

const graph = RecipeGraph.fromData(fixtureData());
const all = () => selectSubgraph(graph, { search: "", mode: "recipe", types: ALL_ITEM_TYPES });

describe("ViewModelBuilder", () => {
  it("makes one directed link per ingredient→product pair", () => {
    const { links } = new ViewModelBuilder(graph).build(all());
    expect(links.map((l) => l.key).sort()).toEqual([
      "carbon->chromatic_metal",
      "carbon->condensed_carbon",
      "chromatic_metal->antimatter",
      "condensed_carbon->antimatter",
      "condensed_carbon->carbon",
      "copper->chromatic_metal",
      "sodium->sodium_nitrate",
    ]);
    links.forEach((l) => expect(l.key).toBe(`${l.source.item.id}->${l.target.item.id}`));
  });

  it("keeps both directions of a cycle as two separate links (arrows to and from)", () => {
    const { links } = new ViewModelBuilder(graph).build(all());
    const forward = links.find((l) => l.key === "carbon->condensed_carbon");
    const back = links.find((l) => l.key === "condensed_carbon->carbon");
    expect(forward?.source).toBe(back?.target);
    expect(forward?.target).toBe(back?.source);
    expect(forward?.recipes.map((r) => r.id)).toEqual(["refining:carbon*2=>condensed_carbon*1"]);
    expect(back?.recipes.map((r) => r.id)).toEqual(["refining:condensed_carbon*1=>carbon*2"]);
  });

  it("puts all recipes for the same pair on one link", () => {
    const { links } = new ViewModelBuilder(graph).build(all());
    const copper = links.find((l) => l.key === "copper->chromatic_metal");
    expect(copper?.recipes).toHaveLength(2);
  });

  it("draws no self-link for a catalyst", () => {
    const { links } = new ViewModelBuilder(graph).build(all());
    expect(links.some((l) => l.source === l.target)).toBe(false);
  });

  it("marks matched items as focused", () => {
    const { nodes } = new ViewModelBuilder(graph).build(
      selectSubgraph(graph, { search: "copper", mode: "usage", types: ALL_ITEM_TYPES }),
    );
    expect(nodes.filter((n) => n.focused).map((n) => n.item.id)).toEqual(["copper"]);
  });

  it("reuses nodes between builds so positions are kept, and never touches domain items", () => {
    const builder = new ViewModelBuilder(graph);
    const first = builder.build(all());
    const copper = first.nodes.find((n) => n.item.id === "copper");
    if (!copper) throw new Error("missing");
    copper.x = 123;
    const second = builder.build(selectSubgraph(graph, { search: "copper", mode: "usage", types: ALL_ITEM_TYPES }));
    expect(second.nodes.find((n) => n.item.id === "copper")).toBe(copper);
    expect(copper.x).toBe(123);
    expect(graph.requireItem("copper")).not.toHaveProperty("x");
  });
});
