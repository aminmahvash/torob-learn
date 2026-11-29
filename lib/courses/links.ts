
import { courseIdPattern } from "./compare.ts";

export function courseHref(id: string) {
  return "/courses/" + encodeURIComponent(id);
}

export function courseIdFromPath(path: string) {
  const match = /^\/courses\/([^/]+)\/?$/u.exec(path);
  if (!match) return null;
  try {
    const id = decodeURIComponent(match[1]);
    return courseIdPattern.test(id) ? id : null;
  } catch {
    return null;
  }
}
