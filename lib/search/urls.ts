export const RESULTS_PATH = "/results";

export function searchUrl(query: string): string {
  return `${RESULTS_PATH}?${new URLSearchParams({ q: query })}`;
}
