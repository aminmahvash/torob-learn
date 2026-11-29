
import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { importCourseReferences } from "./catalog.ts";
import { ebookFoundation } from "./ebook-foundation.ts";

const staging = new URL("../../data/staging/", import.meta.url);
const fileName = "courses.sample.json";

async function writeJson(name: string, data: string) {
  const temporary = new URL(name + "." + randomUUID() + ".tmp", staging);
  try {
    await writeFile(temporary, data, { encoding: "utf8", flag: "wx" });
    await rename(temporary, new URL(name, staging));
  } finally {
    await rm(temporary, { force: true });
  }
}

const { values } = parseArgs({ options: { input: { type: "string" } } });
const source = ebookFoundation(values.input);
const references = await source.read();
const collectedAt = new Date().toISOString();
const { courses, provenance, omissions } = importCourseReferences(references, collectedAt);
const json = JSON.stringify(courses, null, 2) + "\n";
const sha256 = createHash("sha256").update(json).digest("hex");
const attribution = {
  ...source.attribution,
  catalog_file: fileName,
  catalog_sha256: sha256,
  collected_at: collectedAt,
  collection_method: "Markdown index import",
  submitted_references: references.length,
  imported: courses.length,
  records: provenance,
  omissions,
};

await mkdir(staging, { recursive: true });
await writeJson("courses.sample.attribution.json", JSON.stringify(attribution, null, 2) + "\n");
await writeJson(fileName, json);
console.log("Validated " + courses.length + " of " + references.length + " references. Skipped " + omissions.length + ".");
for (const omission of omissions) console.log("Line " + omission.locator + " · " + omission.reason);
console.log("Wrote data/staging/" + fileName + " and its attribution manifest.");
