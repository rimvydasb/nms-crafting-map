# Game data

This folder holds the items, values and recipes shown on the crafting map. This document says where the data
comes from, what the last update changed, and how to update it again after a new No Man's Sky update.

## Where the data comes from

| File                                       | What it is                                                                             | Edited by                                        |
| ------------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `items.json`, `recipes.json`               | Items (name, type, type label, value in units, icon) and crafting and refining recipes | `npm run data:update` only. Do not edit by hand. |
| `source.json`                              | The source version that `items.json` and `recipes.json` were made from                 | `npm run data:update`                            |
| `scope.json`                               | Which game items and recipes go on the map                                             | You, or the agent                                |
| `manual/items.json`, `manual/recipes.json` | Items and recipes that the game data does not have                                     | You, or the agent                                |
| `acquisition.json`                         | Where and how each item is found: star systems, worlds, method, note                   | You, or the agent                                |
| `usage.json`                               | What items are good for, from player knowledge (community usages)                      | You, or the agent                                |
| `archive/`                                 | Old CSV files from before the move to JSON, for reference only                         | Nobody                                           |

The data is extracted from the game files, not from the wiki. The [NMSE](https://github.com/vectorcmdr/NMSE)
project (an open-source save editor) unpacks the game files with MBINCompiler and commits the result as JSON in
`Resources/json/`. `npm run data:update` downloads those files at a pinned commit and converts them.

The wiki ([nomanssky.fandom.com](https://nomanssky.fandom.com)) is only a cross-check. It lags behind the game.
When the wiki and the game data disagree, the game data wins.

## Item types

Each item has a `type`, one of `resource`, `product`, `technology`, `building`, `curiosity`, `trade-good` and
`food`. The map filters by it. `npm run data:update` derives it from the game's tables (`itemTypeOf()` in
`scripts/lib/convertGameData.ts`):

| Type         | Game data                                                                                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resource`   | Substances (Raw Materials, and records with only a substance Category, e.g. Pugneum, Nanite Cluster)                                                        |
| `product`    | Products: Component, Consumable, CustomisationPart, Tradeable in the Products file (Circuit Board), and seeds and plants (groups Plantable Seed, Orb Plant) |
| `technology` | Technology files and records with a `Teach` field (installed technology and upgrades), and corvette parts (Corvette file)                                   |
| `building`   | ProductCategory BuildingPart (base parts) and Maintenance objects (locks, chests)                                                                           |
| `curiosity`  | ProductCategory Curiosity, SpaceSalvage, ExhibitBone                                                                                                        |
| `trade-good` | The Trade file, and Tradeable items outside the Products file (Star Silk, Living Pearl)                                                                     |
| `food`       | The Food file (cooking)                                                                                                                                     |

Items in `manual/items.json` need a `type` too.

## Last change: 2026-12-19, items that only other recipes need

The source did not change (NMSE `47c1d1906b`, game version 7.16, after Forsaken 7.10). The scope grew:
`ingredientUses` (rule 4 below) adds every item that a crafting recipe of the game needs, with the recipes that
use it.

|         | Before | After |
| ------- | ------ | ----- |
| Items   | 167    | 326   |
| Recipes | 439    | 573   |

- **25 items that are only found, bought or looted**, for example Convergence Cube, Wiring Loom, Ancient Key,
  Trident Key, Crystallised Heart, Salvaged Glass, Gravitino Ball, Sac Venom, Geknip, Star Silk, Counterfeit
  Circuits, Harmonic Brain, Viral Heart, Reactor Core and Condensed Stellar Ice.
- **134 crafted items that use them**: Exosuit, Multi-Tool, starship, freighter and Exocraft technologies and
  upgrades (80 of them need Wiring Loom), Atlas Seeds, expedition items, two corvette parts and three base parts.
- **Left out** (`excludeIds`): the repairs of damaged starship and Multi-Tool slots, and Obsolete Technology. They
  are not things you make.
- **Renamed** (`names`): the sunken chest that the game also calls "Trident Key" is "Trident Key Lock"; "Elixir of
  Bloodpr_0" (the name ends in a portal glyph code) is "Elixir of Blood".
- Technologies have no value in units, so the map shows none for them.
- `acquisition.json` has an entry for each new item: where it is found for the 25 found items, and where the
  blueprint comes from for the crafted ones. Most of them are marked `unverified`: the game text does not say where
  to look, and they come from community guides.

## Update before that: 2026-12-13

- Game version: **7.16 "Holiday"**, which comes after the Forsaken update (7.10).
- Source: NMSE commit `47c1d1906b` (2026-12-10, "Build 1.7.4 (7.16 Holiday)").
- Before this update, the data came from a wiki scraper and was older than the Waypoint update (Oct 2022).

|         | Before | After |
| ------- | ------ | ----- |
| Items   | 130    | 167   |
| Recipes | 363    | 439   |

### Added: 37 items and 87 recipes

- **Resources:** Quartzite, Activated Quartzite, Lithium, Methane, Basalt, Crystallised Helium, Polished Stone,
  Atlantideum, Comet Dust, Isotopic Dust, Gelatinous Fibres and Liquid Sun.
- **Plant seeds:** Echinocactus, Frostwort, Fungal Cluster, Gamma Weed, Gravitino Host, Gutrot Flower, Mordite
  Root, Nipnip, Solar Vine, Star Bramble, Venom Urchin and Albumen Pearl Orb. Also Nipnip Buds.
- **Products:** Warp Hypercore, Projectile Ammunition, Deep-space Lure, Seeds of Glass and Frigate Fuel (50, 100
  and 200 tonnes).
- **Curiosities that refine into nanites or are crafting inputs:** Storm Crystal, Radiant Shard, Tainted Metal,
  Vile Spawn, Cursed Dust, Fragmented Qualia, Hyaline Brain, Inverted Mirror, Korvax Casing, Living Water,
  Impossible Membrane, Pulsating Core, Consciousness Bridge, Corrupted Ichor and Flesh Rope.
- **New refiner routes:** for example 2 Quartzite → 4 Chromatic Metal, 1 Methane + 1 Oxygen → 1 Nitrogen, and
  1 Lithium + 1 Pure Ferrite → 2 Pyrite.

### Removed: 10 items and 11 recipes

The game no longer has these items: Ammonium Salt, Plutonium, Thamium9, Magmox, Power Gel, Power Canister,
Power Reservoir, Suspension Fluid, Electron Vapour and Oxygen Capsule. Their icons were deleted too.

### Recipes that changed

| Recipe                                    | Before        | After         |
| ----------------------------------------- | ------------- | ------------- |
| Cadmium → Chromatic Metal (refiner)       | 1 Cadmium → 1 | 2 Cadmium → 1 |
| Di-hydrogen Jelly → Di-hydrogen (refiner) | 1 → 50        | 1 → 40        |
| Creature Pellets (crafting)               | 60 Carbon → 1 | 60 Carbon → 5 |

### Values that changed

- **Stellar metals:** the game cut their prices in the Waypoint update (2022). For example, Chromatic Metal
  went from 245 to 88, Copper from 121 to 41 and Activated Indium from 949 to 165.
- **Other items:** Larval Core 65,000 (it had no value), Hadal Core 97,500, Hypnotic Eye 60,000,
  Crystal Sulphide 7,800 and Living Pearl 5,050.
- **Nanite Cluster:** it now has the game's base value of 20 units. Nanites are a currency of their own, so do
  not treat this number as a price in units.

### Checks done

- 352 of the 363 old recipes match the game data exactly. The other 11 are the removals and the recipe changes
  above.
- The crafting amounts match the wiki (Creature Pellets, Projectile Ammunition).
- The items in scope that have no recipe were checked on the wiki. They are obsolete (Sodium Diode, Oxygen
  Filter, Advanced Ion Battery) or can only be bought or salvaged (Wiring Loom, Repair Kit).
- `npm test` and `npm run build` pass.
- The map was opened in a browser: all 167 icons load, the new items and their links show, the removed items
  are gone, and the console has no errors.

## How to update again

### With Claude Code (recommended)

Ask Claude Code to "update the game data". It follows
[`.claude/skills/update-game-data/SKILL.md`](../.claude/skills/update-game-data/SKILL.md). The agent:

1. Finds the newest game version in the official release log.
2. Finds the newest NMSE commit with data from that version. If NMSE has not caught up yet, it stops and tells
   you.
3. Does a dry run and reviews every change. It checks removals against the patch notes and the wiki, keeps
   placeholder items off the map, and spot-checks recipes.
4. Writes the data, deletes unused icons, then runs `npm test` and `npm run build`.
5. Reports what changed and what it could not confirm. It commits only when you ask.

### By hand

1. **Find the source commit.** List NMSE's recent data commits. A commit named "Update DB to X.YZ" is a
   game-data update.

   ```sh
   gh api "repos/vectorcmdr/NMSE/commits?path=Resources/json&per_page=10" \
     --jq '.[]|.sha[0:10]+" "+.commit.author.date+" "+(.commit.message|split("\n")[0])'
   ```

2. **Do a dry run.** This changes no files. Without `--ref`, the script uses NMSE's newest commit.

   ```sh
   npm run data:update -- --ref <commit> --dry-run
   ```

   It prints the items added and removed, the values changed, the recipes added and removed, and warnings.

3. **Review the output.**

   - Every removed item should be in the patch notes, or the wiki should mark it `{{Obsolete}}`.
   - Added items must be real inventory items. Put placeholders, such as names that contain `%name%`, in
     `excludeIds` in `scope.json`.
   - The warning "left out, in no recipe" is usually correct. If a craftable item is in that list, check its
     recipe on the wiki.

4. **Write the data.** This writes `items.json`, `recipes.json` and `source.json`, and downloads icons for new
   items to `public/assets/`.

   ```sh
   npm run data:update -- --ref <commit>
   ```

5. **Delete the icons that no item uses any more**, then test and look at the map:

   ```sh
   npm test
   npm run build
   npm run dev      # open http://localhost:5173 and filter on a few new items
   ```

6. **Optional:** compare the values with the wiki. Differences are normal where the wiki lags behind the game.

   ```sh
   npm run data:check
   ```

## What items are used for (`usedFor` and `usage.json`)

Each item in `items.json` has `usedFor`: the usages that the game data defines. `npm run data:update` derives them
from every source file, also from items that are not on the map (base parts, technologies, damaged slots). The
item panel shows them under "What it's for". The vocabulary is `GAME_USAGES` in `src/domain/usage.ts`.

| Usage           | Where it comes from in the game data                                                          |
| --------------- | --------------------------------------------------------------------------------------------- |
| `crafting`      | `RequiredItems` of a product, curiosity, food or other non-technology item                    |
| `technology`    | `RequiredItems` of a technology or upgrade (the technology files, or an item with `Teach`)    |
| `building`      | `RequiredItems` of a base part (`Buildings`), space station part (`Station`) or corvette part |
| `repair`        | `RequiredItems` of a damaged starship or Multi-Tool slot (`SHIPSLOT_DMG*`, `WEAPSLOT_DMG*`…)  |
| `refining`      | Ingredient of a refiner recipe in `Recipes.json`                                              |
| `nanites`       | Ingredient of a refiner recipe that makes Nanite Cluster (`TECHFRAG`)                         |
| `cooking`       | Ingredient of a Nutrient Processor recipe                                                     |
| `creature-bait` | Ingredient of a `UI_COOK_BAIT` recipe (they make Creature Pellets)                            |
| `planting`      | The item's group is "Plantable Seed"                                                          |
| `recharge`      | Listed in a technology's `ChargeBy`                                                           |
| `ammunition`    | A technology's `AmmoId`                                                                       |
| `consumable`    | The item's `Consumable` flag                                                                  |
| `egg-modifier`  | The item's `EggModifierIngredient` flag                                                       |
| `selling`       | The item's `GoodForSelling` flag                                                              |

`Station` is read only for these usages (`usageFiles` in `scope.json`): its items never go on the map.

Checked and not used:

- The items' own `Usages` field (`HasUsedToCraft` and others) is not reliable. For example, seeds and the Save
  Point have `HasUsedToCraft`, but no recipe uses them.
- `TradeCategory: SpecialShop` says where an item is bought, not what it is for.
- `Egg Modifiers.json.tbc` is unfinished upstream (24 items, against 116 with the `EggModifierIngredient` flag).
- No table links items to missions, settlements, NPC gifts or fishing bait. `Rewards.json` and
  `Settlement Perks.json` have no item costs.

`usage.json` holds what the game files cannot say, keyed by item id: `uses` from `COMMUNITY_USAGES`
(`money-route`, `early-game`, `keep-stocked`, `sell-only`, `do-not-sell`, `expedition`) and an optional `note`. The
panel shows these with a dashed border, marked as player knowledge. `npm test` checks the ids and values.

## Where items are found (`acquisition.json`)

The item panel shows, for the selected item, how to get it besides crafting and refining. The entries are keyed
by item id and use the fixed vocabularies in `src/domain/acquisition.ts`:

- `methods`: `mined`, `picked`, `farmed`, `dug`, `ship-mined`, `extracted`, `creature`, `looted`, `salvaged`,
  `bought`, `rewarded`. "Crafted" and "Refined" are not listed: the panel takes them from the recipes.
- `systems`: star colours (`yellow`, `red`, `green`, `blue`, `purple`) or `dissonant`. Leave it out for any system.
- `worlds`: planet types, e.g. `lush`, `frozen`, `ocean`, `gas-giant`, `stormy`, `ruined`, `any`.
- `locations`: e.g. `surface`, `caves`, `underwater`, `atmosphere`, `asteroids`, `derelict-freighter`.
- `note`: free text, where to look.
- `unverified: true`: the game's own item description does not confirm the entry. The panel says so.

The entries are based on the item descriptions in the game files (the `Description` field in NMSE's JSON).
Every item that no recipe makes must have an entry: `npm test` checks this. When an update removes an item,
`npm run data:update` refuses to write until its entry is deleted here too.

## Scope rules (`scope.json`)

The converter (`scripts/lib/convertGameData.ts`) puts these on the map:

1. Every refiner recipe in the game, but no cooking recipes, with all the items they use.
2. All the items in the files named in `includeFiles` (now `Products` and `Raw Materials`), and the items in
   `includeIds` (now Creature Pellets, Save Point and the five frigate upgrades).
3. The crafting recipe of each item on the map, and the items that recipe needs. This step repeats until it
   adds nothing new.
4. With `ingredientUses: true`: every game item that some crafting recipe needs, but that steps 1–3 did not put on
   the map, goes on the map with every crafting recipe that uses it, from any item file. Example: Convergence Cube,
   which only the Advanced Translator (a technology) needs. The other inputs of those recipes are then on the map
   already, or are such items too, so this step runs once.
5. It leaves out the items in `excludeIds`, the recipes that use them, and every item that is in no recipe. Trade
   goods that no recipe uses are left out this way.

`names` gives an item another name, by game id, for broken game names and for two items with one name. Two items
with the same name and the same recipe (such as the colour variants of Aeron Drive) become one item.

The crafting amounts come from the game data. An item's `RequiredItems` are for `DefaultCraftAmount` crafts,
and each craft makes `CraftAmountMultiplier` items. For example, Projectile Ammunition takes 2 Ferrite Dust × 25
crafts = 50 Ferrite Dust, and makes 25 × 50 = 1250.

Values are the game's `BaseValueUnits`, but only when the currency is units.

## If NMSE stops updating

The converter only needs NMSE-style JSON: item files with `Id`, `Name`, `BaseValueUnits` and `RequiredItems`,
and a `Recipes.json`. If NMSE stops updating, you can make the same files yourself. Extract the game's `.pak`
files with `hgpaktool` and convert the `.mbin` files with
[MBINCompiler](https://github.com/monkeyman192/MBINCompiler), as NMSE's
[extractor](https://github.com/vectorcmdr/NMSE/blob/main/docs/dev/extractor.md) does. Then point
`source.repo` in `scope.json` at the new repository. AssistantNMS data is not an option: it has not been
updated since August 2025.
