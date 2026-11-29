import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { cache } from "react";
import { createSearchIndex } from "../search/bm25.ts";
import { privateRuntime } from "../server/private-runtime.ts";
import { isPrivateCatalogMode, type CatalogMode } from "./mode.ts";
import { readAcquisitionReview } from "./acquisition-review.ts";
import { validateCourses, type Course } from "./validate.ts";
import type { CourseSource } from "../../scripts/import/types.ts";
import { loadPublishedCourseEvidence } from "./evidence.ts";

function hasProductionCourses() {
  try {
    const bytes = readFileSync(join(process.cwd(), "data", "courses.json"));
    const data: unknown = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/u, ""));
    return Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

export function catalogMode(): CatalogMode {
  if (privateRuntime()) {
    const mode = process.env.TOROB_CATALOG;
    return isPrivateCatalogMode(mode) ? mode : "production";
  }
  if (hasProductionCourses()) return "production";
  return process.env.TOROB_PUBLIC_DEMO === "false" ? "production" : "demo";
}

function loadCatalog() {
  const mode = catalogMode();
  const isPrivate = privateRuntime();
  if (!isPrivate && mode !== "production" && mode !== "demo") {
    throw new Error("Restricted catalog modes are unavailable outside private development");
  }
  const files = {
    production: "courses.json", reference: "staging/courses.sample.json",
    demo: "demo/courses.demo.json", acquisition: "staging/courses.acquisition-review.json",
  };
  const bytes = readFileSync(join(process.cwd(), "data", files[mode]));
  const data: unknown = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/u, ""));
  const review = mode === "acquisition" ? readAcquisitionReview(data) : undefined;
  let courses = review?.courses ?? validateCourses(data);
  let attribution: CourseSource["attribution"] | undefined;
  if (mode === "reference") {
    const manifest = JSON.parse(readFileSync(join(process.cwd(), "data/staging/courses.sample.attribution.json"), "utf8")) as CourseSource["attribution"] & {
      catalog_sha256: string; records: { course_id: string; source_url: string }[];
    };
    const coverage = new Map(manifest.records.map((record) => [record.course_id, record.source_url]));
    if (manifest.catalog_sha256 !== createHash("sha256").update(bytes).digest("hex") || manifest.license !== "CC-BY-4.0" ||
        !manifest.source_url.startsWith("https://github.com/EbookFoundation/free-programming-books/blob/") ||
        manifest.license_url !== "https://creativecommons.org/licenses/by/4.0/" ||
        coverage.size !== courses.length || courses.some((course) => URL.parse(coverage.get(course.id) ?? "")?.href !== course.source_url)) {
      throw new Error("Reference catalog attribution does not match its snapshot");
    }
    attribution = manifest;
    courses = courses.map((course) => ({ ...course, price_toman: null, original_price_toman: null }));
  }
  let earliest: Course["collected_at"] | null = null;
  let latest: Course["collected_at"] | null = null;
  for (const { collected_at } of courses) {
    const date = Date.parse(collected_at);
    if (earliest === null || date < Date.parse(earliest)) earliest = collected_at;
    if (latest === null || date > Date.parse(latest)) latest = collected_at;
  }

  return {
    mode,
    attribution,
    evidence: mode === "production" ? loadPublishedCourseEvidence(createHash("sha256").update(bytes).digest("hex"), courses) : undefined,
    observedPrices: review?.observations,
    courses,
    size: courses.length,
    earliest,
    latest,
    ...createSearchIndex(courses),
  };
}

let snapshot: ReturnType<typeof loadCatalog> | undefined;

export const getCourseCatalog = cache(() => {
  try {
    snapshot ??= loadCatalog();
    return { ok: true, catalog: snapshot } as const;
  } catch (error) {
    console.error("Torob Learn catalog failed to load", error);
    return { ok: false } as const;
  }
});
