import { categoryById, topicById } from "../../lib/discovery/registry.ts";
import { normalizePersian } from "../../lib/search/normalize.ts";

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

// These aliases are specific to the submitted acquisition registry.
const topicAliases: Record<string, { id: string; titleEvidence: RegExp }> = {
  "python-fundamentals": { id: "python_beginner", titleEvidence: /(?:پایتون|python).{0,90}(?:مقدماتی|از صفر|گام به گام|سریع و آسان)|مبانی.{0,25}(?:پایتون|python)/u },
  "advanced-python": { id: "python_advanced", titleEvidence: /(?:پایتون|python).{0,30}پیشرفته|پیشرفته.{0,15}(?:پایتون|python)/u },
  "deep-learning": { id: "deep_learning", titleEvidence: /یادگیری عمیق|deep learning/u },
  "english-language": { id: "english", titleEvidence: /انگلیسی/u },
  react: { id: "react", titleEvidence: /ری اکت|ریاکت|react/u },
  javascript: { id: "javascript", titleEvidence: /جاوا ?اسکریپت|javascript/u },
  "html-css": { id: "web_foundations", titleEvidence: /html|اچ تی ام ال|css|سی اس اس/u },
  sql: { id: "sql", titleEvidence: /(?:^|\W)sql(?:$|\W)|اس کیو ال/u },
};

const categoryRules: Record<string, (title: string) => string | null> = {
  programming: (title) => /تربیت مدرس|تدریس/u.test(title) ? null : "programming",
  "web-development": () => "web_development",
  "data-ai": (title) => /یادگیری عمیق|deep learning/u.test(title) ? "deep_learning"
    : /علم داده|data science/u.test(title) ? "data_science" : null,
  "network-security": (title) => /امنیت/u.test(title) ? "cybersecurity"
    : /شبکه|cisco|devnet/u.test(title) ? "technology" : null,
  "design-media": (title) => /فتوشاپ|photoshop/u.test(title) ? "graphic_design"
    : /تدوین|premiere|پریمیر/u.test(title) ? "arts" : null,
  languages: (title) => /انگلیسی/u.test(title) ? "english" : "languages",
  konkur: (title) => /کنکور|فرهنگیان/u.test(title) ? "entrance_exams"
    : /دهم|یازدهم|دوازدهم|متوسطه/u.test(title) ? "high_school" : null,
  mobile: (title) => /اندروید|android/u.test(title) ? "programming" : null,
};

export function reviewMappings(row: Record<string, unknown>, title: string, metadata: Record<string, unknown>) {
  const normalized = normalizePersian(title);
  const categories = Array.isArray(row.category_ids) ? row.category_ids.filter((id): id is string => typeof id === "string") : [];
  const topics = Array.isArray(row.topic_ids) ? row.topic_ids.filter((id): id is string => typeof id === "string") : [];
  const category = categories.map((id) => {
    const rule = Object.hasOwn(categoryRules, id) ? categoryRules[id] : undefined;
    const mapped = rule?.(normalized);
    return { incoming: id, mapped: mapped && categoryById.has(mapped) ? mapped : null };
  });
  const topic = topics.map((id) => {
    const rule = Object.hasOwn(topicAliases, id) ? topicAliases[id] : undefined;
    const mapped = rule && (
      rule.titleEvidence.test(normalized) ||
      (id === "python-fundamentals" && /پایتون|python/u.test(normalized) && normalizePersian(text(metadata.level) ?? "") === "مقدماتی")
    ) ? rule.id : null;
    return { incoming: id, mapped: mapped && topicById.has(mapped) ? mapped : null };
  });
  const categoryIds = [...new Set(category.flatMap(({ mapped }) => mapped ?? []))];
  return {
    category, topic,
    categoryId: categoryIds.length === 1 ? categoryIds[0] : null,
    topicIds: [...new Set(topic.flatMap(({ mapped }) => mapped ?? []))],
  };
}

function amount(value: unknown) {
  if (typeof value !== "number" && !(typeof value === "string" && /^\d+$/u.test(value))) return null;
  const integer = Number(value);
  return Number.isSafeInteger(integer) && integer >= 0 ? integer : null;
}

function fromCurrency(value: unknown, currency: unknown) {
  const integer = amount(value);
  if (integer === null) return null;
  if (currency === "IRR" && integer % 10 === 0) return integer / 10;
  return currency === "IRT" || currency === "Toman" ? integer : null;
}

export function priceObservation(row: Record<string, unknown>, evidence: Record<string, unknown>, metadata: Record<string, unknown>, alternateUrl: string | null) {
  const snapshot = record(evidence.price_evidence);
  const observed = text(snapshot.observed);
  const checkedAt = text(snapshot.checked_at);
  const declared = amount(row.price_current_toman);
  if (declared === null || !observed || !checkedAt ||
      snapshot.url !== evidence.source_url || snapshot.checked_at !== row.price_checked_at ||
      snapshot.checked_at !== evidence.checked_timestamp ||
      (row.price_evidence_url !== snapshot.url && (!alternateUrl || row.price_evidence_url !== alternateUrl)) ||
      !Number.isFinite(Date.parse(checkedAt))) return null;
  const offers = record(metadata.offers);
  const tiers = record(offers.price);
  const quote = normalizePersian(observed);
  const displayedAmount = /(\d+(?:[,٬]\d{3})*)\s*تومان/u.exec(quote);
  const proven = Object.hasOwn(offers, "price")
    ? fromCurrency(Object.hasOwn(tiers, "FULL") ? tiers.FULL : offers.price, offers.priceCurrency)
    : Array.isArray(metadata.price) ? fromCurrency(metadata.price[0], metadata.price[1])
    : displayedAmount ? amount(displayedAmount[1].replace(/[,٬]/gu, ""))
    : /(?:قیمت این دوره:\s*)?رایگان(?: تومان)?$/u.test(quote) ? 0 : null;
  if (proven !== declared) return null;
  return {
    amountToman: declared, checkedAt,
    distinctOfferTiers: Object.keys(tiers).length > 1 && new Set(Object.values(tiers)).size > 1,
  };
}

export function durationObservation(row: Record<string, unknown>, evidence: Record<string, unknown>, metadata: Record<string, unknown>) {
  const expected = amount(row.duration_minutes);
  if (!expected) return null;
  const title = normalizePersian(text(row.title_fa) ?? "");
  const titleMinutes = /(?:در|آموزش در) (\d+) دقیقه/u.exec(title);
  if (titleMinutes && Number(titleMinutes[1]) !== expected) return null;
  // The previously reviewed SabzLearn Python listing reports both 77 and 78 hours.
  if (row.course_id === "sabzlearn-python") return null;
  const duration = text(metadata.courseWorkload) ?? text(metadata.timeRequired);
  const iso = duration ? /^PT(?:(\d+)H)?(?:(\d+)M)?(?:0S)?$/u.exec(duration) : null;
  const clock = /=(\d+):(\d{1,2}):00\b/u.exec(text(metadata.duration_raw) ?? "");
  const hours = /'(\d+(?:[.٫]\d+)? ساعت)'/u.exec(text(evidence.duration_evidence) ?? "");
  const value = iso ? Number(iso[1] ?? 0) * 60 + Number(iso[2] ?? 0)
    : clock && Number(clock[2]) < 60 ? Number(clock[1]) * 60 + Number(clock[2])
    : hours ? Number(hours[1].replace("٫", ".")) * 60 : null;
  return value === expected ? expected : null;
}

export function supportedLevel(row: Record<string, unknown>, metadata: Record<string, unknown>, title: string) {
  const labels = { beginner: "مقدماتی", intermediate: "متوسط", advanced: "پیشرفته" };
  const level = row.difficulty;
  if (level !== "beginner" && level !== "intermediate" && level !== "advanced") return null;
  return normalizePersian(text(metadata.level) ?? "") === labels[level] ||
    (normalizePersian(title).includes(labels[level]) && !/مقدماتی تا پیشرفته/u.test(normalizePersian(title))) ? level : null;
}
