
import { matchesFilters, parseBrowseState, sortCourses, sortLabels, type BrowseState, type UrlValues } from "../discovery/browse.ts";
import { categoryById, courseCategoryIds, courseTopicIds, matchingTopicIds, topicById } from "../discovery/registry.ts";
import { syllabusLines } from "../search/concepts.ts";
import { tokenize } from "../search/normalize.ts";
import type { SearchCatalog } from "../search/retrieve.ts";
import type { Course } from "./validate.ts";

export const relatedFilterKeys = ["provider", "min_price", "max_price", "pricing", "level", "min_minutes", "max_minutes", "certificate"] as const;

export function parseRelatedBrowseState(raw: UrlValues) {
  const requested = Array.isArray(raw.sort) ? raw.sort[0] : raw.sort;
  const sort = requested && Object.hasOwn(sortLabels, requested) ? requested : "price_asc";
  return parseBrowseState({ ...Object.fromEntries(relatedFilterKeys.map((key) => [key, raw[key]])), sort });
}

const genericTerms = new Set([
  "آموزش", "دوره", "رایگان", "آنلاین", "کلاس", "مقدماتی", "پیشرفته", "متوسط", "جامع", "کامل", "نمونه", "آزمایشی",
  "مبانی", "تا", "از", "در", "به", "با", "و", "برای", "اول", "دوم", "ویژه", "گواهینامه", "مدرک", "ساعت", "دقیقه", "زبان",
  "programming", "کامپیوتر", "computer", "course", "training", "basics", "intro", "introduction", "beginner", "intermediate",
  "advanced", "for", "with", "and", "language",
]);

function titleTerms(title: string) {
  return new Set(tokenize(title).filter((term) => !genericTerms.has(term) && /\p{L}/u.test(term) && term.length > 1));
}

export function recordedSyllabus(course: Course) {
  return new Set(syllabusLines(course).flatMap((line) => {
    const phrases = line.split(/[,،؛;.!؟?!\r\n]/u).map((part) => tokenize(part).join(" ")).filter(Boolean);
    return phrases.some((phrase) => /\p{L}/u.test(phrase)) ? [phrases.join(" | ")] : [];
  }));
}

function subjectProfile(course: Course) {
  const categories = courseCategoryIds(course);
  const registered = courseTopicIds(course);
  // Archived references and acquisition rows sometimes have a well-known alias in the title but no assigned group.
  const aliases = registered.length ? [] : matchingTopicIds(course.title).filter((id) => {
    const topic = topicById.get(id);
    return topic && (topic.context !== "school" && topic.context !== "university" || categories.includes(topic.context));
  });
  const topics = [...new Set([...registered, ...aliases])];
  const subjectTerms = new Set(topics.flatMap((id) => {
    const topic = topicById.get(id);
    return topic ? [...titleTerms(topic.title), ...titleTerms(topic.english)] : [];
  }));
  const academic = categories.find((id) => id === "school" || id === "university") ??
    topics.map((id) => topicById.get(id)?.context).find((context) => context === "school" || context === "university");
  return { topics, academic, categories, terms: titleTerms(course.title), subjectTerms, syllabus: recordedSyllabus(course) };
}

export type RelatedCourse = { course: Course; kind: "comparable" | "related"; reason: string };
type Options = { filters?: BrowseState["filters"]; sort?: BrowseState["sort"]; sameSyllabus?: boolean };

export function findRelatedCourses(catalog: SearchCatalog | undefined, id: string, options: Options = {}) {
  const anchor = catalog?.courses.find((course) => course.id === id);
  if (!catalog || !anchor) return null;
  const scope = subjectProfile(anchor);
  const syllabus = scope.syllabus;
  const relatedIds = new Set(scope.topics.flatMap((topic) => topicById.get(topic)?.related_ids ?? []));
  const lexicalRank = new Map(catalog.search(anchor.title).map(({ course }, index) => [course.id, index]));
  const found: Array<RelatedCourse & { strength: number }> = [];
  for (const course of catalog.courses) {
    if (course.id === id || (options.filters && !matchesFilters(course, options.filters))) continue;
    const profile = subjectProfile(course);
    if (scope.academic !== profile.academic && (scope.academic || profile.academic)) continue;
    if (options.sameSyllabus && (!syllabus.size || [...syllabus].some((entry) => !profile.syllabus.has(entry)))) continue;

    const common = profile.topics.find((topic) => scope.topics.includes(topic));
    const neighboring = profile.topics.find((topic) => relatedIds.has(topic) ||
      topicById.get(topic)?.related_ids.some((item) => scope.topics.includes(item)));
    const specificCategory = scope.categories.some((category) =>
      categoryById.get(category)?.parent_id && profile.categories.includes(category));
    const sameCategory = scope.categories.some((category) => profile.categories.includes(category));
    const sharedTerms = [...scope.terms].filter((term) => profile.terms.has(term)).length;
    const sharedSubject = [...scope.subjectTerms].some((term) => profile.terms.has(term)) ||
      [...profile.subjectTerms].some((term) => scope.terms.has(term));
    const titleRatio = sharedTerms / Math.max(scope.terms.size, profile.terms.size, 1);
    const sharedSyllabus = [...syllabus].filter((item) => profile.syllabus.has(item)).length;
    const differentLevel = anchor.level && course.level && anchor.level !== course.level;
    const titleMatch = (sharedTerms > 0 && titleRatio === 1 && sameCategory) ||
      (specificCategory && (sharedSubject || (sharedTerms > 0 && (titleRatio >= .5 || sharedTerms >= 2))));
    if (common) {
      const title = topicById.get(common)?.title ?? "";
      found.push({ course, kind: differentLevel ? "related" : "comparable",
        reason: differentLevel ? "موضوع مشترک با سطح متفاوت" : "موضوع مشترک «" + title + "»",
        strength: differentLevel ? 4 : 7 });
    } else if (neighboring) {
      found.push({ course, kind: "related", reason: "موضوع مرتبط «" + topicById.get(neighboring)?.title + "»", strength: 5 });
    } else if (specificCategory && sharedSyllabus >= 2) {
      found.push({ course, kind: "related", reason: "دستهٔ مشترک و چند سرفصل ثبت‌شدهٔ مشترک", strength: 4 });
    } else if (titleMatch) {
      found.push({ course, kind: "related", reason: "شباهت عنوان در یک دستهٔ آموزشی مشترک", strength: 3 });
    }
  }
  found.sort((a, b) => b.strength - a.strength ||
    (lexicalRank.get(a.course.id) ?? Infinity) - (lexicalRank.get(b.course.id) ?? Infinity) ||
    (a.course.id < b.course.id ? -1 : 1));
  const byId = new Map(found.map(({ course, kind, reason }) => [course.id, { course, kind, reason }]));
  function group(kind: RelatedCourse["kind"]) {
    const candidates = found.filter((entry) => entry.kind === kind).map(({ course }) => course);
    return sortCourses(candidates, options.sort ?? "price_asc").map((course) => byId.get(course.id)!);
  }
  return { anchor, comparable: group("comparable"), related: group("related") };
}
