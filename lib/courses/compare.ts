import type { Course } from "./validate.ts";

export const minCompare = 2;
export const maxCompare = 3;
export const courseIdPattern = /^[\p{L}\p{N}._-]{1,120}$/u;

export function compareCourses(courses: readonly Course[], ids: readonly string[]) {
  if (ids.length < minCompare || ids.length > maxCompare || new Set(ids).size !== ids.length ||
      ids.some((id) => !courseIdPattern.test(id))) return null;
  const byId = new Map(courses.map((course) => [course.id, course]));
  const selected = ids.flatMap((id) => byId.get(id) ?? []);
  return selected.length === ids.length ? selected : null;
}

export function compareHref(ids: readonly string[]) {
  return "/compare?" + new URLSearchParams({ ids: ids.join(",") });
}
