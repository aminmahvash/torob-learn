
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { priceEvidenceError, readVerification } from "../../scripts/import/verification.ts";
import type { Course } from "./validate.ts";

export type CourseEvidence = {
  availabilityAt: string | null;
  priceAt: string | null;
  verifiedDuration: boolean;
};

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function publishedCourseEvidence(value: unknown, checksum: string, courses: readonly Course[]) {
  const evidence = new Map<string, CourseEvidence>();
  if (!object(value) || value.catalog_sha256 !== checksum || !Array.isArray(value.records)) return evidence;
  const byId = new Map(courses.map((course) => [course.id, course]));
  for (const raw of value.records as unknown[]) {
    if (!object(raw) || typeof raw.course_id !== "string" || evidence.has(raw.course_id)) continue;
    const course = byId.get(raw.course_id);
    if (!course || course.source_url !== raw.source_url) continue;
    const verification = readVerification(raw.verification);
    if (verification.status !== "available" || verification.publication.status !== "approved") continue;
    const manual = raw.manual_snapshot;
    // Pure manual snapshots document checked metadata. The merged manifest does not
    // prove which source supplied duration when an index reference was also used.
    const checked = raw.index === null && course.collection_method === "manual" && object(manual) &&
      manual.id === course.id && manual.source_url === course.source_url && manual.collected_at === course.collected_at
      ? readVerification(manual.verification) : null;
    evidence.set(course.id, {
      availabilityAt: verification.checked_at,
      priceAt: (course.price_toman === null && course.original_price_toman === null) || priceEvidenceError(course, verification) ? null : course.price_toman === 0
        ? verification.free_verified_at : verification.price_verified_at,
      verifiedDuration: Boolean(checked && checked.status === "available" &&
        (checked.method === "manual_browser" || checked.method === "provider_statement" || checked.method === "provider_submission")) &&
        course.duration_minutes !== null,
    });
  }
  return evidence;
}

export function loadPublishedCourseEvidence(checksum: string, courses: readonly Course[]) {
  if (!courses.length) return new Map<string, CourseEvidence>();
  try {
    const file = readFileSync(join(process.cwd(), "data", "provenance", checksum + ".json"), "utf8");
    return publishedCourseEvidence(JSON.parse(file), checksum, courses);
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) {
      console.error("Could not read published course evidence", error);
    }
    return new Map<string, CourseEvidence>();
  }
}

export function pricePerInstructionHour(course: Course, evidence?: CourseEvidence) {
  if (!evidence?.priceAt || !evidence.verifiedDuration || course.price_toman === null ||
      course.duration_minutes === null || course.duration_minutes <= 0) return null;
  return Math.round(course.price_toman / (course.duration_minutes / 60));
}
