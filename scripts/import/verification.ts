
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import type { Course } from "../../lib/courses/validate.ts";
import { parseCourseUrl, youtubePlaylistId } from "./identity.ts";

export type Availability = "available" | "unavailable" | "restricted" | "unverified";
export type VerificationMethod = "manual_browser" | "provider_statement" | "provider_submission" | "youtube_api" | "public_metadata";

export interface Verification {
  status: Availability;
  checked_at: string | null;
  method: VerificationMethod | null;
  evidence_url: string | null;
  price_verified_at: string | null;
  price_evidence_url: string | null;
  free_verified_at: string | null;
  free_verification_method: "manual_playback" | "provider_statement" | null;
  free_evidence_url: string | null;
  playlist: {
    exists: boolean | null;
    visibility: "public" | "unlisted" | "private" | null;
    playback: "all" | "partial" | "none" | null;
  } | null;
  publication: {
    status: "approved" | "restricted" | "pending";
    basis: string | null;
    evidence_url: string | null;
  };
  note: string | null;
}

const dateTime = { type: ["string", "null"], format: "date-time" };
const evidenceUrl = { type: ["string", "null"], format: "uri", pattern: "^https?://" };
const optionalText = { type: ["string", "null"], minLength: 1 };
const publication = {
  status: { enum: ["approved", "restricted", "pending"] },
  basis: optionalText,
  evidence_url: evidenceUrl,
};
const playlist = {
  exists: { type: ["boolean", "null"] },
  visibility: { enum: ["public", "unlisted", "private", null] },
  playback: { enum: ["all", "partial", "none", null] },
};
const fields = {
  status: { enum: ["available", "unavailable", "restricted", "unverified"] },
  checked_at: dateTime,
  method: { enum: ["manual_browser", "provider_statement", "provider_submission", "youtube_api", "public_metadata", null] },
  evidence_url: evidenceUrl,
  price_verified_at: dateTime,
  price_evidence_url: evidenceUrl,
  free_verified_at: dateTime,
  free_verification_method: { enum: ["manual_playback", "provider_statement", null] },
  free_evidence_url: evidenceUrl,
  playlist: {
    type: ["object", "null"], additionalProperties: false, required: Object.keys(playlist), properties: playlist,
  },
  publication: {
    type: "object", additionalProperties: false, required: Object.keys(publication), properties: publication,
  },
  note: optionalText,
};

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
const valid = ajv.compile<Verification>({
  type: "object", additionalProperties: false, required: Object.keys(fields), properties: fields,
});

export function unverified(): Verification {
  return {
    status: "unverified", checked_at: null, method: null, evidence_url: null,
    price_verified_at: null, price_evidence_url: null,
    free_verified_at: null, free_verification_method: null, free_evidence_url: null,
    playlist: null, publication: { status: "pending", basis: null, evidence_url: null }, note: null,
  };
}

export function readVerification(value: unknown): Verification {
  if (!valid(value)) throw new Error(ajv.errorsText(valid.errors, { dataVar: "verification" }));
  const dates = [value.checked_at, value.price_verified_at, value.free_verified_at];
  if (dates.some((date) => date !== null && !Number.isFinite(Date.parse(date)))) {
    throw new Error("verification timestamps must be supported date-times");
  }
  const links = [value.evidence_url, value.price_evidence_url, value.free_evidence_url, value.publication.evidence_url];
  if (links.some((url) => url !== null && !parseCourseUrl(url))) throw new Error("verification evidence must use a valid HTTP(S) URL");
  if ((value.status !== "unverified" || value.playlist !== null || value.method !== null) &&
      (!value.checked_at || !value.method || !value.evidence_url)) {
    throw new Error("verification.status or observations require checked_at, method and evidence_url");
  }
  if (value.status === "available" && value.method === "public_metadata") {
    throw new Error("verification.status cannot be available based only on public metadata");
  }
  if (value.publication.status === "approved" && (!value.publication.basis?.trim() || !value.publication.evidence_url)) {
    throw new Error("verification.publication approval requires a basis and evidence_url");
  }
  return value;
}

export function priceEvidenceError(course: Pick<Course, "price_toman" | "original_price_toman" | "source_url">, verification: Verification) {
  if ((course.price_toman !== null && course.price_toman > 0 || course.original_price_toman !== null) &&
      (!verification.price_verified_at || !verification.price_evidence_url)) {
    return "known prices require verification.price_verified_at and price_evidence_url";
  }
  if (course.price_toman === 0) {
    if (!verification.free_verified_at || !verification.free_verification_method || !verification.free_evidence_url ||
        verification.status !== "available") {
      return "zero price requires available status and complete free verification";
    }
    const url = parseCourseUrl(course.source_url);
    if (url && youtubePlaylistId(url) &&
        (verification.free_verification_method !== "manual_playback" || !playlistPlayable(verification))) {
      return "zero price on YouTube playlists requires manual verification of public access and all course playback";
    }
  }
  return null;
}

function playlistPlayable(verification: Verification) {
  return verification.playlist?.exists === true && verification.playlist.visibility === "public" &&
    verification.playlist.playback === "all";
}

export function youtubeEvidenceExpired(verification: Verification, now: Date) {
  return verification.method === "youtube_api" && verification.checked_at !== null &&
    now.getTime() - Date.parse(verification.checked_at) >= 30 * 86_400_000;
}

export function publicationReasons(course: Course, verification: Verification, now = new Date()) {
  const reasons: string[] = [];
  if (verification.status !== "available") reasons.push("availability_" + verification.status);
  if (verification.publication.status !== "approved") reasons.push("publication_" + verification.publication.status);
  if (!course.provider_id) reasons.push("provider_unresolved");
  const url = parseCourseUrl(course.source_url);
  if (url && youtubePlaylistId(url) && !playlistPlayable(verification)) reasons.push("playlist_playback_unverified");
  if (priceEvidenceError(course, verification)) reasons.push("price_evidence_missing");
  const observed = [verification.checked_at, verification.price_verified_at, verification.free_verified_at];
  if (observed.some((date) => date !== null && Date.parse(date) > now.getTime())) reasons.push("verification_date_in_future");
  if (verification.method === "youtube_api" && course.provider_id !== "youtube") reasons.push("verification_method_mismatch");
  if (youtubeEvidenceExpired(verification, now)) reasons.push("youtube_api_evidence_expired");
  return reasons;
}
