import type { Course } from "../courses/validate.ts";
import { topicById } from "../discovery/registry.ts";
import { tokenize } from "./normalize.ts";

type SearchDocument = Pick<Course, "id" | "title" | "description" | "topics"> &
  Partial<Pick<Course, "syllabus" | "prerequisites" | "instructor" | "topic_ids" | "level">>;

const k1 = 1.2;
const b = 0.75;
const stopWords = new Set([
  "آموزش", "آموزشی", "دوره", "های", "ها", "از", "تا", "در", "با", "برای", "به", "و",
  "یه", "یک", "که", "رو", "را", "می", "میخوام", "خوام", "خواهم", "داشته", "باشه", "باشد", "بده",
  "learn", "learning", "course", "courses", "tutorial", "the", "of", "for", "and", "to", "with",
]);

function searchTerms(text: string) {
  return tokenize(text).filter((term) => !stopWords.has(term));
}

export interface SearchHit<T> {
  course: T;
  score: number;
}

export function createSearchIndex<T extends SearchDocument>(documents: readonly T[]) {
  const postings = new Map<string, Map<number, number>>();
  const documentLengths = documents.map((course, index) => {
    const registered = (course.topic_ids ?? []).flatMap((id) => {
      const topic = topicById.get(id);
      return topic ? [topic.title, topic.english] : [];
    });
    const levelWords = { beginner: "beginner مقدماتی", intermediate: "intermediate متوسط", advanced: "advanced پیشرفته", all_levels: "" };
    const fields: [readonly string[], number][] = [
      [[course.title], 1], [[course.description ?? ""], .35], [course.topics ?? [], .65], [registered, .6],
      [course.syllabus ?? [], 3], [course.prerequisites ?? [], .18], [[course.instructor ?? ""], .75],
      [[course.level ? levelWords[course.level] : ""], .25],
    ];
    let length = 0;
    for (const [field, weight] of fields) {
      const terms = field.flatMap(searchTerms);
      length += terms.length;
      for (const term of terms) {
        let frequencies = postings.get(term);
        if (!frequencies) {
          frequencies = new Map();
          postings.set(term, frequencies);
        }
        frequencies.set(index, (frequencies.get(index) ?? 0) + weight);
      }
    }
    return length;
  });

  const documentCount = documentLengths.length;
  const averageLength = documentCount === 0
    ? 0
    : documentLengths.reduce((sum, length) => sum + length, 0) / documentCount;

  function search(query: string): SearchHit<T>[] {
    if (averageLength === 0) return [];

    const scores = new Map<number, number>();
    const queryTerms = new Set(searchTerms(query));
    for (const term of queryTerms) {
      const frequencies = postings.get(term);
      if (!frequencies) continue;

      const documentFrequency = frequencies.size;
      const idf = Math.log1p((documentCount - documentFrequency + 0.5) / (documentFrequency + 0.5));
      for (const [index, frequency] of frequencies) {
        const lengthFactor = 1 - b + b * documentLengths[index] / averageLength;
        const contribution = idf * frequency * (k1 + 1) / (frequency + k1 * lengthFactor);
        scores.set(index, (scores.get(index) ?? 0) + contribution);
      }
    }

    return [...scores].map(([index, score]) => ({ course: documents[index], score }))
      .sort((left, right) => {
        if (left.score !== right.score) return right.score - left.score;
        if (left.course.id === right.course.id) return 0;
        return left.course.id < right.course.id ? -1 : 1;
      });
  }

  return { search };
}
