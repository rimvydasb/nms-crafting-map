import { main as itemUpdater } from "./crafting_updater.mjs";
import { main as dataBundler } from "./data_bundler.mjs";
import { main as renamer } from "./renamer.js";

await itemUpdater();
dataBundler();
renamer();
console.log("Scraped data is in temps/data.json. Run `npm run data:import` from the project root to update data/.");
