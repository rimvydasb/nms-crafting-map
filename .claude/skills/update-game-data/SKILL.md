---
name: update-game-data
description: Update the crafting map's items, values and recipes to the latest No Man's Sky game version. Use when the user asks to update or refresh the game data, recipes or item values, after a new game update, or asks whether the data is current.
---

# Update the game data

The map's data comes from the game files, not from the wiki. The NMSE project
(https://github.com/vectorcmdr/NMSE) extracts the game files with MBINCompiler and commits the result as JSON
(`Resources/json/`). `npm run data:update` reads a pinned commit of those files and regenerates
`data/items.json`, `data/recipes.json` and `data/source.json`. The script is deterministic. Your job is to pick
the right source version, to judge the result and to report to the user.

## 1. Find the current game version

- Read the release log at https://www.nomanssky.com/release-log/ (or search "No Man's Sky patch notes"). Note
  the newest version number and name, e.g. "7.10 Forsaken", and whether its notes mention new items, recipe or
  refiner changes, or price changes.
- Read `data/source.json` to see which source commit the data has now.

## 2. Pick the source commit

- If the GitHub API answers 403, run the script with `GITHUB_TOKEN=$(gh auth token)`.
- List the recent NMSE commits that changed the data:
  `gh api "repos/vectorcmdr/NMSE/commits?path=Resources/json&per_page=10" --jq '.[]|.sha[0:10]+" "+.commit.author.date+" "+(.commit.message|split("\n")[0])'`
- "Update DB to X.YZ" commits are game-data updates. Build commits name the game version in brackets.
- Use the newest commit whose data is from the newest game version, or from a later one. If NMSE has not caught up
  with a content update yet, tell the user and stop, or ask whether to use the older data. Never mix sources.

## 3. Dry run and review

Run `npm run data:update -- --ref <sha> --dry-run`. It prints the items and recipes added and removed, the
changed values, and warnings. Check each part:

- **Removed items or recipes**: confirm each one was removed or changed in the game (patch notes, or the wiki's
  `{{Obsolete}}` mark). A removal you cannot explain may be an extraction or scope problem: look at the item in
  the source JSON (in `.cache/game-data/<sha>/`) before you accept it.
- **Added items**: make sure they belong on a crafting map. Placeholder or game-internal items (names with
  `%name%`, all-capitals state items) must not be there. Leave them out with `excludeIds` in `data/scope.json`.
- **Usages changed**: an item's `usedFor` (what the game uses it for) changed. Losing a usage should match a
  patch note, e.g. a recipe or a technology's recharge items changed. See "What items are used for" in
  data/README.md.
- **Changed values**: big changes (more than about 2x) should match a patch note or a wiki "value changed" line.
- **Warnings**: "left out, in no recipe" lists items that are in scope but in no recipe. Usually that is correct
  (bought, salvaged or obsolete items). If a craftable item is listed, its recipe is missing from the source:
  check the wiki, and report it.
- Spot-check about 5 recipes that the patch notes mention, and about 5 random ones, against the wiki
  (`https://nomanssky.fandom.com/api.php?action=parse&page=<Page>&prop=wikitext&format=json`, the
  `{{Craft|...}}` and refining templates). `npm run data:check` compares all values with the wiki. The wiki can lag
  behind the game: where they differ, the game data wins unless you find proof that the extraction is wrong.

Change the scope only in `data/scope.json` (`includeFiles`, `includeIds`, `excludeIds`, `ingredientUses`, `names`).
A warning "both called" with different recipes means two items lose one: give one of them a name in `names`. Never edit the generated
files by hand. Put a hand-made item or recipe that the game data does not have in `data/manual/`, and say why in
your report.

Keep `data/usage.json` (community usages) in step too: delete the entries of removed items.

Keep `data/acquisition.json` (where each item is found) in step: delete the entries of removed items, and add an
entry for each new item that no recipe makes, based on its `Description` in the source JSON. Mark an entry
`"unverified": true` when the description does not confirm it. See "Where items are found" in data/README.md.

## 4. Write and verify

1. `npm run data:update -- --ref <sha>`. It writes data/ and fetches icons for new items into public/assets/.
2. Delete icons in public/assets/ that no item uses any more (the removed items).
3. `npm test`, then `npm run build`.
4. If you can, open the map (`npm run dev`) and look at a few new items.

## 5. Report

Tell the user: the game version and source commit, the counts before and after, the notable added and removed
items, the value changes, what you checked and how, anything you could not confirm, and every scope change you
made. Do not commit unless the user asks.
