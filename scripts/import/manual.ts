
import { validateCourses, type Course } from "../../lib/courses/validate.ts";
import { providerById } from "../../lib/discovery/registry.ts";
import { normalizePersian } from "../../lib/search/normalize.ts";
import { courseUrlKey, hostKey, parseCourseUrl } from "./identity.ts";
import { priceEvidenceError, readVerification, type Verification } from "./verification.ts";

export interface ManualEntry {
  course: Course;
  verification: Verification;
  provenance: "manual_snapshot";
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function wholeNumber(value: string): number {
  if (!/^(?:\d+|\d{1,3}(?:[٬,]\d{3})+)$/u.test(value)) return NaN;
  const parsed = Number(value.replace(/[٬,]/gu, ""));
  return Number.isSafeInteger(parsed) ? parsed : NaN;
}

function requireWhole(value: number, minimum: number, field: string) {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error(field + " must resolve to a safe integer of at least " + minimum);
  }
  return value;
}

export function normalizePrice(value: unknown, field = "price_toman") {
  if (value === null) return null;
  if (typeof value === "number") return requireWhole(value, 0, field);
  const match = typeof value === "string" && /^([\d,٬]+)(?:\s*(تومان|ریال))?$/u.exec(normalizePersian(value));
  if (!match) throw new Error(field + " must be null or an integer amount in Toman or explicitly labeled Rial");
  const amount = wholeNumber(match[1]);
  return requireWhole(match[2] === "ریال" ? amount / 10 : amount, 0, field);
}

export function normalizeDuration(value: unknown) {
  if (value === null) return null;
  if (typeof value === "number") return requireWhole(value, 1, "duration_minutes");
  if (typeof value !== "string") throw new Error("duration_minutes must be null or a duration");
  const text = normalizePersian(value).replace(/٫/gu, ".");
  const minutes = /^([\d,٬]+)(?:\s*دقیقه)?$/u.exec(text);
  if (minutes) return requireWhole(wholeNumber(minutes[1]), 1, "duration_minutes");
  const hours = /^(\d+(?:\.\d+)?)\s*ساعت(?:\s*(?:و\s*)?(\d{1,2})\s*دقیقه)?$/u.exec(text);
  const clock = /^(\d+):([0-5]\d)$/u.exec(text);
  if (hours && (!hours[2] || (Number(hours[2]) < 60 && !hours[1].includes(".")))) {
    return requireWhole(Number(hours[1]) * 60 + Number(hours[2] ?? 0), 1, "duration_minutes");
  }
  if (clock) return requireWhole(Number(clock[1]) * 60 + Number(clock[2]), 1, "duration_minutes");
  throw new Error("duration_minutes must be positive whole minutes, H:MM, or explicitly labeled hours/minutes");
}

function readManualEntry(value: unknown): ManualEntry {
  if (!object(value) || Object.keys(value).some((key) => key !== "course" && key !== "verification") || !object(value.course)) {
    throw new Error("expected an object with course and verification");
  }
  const raw = value.course;
  const provider = typeof raw.provider_id === "string" ? providerById.get(raw.provider_id) : undefined;
  if (!provider) throw new Error("course.provider_id must identify a registered provider");
  const url = typeof raw.source_url === "string" ? parseCourseUrl(raw.source_url) : null;
  if (!url) throw new Error("course.source_url must be an absolute HTTP(S) URL without credentials");
  const domain = hostKey(new URL(provider.website).hostname);
  if (hostKey(url.hostname) !== domain && !url.hostname.endsWith("." + domain)) {
    throw new Error("course.source_url does not match the registered provider domain");
  }
  if (raw.collection_method !== undefined && raw.collection_method !== "manual") {
    throw new Error('course.collection_method must be "manual"');
  }
  const normalized = {
    ...raw,
    provider: raw.provider ?? provider.title,
    collection_method: "manual",
    price_toman: normalizePrice(raw.price_toman),
    original_price_toman: normalizePrice(raw.original_price_toman ?? null, "original_price_toman"),
    duration_minutes: normalizeDuration(raw.duration_minutes ?? null),
  };
  const [course] = validateCourses([normalized]);
  const verification = readVerification(value.verification);
  const problem = priceEvidenceError(course, verification);
  if (problem) throw new Error("course.price_toman: " + problem);
  return { course, verification, provenance: "manual_snapshot" };
}

export function importManual(input: unknown) {
  const entries: ManualEntry[] = [];
  const issues: { record: number | null; id: string | null; reason: string }[] = [];
  if (!Array.isArray(input)) {
    issues.push({ record: null, id: null, reason: "Manual input must be a JSON array" });
    return { entries, issues };
  }
  const urls = new Map<string, number>();
  const ids = new Map<string, number>();
  for (const [index, value] of input.entries()) {
    const record = index + 1;
    const id = object(value) && object(value.course) && typeof value.course.id === "string" ? value.course.id : null;
    try {
      const entry = readManualEntry(value);
      const url = parseCourseUrl(entry.course.source_url);
      if (!url) throw new Error("Invalid course.source_url");
      const key = courseUrlKey(url);
      const sameId = ids.get(entry.course.id);
      if (sameId !== undefined) throw new Error("course.id duplicates manual record " + sameId);
      const sameUrl = urls.get(key);
      if (sameUrl !== undefined) throw new Error("course.source_url duplicates manual record " + sameUrl);
      ids.set(entry.course.id, record);
      urls.set(key, record);
      entries.push(entry);
    } catch (error) {
      issues.push({ record, id, reason: error instanceof Error ? error.message : String(error) });
    }
  }
  return { entries, issues };
}
