
import { compareHref } from "../courses/compare.ts";
import { courseHref } from "../courses/links.ts";
import type { CatalogMode } from "../courses/mode.ts";
import { recordedSyllabus } from "../courses/related.ts";
import type { Course } from "../courses/validate.ts";
import { matchesFilters, sortCourses } from "../discovery/browse.ts";
import { formatNumber } from "../format.ts";
import { normalizePersian } from "../search/normalize.ts";
import type { SearchCatalog } from "../search/retrieve.ts";
import type { AdvisorContext } from "./advisor-context.ts";
import { runAdvisorTool } from "./advisor-tools.ts";
import type { AdvisorAnswer } from "./advisor-types.ts";

type Intent = "alternatives" | "cheapest" | "cheaper" | "syllabus_count" | "same_syllabus";

function question(message: string): Intent | undefined {
  if (/همین (?:مباحث|سرفصل|موضوع)|(?:سرفصل|مباحث).{0,16}(?:مشترک|یکسان|همسان)|same syllabus/u.test(message)) return "same_syllabus";
  if (/سرفصل.{0,24}(?:بیشتر|کامل تر)|(?:بیشتر|کامل تر).{0,20}سرفصل|more syllabus/u.test(message)) return "syllabus_count";
  if (/ارز[وا]ن تر از (?:این|دوره)|جایگزین ارز[وا]ن تر|cheaper alternative/u.test(message)) return "cheaper";
  if (/ارز[وا]ن تر|ارز[وا]ن ترین|کمترین قیمت|cheapest|less expensive/u.test(message)) return "cheapest";
  if (/مشابه|جایگزین|مثل این دوره|alternative|similar/u.test(message)) return "alternatives";
}

const followUp = /^(?:(?:حالا|فقط) )?(?:رایگان|زیر|تا|از همه|بدون|با مدرک|مدرک|بودجه|حداکثر|حداقل)(?:$|[ ،.!؟])/u;

function getIntent(messages: string[]) {
  const last = normalizePersian(messages.at(-1) ?? "");
  const direct = question(last);
  if (direct) return direct;
  if (!followUp.test(last)) return undefined;
  for (const message of messages.slice(0, -1).reverse()) {
    const text = normalizePersian(message);
    const intent = question(text);
    if (intent || !followUp.test(text)) return intent;
  }
}

export function handlesCourseQuestion(messages: string[], courseId?: string, selectedIds: string[] = []) {
  const intent = getIntent(messages);
  return Boolean(intent && (courseId || (selectedIds.length >= 2 && (intent === "cheapest" || intent === "syllabus_count"))));
}

function priceSummary(courses: Course[], mode: CatalogMode) {
  const known = sortCourses(courses.filter((course) => course.price_toman !== null), "price_asc");
  const first = known[0];
  if (!first || first.price_toman === null) return { courses, message: "قیمت تأییدشده‌ای برای تعیین ارزان‌ترین گزینه در دسترس نیست." };
  const amount = first.price_toman;
  const lowest = known.filter((course) => course.price_toman === amount);
  const qualifier = mode === "demo" ? "کمترین قیمت نمونه" : "کمترین قیمت تأییدشده میان گزینه‌های بررسی‌شده";
  const value = amount === 0 ? "رایگان" : formatNumber(amount) + " تومان";
  return { courses: [...known, ...courses.filter((course) => course.price_toman === null)],
    message: qualifier + " " + value + " است." + (lowest.length > 1 ? " چند دوره در این قیمت مشترک‌اند." : " «" + first.title.slice(0, 180) + "» این قیمت را دارد.") };
}

function syllabusSummary(courses: Course[]) {
  const ranked = courses.map((course) => ({ course, count: recordedSyllabus(course).size }))
    .filter(({ count }) => count > 0).sort((a, b) => b.count - a.count);
  if (ranked.length < 2) return { courses, message: "برای مقایسه، سرفصل ثبت‌شدهٔ دست‌کم دو دوره لازم است." };
  const [first, second] = ranked;
  const missing = ranked.length < courses.length ? " سرفصل بعضی گزینه‌ها نامشخص است." : "";
  return { courses: [...ranked.map(({ course }) => course), ...courses.filter((course) => !recordedSyllabus(course).size)],
    message: (first.count === second.count
      ? "چند گزینه با " + formatNumber(first.count) + " سرفصل ثبت‌شده در رتبهٔ اول مشترک‌اند."
      : "«" + first.course.title.slice(0, 180) + "» با " + formatNumber(first.count) + " سرفصل ثبت‌شده بیشترین تعداد را میان دوره‌های دارای اطلاعات دارد.")
      + missing + " تعداد سرفصل معیار کیفیت دوره نیست." };
}

export function answerRelatedAdvisor({
  messages, courseId, selectedIds, context, catalog, mode,
}: {
  messages: string[]; courseId?: string; selectedIds: string[]; context: AdvisorContext;
  catalog: SearchCatalog | undefined; mode: CatalogMode;
}): AdvisorAnswer | undefined {
  const intent = getIntent(messages);
  if (!intent || context.unclear) return undefined;
  const compareMetric = intent === "cheapest" || intent === "syllabus_count";
  const selected = !courseId && compareMetric && selectedIds.length >= 2
    ? runAdvisorTool({ name: "compare_courses", args: { ids: selectedIds } }, context, catalog, selectedIds)?.comparison : undefined;
  const sort = intent === "cheapest" || intent === "cheaper" ? "price_asc" : "relevance";
  const result = !selected && courseId ? runAdvisorTool({ name: "search_courses", args: {} }, context, catalog, selectedIds,
    { courseId, sort, sameSyllabus: intent === "same_syllabus" })?.related : undefined;
  if (!selected && !result) {
    return courseId ? {
      mode, source: "offline", message: "دورهٔ مبنا در کاتالوگ فعال پیدا نشد.", skills: context.skills.slice(0, 40), budget: context.budget,
      steps: [], courses: [], suggestions: [],
    } : undefined;
  }

  const anchor = result?.anchor;
  const alternatives = result ? [...result.comparable, ...result.related] : [];
  const reasons = new Map(alternatives.map(({ course, reason }) => [course.id, reason]));
  let courses = selected ? selected.filter((course) => matchesFilters(course, context.filters))
    : alternatives.map(({ course }) => course);
  let message: string;
  if (compareMetric) {
    if (anchor && matchesFilters(anchor, context.filters)) courses = [anchor, ...courses];
    ({ courses, message } = intent === "cheapest" ? priceSummary(courses, mode) : syllabusSummary(courses));
  } else if (intent === "cheaper") {
    const price = anchor?.price_toman ?? null;
    courses = price === null ? [] : sortCourses(courses.filter((course) =>
      course.price_toman !== null && course.price_toman < price), "price_asc");
    message = price === null ? "برای تشخیص جایگزین ارزان‌تر، قیمت تأییدشدهٔ دورهٔ مبنا لازم است."
      : courses.length ? "این گزینه‌های مرتبط قیمت کمتری از دورهٔ انتخاب‌شده دارند."
      : "گزینهٔ مرتبط ارزان‌تری با قیمت ثبت‌شده و مطابق شرط‌های شما پیدا نشد.";
  } else if (intent === "same_syllabus" && anchor && !recordedSyllabus(anchor).size) {
    message = "سرفصل دورهٔ انتخاب‌شده ثبت نشده است. پوشش همان مباحث را نمی‌توان تأیید کرد.";
  } else {
    message = courses.length ? intent === "same_syllabus"
      ? "سرفصل‌های ثبت‌شدهٔ دورهٔ مبنا در این گزینه‌ها یافت شد."
      : "این گزینه‌های مرتبط در کاتالوگ فعال با شرط‌های شما سازگارند."
      : "جایگزین مرتبطی مطابق شرط‌های شما در کاتالوگ فعال پیدا نشد.";
  }

  courses = courses.slice(0, 6);
  return {
    mode, source: "offline", message, skills: context.skills.slice(0, 40), budget: context.budget,
    steps: [], courses, suggestions: [],
    toolCalls: [{ name: selected ? "compare_courses" : "search_courses", source: "rules" }],
    ...(anchor ? { courseContext: { href: courseHref(anchor.id), title: anchor.title.slice(0, 1000) } } : {}),
    ...(selected ? { comparison: { href: compareHref(selectedIds), titles: selected.map(({ title }) => title) } } : {}),
    ...(context.filters.provider ? { providerIds: context.filters.provider.split(",") } : {}),
    recommendations: courses.map((course) => ({ courseId: course.id, covered: [], missing: [], related: [], inferred: [],
      reason: course === anchor ? "دورهٔ انتخاب‌شده" : reasons.get(course.id) ?? "از دوره‌های انتخاب‌شده برای مقایسه" })),
  };
}
