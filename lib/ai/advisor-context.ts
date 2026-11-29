import learningPaths from "../../data/learning-paths.json" with { type: "json" };
import { browseUrl, type BrowseState } from "../discovery/browse.ts";
import { matchingTopicIds, topicById } from "../discovery/registry.ts";
import { normalizePersian, tokenize } from "../search/normalize.ts";
import { requiredConcepts } from "../search/concepts.ts";
import type { RoadmapStep } from "./advisor-types.ts";
import { parseWithRules } from "./providers/fallback.ts";

const plans: Record<string, string[]> = {
  ai: ["python_beginner", "linear_algebra", "statistics", "python_data", "machine_learning", "deep_learning"],
  machine_learning: ["python_beginner", "linear_algebra", "statistics", "machine_learning"],
  deep_learning: ["python_beginner", "linear_algebra", "statistics", "machine_learning", "deep_learning"],
  react: ["web_foundations", "javascript", "react"],
  web_foundations: ["web_foundations", "javascript", "react"],
  python_beginner: ["python_beginner", "python_advanced"],
  accounting: ["accounting"], english: ["english"], sql: ["sql"],
};
const why: Record<string, string> = {
  python_beginner: learningPaths[0].steps[0].description,
  linear_algebra: "بردار و ماتریس را تمرین کنید تا ورودی و عملیات مدل‌ها را بفهمید.",
  statistics: "احتمال و نمونه‌گیری را یاد بگیرید تا بتوانید خطا و عملکرد مدل را تفسیر کنید.",
  python_data: learningPaths[0].steps[2].description,
  machine_learning: learningPaths[0].steps[3].description,
  deep_learning: learningPaths[0].steps[4].description,
  web_foundations: "برای ساخت صفحه‌های قابل دسترس، ساختار HTML و چیدمان CSS را تمرین کنید.",
  javascript: "توابع، رویدادها و درخواست‌های ناهمگام را پیش از کار با چارچوب‌ها یاد بگیرید.",
  react: "یک رابط کوچک با کامپوننت‌ها و مدیریت وضعیت بسازید.",
  python_advanced: "توابع، ماژول‌ها و شیءگرایی را در یک پروژهٔ کوچک به کار ببرید.",
  accounting: "چرخهٔ حسابداری را با ثبت رویدادها و تهیهٔ تراز آزمایشی تمرین کنید.",
  english: "با تمرین شنیداری و گفت‌وگو، واژه‌ها و جمله‌های کاربردی را در موقعیت واقعی به کار ببرید.",
  sql: "نوشتن کوئری، اتصال جدول‌ها و گروه‌بندی داده را روی یک پایگاه نمونه تمرین کنید.",
  physics_2_university: "با مرور بردارها و قانون کولن شروع کنید و سپس میدان و پتانسیل را با حل مسئله تمرین کنید.",
};
const curriculum = ["python_beginner", "linear_algebra", "statistics", "python_data", "machine_learning", "deep_learning"];
const preparation: Record<string, string[]> = {
  python_advanced: ["python_beginner"], python_data: ["python_beginner", "statistics"],
  machine_learning: ["linear_algebra", "statistics", "python_data"], deep_learning: ["machine_learning"],
  javascript: ["web_foundations"], react: ["javascript"],
};

export type AdvisorContext = {
  goal: string;
  keyword: string;
  skills: string[];
  filters: BrowseState["filters"];
  budget: { scope: "total" | "course"; max: number } | null;
  unclear: boolean;
  compare: boolean;
  wantsCourses: boolean;
  shortTimeline: boolean;
  concepts: string[];
  conceptQuery: string;
  universityPrep: boolean;
  brief: boolean;
};

export function advisorContext(turns: string[], routeProvider?: string): AdvisorContext {
  const context: AdvisorContext = {
    goal: "", keyword: "", skills: [], filters: {}, budget: null, unclear: false, compare: false, wantsCourses: false, shortTimeline: false,
    concepts: [], conceptQuery: "", universityPrep: false, brief: false,
  };
  let unclearGoal = false;
  let unclearConstraint = false;
  let certificateQuality = false;
  let providerOverride = false;
  for (const message of turns) {
    const text = normalizePersian(message).replace(/بودجه(?: رو| را)? (?:بکن|بذار|بگذار|به|شد)/gu, "بودجه");
    const parsed = parseWithRules(text);
    const extraPython = /(?:پایتون|python)(?: رو| را)?(?: کامل| خوب)? بلدم/u.test(text) ? ["python"] : [];
    const removedSkill = /(?:پایتون|python)(?: رو| را)? (?:بلد نیستم|بلد نبودم|فراموش کردم)|(?:python) (?:i )?(?:don.t know|forgot)/u.test(text);
    context.skills = [...new Set([...context.skills, ...parsed.existingSkills, ...extraPython])]
      .filter((skill) => !removedSkill || skill !== "python");
    const mathOnly = /(?:چه ریاضی|ریاضیات .{0,24}لازم|فقط ریاضی)/u.test(text);
    const universityPrep = /(?:مهندسی کامپیوتر|علوم کامپیوتر|رشته کامپیوتر)/u.test(text) &&
      /قبل از شروع|قبل از دانشگاه|قبول شدم|آمادگی دانشگاه/u.test(text);
    const concepts = requiredConcepts(text);
    const topic = parsed.topicIds.find((id) => id !== "python_beginner" || !context.skills.includes("python"));
    const terms = tokenize(text);
    const wantsArtificial = parsed.goalTopics.includes("artificial-intelligence");
    const requested = universityPrep ? "python_beginner" : wantsArtificial ? "ai" : mathOnly ? "math"
      : topic ?? (parsed.goalTopics.includes("frontend") ? "web_foundations" :
        parsed.goalTopics.includes("python") && !extraPython.length ? "python_beginner" : "");
    const explicitGoal = !extraPython.length || parsed.goalTopics.some((token) => token !== "python") || wantsArtificial;
    if (requested && explicitGoal && !parsed.issues.includes("goal_ambiguous")) {
      unclearGoal = false;
      if (requested !== context.goal) context.concepts = [];
      context.goal = requested;
      context.keyword = requested === "ai" ? "هوش مصنوعی" : requested === "math" ? "جبر خطی آمار"
        : requested === "python_beginner" && !topic && !universityPrep ? "پایتون" : topicById.get(requested)?.title ?? parsed.keywords;
      context.universityPrep = universityPrep;
    } else if (!extraPython.length && !parsed.issues.length) {
      const literal = /(?:می ?خوام|می ?خواهم|می ?خواهم درباره) (.{2,90}?) یاد بگیرم/u.exec(text)?.[1] ??
        /(?:یادگیری|آموزش|دوره(?:ٔ)?|تفاوت|مبانی) ([^،,.؟]{2,90}?)(?= (?:چیه|چیست|چی بخونم|می ?خوام|رو پیدا کن|که|برای|با مدرک)(?:$|[ ،؟.!])|[،,.؟!?]|$)/u.exec(text)?.[1];
      if (literal && !/^(?:های |های$|مرتبط|مناسب|رایگان|نو|همه|یه چیز|یک چیز|هر چیز|چه چیز|چی|مشاوره|بهم|معرفی|جعلی)/u.test(literal) &&
          !/بساز|وجود نداره/u.test(text)) {
        context.goal = "";
        context.keyword = (parsed.goalTopics.length ? parsed.keywords : literal).trim();
        context.universityPrep = false;
        unclearGoal = false;
        context.concepts = [];
      }
    }
    if (concepts.length) {
      context.concepts = concepts;
      context.conceptQuery = message;
    }
    const hasMoney = /بودجه|تومان|تومن|ریال|toman|rial/u.test(text);
    const removeBudget = /بودجه.{0,18}(?:محدود نیست|مهم نیست|نامحدود)|بدون سقف بودجه/u.test(text);
    if (removeBudget) {
      context.budget = null;
      delete context.filters.max_price;
    } else if (hasMoney && parsed.filters.max_price !== undefined && parsed.filters.pricing !== "free") {
      const scope = /هر دوره|به ازای هر|per course|(?:یه|یک) دوره/u.test(text) ? "course" :
        /کل مسیر|بودجه کل|مجموع|total/u.test(text) ? "total" : context.budget?.scope ?? "total";
      context.budget = { scope, max: Number(parsed.filters.max_price) };
      delete context.filters.max_price;
    } else if (context.budget && /هر دوره|کل مسیر|بودجه کل|مجموع/u.test(text) && !hasMoney) {
      context.budget = { ...context.budget, scope: /هر دوره/u.test(text) ? "course" : "total" };
    }
    const { max_price: priceCeiling, ...other } = parsed.filters;
    // Starting a roadmap from zero differs from requesting beginner-only courses throughout it.
    if (wantsArtificial && /از صفر/u.test(text) && !/مقدماتی|مبتدی|فقط دوره/u.test(text) && other.level === "beginner") {
      delete other.level;
    }
    if (other.pricing === "paid" && context.filters.pricing === "free") delete context.filters.max_price;
    if (other.delivery === "online") { delete context.filters.city; delete context.filters.province; }
    Object.assign(context.filters, other);
    if (/از همه(?:ٔ)? (?:ی )?(?:آموزشگاه|ارائه دهنده|پلتفرم)|بدون محدودیت (?:آموزشگاه|ارائه دهنده)|(?:همه|هر) (?:آموزشگاه|ارائه دهنده).{0,15}(?:بگرد|جست)/u.test(text)) {
      delete context.filters.provider;
      delete context.filters.exclude_provider;
      providerOverride = true;
    } else if (other.provider || other.exclude_provider) {
      providerOverride = true;
    }
    if (/(?:مدرک|گواهی).{0,15}(?:لازم نیست|مهم نیست|اختیاری)/u.test(text)) {
      delete context.filters.certificate;
      certificateQuality = false;
    }
    if (/فقط وجود (?:مدرک|گواهی)|وجود (?:مدرک|گواهی) کافی/u.test(text)) {
      context.filters.certificate = "true";
      certificateQuality = false;
    }
    if (priceCeiling !== undefined && (!hasMoney || other.pricing === "free")) context.filters.max_price = priceCeiling;
    if (parsed.issues.includes("certificate_quality")) certificateQuality = true;
    if (!removeBudget && parsed.issues.some((issue) => issue === "constraint_conflict" || issue === "constraint_unclear")) unclearConstraint = true;
    else if (removeBudget || (/منظورم|اصلاح/u.test(text) && Object.keys(parsed.filters).length)) unclearConstraint = false;
    if (parsed.issues.includes("goal_ambiguous")) unclearGoal = true;
    context.unclear = unclearGoal || unclearConstraint || certificateQuality;
    context.compare = /مقایسه|compare/u.test(text);
    context.wantsCourses = /پیدا کن|پیشنهاد|معرفی|چه دوره|دوره.{0,90}(?:می ?خوام|بگرد)|بگرد|find|recommend/u.test(text) || terms.includes("course");
    context.brief = !/نقشه راه|مسیر یادگیری|گام به گام|برنامه (?:یادگیری|هفتگی)|چه ریاضی/u.test(text) &&
      (context.universityPrep || context.concepts.length > 0 || context.wantsCourses ||
        /چیست|چیه|چه فرقی|تفاوت|پیش نیاز/u.test(text)) && !context.shortTimeline;
    if (/(?:یک|یه|1) هفته/u.test(text)) context.shortTimeline = true;
  }
  if (routeProvider && !providerOverride && !context.filters.provider) context.filters.provider = routeProvider;
  if (context.budget) {
    const previous = context.filters.max_price;
    context.filters.max_price = String(previous === undefined ? context.budget.max : Math.min(Number(previous), context.budget.max));
  }
  return context;
}

export function advisorSearchHref(query: string, filters: BrowseState["filters"], topic?: string, keywords?: string) {
  return browseUrl("/results", { query, filters, topic, keywords, sort: "relevance", category: undefined });
}

export function advisorSteps(context: AdvisorContext) {
  const path = context.goal === "math" ? ["linear_algebra", "statistics"] : plans[context.goal] ??
    (topicById.has(context.goal) ? [context.goal] : []);
  const ids = path.filter((id) => id !== "python_beginner" || !context.skills.includes("python"));
  return ids.flatMap((id, index): RoadmapStep[] => {
    const topic = topicById.get(id);
    return topic ? [{
      id, topicId: id, title: topic.title,
      why: why[id] ?? "پیش‌نیازها را مرور کنید و مهارت را با یک تمرین کاربردی بسنجید.",
      dependsOn: (preparation[id] ?? []).filter((dependency) => ids.indexOf(dependency) >= 0 && ids.indexOf(dependency) < index),
      href: advisorSearchHref(topic.title, context.filters, id),
    }] : [];
  });
}

export function allowedAdvisorTopics(context: AdvisorContext) {
  return [...new Set([...advisorSteps(context).map(({ topicId }) => topicId), ...matchingTopicIds(context.keyword),
    ...(context.goal === "ai" ? curriculum : [])])].filter((id) => id !== "python_beginner" || !context.skills.includes("python"));
}
