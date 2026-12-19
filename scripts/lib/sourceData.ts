import fs from "fs";
import path from "path";
import { GameDataSource, Item, RecipeSource } from "../../src/domain/types.ts";

type DataFiles = { readonly items: string; readonly recipes: string };

/** Data generated from the game files by `npm run data:update`. Do not edit by hand. */
export const GENERATED_FILES: DataFiles = { items: "data/items.json", recipes: "data/recipes.json" };
/** Hand-added items and recipes. Never touched by `npm run data:update`. */
export const MANUAL_FILES: DataFiles = { items: "data/manual/items.json", recipes: "data/manual/recipes.json" };

/** Where items can be found or collected. Hand-curated, never touched by `npm run data:update`. */
export const ACQUISITION_FILE = "data/acquisition.json";

/** What items are good for, from player knowledge. Hand-curated, never touched by `npm run data:update`. */
export const USAGE_FILE = "data/usage.json";

/** Which game data version data/items.json and data/recipes.json were generated from. */
export const SOURCE_FILE = "data/source.json";

/** Every source file, e.g. for watching. */
export const DATA_FILES = [
  GENERATED_FILES.items,
  GENERATED_FILES.recipes,
  MANUAL_FILES.items,
  MANUAL_FILES.recipes,
  ACQUISITION_FILE,
  USAGE_FILE,
];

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

/** Reads and merges generated, manual, acquisition and community usage data. Does not validate: call validateGameData() on the result. */
export function readSourceData(root = process.cwd()): GameDataSource {
  const acquisition = JSON.parse(fs.readFileSync(path.join(root, ACQUISITION_FILE), "utf8"));
  const usage = JSON.parse(fs.readFileSync(path.join(root, USAGE_FILE), "utf8"));
  return { ...mergeData(readDataFiles(GENERATED_FILES, root), readDataFiles(MANUAL_FILES, root)), acquisition, usage };
}

/** Returns the items whose icon file is missing from the assets folder. */
export function findMissingImages(data: GameDataSource, root = process.cwd()): Item[] {
  return data.items.filter((item) => !fs.existsSync(path.join(root, ASSETS_DIR, item.image)));
}
