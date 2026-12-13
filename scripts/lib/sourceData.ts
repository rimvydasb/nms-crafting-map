import fs from "fs";
import path from "path";
import { GameDataSource, Item, RecipeSource } from "../../src/domain/types";

type DataFiles = { readonly items: string; readonly recipes: string };

/** Data produced by the wiki scraper (scripts/updaters). Overwritten by `npm run data:import`. */
export const SCRAPED_FILES: DataFiles = { items: "data/items.json", recipes: "data/recipes.json" };
/** Hand-added items and recipes. Never touched by the scraper. */
export const MANUAL_FILES: DataFiles = { items: "data/manual/items.json", recipes: "data/manual/recipes.json" };

/** Every source file, e.g. for watching. */
export const DATA_FILES = [SCRAPED_FILES.items, SCRAPED_FILES.recipes, MANUAL_FILES.items, MANUAL_FILES.recipes];

/** Item icons, served as-is by Vite from public/. */
export const ASSETS_DIR = "public/assets";

function readJsonArray<T>(root: string, file: string): T[] {
  const parsed = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error(`${file} must contain a JSON array`);
  }
  return parsed;
}

export function readDataFiles(files: DataFiles, root = process.cwd()): GameDataSource {
  return {
    items: readJsonArray<Item>(root, files.items),
    recipes: readJsonArray<RecipeSource>(root, files.recipes),
  };
}

export function mergeData(...sets: GameDataSource[]): GameDataSource {
  return {
    items: sets.flatMap((s) => s.items),
    recipes: sets.flatMap((s) => s.recipes),
  };
}

/** Reads and merges scraped and manual data. Does not validate: call validateGameData() on the result. */
export function readSourceData(root = process.cwd()): GameDataSource {
  return mergeData(readDataFiles(SCRAPED_FILES, root), readDataFiles(MANUAL_FILES, root));
}

/** Returns the items whose icon file is missing from the assets folder. */
export function findMissingImages(data: GameDataSource, root = process.cwd()): Item[] {
  return data.items.filter((item) => !fs.existsSync(path.join(root, ASSETS_DIR, item.image)));
}
