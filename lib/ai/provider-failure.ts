
import type { ConnectionCategory, DiagnosticFailure } from "./connection-contract.ts";

const rpcStatuses = new Set([
  "INVALID_ARGUMENT", "FAILED_PRECONDITION", "UNAUTHENTICATED", "PERMISSION_DENIED", "NOT_FOUND",
  "RESOURCE_EXHAUSTED", "INTERNAL", "UNAVAILABLE", "DEADLINE_EXCEEDED", "CANCELLED", "ABORTED", "UNIMPLEMENTED", "UNKNOWN",
]);
function fields(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function retryAfterSeconds(value: string | null, now = Date.now()) {
  if (!value) return undefined;
  const seconds = /^\d+$/u.test(value) ? Number(value) : Math.ceil((Date.parse(value) - now) / 1000);
  return Number.isSafeInteger(seconds) && seconds >= 0 && seconds <= 2_147_483 ? seconds : undefined;
}

function quotaCategory(violations: Record<string, unknown>[], metadata: Record<string, unknown>): ConnectionCategory {
  const zero = (value: unknown) => value === 0 || value === "0";
  if (zero(metadata.quota_limit_value) || violations.some((violation) => zero(violation.quotaValue))) return "zero_quota";
  const ids = [metadata.quota_limit, metadata.quota_metric,
    ...violations.flatMap((violation) => [violation.quotaId, violation.quotaMetric])]
    .filter((value): value is string => typeof value === "string").join(" ").toLowerCase().replace(/[^a-z0-9 ]/gu, "");
  const kinds = [
    /perday|daily/u.test(ids) ? "daily_quota" : null,
    /requests?[a-z]*perminute/u.test(ids) ? "rpm_limit" : null,
    /tokens?[a-z]*perminute/u.test(ids) ? "tpm_limit" : null,
  ].filter(Boolean);
  return kinds.length === 1 ? kinds[0] as ConnectionCategory : "quota_unknown";
}

export function classifyProviderReply(httpStatus: number, body: unknown, retryAfter: string | null = null): DiagnosticFailure {
  const error = fields(fields(body).error);
  const details = Array.isArray(error.details) ? error.details.slice(0, 25).map(fields) : [];
  const google = error.code === httpStatus &&
    (typeof error.status === "string" && rpcStatuses.has(error.status) ||
      details.some((item) => typeof item["@type"] === "string" && item["@type"].startsWith("type.googleapis.com/google.rpc.")));
  const headerDelay = retryAfterSeconds(retryAfter);
  if (!google) return {
    source: "infrastructure", category: "infrastructure_error", httpStatus, retryAfterSeconds: headerDelay,
  };

  const info = details.find((item) => item["@type"] === "type.googleapis.com/google.rpc.ErrorInfo") ?? {};
  const metadata = fields(info.metadata);
  const violations = details.flatMap((item) => item["@type"] === "type.googleapis.com/google.rpc.QuotaFailure" &&
    Array.isArray(item.violations) ? item.violations.slice(0, 25).map(fields) : []);
  const retryInfo = details.find((item) => item["@type"] === "type.googleapis.com/google.rpc.RetryInfo");
  const hint = typeof retryInfo?.retryDelay === "string" ? /^(\d+(?:\.\d+)?)s$/u.exec(retryInfo.retryDelay)?.[1] : undefined;
  const hintedDelay = hint ? Math.ceil(Number(hint)) : undefined;
  const delay = hintedDelay !== undefined && hintedDelay <= 2_147_483
    ? Math.max(headerDelay ?? 0, hintedDelay) : headerDelay;
  const reason = typeof info.reason === "string" ? info.reason : "";
  const message = typeof error.message === "string" ? error.message.slice(0, 2048) : "";
  let category: ConnectionCategory = "provider_error";
  if (/^(?:API_KEY_INVALID|API_KEY_EXPIRED|API_KEY_NOT_FOUND|API_KEY_REVOKED|CREDENTIALS_MISSING)$/u.test(reason) || httpStatus === 401) {
    category = "invalid_credentials";
  } else if (/LOCATION|REGION|AGE_RESTRICTED|ACCOUNT_NOT_SUPPORTED/u.test(reason) ||
      /(?:user|country|region|location).{0,45}(?:location is not supported|not supported|not available|not eligible)/iu.test(message)) {
    category = "region_restricted";
  } else if (/BILLING|PAYMENT/u.test(reason) || /billing (?:must be enabled|is not enabled|is required|is disabled)/iu.test(message) || httpStatus === 402) {
    category = "billing_required";
  } else if (httpStatus === 429 || error.status === "RESOURCE_EXHAUSTED") {
    category = quotaCategory(violations, metadata);
  } else if (/^MODEL_(?:NOT_SUPPORTED|INCOMPATIBLE)$/u.test(reason) ||
      (httpStatus === 400 && /(?:model does not support|not supported for) (?:generat|structured|function)/iu.test(message))) {
    category = "unsupported_model";
  } else if (httpStatus === 404) {
    category = "model_not_found";
  } else if (httpStatus === 403) {
    category = "permission_denied";
  } else if (httpStatus === 400 || httpStatus === 422) {
    category = "invalid_request";
  } else if (httpStatus === 408 || httpStatus === 504 || error.status === "DEADLINE_EXCEEDED") {
    category = "timeout";
  }
  return { source: "gemini", category, httpStatus, retryAfterSeconds: delay };
}

export function classifyProviderException(error: unknown, signal: AbortSignal): DiagnosticFailure {
  if (signal.aborted) return { source: "network", category: signal.reason?.name === "AbortError" ? "aborted" : "timeout", httpStatus: null };
  const value = fields(error);
  const status = typeof value.status === "number" ? value.status : null;
  if (status !== null) {
    let data: unknown = null;
    if (typeof value.message === "string" && value.message.length < 131072) {
      try { data = JSON.parse(value.message); } catch { /* The SDK can report a non-Google transport response. */ }
    }
    return classifyProviderReply(status, data);
  }
  const cause = fields(value.cause);
  if (value.name === "TimeoutError" || (typeof cause.code === "string" && cause.code.includes("TIMEOUT"))) {
    return { source: "network", category: "timeout", httpStatus: null };
  }
  return { source: "network", category: "network_error", httpStatus: null };
}
