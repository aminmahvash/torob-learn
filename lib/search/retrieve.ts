import type { Course } from "../courses/validate.ts";
import { inScope, matchesFilters, sortCourses, type BrowseState, type CatalogScope } from "../discovery/browse.ts";
import type { createSearchIndex } from "./bm25.ts";
import { coverageFor, requiredConcepts, type ConceptCoverage } from "./concepts.ts";

export type SearchCatalog = Pick<ReturnType<typeof createSearchIndex<Course>>, "search"> & { courses: readonly Course[] };

export function retrieveCourses(catalog: SearchCatalog | undefined, state: BrowseState, scope: CatalogScope,
  concepts: readonly string[] = requiredConcepts(state.query)) {
  const scoped = catalog?.courses.filter((course) => inScope(course, scope)) ?? [];
  const keywords = state.keywords ?? state.query;
  const matches = keywords
    ? catalog?.search(keywords).map(({ course }) => course).filter((course) => inScope(course, scope)) ?? []
    : scoped;
  const category = state.category;
  const topic = state.topic;
  const coverage = new Map<string, ConceptCoverage>();
  const candidates = new Map(matches.map((course) => [course.id, course]));
  if (concepts.length) {
    for (const course of scoped) {
      const evidence = coverageFor(course, concepts);
      if (evidence.covered.length || evidence.related.length || evidence.inferred.length) candidates.set(course.id, course);
      if (candidates.has(course.id)) coverage.set(course.id, evidence);
    }
  }
  const base = [...candidates.values()].filter((course) =>
    (!category || inScope(course, { kind: "category", id: category })) &&
    (!topic || inScope(course, { kind: "topic", id: topic })));
  const eligible = base.filter((course) => matchesFilters(course, state.filters));
  if (state.sort === "relevance" && concepts.length) {
    const count = (id: string, key: "covered" | "related") => coverage.get(id)?.[key].length ?? 0;
    eligible.sort((a, b) => count(b.id, "covered") - count(a.id, "covered") || count(b.id, "related") - count(a.id, "related"));
  }
  return {
    scoped,
    base,
    results: sortCourses(eligible, state.sort),
    coverage,
  };
}
