// Write memes/text-catalog.yaml from Text Meme Wall rows saved by ArtifactData
// (one JSON file per row, named <id>.json). Only rows Joe marked `kept` go in.
// Usage: pnpm tsx scripts/exportTextCatalog.ts memes/text-wall/rows/templates
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stringify as toYaml } from "yaml";
import { config } from "../src/config.ts";

const rowsFolder = process.argv[2];
if (!rowsFolder) throw new Error("usage: pnpm tsx scripts/exportTextCatalog.ts <rows folder>");

const keptTemplates = readdirSync(rowsFolder)
  .filter((fileName) => fileName.endsWith(".json"))
  .sort()
  .map((fileName) => ({ id: fileName.replace(/\.json$/, ""), ...JSON.parse(readFileSync(join(rowsFolder, fileName), "utf8")) }))
  .filter((row) => row.status === "kept" && row.kind === "text")
  .map((row) => ({ id: row.id, text: row.text, goodFor: row.goodFor }));

const header = "# Homer text meme templates. Written by scripts/exportTextCatalog.ts from the Text Meme Wall.\n# Edit on the wall, not here. Private: someone else's list, never in the public repo.\n\n";
writeFileSync(config.textCatalogPath, header + toYaml(keptTemplates), "utf8");
console.log(`${keptTemplates.length} templates written to ${config.textCatalogPath}`);
