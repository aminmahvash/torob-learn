import { compareCourses } from "../courses/compare.ts";
import { findRelatedCourses } from "../courses/related.ts";
import type { Course } from "../courses/validate.ts";
import { courseTopicIds, providerById, topicById } from "../discovery/registry.ts";
import { retrieveCourses, type SearchCatalog } from "../search/retrieve.ts";
import type { ConceptCoverage } from "../search/concepts.ts";
import { tokenize } from "../search/normalize.ts";
import { allowedAdvisorTopics, type AdvisorContext } from "./advisor-context.ts";
import { searchResponse } from "./validation.ts";
import { validTool } from "./advisor-validation.ts";

export type AdvisorCall = { name: string; args: unknown };
export type ToolResult = {
  courses: Course[];
  topic?: { id: string; title: string; relatedIds: string[] };
  comparison?: Course[];
  coverage?: Map<string, ConceptCoverage>;
  related?: NonNullable<ReturnType<typeof findRelatedCourses>>;
};

export function runAdvisorTool(call: AdvisorCall, context: AdvisorContext, catalog: SearchCatalog | undefined, selectedIds: string[],
  relative?: { courseId: string; sort: "price_asc" | "relevance"; sameSyllabus: boolean }): ToolResult | null {
  if (!validTool(call.name, call.args)) return null;
  const args = call.args;
  if (Array.isArray(args.concepts) && !args.concepts.every((id) => typeof id === "string" && context.concepts.includes(id))) return null;
  if (call.name === "compare_courses") {
    if (!Array.isArray(args.ids) || !args.ids.every((id) => typeof id === "string" && selectedIds.includes(id))) return null;
    const selection = compareCourses(catalog?.courses ?? [], args.ids);
    return selection ? { courses: [], comparison: selection } : null;
  }
  if (relative && call.name === "search_courses") {
    const result = findRelatedCourses(catalog, relative.courseId, { ...relative, filters: context.filters });
    return result ? { courses: [...result.comparable, ...result.related].slice(0, 4).map(({ course }) => course), related: result } : null;
  }
  const topic = typeof args.topicId === "string" ? topicById.get(args.topicId) : undefined;
  if (topic && !allowedAdvisorTopics(context).includes(topic.id)) return null;
  if (call.name === "get_topic_details") {
    return topic ? { courses: [], topic: { id: topic.id, title: topic.title, relatedIds: topic.related_ids } } : null;
  }
  if (context.unclear || (!context.keyword && !context.concepts.length && !Object.keys(context.filters).length)) return { courses: [] };
  const provider = typeof args.providerId === "string" ? providerById.get(args.providerId) : undefined;
  if (provider && !context.filters.provider?.split(",").includes(provider.id)) return null;
  const query = topic?.title ?? context.keyword;
  const { results, coverage } = retrieveCourses(catalog, {
    query, category: undefined, topic: context.concepts.length ? undefined : topic?.id, sort: "relevance", filters: context.filters,
  }, provider ? { kind: "provider", id: provider.id } : { kind: "all" }, context.concepts);
  const pythonGeneral = context.goal === "python_beginner" && context.keyword === "پایتون" && !topic && !context.concepts.length;
  const relevant = pythonGeneral ? results.filter((course) =>
    tokenize(course.title).includes("python") || courseTopicIds(course).some((id) => id.startsWith("python_"))) : results;
  const courses = relevant.slice(0, 4);
  return searchResponse({ catalog: catalog?.courses.length ? "ready" : "empty", total: relevant.length, offset: 0, limit: 4, courses })
    ? { courses, coverage } : null;
}
