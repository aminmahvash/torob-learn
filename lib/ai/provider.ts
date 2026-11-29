export interface StructuredProvider {
  generate(input: { system: string; query: string; schema: object; signal: AbortSignal }): Promise<string>;
}
