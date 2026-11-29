
import type { Course } from "../courses/validate.ts";
import { topicById } from "../discovery/registry.ts";
import { normalizePersian } from "./normalize.ts";

const definitions = {
  covariance: ["کوواریانس", "کواریانس", "covariance"],
  covariance_matrix: ["ماتریس کوواریانس", "ماتریس کواریانس", "covariance matrix"],
  correlation: ["همبستگی", "کورلیشن", "کورلیشن ضریب", "correlation"],
  matrix: ["ماتریس", "ماتریس ها", "matrix", "matrices"],
  linear_algebra: ["جبر خطی", "linear algebra"],
  matrix_algebra: ["جبر ماتریسی", "matrix algebra"],
  machine_learning: ["یادگیری ماشین", "یادگیری ماشینی", "machine learning"],
  oop: ["برنامه‌نویسی شی‌گرا", "شی‌گرایی", "شی گرایی", "object oriented programming", "oop"],
} as const;

const words = (value: string) => normalizePersian(value).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const aliases = new Map(Object.entries(definitions).flatMap(([id, names]) => names.map((name) => [words(name).join(" "), id] as const)));

function recognized(value: string) {
  const found = new Set<string>();
  for (const clause of value.split(/[,،؛;.!؟?!\r\n]/u)) {
    const tokens = words(clause);
    for (let start = 0; start < tokens.length; start += 1) {
      for (let end = Math.min(tokens.length, start + 4); end > start; end -= 1) {
        const id = aliases.get(tokens.slice(start, end).join(" "));
        if (!id) continue;
        found.add(id);
        start = end - 1;
        break;
      }
    }
  }
  return [...found];
}

export function conceptLabel(id: string) {
  return Object.hasOwn(definitions, id) ? definitions[id as keyof typeof definitions][0] : id.replace(/^text:/u, "");
}

const requirements = /(?:^|[\s،,.؟])(?:که|شامل|با سرفصل(?: های)?|سرفصل(?: های)?|with coverage of|that covers|that teaches|including|syllabus)\s+(.+)/u;
const tail = /(?:\s+(?:رو|را))?\s+(?:آموزش (?:بده|دهد|می دهد)|تدریس (?:کنه|کند)|داشته (?:باشه|باشد)|پوشش (?:بده|دهد)|باشه|باشد)(?=$|[\s،,.؟?!])|\s+(?:با مدرک|تا [\d۰-۹]|برای مبتدی|زیر|ارزان تر از)\s*|\s+(?:و )?(?:مدرک|گواهی|قیمت|بودجه)(?=$|[\s،,.؟?!])/u;

export function requiredConcepts(query: string) {
  const clause = requirements.exec(normalizePersian(query))?.[1];
  if (!clause) return [];
  const subject = clause.replace(tail, "\n").split("\n")[0].replace(/[.؟?!»"]+$/u, "").trim();
  const recognizedIds = recognized(subject);
  const listed = subject.split(/[,،؛]|\s+(?:و|and)\s+/u);
  const explicit = listed.flatMap((part) => {
    const normalized = words(part).join(" ").replace(/ (?:رو|را|هم)$/u, "");
    if (!normalized || normalized.length > 60 || normalized.split(" ").length > 4 || recognized(normalized).length ||
        /(?:مدرک|گواهی|ساعت|دقیقه|هزار|میلیون|بودجه|تومان|ریال|سطح|قیمت|پروژه|رایگان|مدرس|پیش نیاز|آنلاین|حضوری|مناسب|باش[ده]|پوشش|آموزش)/u.test(normalized)) return [];
    return ["text:" + normalized];
  });
  return [...new Set([...recognizedIds, ...explicit])].slice(0, 8);
}

function matches(value: string, concept: string) {
  if (!concept.startsWith("text:")) return recognized(value).includes(concept);
  return value.split(/[,،؛;.!؟?!\r\n]/u).some((clause) =>
    (" " + words(clause).join(" ") + " ").includes(" " + concept.slice(5) + " "));
}

const exceptions = /(?:^| )(?:(?:فاقد|بدون|خارج از|پیش نیاز) |(?:not covered|not included|prerequisite|excluded)(?: |$))|(?:پوشش داده نمی|تدریس نمی|آموزش داده نمی|نیامده)/u;

export function syllabusLines(course: Course) {
  return (course.syllabus ?? []).filter((line) => !exceptions.test(normalizePersian(line)));
}

export function coverageFor(course: Course, concepts: readonly string[]) {
  const covered: string[] = [];
  const related: string[] = [];
  const inferred: string[] = [];
  const missing: string[] = [];
  const syllabus = syllabusLines(course);
  const registered = (course.topic_ids ?? []).flatMap((id) => {
    const topic = topicById.get(id);
    return topic ? [topic.title, topic.english, ...topic.aliases] : [];
  });
  for (const concept of concepts) {
    const includes = (value: string) => matches(value, concept);
    const label = conceptLabel(concept);
    if (syllabus.some(includes)) covered.push(label);
    else {
      missing.push(label);
      if ([...registered, ...(course.topics ?? [])].some(includes)) related.push(label);
      else if ([course.title, course.description ?? "", ...(course.prerequisites ?? [])].some(includes)) inferred.push(label);
    }
  }
  return { covered, related, inferred, missing };
}

export type ConceptCoverage = ReturnType<typeof coverageFor>;

