import type { StructuredProvider } from "./provider.ts";
import type { AdvisorCall } from "./advisor-tools.ts";
import type { AdvisorToolName } from "./advisor-types.ts";

export interface AdvisorModel extends StructuredProvider {
  selectTools(input: { context: string; signal: AbortSignal; required?: AdvisorToolName[] }): Promise<AdvisorCall[]>;
}
