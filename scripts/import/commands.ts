
import { open, rm } from "node:fs/promises";
import { parseArgs } from "node:util";
import { validateCourses, type Course } from "../../lib/courses/validate.ts";
import { importManual } from "./manual.ts";
import { linkIndexEvidence, mergeCatalog, planPublication, type RecordProvenance } from "./merge.ts";
import { jsonText, readJson, sha256, staging, writeJson } from "./files.ts";

const stage = (file: string) => new URL(file, staging);
const manualFile = stage("courses.manual.json");
const indexFile = stage("courses.sample.json");
const indexAttribution = stage("courses.sample.attribution.json");
const verificationFile = stage("courses.verification.json");
const mergedFile = stage("courses.merged.json");
const mergedProvenance = stage("courses.merged.provenance.json");
const reportFile = stage("catalog.publish.report.json");
const production = new URL("../../data/courses.json", import.meta.url);

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

async function manualInput() {
  const input = await readJson(manualFile);
  return { input, ...importManual(input.value) };
}

async function manualCommand() {
  const report = stage("courses.manual.report.json");
  const normalized = stage("courses.manual.normalized.json");
  try {
    const { input, entries, issues } = await manualInput();
    await writeJson(report, { input_sha256: input.hash, valid: issues.length === 0, records: entries.length, issues });
    if (issues.length) {
      console.error(JSON.stringify(issues, null, 2));
      throw new Error("Manual validation failed. Normalized output was left untouched.");
    }
    await writeJson(normalized, entries);
    console.log("Validated and normalized " + entries.length + " manual records.");
  } catch (error) {
    if (error instanceof SyntaxError) {
      await writeJson(report, { valid: false, records: 0, issues: [{ record: null, reason: error.message }] });
    }
    throw error;
  }
}

async function inputs() {
  const [index, attribution, verification, manual] = await Promise.all([
    readJson(indexFile), readJson(indexAttribution), readJson(verificationFile), manualInput(),
  ]);
  return {
    index, attribution, verification, manual,
    hashes: { index: index.hash, attribution: attribution.hash, verification: verification.hash, manual: manual.input.hash },
  };
}

function indexSource(attribution: unknown, catalogHash: string) {
  if (!object(attribution) || attribution.catalog_sha256 !== catalogHash || attribution.license !== "CC-BY-4.0" ||
      typeof attribution.source_url !== "string" || typeof attribution.license_url !== "string" ||
      typeof attribution.creator !== "string" || typeof attribution.modifications !== "string") {
    throw new Error("Index attribution is invalid or its checksum does not match the index catalog");
  }
  const { records, omissions, ...source } = attribution;
  return { source, records, omissions };
}

async function mergeCommand() {
  const data = await inputs();
  if (data.manual.issues.length) throw new Error("Manual input is invalid. Run npm run import:manual-courses for the validation report.");
  const attribution = indexSource(data.attribution.value, data.index.hash);
  const index = linkIndexEvidence(validateCourses(data.index.value), attribution.records, data.verification.value);
  const merged = mergeCatalog(index, data.manual.entries);
  const output = {
    catalog_sha256: sha256(jsonText(merged.courses)), input_checksums: data.hashes,
    index_source: attribution.source, index_omissions: attribution.omissions,
    records: merged.provenance, skipped_conflicts: merged.skippedConflicts,
  };
  await writeJson(mergedProvenance, output);
  await writeJson(mergedFile, merged.courses);
  const conflicts = merged.provenance.filter((entry) => entry.conflicts.length).length + merged.skippedConflicts.length;
  console.log("Validated " + merged.courses.length + " candidate records. Conflicted records: " + conflicts + ".");
}

function candidateProvenance(rows: unknown): RecordProvenance[] {
  if (!Array.isArray(rows)) throw new Error("Candidate provenance is missing its record array");
  return rows.map((entry: unknown) => {
    if (!object(entry) || typeof entry.course_id !== "string" || typeof entry.source_url !== "string" ||
        !object(entry.verification) || !Array.isArray(entry.conflicts) ||
        !entry.conflicts.every((conflict: unknown) => typeof conflict === "string") ||
        (entry.index !== null && (!object(entry.index) || !object(entry.index.record))) ||
        (entry.manual_snapshot !== null && (!object(entry.manual_snapshot) ||
          typeof entry.manual_snapshot.id !== "string" || typeof entry.manual_snapshot.source_url !== "string"))) {
      throw new Error("Invalid candidate provenance record");
    }
    // The publication planner validates the complete verification object against its schema.
    return entry as unknown as RecordProvenance;
  });
}

async function loadCandidate() {
  const [candidate, provenance, data] = await Promise.all([readJson(mergedFile), readJson(mergedProvenance), inputs()]);
  if (!object(provenance.value) || provenance.value.catalog_sha256 !== candidate.hash ||
      JSON.stringify(provenance.value.input_checksums) !== JSON.stringify(data.hashes) || data.manual.issues.length ||
      !Array.isArray(provenance.value.skipped_conflicts)) {
    throw new Error("Candidate or input checksums differ. Run npm run catalog:merge again.");
  }
  const attribution = indexSource(data.attribution.value, data.index.hash);
  const courses = validateCourses(candidate.value);
  const records = candidateProvenance(provenance.value.records);
  // Recompute the deterministic merge so a hand edit to the candidate or sidecar cannot bypass the gates.
  const rebuilt = mergeCatalog(
    linkIndexEvidence(validateCourses(data.index.value), attribution.records, data.verification.value),
    data.manual.entries,
  );
  if (jsonText(rebuilt.courses) !== jsonText(courses) || jsonText(rebuilt.provenance) !== jsonText(records) ||
      jsonText(rebuilt.skippedConflicts) !== jsonText(provenance.value.skipped_conflicts)) {
    throw new Error("Candidate differs from the validated merge. Run npm run catalog:merge again.");
  }
  const plan = planPublication(courses, records);
  return { candidate, provenance, courses, records, plan, index: attribution.source, skipped: rebuilt.skippedConflicts };
}

async function publishCommand(apply: boolean) {
  const current = await readJson(production);
  const result = await loadCandidate();
  const eligible = result.plan.eligible;
  const currentCourses = validateCourses(current.value);
  const promotedIds = eligible.map((course) => course.id);
  const retainedIds = new Set(promotedIds);
  const snapshot = {
    production_sha256: current.hash,
    candidate_sha256: result.candidate.hash,
    provenance_sha256: result.provenance.hash,
    eligible_ids: promotedIds,
  };
  const counts = {
    production_before: currentCourses.length, candidate: result.courses.length,
    eligible: eligible.length, excluded: result.plan.excluded.length + result.skipped.length,
    would_remove: currentCourses.filter((course) => !retainedIds.has(course.id)).map((course) => course.id),
  };

  if (!apply) {
    await writeJson(reportFile, { mode: "dry-run", snapshot, ...counts, promoted: 0,
      exclusions: [...result.plan.excluded, ...result.skipped] });
    console.log(JSON.stringify({ ...snapshot, ...counts, promoted: 0 }, null, 2));
    return;
  }
  const previous = (await readJson(reportFile)).value;
  if (!object(previous) || previous.mode !== "dry-run" || jsonText(previous.snapshot) !== jsonText(snapshot)) {
    throw new Error("Run a fresh dry-run before applying: candidate, evidence, or production changed.");
  }
  if (!eligible.length) {
    console.log("No eligible records. Production was not changed.");
    return;
  }
  const lock = new URL(".catalog.publish.lock", production);
  const handle = await open(lock, "wx");
  try {
    if ((await readJson(production)).hash !== current.hash) throw new Error("Production hash changed since the dry-run");
    const validated = validateCourses(eligible);
    const catalogHash = sha256(jsonText(validated));
    // Install the content-addressed provenance first. The catalog's atomic rename then selects it by checksum.
    await writeJson(new URL("provenance/" + catalogHash + ".json", production), {
      catalog_sha256: catalogHash, index_source: result.index,
      records: result.records.filter((record) => retainedIds.has(record.course_id)),
    });
    await writeJson(production, validated);
    console.log(JSON.stringify({ ...counts, promoted: validated.length, production_sha256: catalogHash }, null, 2));
  } finally {
    await handle.close();
    await rm(lock, { force: true });
  }
}

const command = process.argv[2];
const args = parseArgs({ args: process.argv.slice(3), options: { "dry-run": { type: "boolean" }, apply: { type: "boolean" } } });
if ((args.values.apply && args.values["dry-run"]) ||
    (command !== "publish" && (args.values.apply || args.values["dry-run"]))) {
  throw new Error("Use --dry-run or --apply with catalog:publish");
}
switch (command) {
  case "manual": await manualCommand(); break;
  case "merge": await mergeCommand(); break;
  case "validate": {
    const result = await loadCandidate();
    const coverage = (courses: Course[], keys: (course: Course) => string[]) => {
      const counts: Record<string, number> = Object.create(null);
      for (const key of courses.flatMap(keys)) counts[key] = (counts[key] ?? 0) + 1;
      return counts;
    };
    console.log(JSON.stringify({ records: result.courses.length, eligible: result.plan.eligible.length,
      providers: coverage(result.courses, (course) => [course.provider_id ?? course.provider]),
      topics: coverage(result.courses, (course) => course.topic_ids ?? []),
    }, null, 2));
    break;
  }
  case "publish": await publishCommand(args.values.apply === true); break;
  default: throw new Error("Expected manual, merge, validate or publish");
}
