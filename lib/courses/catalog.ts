import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cache } from "react";
import { createSearchIndex } from "../search/bm25";
import { validateCourses, type Course } from "./validate";

function loadCatalog() {
  const path = join(process.cwd(), "data", "courses.json");
  let data: unknown;

  try {
    data = JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/u, ""));
  } catch (cause) {
    throw new Error("Could not read data/courses.json as JSON", { cause });
  }

  const courses = validateCourses(data);
  let earliest: Course["collected_at"] | null = null;
  let latest: Course["collected_at"] | null = null;
  for (const { collected_at } of courses) {
    const date = Date.parse(collected_at);
    if (earliest === null || date < Date.parse(earliest)) earliest = collected_at;
    if (latest === null || date > Date.parse(latest)) latest = collected_at;
  }

  return {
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
