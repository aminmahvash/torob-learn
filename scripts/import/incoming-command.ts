
import { readFile, readdir } from "node:fs/promises";
import { parseArgs } from "node:util";
import { readAcquisitionReview } from "../../lib/courses/acquisition-review.ts";
import { validateCourses } from "../../lib/courses/validate.ts";
import { readJson, sha256, staging, writeJson } from "./files.ts";
import { adaptIncoming } from "./incoming.ts";

const { values } = parseArgs({ options: { merge: { type: "boolean" } } });
const incoming = new URL("../../data/incoming/", import.meta.url);
const filenames = ["acquisition.report.json", "categories.json", "course.manual.template.json", "courses.evidence.json",
  "courses.manual.json", "providers.json", "REVIEW.md", "schema.json", "skipped-urls.json", "topics.json"];
const stage = (name: string) => new URL(name, staging);
const manualFile = stage("courses.manual.json");
const actual = await readdir(incoming);
if (filenames.some((name) => !actual.includes(name))) throw new Error("The incoming acquisition package is incomplete.");
const [raw, evidence, previous, index, skipped, sourceHashes] = await Promise.all([
  readJson(new URL("courses.manual.json", incoming)), readJson(new URL("courses.evidence.json", incoming)),
  readJson(manualFile), readJson(stage("courses.sample.json")), readJson(new URL("skipped-urls.json", incoming)),
  Promise.all(filenames.map(async (file) => [file, sha256(await readFile(new URL(file, incoming)))] as const)),
]);
const source = Object.fromEntries(sourceHashes);
if (source["courses.manual.json"] !== raw.hash || source["courses.evidence.json"] !== evidence.hash ||
    source["skipped-urls.json"] !== skipped.hash) throw new Error("Incoming data changed during import.");
const result = adaptIncoming(raw.value, evidence.value, previous.value, validateCourses(index.value));
readAcquisitionReview(result.preview);

await writeJson(stage("courses.incoming.normalized.json"), result.normalized);
await writeJson(stage("courses.acquisition-review.json"), result.preview);
if (values.merge && result.summary.appended) {
  if ((await readJson(manualFile)).hash !== previous.hash) throw new Error("Manual staging changed during import. Retry against the latest input.");
  await writeJson(manualFile, result.manual);
}
await writeJson(stage("courses.incoming.report.json"), {
  incoming_sha256: source, index_sha256: index.hash,
  manual_before_sha256: previous.hash, manual_after_sha256: (await readJson(manualFile)).hash,
  manual_merge_applied: values.merge === true,
  skipped_in_source: Array.isArray(skipped.value) ? skipped.value.length : null,
  summary: result.summary, records: result.audit,
});
console.log(JSON.stringify(result.summary, null, 2));
