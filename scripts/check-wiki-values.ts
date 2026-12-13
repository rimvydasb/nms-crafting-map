// Compares item values in data/ with the infobox "value" field on the No Man's Sky wiki,
// and lists items the wiki marks as obsolete (removed from the game). Read-only: it changes no files.
// Usage: npm run data:check
import { Item } from "../src/domain/types";
import { readSourceData } from "./lib/sourceData";

const API = "https://nomanssky.fandom.com/api.php";
const BATCH = 40;

function wikiTitle(item: Item): string {
  const page = item.wikiPath ? item.wikiPath.replace(/^\/wiki\//, "") : item.name;
  return decodeURIComponent(page).replace(/_/g, " ");
}

type ApiPage = { title: string; revisions?: { slots: { main: { content: string } } }[] };
type ApiResult = { query: { pages: ApiPage[]; redirects?: Alias[]; normalized?: Alias[] } };
type Alias = { from: string; to: string };

/** Returns the wikitext of each title, following redirects. A missing page maps to null. */
async function fetchWikitext(titles: string[]): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>();
  for (let start = 0; start < titles.length; start += BATCH) {
    const params = new URLSearchParams({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      redirects: "1",
      format: "json",
      formatversion: "2",
      titles: titles.slice(start, start + BATCH).join("|"),
    });
    const resp = await fetch(`${API}?${params}`, { headers: { "User-Agent": "nms-crafting-map-data-check" } });
    if (!resp.ok) {
      throw new Error(`wiki API answered ${resp.status}`);
    }
    const { query } = (await resp.json()) as ApiResult;
    const byTitle = new Map(query.pages.map((p) => [p.title, p.revisions?.[0]?.slots.main.content ?? null]));
    const redirect = new Map((query.redirects ?? []).map((r) => [r.from, r.to]));
    const normalized = new Map((query.normalized ?? []).map((r) => [r.from, r.to]));
    for (const title of titles.slice(start, start + BATCH)) {
      const norm = normalized.get(title) ?? title;
      result.set(title, byTitle.get(redirect.get(norm) ?? norm) ?? null);
    }
  }
  return result;
}

function infoboxValue(wikitext: string): number | null {
  const raw = wikitext.match(/^\s*\|\s*value\s*=(.*)$/im)?.[1]?.trim() ?? "";
  const value = Number(raw.replace(/,/g, ""));
  return raw === "" || Number.isNaN(value) ? null : value;
}

async function main() {
  const { items } = readSourceData();
  const pages = await fetchWikitext(items.map(wikiTitle));

  const problems: string[] = [];
  for (const item of items) {
    const wikitext = pages.get(wikiTitle(item));
    if (wikitext == null) {
      problems.push(`${item.id}: no wiki page "${wikiTitle(item)}"`);
      continue;
    }
    const wikiValue = infoboxValue(wikitext);
    if (wikiValue !== item.value) {
      problems.push(`${item.id}: value ${item.value} in data/, ${wikiValue} on the wiki`);
    }
    if (/\{\{Obsolete/i.test(wikitext)) {
      problems.push(`${item.id}: the wiki marks it obsolete (removed from the game)`);
    }
  }

  console.log(problems.length ? problems.join("\n") : "All values match the wiki.");
  console.log(`\nChecked ${items.length} items, ${problems.length} problems.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
