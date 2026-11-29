import { answerAdvisor } from "@/lib/ai/advisor";
import { handlesCourseQuestion } from "@/lib/ai/advisor-related";
import { advisorCredential, livePermit } from "@/lib/ai/advisor-credentials";
import type { AdvisorModel } from "@/lib/ai/advisor-provider";
import type { AdvisorFailure } from "@/lib/ai/advisor-types";
import { advisorRequest, advisorResponse } from "@/lib/ai/advisor-validation";
import { catalogMode, getCourseCatalog } from "@/lib/courses/catalog";
import { apiError, apiJson, jsonBody, requestLimit } from "@/lib/server/json-request";
import { liveRuntime } from "@/lib/server/private-runtime";

export const runtime = "nodejs";
const limited = requestLimit(45);

export async function POST(request: Request) {
  const input = await jsonBody(request, 36000);
  if ("error" in input) return input.error;
  if (!advisorRequest(input.body)) return apiError(400, "invalid_conversation");
  const limit = limited();
  if (limit) return limit;
  const snapshot = getCourseCatalog();
  const catalog = snapshot.ok ? snapshot.catalog : undefined;
  const mode = !liveRuntime() || handlesCourseQuestion(input.body.messages, input.body.courseId, input.body.selectedIds)
    ? "offline" : input.body.mode ?? "offline";
  const credential = advisorCredential(request, mode, input.body.model);
  const suppliedKey = (mode === "personal" ? request.headers.get("x-torob-gemini-key") : process.env.GEMINI_API_KEY)?.trim();
  if (suppliedKey && suppliedKey.length >= 12 && input.body.messages.some((message) => message.includes(suppliedKey))) {
    return apiError(400, "credentials_in_message");
  }
  const permit = "key" in credential ? livePermit(2) : null;
  try {
    let model: AdvisorModel | undefined;
    let failure: AdvisorFailure | undefined = mode === "offline" ? undefined :
      "failure" in credential ? credential.failure : permit && "failure" in permit ? permit.failure : undefined;
    if ("key" in credential && permit && "release" in permit) {
      try {
        model = (await import("@/lib/ai/providers/gemini")).geminiProvider(credential.key, credential.model);
      } catch {
        failure = "provider_error";
      }
    }
    const started = performance.now();
    const answer = await answerAdvisor(input.body, catalog, catalogMode(), { model, failure, signal: request.signal });
    if (answer.source === "gemini") answer.onlineLatencyMs = Math.round(performance.now() - started);
    if (catalog?.observedPrices) {
      const observations = answer.courses.flatMap(({ id }) => {
        const observed = catalog.observedPrices?.get(id);
        return observed ? [[id, observed] as const] : [];
      });
      if (observations.length) answer.observedPrices = Object.fromEntries(observations);
    }
    return advisorResponse(answer) ? apiJson(answer) : apiError(500, "invalid_response");
  } finally {
    if (permit && "release" in permit) permit.release();
  }
}
