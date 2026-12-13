import path from "path";
import type { Plugin } from "vite";
import { formatIssues, validateGameData, ValidationIssue } from "../src/domain/validate.ts";
import { DATA_FILES, findMissingImages, readSourceData } from "./lib/sourceData.ts";

const VIRTUAL_ID = "virtual:game-data";
const RESOLVED_ID = "\0" + VIRTUAL_ID;

/** Reads, merges and validates data/. Throws with a readable list of problems when the data is invalid. */
function loadValidatedData() {
  const data = readSourceData();
  const issues: ValidationIssue[] = [
    ...validateGameData(data),
    ...findMissingImages(data).map((item) => ({
      path: `item "${item.id}"`,
      message: `icon public/assets/${item.image} does not exist`,
    })),
  ];
  if (issues.length) {
    throw new Error(`Invalid game data (${issues.length} problems):\n${formatIssues(issues)}`);
  }
  return data;
}

/**
 * Provides `import gameData from "virtual:game-data"`: the merged and validated contents of data/.
 * Invalid data fails `vite build` and shows an error overlay in `vite` dev. Editing data/ reloads the page.
 */
export function gameDataPlugin(): Plugin {
  const files = DATA_FILES.map((f) => path.resolve(f));
  return {
    name: "game-data",
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) {
        return undefined;
      }
      files.forEach((f) => this.addWatchFile(f));
      return `export default ${JSON.stringify(loadValidatedData())};`;
    },
    configureServer(server) {
      server.watcher.add(files);
      server.watcher.on("change", (file) => {
        if (!files.includes(path.resolve(file))) {
          return;
        }
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) {
          server.moduleGraph.invalidateModule(mod);
        }
        server.ws.send({ type: "full-reload" });
      });
    },
  };
}
