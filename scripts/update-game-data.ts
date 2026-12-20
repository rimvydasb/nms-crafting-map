// Updates data/items.json, data/recipes.json and data/source.json from the game data extracted from the
// No Man's Sky game files by the NMSE project (https://github.com/vectorcmdr/NMSE), and fetches icons for new items.
//
// Usage: npm run data:update -- [--ref <commit|branch>] [--dry-run]
//   --ref      NMSE commit to read. Default: the newest commit of its default branch.
//   --dry-run  Print the changes, write nothing.
// The scope (which items and recipes) is in data/scope.json. See .claude/skills/update-game-data/SKILL.md.
import fs from "fs";
import path from "path";
import { recipeId } from "../src/domain/ids";
import { GameDataSource, Item } from "../src/domain/types";
import { formatIssues, validateGameData } from "../src/domain/validate";
import { convertGameData, Scope, SourceItem, SourceRecipe } from "./lib/convertGameData";
import {
  ASSETS_DIR,
  GENERATED_FILES,
  MANUAL_FILES,
  mergeData,
  readDataFiles,
  readSourceData,
  SOURCE_FILE,
} from "./lib/sourceData";

type ScopeFile = Scope & {
  readonly source: { readonly repo: string; readonly jsonPath: string; readonly imagePath: string };
  readonly itemFiles: readonly string[];
};

const CACHE_DIR = ".cache/game-data";
// GITHUB_TOKEN (e.g. `GITHUB_TOKEN=$(gh auth token)`) avoids the GitHub API's low limit for anonymous requests.
const HEADERS: Record<string, string> = {
  "User-Agent": "nms-crafting-map-data-update",
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function fetchOk(url: string): Promise<Response> {
  const resp = await fetch(url, { headers: HEADERS });
  if (!resp.ok) {
    throw new Error(`${resp.status} ${resp.statusText} for ${url}`);
  }
  return resp;
}

async function resolveCommit(repo: string, ref: string) {
  const json = (await (await fetchOk(`https://api.github.com/repos/${repo}/commits/${ref}`)).json()) as {
    sha: string;
    commit: { message: string; committer: { date: string } };
  };
  return { sha: json.sha, date: json.commit.committer.date, message: json.commit.message.split("\n")[0] };
}

/** Downloads a file of the source repo at a commit, once: commits never change, so the cache never expires. */
async function sourceFile(repo: string, sha: string, file: string): Promise<Buffer> {
  const cached = path.join(CACHE_DIR, sha, file);
  if (!fs.existsSync(cached)) {
    const url = `https://raw.githubusercontent.com/${repo}/${sha}/${file.split("/").map(encodeURIComponent).join("/")}`;
    const data = Buffer.from(await (await fetchOk(url)).arrayBuffer());
    fs.mkdirSync(path.dirname(cached), { recursive: true });
    fs.writeFileSync(cached, data);
  }
  return fs.readFileSync(cached);
}

function report(before: GameDataSource, after: GameDataSource): string[] {
  const lines: string[] = [];
  const oldItems = new Map(before.items.map((i) => [i.id, i]));
  const newItems = new Map(after.items.map((i) => [i.id, i]));
  const name = (id: string) => newItems.get(id)?.name ?? oldItems.get(id)?.name ?? id;
  const added = after.items.filter((i) => !oldItems.has(i.id));
  const removed = before.items.filter((i) => !newItems.has(i.id));
  const revalued = after.items.filter((i) => oldItems.has(i.id) && oldItems.get(i.id)?.value !== i.value);
  const usesOf = (i: Item | undefined) => (i?.usedFor ?? []).join(", ") || "none";
  const reused = after.items.filter((i) => oldItems.has(i.id) && usesOf(oldItems.get(i.id)) !== usesOf(i));

  const describe = (r: GameDataSource["recipes"][number]) =>
    `${r.type}: ${r.inputs.map((i) => `${i.quantity} ${name(i.item)}`).join(" + ")} -> ${r.output.quantity} ${name(
      r.output.item,
    )}`;
  const oldRecipes = new Map(before.recipes.map((r) => [recipeId(r), r]));
  const newRecipes = new Map(after.recipes.map((r) => [recipeId(r), r]));
  const addedRecipes = [...newRecipes].filter(([id]) => !oldRecipes.has(id)).map(([, r]) => r);
  const removedRecipes = [...oldRecipes].filter(([id]) => !newRecipes.has(id)).map(([, r]) => r);

  const section = (title: string, list: string[]) => {
    lines.push(`\n${title} (${list.length})`);
    list.forEach((l) => lines.push(`  ${l}`));
  };
  section(
    "Items added",
    added.map((i: Item) => `${i.name} [${i.typeLabel}] ${i.value ?? "no value"}`),
  );
  section(
    "Items removed",
    removed.map((i) => i.name),
  );
  section(
    "Values changed",
    revalued.map((i) => `${i.name}: ${oldItems.get(i.id)?.value ?? "none"} -> ${i.value ?? "none"}`),
  );
  section(
    "Usages changed",
    reused.map((i) => `${i.name}: ${usesOf(oldItems.get(i.id))} -> ${usesOf(i)}`),
  );
  section("Recipes added", addedRecipes.map(describe));
  section("Recipes removed", removedRecipes.map(describe));
  lines.push(
    `\nTotal: ${before.items.length} -> ${after.items.length} items, ${before.recipes.length} -> ${after.recipes.length} recipes`,
  );
  return lines;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const scope: ScopeFile = JSON.parse(fs.readFileSync("data/scope.json", "utf8"));
  const { repo, jsonPath, imagePath } = scope.source;
  const commit = await resolveCommit(repo, argValue("--ref") ?? "HEAD");
  console.log(`Source: ${repo} ${commit.sha.slice(0, 10)} (${commit.date}) "${commit.message}"`);

  const sourceItems = new Map<string, { file: string; item: SourceItem }>();
  for (const file of [...scope.itemFiles, ...(scope.usageFiles ?? [])]) {
    const list: SourceItem[] = JSON.parse((await sourceFile(repo, commit.sha, `${jsonPath}/${file}.json`)).toString());
    list.forEach((item) => sourceItems.has(item.Id) || sourceItems.set(item.Id, { file, item }));
  }
  const sourceRecipes: SourceRecipe[] = JSON.parse(
    (await sourceFile(repo, commit.sha, `${jsonPath}/Recipes.json`)).toString(),
  );

  const before = readDataFiles(GENERATED_FILES);
  const result = convertGameData(sourceItems, sourceRecipes, scope, before.items, (image) =>
    fs.existsSync(path.join(ASSETS_DIR, image)),
  );
  const after: GameDataSource = { items: result.items, recipes: result.recipes };

  report(before, after).forEach((l) => console.log(l));
  if (result.warnings.length) {
    console.log(`\nWarnings (${result.warnings.length})`);
    [...new Set(result.warnings)].forEach((w) => console.log(`  ${w}`));
  }

  // data/acquisition.json is checked too: an item the update removes must also lose its acquisition entry.
  const { acquisition } = readSourceData();
  const issues = validateGameData({ ...mergeData(after, readDataFiles(MANUAL_FILES)), acquisition });
  if (issues.length) {
    console.error(`\nThe result is not valid, nothing written (${issues.length} problems):\n${formatIssues(issues)}`);
    process.exit(1);
  }
  if (dryRun) {
    console.log(`\nDry run: nothing written. ${result.icons.length} icons would be fetched.`);
    return;
  }

  for (const { icon, image } of result.icons) {
    fs.writeFileSync(path.join(ASSETS_DIR, image), await sourceFile(repo, commit.sha, `${imagePath}/${icon}`));
  }
  fs.writeFileSync(GENERATED_FILES.items, JSON.stringify(after.items, null, 2) + "\n");
  fs.writeFileSync(GENERATED_FILES.recipes, JSON.stringify(after.recipes, null, 2) + "\n");
  fs.writeFileSync(
    SOURCE_FILE,
    JSON.stringify({ repo, commit: commit.sha, commitDate: commit.date, commitMessage: commit.message }, null, 2) +
      "\n",
  );
  console.log(`\nWrote data/ and ${result.icons.length} new icons. Review the diff, then run npm test.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
