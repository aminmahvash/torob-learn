import type { Course } from "../courses/validate.ts";
import type { CatalogMode } from "../courses/mode.ts";
import type { ConceptCoverage } from "../search/concepts.ts";
import type { ConnectionCategory } from "./connection-contract.ts";
import type { ObservedPrice } from "../courses/mode.ts";

export const maxAdvisorTurns = 16;
export const maxAdvisorMessage = 500;
export const advisorModes = ["offline", "server", "personal"] as const;
export type AdvisorMode = typeof advisorModes[number];
export type RoadmapStep = { id: string; topicId: string; title: string; why: string; dependsOn: string[]; href: string };
export type AdvisorFailure = ConnectionCategory | "quota";
export const advisorToolNames = ["search_courses", "get_topic_details", "get_provider_courses", "compare_courses"] as const;
export type AdvisorToolName = typeof advisorToolNames[number];
export type AdvisorRecommendation = ConceptCoverage & { courseId: string; reason: string };

export type AdvisorAnswer = {
  source: "offline" | "gemini";
  failure?: AdvisorFailure;
  onlineLatencyMs?: number;
  observedPrices?: Record<string, ObservedPrice>;
  mode: CatalogMode;
  message: string;
  guidance?: string;
  skills: string[];
  budget: { scope: "total" | "course"; max: number } | null;
  steps: RoadmapStep[];
  courses: Course[];
  suggestions: string[];
  searchHref?: string;
  comparison?: { href: string; titles: string[]; recommendation?: string };
  courseContext?: { href: string; title: string };
  recommendations?: AdvisorRecommendation[];
  toolCalls?: { name: AdvisorToolName; source: "model" | "rules" }[];
  providerIds?: string[];
};
export type AdvisorSettings = {
  provider: "Gemini";
  model: string | null;
  liveAvailable: boolean;
  serverKeyState: "hidden" | "missing" | "invalid" | "present";
  serverAvailable: boolean;
  personalAvailable: boolean;
};
