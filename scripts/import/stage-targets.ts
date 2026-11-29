import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { validateCourses } from "../../lib/courses/validate.ts";
import { readJson, sha256, staging, writeJson } from "./files.ts";
import { readSubmittedTargets } from "./submitted-targets.ts";

const { values } = parseArgs({ options: { input: { type: "string" } } });
if (!values.input) throw new Error("Supply the pasted course list with --input");

const [input, index] = await Promise.all([
  readFile(values.input),
  readJson(new URL("courses.sample.json", staging)),
]);
const targets = readSubmittedTargets(new TextDecoder("utf-8", { fatal: true }).decode(input), validateCourses(index.value));
const counts = {
  submitted: targets.length,
  matched_provider_domain: targets.filter((entry) => entry.provider_id !== null).length,
  existing_index_reference: targets.filter((entry) => entry.indexed_reference !== null).length,
  duplicate_url: targets.filter((entry) => entry.duplicate_of_row !== null).length,
  by_url_kind: Object.fromEntries(Object.entries(Object.groupBy(targets, (entry) => entry.target_kind))
    .map(([kind, entries]) => [kind, entries?.length ?? 0])),
};

await writeJson(new URL("acquisition.targets.json", staging), {
  source: "Owner-submitted course link list",
  input_sha256: sha256(input),
  matched_index_sha256: index.hash,
  staged_at: new Date().toISOString(),
  use: "Private link review queue. Titles and URLs are submitted leads. URL classification and cross-matching are local only.",
  counts,
  targets,
});
console.log(JSON.stringify(counts, null, 2));
