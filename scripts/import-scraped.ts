// Converts the scraper output (scripts/updaters/temps/data.json) into data/items.json and data/recipes.json.
// Nothing is written when the result, together with data/manual/, is not valid.
import fs from "fs";
import { itemIdFromName } from "../src/domain/ids";
import { Item, RecipeSource, RecipeType } from "../src/domain/types";
import { formatIssues, validateGameData } from "../src/domain/validate";
import { MANUAL_FILES, mergeData, readDataFiles, SCRAPED_FILES } from "./lib/sourceData";

type ScrapedNode = {
  id: number;
  name: string;
  category?: string;
  type?: string;
  value?: number | string;
  image: string;
  href?: string;
};
type ScrapedConnection = {
  target: string;
  count: number | string;
  type: RecipeType;
  source: { id: number; count: number | string }[];
};

const SCRAPED_FILE = process.argv[2] ?? "scripts/updaters/temps/data.json";
const scraped: { nodes: ScrapedNode[]; connections: ScrapedConnection[] } = JSON.parse(
  fs.readFileSync(SCRAPED_FILE, "utf8")
);

const nameById = new Map(scraped.nodes.map((n) => [n.id, n.name]));

const items: Item[] = scraped.nodes.map((n) => {
  const value = Number(String(n.value ?? "").replace(/,/g, ""));
  return {
    id: itemIdFromName(n.name),
    name: n.name,
    category: n.category && n.category !== "??" ? n.category : "",
    type: n.type && n.type !== "??" ? n.type : "",
    value: n.value === undefined || n.value === "??" || Number.isNaN(value) ? null : value,
    image: n.image,
    wikiPath: n.href ?? null,
  };
});

const recipes: RecipeSource[] = scraped.connections.map((c) => ({
  type: c.type,
  inputs: c.source.map((s) => ({
    item: itemIdFromName(nameById.get(s.id) ?? `unknown_${s.id}`),
    quantity: Number(s.count),
  })),
  output: { item: itemIdFromName(c.target), quantity: Number(c.count) },
}));

const issues = validateGameData(mergeData({ items, recipes }, readDataFiles(MANUAL_FILES)));
if (issues.length) {
  console.error(`Scraped data is invalid, nothing written (${issues.length} problems):\n${formatIssues(issues)}`);
  process.exit(1);
}

fs.writeFileSync(SCRAPED_FILES.items, JSON.stringify(items, null, 2) + "\n");
fs.writeFileSync(SCRAPED_FILES.recipes, JSON.stringify(recipes, null, 2) + "\n");
console.log(`Wrote ${items.length} items and ${recipes.length} recipes. Review the diff, then run npm test.`);
