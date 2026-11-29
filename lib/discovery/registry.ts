
import categoryData from "../../data/categories.json" with { type: "json" };
import providerData from "../../data/providers.json" with { type: "json" };
import topicData from "../../data/topics.json" with { type: "json" };
import type { Course } from "../courses/validate.ts";
import { normalizePersian, tokenize } from "../search/normalize.ts";

export const categories = categoryData;
export const providers = providerData;
export const topics = topicData;
export type Category = (typeof categories)[number];
export type Provider = (typeof providers)[number];
export type Topic = (typeof topics)[number];

export const categoryById = new Map(categories.map((item) => [item.id, item]));
export const providerById = new Map(providers.map((item) => [item.id, item]));
export const topicById = new Map(topics.map((item) => [item.id, item]));
export const topCategories = categories.filter((item) => item.parent_id === null);

export function categoryChildren(id: string) {
  return categories.filter((item) => item.parent_id === id);
}

export function categoryPath(id: string): Category[] {
  const category = categoryById.get(id);
  if (!category) return [];
  return [...(category.parent_id ? categoryPath(category.parent_id) : []), category];
}

export const categoryHref = (slug: string) => "/categories/" + slug;
export const providerHref = (slug: string) => "/providers/" + slug;
export const topicHref = (slug: string) => "/topic/" + slug;

function lookupKey(text: string) {
  return normalizePersian(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const categoryNames = new Map(categories.flatMap((item) =>
  [item.id, item.slug, item.title, ...item.aliases].map((name) => [lookupKey(name), item.id] as const),
));
const providerNames = new Map(providers.flatMap((item) =>
  [item.id, item.slug, item.title, item.english, ...item.aliases].map((name) => [lookupKey(name), item.id] as const),
));

export function courseProviderId(course: Course) {
  return course.provider_id ?? registeredProviderId(course.provider);
}

export function registeredProviderId(value: string) {
  return providerNames.get(lookupKey(value)) ?? null;
}

function metadataCategoryId(course: Course) {
  return course.category_id ?? (course.category ? categoryNames.get(lookupKey(course.category)) : undefined);
}

const topicNames = new Map(topics.map((topic) =>
  [topic.id, [topic.title, topic.english, ...topic.aliases].map(lookupKey)] as const,
));

function matchesTopicName(text: string, topicId: string) {
  const key = " " + lookupKey(text) + " ";
  return topicNames.get(topicId)?.some((name) => key.includes(" " + name + " ")) ?? false;
}

export function matchingTopicIds(text: string) {
  return topics.filter((topic) => matchesTopicName(text, topic.id)).map((topic) => topic.id);
}

function isPhysicsTwo(text: string) {
  return /(?:^| )(?:فیزیک (?:2|دو)|physics (?:2|ii))(?: |$)/u.test(lookupKey(text));
}

export function courseTopicIds(course: Course): string[] {
  if (course.topic_ids !== null) return course.topic_ids;
  const descriptors = [course.title, ...(course.topics ?? [])];
  const categoryId = metadataCategoryId(course);
  const categoryContext = categoryId ? categoryPath(categoryId)[0]?.id : undefined;
  const namedTopics = topics.filter((topic) => descriptors.some((text) => matchesTopicName(text, topic.id)));
  const hasNamedAcademicTopic = namedTopics.some((topic) => topic.context === "school" || topic.context === "university");
  const ids = topics.filter((topic) => {
    if (namedTopics.includes(topic)) {
      return topic.context === "technology" || topic.context === "general" || categoryContext === undefined || categoryContext === topic.context;
    }
    if (topic.context === "university" || topic.context === "school") {
      return !hasNamedAcademicTopic && categoryContext === topic.context && descriptors.some(isPhysicsTwo);
    }
    return false;
  }).map((topic) => topic.id);

  const words = descriptors.flatMap(tokenize);
  if (words.includes("python")) {
    if (course.level === "beginner") ids.push("python_beginner");
    if (course.level === "advanced") ids.push("python_advanced");
    if (categoryId === "data_science") ids.push("python_data");
    if (categoryId === "web_development") ids.push("python_web");
    if (["artificial_intelligence", "machine_learning", "deep_learning"].some((id) => id === categoryId)) ids.push("python_ai");
  }

  return [...new Set(ids)];
}

export function courseCategoryIds(course: Course) {
  const explicit = metadataCategoryId(course);
  const ids = explicit
    ? [explicit]
    : courseTopicIds(course).flatMap((id) => topicById.get(id)?.category_ids ?? []);
  return [...new Set(ids.flatMap((id) => categoryPath(id).map((item) => item.id)))];
}

export function suggestedTopics(query: string, courses: readonly Course[], currentTopic?: Topic) {
  const found = query.trim() ? topics.filter((topic) => matchesTopicName(query, topic.id)) : [];
  const queryWords = new Set(tokenize(query));
  const related = [
    ...(currentTopic?.related_ids ?? []),
    ...found.flatMap((topic) => topic.related_ids),
  ];
  if (queryWords.has("python")) related.push(...topics.filter((item) => item.id.startsWith("python_")).map((item) => item.id));
  if (isPhysicsTwo(query) && found.length === 0) related.push("physics_2_university", "physics_2_school");
  const ids = [...found.map((topic) => topic.id), ...related, ...courses.slice(0, 12).flatMap(courseTopicIds)];

  return [...new Set(ids)].filter((id) => id !== currentTopic?.id)
    .flatMap((id) => topicById.get(id) ?? []).slice(0, 6);
}
