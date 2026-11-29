
import { courseCategoryIds, courseTopicIds, topicById } from "../discovery/registry.ts";
import type { Course } from "./validate.ts";

const topicArtwork = new Map<string, string>([
  ...["python_beginner", "python_advanced", "python_data", "python_ai", "python_web"].map((id) => [id, "python"] as const),
  ["machine_learning", "learning"], ["deep_learning", "learning"], ["linear_algebra", "algebra"],
  ["statistics", "statistics"], ["react", "react"], ["javascript", "javascript"], ["web_foundations", "web"],
  ["physics_2_school", "physics"], ["physics_2_university", "physics"], ["sql", "database"],
  ["accounting", "accounting"], ["english", "english"],
]);
const categoryArtwork = new Map<string, string>([
  ["programming", "programming"], ["technology", "programming"], ["artificial_intelligence", "learning"],
  ["machine_learning", "learning"], ["deep_learning", "learning"], ["data_science", "statistics"],
  ["technology_math", "algebra"], ["web_development", "web"], ["devops", "network"],
  ["cybersecurity", "security"], ["finance", "accounting"], ["business", "accounting"],
  ["english", "english"], ["languages", "languages"], ["graphic_design", "design"], ["arts", "design"],
  ["university", "university"], ["school", "school"], ["entrance_exams", "exam"],
]);

export function artworkFor(course?: Course, topicId?: string) {
  const topics = course ? courseTopicIds(course) : topicId ? [topicId] : [];
  for (const id of topics) {
    const artwork = topicArtwork.get(id);
    if (artwork) return artwork;
  }
  const categories = course ? courseCategoryIds(course).toReversed() : topicId ? topicById.get(topicId)?.category_ids ?? [] : [];
  const topicText = course?.title ?? "";
  if (course && categories.includes("technology") && /شبکه(?:‌| )|(?:^|\W)(?:cisco|ccna|networking)(?=$|\W)/iu.test(topicText)) return "network";
  for (const id of categories) {
    const artwork = categoryArtwork.get(id);
    if (artwork) return artwork;
  }
  return "general";
}
