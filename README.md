# No Man's Sky - Crafting Map

Painless visual representation for every possible crafting and recipe combination for any item with usage in the game (searchable)

[![Supported by the No Man's Sky Community Developers & Designers](https://raw.githubusercontent.com/NMSCD/About/master/badge/green-ftb.svg)](https://github.com/NMSCD)

Live page: [nmscd.com/crafting-map](https://nmscd.com/crafting-map/)

This fork on GitHub Pages: [rimvydasb.github.io/nms-crafting-map](https://rimvydasb.github.io/nms-crafting-map/)

originally created by [@akupiec](https://github.com/akupiec)



## Development

Requires Node.js and npm. Dev server and build use [Vite](https://vite.dev).

```sh
npm install
npm run dev      # dev server at http://localhost:5173, reloads on code and data/ changes
npm run build    # production build into dist/ (deployed to GitHub Pages)
npm run serve    # build, then serve dist/ at http://localhost:4173
npm test         # prettier, type check, eslint, unit tests
```

### Game data

Items, values and recipes come from the game files, as extracted by [NMSE](https://github.com/vectorcmdr/NMSE).
`data/source.json` names the version in use. See [data/README.md](data/README.md) for what the last update changed
and the full update process. To update after a game update, ask Claude Code to "update the game
data": it follows `.claude/skills/update-game-data/SKILL.md`. By hand:

```sh
npm run data:update -- --dry-run          # show what would change (newest NMSE commit)
npm run data:update -- --ref <commit>     # write data/ and fetch icons of new items
npm run data:check                        # compare values with the wiki (the wiki can lag behind the game)
```

### Project structure

```
index.html                 page entry (Vite)
vite.config.ts             Vite + vitest config
data/                      source of truth for items and recipes, bundled into the app by Vite
  items.json, recipes.json   generated from the game files by `npm run data:update`; do not edit by hand
  source.json                which game data version they were generated from
  scope.json                 which game items and recipes go on the map
  manual/                    hand-added items and recipes; never touched by `data:update`
  archive/                   old CSV files, for reference only
public/assets/             item icons, served as-is
scripts/
  vite-plugin-game-data.ts   merges + validates data/ for `import gameData from "virtual:game-data"`
  update-game-data.ts        downloads the game data and regenerates data/ (`npm run data:update`)
  lib/convertGameData.ts     the conversion and scope rules (pure, tested)
  check-wiki-values.ts       compares item values with the wiki, lists obsolete items (`npm run data:check`)
src/
  domain/                    data layer: types, validation, RecipeGraph, search. No D3, no DOM.
  data/                      creates the RecipeGraph from the bundled data
  graph/                     presentation layer: view model, geometry and D3 rendering
  UI/                        Preact menu and tooltip
  styles/                    CSS
tests/                     vitest unit tests, plus a test that validates the real data/
dist/                     build output (not committed)
```

Invalid data (unknown items, duplicate ids or recipes, bad quantities, missing icons) fails `npm run build`
and shows an error overlay in `npm run dev`.

### Adding an item or recipe

1. Add the icon to `public/assets/` (e.g. `my_item.png`).
2. Add the item to `data/manual/items.json`:
   ```json
   { "id": "my_item", "name": "My Item", "itemSpecialKind": "Special", "typeLabel": "Component",
     "value": 1000, "image": "my_item.png", "wikiPath": "/wiki/My_Item" }
   ```
   `id` is lower_snake_case and must never change once used. `value` and `wikiPath` may be `null`.
3. Add recipes to `data/manual/recipes.json`, with any number of inputs:
   ```json
   { "type": "crafting",
     "inputs": [{ "item": "chromatic_metal", "quantity": 25 }, { "item": "carbon", "quantity": 10 }],
     "output": { "item": "my_item", "quantity": 1 } }
   ```
4. Run `npm test` (or watch `npm run dev`, which reloads with the new data).

All arrows on the map are curved and point from ingredient to product. When two items are made from each other, the map shows two arrows bending to opposite sides.
