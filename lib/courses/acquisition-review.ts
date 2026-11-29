
import type { ObservedPrice } from "./mode.ts";
import { validateCourses } from "./validate.ts";

// The incoming batch includes pending and restricted listings. Only these
// reviewed sources are eligible for this private, local metadata snapshot.
const reviewProviders = new Set(["faradars", "maktabkhooneh", "classino", "jaheshino"]);

export function supportsAcquisitionReview(provider: string | null) {
  return provider !== null && reviewProviders.has(provider);
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function readAcquisitionReview(value: unknown) {
  if (!object(value) || !Array.isArray(value.observations)) throw new Error("Invalid acquisition review catalog");
  const courses = validateCourses(value.courses);
  if (courses.some((course) => !supportsAcquisitionReview(course.provider_id) ||
    course.price_toman !== null || course.original_price_toman !== null || course.has_certificate !== null)) {
    throw new Error("Acquisition review must contain only permitted local observations and unknown canonical terms");
  }
  const byId = new Map(courses.map((course) => [course.id, course]));
  const observations = new Map<string, ObservedPrice>();
  for (const row of value.observations as unknown[]) {
    if (!object(row)) throw new Error("Invalid review price observation");
    const { id, amountToman, checkedAt, distinctOfferTiers } = row;
    if (typeof id !== "string" || !byId.has(id) || observations.has(id) ||
        typeof amountToman !== "number" || !Number.isSafeInteger(amountToman) || amountToman < 0 ||
        typeof checkedAt !== "string" || checkedAt !== byId.get(id)?.collected_at ||
        typeof distinctOfferTiers !== "boolean") {
      throw new Error("Invalid review price observation");
    }
    observations.set(id, { amountToman, checkedAt, distinctOfferTiers });
  }
  return { courses, observations };
}
