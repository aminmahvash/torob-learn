
import { validateCourses, type Course } from "../../lib/courses/validate.ts";
import { courseUrlKey, parseCourseUrl, youtubePlaylistId } from "./identity.ts";
import type { ManualEntry } from "./manual.ts";
import { priceEvidenceError, publicationReasons, readVerification, unverified, youtubeEvidenceExpired, type Verification } from "./verification.ts";

export interface IndexEntry {
  course: Course;
  record: Record<string, unknown>;
  verification: Verification;
}

export interface RecordProvenance {
  course_id: string;
  source_url: string;
  verification: Verification;
  index: { record: Record<string, unknown>; verification: Verification } | null;
  manual_snapshot: { id: string; source_url: string; collected_at: string; verification: Verification } | null;
  conflicts: string[];
}

function identity(course: Course) {
  const url = parseCourseUrl(course.source_url);
  if (!url) throw new Error("Invalid source URL for " + course.id);
  return courseUrlKey(url);
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function linkIndexEvidence(courses: Course[], records: unknown, observations: unknown): IndexEntry[] {
  if (!Array.isArray(records) || !Array.isArray(observations)) throw new Error("Index attribution and verification must contain record arrays");
  const indexRows = new Map<string, Record<string, unknown>>();
  const existing = new Map(courses.map((course) => [course.id, course]));
  for (const record of records) {
    if (!object(record) || typeof record.course_id !== "string" || typeof record.source_url !== "string" ||
        !existing.has(record.course_id) || indexRows.has(record.course_id)) {
      throw new Error("Index attribution has a missing, unknown, or duplicate course_id");
    }
    const url = parseCourseUrl(record.source_url);
    if (!url || courseUrlKey(url) !== identity(existing.get(record.course_id)!)) {
      throw new Error("Index attribution URL mismatch for " + record.course_id);
    }
    indexRows.set(record.course_id, record);
  }
  const observed = new Map<string, { verification: Verification; price: 0 | null }>();
  for (const observation of observations) {
    if (!object(observation) || typeof observation.course_id !== "string" || typeof observation.source_url !== "string" ||
        Object.keys(observation).some((key) => !["course_id", "source_url", "price_toman", "verification"].includes(key))) {
      throw new Error("Invalid entry in index verification manifest");
    }
    const course = existing.get(observation.course_id);
    const url = parseCourseUrl(observation.source_url);
    if (!course || !url || courseUrlKey(url) !== identity(course) || observed.has(course.id)) {
      throw new Error("Unknown, inconsistent, or duplicate index verification for " + observation.course_id);
    }
    const price = observation.price_toman;
    if (price !== null && price !== 0) throw new Error("Index verification supports only a confirmed zero or null price");
    if (price === 0 && !youtubePlaylistId(url)) throw new Error("Use the manual workflow to add non-playlist price evidence");
    const verification = readVerification(observation.verification);
    const error = priceEvidenceError({ ...course, price_toman: price }, verification);
    if (error) throw new Error(course.id + ": " + error);
    observed.set(course.id, { verification, price });
  }
  return courses.map((course) => {
    const record = indexRows.get(course.id);
    if (!record) throw new Error("Missing index attribution for " + course.id);
    const observation = observed.get(course.id);
    return {
      course: { ...course, price_toman: observation ? observation.price : course.price_toman },
      verification: observation?.verification ?? unverified(),
      record,
    };
  });
}

const metadataFields = [
  "title", "provider", "provider_id", "content_type", "description", "instructor", "image_url",
  "duration_minutes", "level", "category", "category_id", "topic_ids", "topics", "syllabus",
  "prerequisites", "has_certificate", "project_based", "delivery_mode", "online_format",
  "province", "city", "language", "rating", "rating_scale", "rating_count",
  "student_count", "content_updated_at",
] as const;

const timestamp = (value: string | null) => value ? Date.parse(value) : -Infinity;
const pricesKnown = (course: Course) => course.price_toman !== null || course.original_price_toman !== null;
const priceDate = (course: Course, verification: Verification) =>
  timestamp(course.price_toman === 0 ? verification.free_verified_at : verification.price_verified_at);

function combine(index: IndexEntry, manual: ManualEntry, conflicts: string[]) {
  const original = index.course;
  const submitted = manual.course;
  const course = { ...original };
  const earlier = index.verification;
  const later = manual.verification;
  const newerObservation = timestamp(later.checked_at) > timestamp(earlier.checked_at);
  const hasAuthoritativeReview = later.status === "available" && newerObservation;
  const latest = newerObservation || !earlier.checked_at ? later : earlier;

  function copyField<K extends typeof metadataFields[number]>(field: K) {
    const value = submitted[field];
    if (value === null || JSON.stringify(value) === JSON.stringify(original[field])) return;
    if (original[field] === null || hasAuthoritativeReview) course[field] = value;
    else if (newerObservation || timestamp(earlier.checked_at) === timestamp(later.checked_at) || !earlier.checked_at) {
      conflicts.push("Conflicting " + field + " requires a newer verified manual observation");
    }
  }
  for (const field of metadataFields) copyField(field);

  const differingPrice = submitted.price_toman !== original.price_toman || submitted.original_price_toman !== original.original_price_toman;
  const dateDifference = priceDate(submitted, later) - priceDate(original, earlier);
  const manualPrices = pricesKnown(submitted) && (!pricesKnown(original) || dateDifference > 0);
  if (pricesKnown(submitted) && pricesKnown(original) && differingPrice && dateDifference === 0) {
    conflicts.push("Different price snapshots have the same verification time");
  }
  if (manualPrices) {
    course.price_toman = submitted.price_toman ?? original.price_toman;
    course.original_price_toman = submitted.original_price_toman;
  }
  if (latest === later) {
    course.source_url = submitted.source_url;
    course.collected_at = submitted.collected_at;
    course.collection_method = "manual";
  }
  if (earlier.checked_at && timestamp(earlier.checked_at) === timestamp(later.checked_at) && earlier.status !== later.status) {
    conflicts.push("Availability observations disagree at the same time");
  }
  const priced = manualPrices ? later : earlier;
  const free = manualPrices && submitted.price_toman !== null ? later : earlier;
  const verification: Verification = {
    ...latest,
    publication: later.publication,
    price_verified_at: priced.price_verified_at,
    price_evidence_url: priced.price_evidence_url,
    free_verified_at: free.free_verified_at,
    free_verification_method: free.free_verification_method,
    free_evidence_url: free.free_evidence_url,
    playlist: latest.playlist ?? free.playlist,
  };
  try {
    validateCourses([course]);
  } catch (error) {
    conflicts.push("Merged fields are incompatible: " + (error instanceof Error ? error.message : String(error)));
    return { course: original, verification: earlier };
  }
  return { course, verification };
}

export function mergeCatalog(index: readonly IndexEntry[], manual: readonly ManualEntry[]) {
  const groups = new Map<string, { index?: IndexEntry; manual?: ManualEntry; conflicts: string[] }>();
  const idKeys = new Map<string, string>();
  const duplicateIds = new Set<string>();
  function add(key: string, id: string) {
    const existing = idKeys.get(id);
    if (existing && existing !== key) duplicateIds.add(id);
    idKeys.set(id, key);
    if (!groups.has(key)) groups.set(key, { conflicts: [] });
    return groups.get(key)!;
  }
  for (const entry of index) {
    const group = add(identity(entry.course), entry.course.id);
    if (group.index) group.conflicts.push("Multiple index rows use the same course identity");
    else group.index = entry;
  }
  for (const entry of manual) {
    const group = add(identity(entry.course), entry.course.id);
    if (group.manual) group.conflicts.push("Multiple manual rows use the same course identity");
    else group.manual = entry;
  }

  const candidates: Course[] = [];
  const provenance: RecordProvenance[] = [];
  const skippedConflicts: { course_id: string; source_url: string; reason: string }[] = [];
  for (const [key, group] of [...groups].sort(([a], [b]) => a < b ? -1 : a === b ? 0 : 1)) {
    const primary = group.index ?? group.manual;
    if (!primary) throw new Error("Unexpected empty course identity " + key);
    const conflictingId = [group.index?.course.id, group.manual?.course.id].find((id) => id && duplicateIds.has(id));
    if (conflictingId) {
      skippedConflicts.push({ course_id: primary.course.id, source_url: primary.course.source_url,
        reason: "Course ID " + conflictingId + " refers to multiple distinct source URLs" });
      continue;
    }
    const { course, verification } = group.index && group.manual ? combine(group.index, group.manual, group.conflicts) : primary;
    candidates.push(course);
    provenance.push({
      course_id: course.id, source_url: course.source_url, verification, conflicts: group.conflicts,
      index: group.index ? { record: group.index.record, verification: group.index.verification } : null,
      manual_snapshot: group.manual ? {
        id: group.manual.course.id,
        source_url: group.manual.course.source_url,
        collected_at: group.manual.course.collected_at,
        verification: group.manual.verification,
      } : null,
    });
  }
  return { courses: validateCourses(candidates), provenance, skippedConflicts };
}

export function planPublication(courses: readonly Course[], provenance: readonly RecordProvenance[], now = new Date()) {
  const source = new Map(provenance.map((entry) => [entry.course_id, entry]));
  if (source.size !== courses.length || provenance.length !== courses.length) throw new Error("Candidate and provenance record counts differ");
  const eligible: Course[] = [];
  const excluded: { course_id: string; reasons: string[] }[] = [];
  for (const course of courses) {
    const entry = source.get(course.id);
    if (!entry || entry.source_url !== course.source_url) throw new Error("Missing or mismatched provenance for " + course.id);
    const verification = readVerification(entry.verification);
    const reasons = publicationReasons(course, verification, now);
    if (!entry.index && !entry.manual_snapshot) reasons.push("missing_source_lineage");
    if (entry.conflicts.length) reasons.push("conflicting_metadata");
    if (!reasons.includes("youtube_api_evidence_expired") && [entry.index?.verification, entry.manual_snapshot?.verification]
      .some((observation) => observation && youtubeEvidenceExpired(readVerification(observation), now))) {
      reasons.push("youtube_api_evidence_expired");
    }
    if (reasons.length) excluded.push({ course_id: course.id, reasons });
    else eligible.push(course);
  }
  return { eligible, excluded };
}
