
import type { Course } from "../../lib/courses/validate.ts";
import { supportsAcquisitionReview } from "../../lib/courses/acquisition-review.ts";
import type { ObservedPrice } from "../../lib/courses/mode.ts";
import { normalizePersian } from "../../lib/search/normalize.ts";
import { courseUrlKey, hostKey, parseCourseUrl, providersByDomain } from "./identity.ts";
import { durationObservation, priceObservation, record, reviewMappings, supportedLevel, text } from "./incoming-fields.ts";
import { importManual, type ManualEntry } from "./manual.ts";
import { unverified } from "./verification.ts";

const restrictions = new Map([
  ["git_ir", { basis: "The supplied source notes flag unresolved redistribution rights.", evidence_url: null }],
  ["toplearn", { basis: "The existing source review records restrictions on listing reuse.", evidence_url: "https://toplearn.com/page/terms" }],
  ["sabzlearn", { basis: "The existing source review records restrictions on extraction and reuse.", evidence_url: "https://sabzlearn.ir/terms-conditions/" }],
]);

type Audit = {
  inputRow: number;
  evidenceRow: number | null;
  targetRow: number | null;
  id: string | null;
  sourceUrl: string | null;
  submittedUrl: string | null;
  provider: { incoming: string | null; mapped: string | null };
  category: ReturnType<typeof reviewMappings>["category"];
  topic: ReturnType<typeof reviewMappings>["topic"];
  submittedPriceToman: number | null;
  submittedOriginalPriceToman: number | null;
  priceObservation: ReturnType<typeof priceObservation>;
  observedAt: string | null;
  status: "rejected" | "held" | "appended" | "already_staged";
  indexMatch: { id: string; kind: "exact" | "possible_alias" | "id_conflict" } | null;
  notes: string[];
};

function rows(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(label + " must be a JSON array.");
  return value;
}

function checkTime(value: unknown) {
  const date = text(value);
  return date && Number.isFinite(Date.parse(date)) ? date : null;
}

function key(course: Course) {
  const url = parseCourseUrl(course.source_url);
  if (!url) throw new Error("Invalid existing source URL for " + course.id);
  return courseUrlKey(url);
}

function oldTopLearnSlug(url: URL) {
  const match = /^\/courses\/\d+\/([^/]+)\/?$/u.exec(url.pathname);
  return match ? decodedSlug(match[1]) : null;
}

function decodedSlug(slug: string) {
  try {
    return decodeURIComponent(slug).toLowerCase();
  } catch {
    return null;
  }
}

export function adaptIncoming(input: unknown, evidenceInput: unknown, existingInput: unknown, index: readonly Course[]) {
  const existing = rows(existingInput, "Existing manual data");
  const checked = importManual(existing);
  if (checked.issues.length) throw new Error("Existing manual data is invalid. Resolve it before merging incoming records.");
  const incoming = rows(input, "Incoming courses");
  const evidence = rows(evidenceInput, "Incoming evidence");
  const evidenceById = new Map<string, number[]>();
  for (const [i, item] of evidence.entries()) {
    const id = text(record(item).course_id);
    if (!id) continue;
    const matches = evidenceById.get(id) ?? [];
    matches.push(i);
    evidenceById.set(id, matches);
  }

  const manualIds = new Map(checked.entries.map(({ course }) => [course.id, key(course)]));
  const manualUrls = new Map(checked.entries.map(({ course }) => [key(course), course.id]));
  const indexByUrl = new Map(index.map((course) => [key(course), course.id]));
  const indexById = new Map(index.map((course) => [course.id, key(course)]));
  const oldTopLearn = new Map<string, string>();
  for (const course of index) {
    const url = parseCourseUrl(course.source_url);
    const slug = url && hostKey(url.hostname) === "toplearn.com" && oldTopLearnSlug(url);
    if (slug) oldTopLearn.set(slug, course.id);
  }

  const normalized: Pick<ManualEntry, "course" | "verification">[] = [];
  const appended: typeof normalized = [];
  const preview: { courses: Course[]; observations: (ObservedPrice & { id: string })[] } = {
    courses: [], observations: [],
  };
  const audit: Audit[] = [];
  const seenIds = new Set<string>();
  const seenUrls = new Set<string>();
  const evidenceUsed = new Set<number>();

  for (const [i, item] of incoming.entries()) {
    const row = record(item);
    const id = text(row.course_id);
    const title = text(row.title_fa);
    const sourceUrl = text(row.url);
    const submittedUrl = text(row.source_url);
    const url = parseCourseUrl(sourceUrl ?? "");
    const supplied = parseCourseUrl(submittedUrl ?? "");
    const domain = url ? hostKey(url.hostname) : null;
    const provider = domain ? providersByDomain.get(domain) : undefined;
    const providerId = text(row.provider_id);
    const claimedProvider = providerId === "gitir" ? "git_ir" : providerId;
    const resolvedProvider = provider && provider.id === claimedProvider ? provider.id : null;
    const matches = id ? evidenceById.get(id) : undefined;
    const evidenceIndex = matches?.length === 1 ? matches[0] : null;
    if (evidenceIndex !== null) evidenceUsed.add(evidenceIndex);
    const observed = record(evidenceIndex === null ? null : evidence[evidenceIndex]);
    const observedAt = checkTime(observed.checked_timestamp);
    const meta = record(observed.observed_source_metadata);
    const linkedCourse = Boolean(url && supplied && courseUrlKey(url) === courseUrlKey(supplied));
    const topLearnRedirect = Boolean(domain === "toplearn.com" && url && supplied &&
      hostKey(supplied.hostname) === domain && id?.startsWith("toplearn-") &&
      supplied.pathname === "/c/" + id.slice("toplearn-".length) && url.pathname.startsWith("/courses/"));
    const evidenceMatches = Boolean(sourceUrl && sourceUrl === observed.source_url &&
      observedAt && observedAt === row.collected_at && observed.http_status === 200);
    const price = evidenceMatches ? priceObservation(row, observed, meta, topLearnRedirect ? submittedUrl : null) : null;
    const mappings = reviewMappings(row, title ?? "", meta);
    const notes: string[] = [];
    const entry: Audit = {
      inputRow: i + 1, evidenceRow: evidenceIndex === null ? null : evidenceIndex + 1,
      targetRow: typeof observed.course_row === "number" ? observed.course_row : null,
      id, sourceUrl, submittedUrl, provider: { incoming: providerId, mapped: resolvedProvider },
      category: mappings.category, topic: mappings.topic,
      submittedPriceToman: typeof row.price_current_toman === "number" ? row.price_current_toman : null,
      submittedOriginalPriceToman: typeof row.price_original_toman === "number" ? row.price_original_toman : null,
      priceObservation: price, observedAt, status: "rejected", indexMatch: null, notes,
    };
    audit.push(entry);
    if (price?.distinctOfferTiers) notes.push("Price is the captured FULL tier. CONTENT and UPGRADE prices differ.");
    if (entry.submittedPriceToman !== null && !price) notes.push("Submitted price could not be reproduced from the matching evidence.");
    if (row.is_free === true && entry.submittedPriceToman === null) notes.push("Free claim has no price evidence.");
    if (id === "classino-a242e304") notes.push("98,890,000 Toman reconciles to 988,900,000 IRR. Package price, visibility and sale status need direct review.");
    if (row.has_certificate !== null && row.has_certificate !== undefined) notes.push("Certificate terms and fees are unverified.");
    if (Array.isArray(row.syllabus_topics) && row.syllabus_topics.length) notes.push("Submitted keyword list was kept as evidence only. A syllabus requires a distinguishable course outline.");
    if (row.availability_status === "page_available_but_sales_stopped") notes.push("Captured page reports sales stopped. Any amount is historical.");
    if (!id || !/^[A-Za-z0-9_-]+$/u.test(id) || !title || !url || !sourceUrl || (!linkedCourse && !topLearnRedirect)) {
      notes.push("Missing or invalid stable ID, title, or linked source URL.");
      continue;
    }
    const urlKey = courseUrlKey(url);
    if (seenIds.has(id) || seenUrls.has(urlKey)) {
      notes.push("Duplicate ID or URL in this acquisition batch.");
      continue;
    }
    seenIds.add(id);
    seenUrls.add(urlKey);
    if (!resolvedProvider) notes.push("Provider ID and registered website domain could not be reconciled.");
    if (row.content_type !== "course") notes.push("Submitted content type is outside the supported course adapter: " + (text(row.content_type) ?? "missing"));
    if (!observedAt || !evidenceMatches) notes.push("Expected a unique dated observation of the submitted canonical URL.");
    if (!resolvedProvider || row.content_type !== "course" || !observedAt || !evidenceMatches) continue;

    const duration = durationObservation(row, observed, meta);
    if (row.duration_minutes != null && duration === null) notes.push("Duration is ambiguous, inconsistent or uncorroborated.");
    const onlineFormat = row.delivery_format === "live" && /کلاس آنلاین زنده/u.test(text(meta.schedule_evidence) ?? "") ? "live"
      : row.delivery_format === "recorded" && /ویدئوهای ضبط شده/u.test(normalizePersian(text(observed.duration_evidence) ?? "")) ? "recorded" : null;
    const instructor = text(meta.instructor);
    const stopped = row.availability_status === "page_available_but_sales_stopped";
    const restrictionsForProvider = restrictions.get(resolvedProvider);
    const restricted = Boolean(restrictionsForProvider || row.publication_status !== "pending" || text(row.restrictions));
    if (restricted) notes.push("Restricted to raw or staging review pending resolution of source restrictions.");
    const base = unverified();
    const adapted = importManual([{
      course: {
        id, title, provider_id: resolvedProvider, source_url: sourceUrl, content_type: "course",
        collected_at: observedAt, price_toman: null, original_price_toman: null,
        instructor: instructor && normalizePersian(instructor) === normalizePersian(text(row.instructor) ?? "") ? instructor : null,
        duration_minutes: duration, level: supportedLevel(row, meta, title),
        category_id: mappings.categoryId, topic_ids: mappings.topicIds.length ? mappings.topicIds : null,
        online_format: onlineFormat, delivery_mode: onlineFormat ? "online" : null,
      },
      verification: {
        ...base, status: stopped ? "unavailable" : "unverified", checked_at: observedAt, method: "public_metadata",
        evidence_url: sourceUrl,
        publication: {
          status: restricted ? "restricted" : "pending",
          ...(restrictionsForProvider ?? { basis: "No verified publication grant in the submitted evidence.", evidence_url: null }),
        },
        note: "Incoming evidence row " + (evidenceIndex! + 1) + ". Metadata snapshot only. " +
          (stopped ? "Source reports sales stopped." : "Enrollment, full free access and current offer not confirmed."),
      },
    }]);
    if (adapted.issues.length) {
      notes.push(...adapted.issues.map(({ reason }) => reason));
      continue;
    }
    const { course, verification } = adapted.entries[0];
    normalized.push({ course, verification });
    const exact = indexByUrl.get(urlKey);
    const possibleSlug = topLearnRedirect ? decodedSlug(url.pathname.split("/").filter(Boolean).at(-1) ?? "") : null;
    const alias = possibleSlug && oldTopLearn.get(possibleSlug);
    const indexConflict = indexById.has(id) && indexById.get(id) !== urlKey;
    if (exact) entry.indexMatch = { id: exact, kind: "exact" };
    else if (alias) entry.indexMatch = { id: alias, kind: "possible_alias" };
    if (indexConflict) entry.indexMatch = { id, kind: "id_conflict" };
    if (indexConflict || (!exact && alias)) {
      entry.status = "held";
      notes.push("Resolve overlapping index and incoming identity before merging.");
      continue;
    }
    const existingId = manualUrls.get(urlKey);
    if (manualIds.has(id) || existingId) {
      entry.status = existingId === id ? "already_staged" : "held";
      notes.push("Existing manual input retained without modification.");
      if (entry.status === "held") continue;
      const prior = checked.entries.find((item) => item.course.id === id);
      if (JSON.stringify(prior?.course) !== JSON.stringify(course) || JSON.stringify(prior?.verification) !== JSON.stringify(verification)) continue;
    } else {
      entry.status = "appended";
      appended.push({ course, verification });
    }
    if (!restricted && !stopped && supportsAcquisitionReview(resolvedProvider)) {
      // Unresolved incoming mappings are awaiting review. Disable legacy topic inference here.
      preview.courses.push({ ...course, topic_ids: course.topic_ids ?? [] });
      if (price) preview.observations.push({ id, ...price });
    }
  }

  const unmapped = (field: "category" | "topic") => ({
    ids: [...new Set(audit.flatMap((entry) => entry[field].flatMap(({ mapped, incoming }) => mapped === null ? [incoming] : [])))].sort(),
    records: audit.filter((entry) => entry[field].some(({ mapped }) => mapped === null)).length,
  });
  const manual = [...existing, ...appended];
  if (importManual(manual).issues.length) throw new Error("Combined manual input failed validation.");
  return {
    normalized, manual, preview, audit,
    summary: {
      incoming: incoming.length, evidence: evidence.length, matched_evidence: evidenceUsed.size,
      normalized: normalized.length, rejected: audit.filter(({ status }) => status === "rejected").length,
      appended: appended.length, already_staged: audit.filter(({ status }) => status === "already_staged").length,
      manual_total: manual.length, private_review: preview.courses.length,
      exact_index_matches: audit.filter(({ indexMatch }) => indexMatch?.kind === "exact").length,
      possible_index_aliases: audit.filter(({ indexMatch }) => indexMatch?.kind === "possible_alias").length,
      batch_duplicates: audit.filter(({ notes }) => notes.includes("Duplicate ID or URL in this acquisition batch.")).length,
      held: audit.filter(({ status }) => status === "held").length,
      unresolved_providers: {
        ids: [...new Set(audit.flatMap(({ provider }) => !provider.mapped && provider.incoming ? [provider.incoming] : []))].sort(),
        records: audit.filter(({ provider }) => provider.mapped === null).length,
      },
      unresolved_categories: unmapped("category"), unresolved_topics: unmapped("topic"),
      observed_paid: audit.filter(({ priceObservation }) => (priceObservation?.amountToman ?? 0) > 0).length,
      observed_zero: audit.filter(({ priceObservation }) => priceObservation?.amountToman === 0).length,
      unknown_prices: audit.filter(({ priceObservation }) => !priceObservation).length,
      verified_paid: normalized.filter(({ verification }) => verification.price_verified_at).length,
      verified_free: normalized.filter(({ verification }) => verification.free_verified_at).length,
      verified_available: normalized.filter(({ verification }) => verification.status === "available").length,
      awaiting_review: audit.length,
    },
  };
}
