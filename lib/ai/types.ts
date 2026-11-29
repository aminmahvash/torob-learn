import type { BrowseState } from "../discovery/browse.ts";

export const maxQueryLength = 500;
export const issueCodes = ["goal_unspecified", "goal_ambiguous", "constraint_unclear", "constraint_conflict", "certificate_quality"] as const;
export type ParseIssue = typeof issueCodes[number];

export type Interpretation = {
  keywords: string;
  goalTopics: string[];
  existingSkills: string[];
  topicIds: string[];
  filters: BrowseState["filters"];
  issues: ParseIssue[];
};

export const fallbackReasons = ["disabled", "missing_key", "configuration", "timeout", "rate_limit", "provider_error", "invalid_response"] as const;
export type FallbackReason = typeof fallbackReasons[number];

export type ParseResult = {
  source: "gemini" | "rules" | "keyword";
  reason?: FallbackReason;
  interpretation: Interpretation;
};
