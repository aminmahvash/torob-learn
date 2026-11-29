import { matchingTopicIds, providers, topicById } from "../../discovery/registry.ts";
import { normalizePersian, tokenize } from "../../search/normalize.ts";
import type { Interpretation, ParseIssue } from "../types.ts";
import { lower, quantity, readQuantity, strictLower, strictUpper, upper } from "../numbers.ts";

const technicalTerms = new Set(("python javascript typescript react django programming frontend backend web-development machine-learning deep-learning artificial-intelligence data-science html css sql git pytorch numpy pandas java kotlin php linux docker golang devops آمار حسابداری فتوشاپ امنیت").split(" "));
const locations = "تهران|اصفهان|شیراز|مشهد|تبریز|کرج|اهواز|قم|رشت|کرمان|یزد|اراک|همدان|کرمانشاه|ارومیه|زنجان|ساری|بندرعباس";
const start = "(?<![\\p{L}\\p{N}-])";
const end = "(?![\\p{L}\\p{N}])";
const operators = lower + "|" + upper;
const money = "تومان|تومن|ریال|toman|rial";
const duration = "ساعت|دقیقه|hours?|minutes?";
const noBefore = "(?:بدون|به جز|بجز|غیر از|نه(?: از)?|except|without|not(?: from)?)\\s+";
const noAfter = "\\s+(?:نمی ?خوام|نمی ?خواهم|نباشه|نباشد|نداشته باشه|نداشته باشد|نداره|ندارد)";
const desiredMarker = /(?:می ?خواهم|می ?خوام|قصد دارم|هدفم|want to learn|looking for)\s+/u;
const barePhysics = /(?:فیزیک\s+(?:2|دو)|physics\s+(?:2|ii))(?![\p{L}\p{N}])/u;

function phrase(text: string, pattern: string) {
  return new RegExp(start + "(?:" + pattern + ")" + end, "u").test(text);
}

function negative(text: string, pattern: string) {
  return phrase(text, noBefore + "(?:" + pattern + ")|(?:" + pattern + ")" + noAfter);
}

function escapePattern(value: string) {
  return value.replace(/[.*$+?^{}()|[\]\\]/gu, "\\$&");
}

function topicsIn(text: string) {
  const tokens = tokenize(text).filter((token) => technicalTerms.has(token));
  return [...new Set(tokens.some((token) => token !== "programming") ? tokens.filter((token) => token !== "programming") : tokens)];
}

function readBounds(text: string, units: string, setBounds: (side: "min" | "max", value: number) => void,
  unclear: () => void, kind: "price" | "duration") {
  function apply(number: string, unit: string, side: "min" | "max", strict: boolean) {
    const value = readQuantity(number);
    if (value === null) return unclear();
    const amount = kind === "price" ? (/^(?:ریال|rial)$/u.test(unit) ? value / 10 : value)
      : (/^(?:ساعت|hours?)$/u.test(unit) ? value * 60 : value);
    const rounded = side === "min" ? (strict ? Math.floor(amount) + 1 : Math.ceil(amount))
      : (strict ? Math.ceil(amount) - 1 : Math.floor(amount));
    if (!Number.isSafeInteger(rounded) || rounded < 0) return unclear();
    setBounds(side, rounded);
  }
  const range = new RegExp(start + "(بین|از) (" + quantity + ")(?: (" + units + "))? (تا|و) (" + quantity + ") (" + units + ")" + end, "gu");
  let matched = false;
  const remainder = text.replace(range, (match, opening: string, from: string, fromUnit: string | undefined, separator: string, to: string, unit: string) => {
    if (opening === "از" && separator === "و") return match;
    if (/(?:هزار|میلیون|میلیارد)$/u.test(to) && !/(?:هزار|میلیون|میلیارد)/u.test(from) &&
        !fromUnit && (readQuantity(from) ?? 1000) < 1000) unclear();
    apply(from, fromUnit ?? unit, "min", false);
    apply(to, unit, "max", false);
    matched = true;
    return " ";
  });
  const bounds = new RegExp(start + "(" + operators + ")\\s+(" + quantity + ") (" + units + ")" + end, "gu");
  for (const [, op, number, unit] of remainder.matchAll(bounds)) {
    const min = new RegExp("^(?:" + lower + ")$", "u").test(op);
    apply(number, unit, min ? "min" : "max", strictLower.test(op) || strictUpper.test(op));
    matched = true;
  }
  if (kind === "price") {
    const budget = new RegExp(start + "(?:بودجه(?: ام| من| ی)?\\s+(?:تا\\s+)?(" + quantity + ")(?: (" + units + "))?|(" +
      quantity + ")(?: (" + units + "))? بودجه)" + end, "gu");
    for (const [, before, beforeUnit, after, afterUnit] of remainder.matchAll(budget)) {
      apply(before ?? after, beforeUnit ?? afterUnit ?? "تومان", "max", false);
      matched = true;
    }
    if (!matched) {
      const amount = new RegExp(start + "(" + quantity + ") (" + units + ")" + end, "u").exec(text);
      if (amount) {
        apply(amount[1], amount[2], "max", false);
        matched = true;
      }
    }
  }
  return matched;
}

const choices = [
  { key: "language", exclude: "exclude_language", options: [["fa", "فارسی|farsi|persian"], ["en", "انگلیسی|english"], ["ar", "عربی|arabic"], ["de", "آلمانی|german"], ["fr", "فرانسوی|french"], ["tr", "ترکی|turkish"]] },
  { key: "level", exclude: "exclude_level", options: [["beginner", "مقدماتی|از صفر|مبتدی|beginner"], ["intermediate", "متوسط|intermediate"], ["advanced", "پیشرفته|advanced"]] },
  { key: "delivery", exclude: "exclude_delivery", options: [["online", "آنلاین|مجازی|online"], ["onsite", "حضوری|onsite|in person"], ["hybrid", "ترکیبی|هیبریدی|hybrid"]] },
] as const;

export function parseWithRules(query: string): Interpretation {
  const text = normalizePersian(query);
  const issues = new Set<ParseIssue>();
  const unclear = () => { issues.add("constraint_unclear"); };
  const filters: Interpretation["filters"] = {};
  const set = (key: keyof typeof filters, value: string) => {
    if (filters[key] !== undefined && filters[key] !== value) issues.add("constraint_conflict");
    else filters[key] = value;
  };
  function bound(key: "min_price" | "max_price" | "min_minutes" | "max_minutes", amount: number) {
    const current = filters[key];
    const tightest = key.startsWith("min") ? Math.max : Math.min;
    filters[key] = String(current === undefined ? amount : tightest(Number(current), amount));
  }

  const skills = new Set<string>();
  let goalText = text.replace(/(?:^|[،,؛;.!?؟]\s*|\s+و\s+)([^،,؛;.!?؟]+?(?:بلدم|بلد هستم|یاد گرفته ام|قبلا یاد گرفتم|می دانم|مسلطم))(?![\p{L}])/gu,
    (_, clause: string) => {
      if (desiredMarker.test(clause)) return " " + clause;
      for (const token of topicsIn(clause)) skills.add(token);
      return " ";
    });
  goalText = goalText.replace(/\bi (?:already )?know ([^,.!?]+?)(?= and (?:i )?(?:want|would like)|[,.!?]|$)/gu, (_, clause: string) => {
    for (const token of topicsIn(clause)) skills.add(token);
    return " ";
  });
  const desired = desiredMarker.exec(goalText);
  const tail = desired ? goalText.slice(desired.index + desired[0].length).trim() : "";
  // A trailing "مدرک می‌خوام" describes a constraint, so keep the preceding goal.
  if (tail && (topicsIn(tail).length || matchingTopicIds(tail).length || phrase(tail, "یاد بگیرم|یادگیری|آموزش|learn"))) goalText = tail;
  goalText = goalText.trim();
  const goalTopics = topicsIn(goalText);

  const combinedDuration = new RegExp(start + "(" + quantity + ") ساعت و (?:(نیم)|(" + quantity + ") دقیقه)" + end, "gu");
  const durationText = text.replace(combinedDuration, (original, hours: string, half: string | undefined, minutes: string | undefined) => {
    const hourCount = readQuantity(hours);
    const minuteCount = half ? 30 : readQuantity(minutes ?? "");
    if (hourCount === null || minuteCount === null) { unclear(); return original; }
    return String(hourCount * 60 + minuteCount) + " دقیقه";
  });
  const priceFound = readBounds(text, money, (side, amount) => bound(side === "min" ? "min_price" : "max_price", amount), unclear, "price");
  const durationFound = readBounds(durationText, duration, (side, amount) => bound(side === "min" ? "min_minutes" : "max_minutes", amount), unclear, "duration");
  if (!priceFound && phrase(text, money + "|بودجه|(?:سقف|حداکثر|حداقل) قیمت")) unclear();
  if (!durationFound && phrase(text, "مدت(?: دوره)?|(?:" + operators + ")\\s+.{1,36}\\s+(?:" + duration + ")")) unclear();

  if (negative(text, "رایگان|مجانی|free") || phrase(text, "غیر رایگان|غیررایگان|پولی|paid")) set("pricing", "paid");
  else if (phrase(text, "رایگان|مجانی|free")) {
    set("pricing", "free");
    bound("max_price", 0);
  }
  const certificate = "مدرک|گواهی(?:نامه)?|گواهینامه|certificate";
  const project = "پروژه(?: محور| عملی)?|project based|projects?";
  for (const [key, label] of [["certificate", certificate], ["project", project]] as const) {
    if (phrase(text, "(?:" + label + ") (?:لازم نیست|ضروری نیست|اختیاری(?: است)?)")) continue;
    if (negative(text, label) || phrase(text, "(?:فاقد|بی) (?:" + label + ")")) set(key, "false");
    else if (phrase(text, "(?:با|دارای|with) (?:" + label + ")|(?:" + label + ") (?:هم )?(?:دار|بده|داشته باشه|داشته باشد|می ?خوام|می ?خواهم|الزامی|ضروری|required)") ||
             (key === "project" && phrase(text, "پروژه محور|پروژه عملی|project based"))) set(key, "true");
  }
  if (phrase(text, "(?:" + certificate + ") (?:معتبر|بین المللی|رسمی)")) issues.add("certificate_quality");

  for (const { key, exclude, options } of choices) {
    for (const [value, label] of options) {
      if (negative(goalText, label)) set(exclude, value);
      else if (phrase(goalText, label)) {
        // In a language-learning query, the language name is the subject.
        const isSubject = key === "language" && phrase(goalText, "(?:آموزش|یادگیری|دوره) زبان (?:" + label + ")") &&
          !phrase(goalText, "(?:به زبان|زبان دوره) (?:" + label + ")");
        if (!isSubject) set(key, value);
      }
    }
    if (filters[key] && filters[key] === filters[exclude]) issues.add("constraint_conflict");
  }
  if (phrase(text, "ضبط شده|recorded")) set("online_format", "recorded");
  if (phrase(text, "(?:آنلاین )?زنده|live")) set("online_format", "live");
  if (phrase(text, "پلی لیست|فهرست پخش|playlist")) set("format", "playlist");
  if (phrase(text, "بوت کمپ|bootcamp")) set("format", "bootcamp");
  if (phrase(text, "کارگاه|workshop")) set("format", "workshop");

  const included = [];
  const excluded = [];
  for (const provider of providers) {
    const names = provider.id === "git_ir" ? ["git.ir", "گیت آی آر"] : [provider.title, provider.english, ...provider.aliases];
    const pattern = names.map((name) => escapePattern(normalizePersian(name))).join("|");
    if (negative(text, pattern)) excluded.push(provider.id);
    else if (phrase(text, pattern)) included.push(provider.id);
  }
  if (included.length) set("provider", included.sort().join(","));
  if (excluded.length) set("exclude_provider", excluded.sort().join(","));
  if (!included.length && !excluded.length && phrase(text, "فقط از|از سایت|از پلتفرم|ارائه دهنده|only from")) unclear();
  if (excluded.length && included.length && phrase(text, "(?:" + noBefore.trim() + ").{1,75} (?:و|یا|and|or)")) unclear();

  const place = new RegExp(start + "(شهر|استان) (" + locations + ")" + end, "gu");
  for (const [, type, name] of text.matchAll(place)) set(type === "شهر" ? "city" : "province", name);
  if (filters.delivery === "onsite" || filters.delivery === "hybrid") {
    const city = new RegExp(start + "در (" + locations + ")" + end, "u").exec(text);
    if (city) set("city", city[1]);
  }
  if (filters.delivery === "online" && (filters.city || filters.province)) issues.add("constraint_conflict");
  if (!filters.city && !filters.province && (phrase(text, "شهر|استان") ||
      ((filters.delivery === "onsite" || filters.delivery === "hybrid") && phrase(text, "در [\\p{L}]+") && !included.length))) unclear();
  for (const [min, max] of [[filters.min_price, filters.max_price], [filters.min_minutes, filters.max_minutes]]) {
    if (min !== undefined && max !== undefined && Number(min) > Number(max)) issues.add("constraint_conflict");
  }

  const matching = matchingTopicIds(goalText);
  if (goalTopics.includes("python") && filters.level === "beginner") matching.push("python_beginner");
  if (goalTopics.includes("python") && filters.level === "advanced") matching.push("python_advanced");
  const topicIds = [...new Set(matching)];
  if (barePhysics.test(goalText) && !topicIds.some((id) => id.startsWith("physics_2_"))) issues.add("goal_ambiguous");
  if (goalTopics.length > 1 && phrase(goalText, "یا|or")) issues.add("goal_ambiguous");
  if (skills.size && !goalTopics.length && !topicIds.length && !phrase(goalText, "یاد بگیرم|یادگیری|آموزش|learn")) issues.add("goal_unspecified");
  const topicWords = topicIds.filter((id) => id.startsWith("physics_2_")).map((id) => topicById.get(id)?.title ?? "");
  const keywords = [...goalTopics.map((term) => term.replace(/-/gu, " ")), ...topicWords].join(" ") ||
    (issues.has("goal_unspecified") ? "" : goalText || text);
  return { keywords, goalTopics, existingSkills: [...skills], topicIds, filters, issues: [...issues] };
}
