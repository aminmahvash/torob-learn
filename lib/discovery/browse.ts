
import type { Course } from "../courses/validate.ts";
import { formatNumber } from "../format.ts";
import { normalizePersian } from "../search/normalize.ts";
import { categoryById, courseCategoryIds, courseProviderId, courseTopicIds, providerById, registeredProviderId, topicById } from "./registry.ts";

export const sortLabels = {
  relevance: "مرتبط‌ترین",
  price_asc: "کمترین قیمت",
  price_desc: "بیشترین قیمت",
  duration_asc: "کوتاه‌ترین مدت",
  duration_desc: "بیشترین مدت",
} as const;

export const levelLabels = {
  beginner: "مقدماتی", intermediate: "متوسط", advanced: "پیشرفته", all_levels: "همهٔ سطح‌ها",
};
export const formatLabels = { course: "دوره", playlist: "فهرست پخش", bootcamp: "بوت‌کمپ", workshop: "کارگاه" };
export const deliveryLabels = { online: "آنلاین", onsite: "حضوری", hybrid: "ترکیبی" };
export const onlineLabels = { recorded: "ضبط‌شده", live: "آنلاین زنده", mixed: "زنده و ضبط‌شده" };
export const booleanLabels = { true: "دارد", false: "ندارد" };
const priceLabels = { free: "رایگان", paid: "غیررایگان" };
export const languageLabels: Record<string, string> = { fa: "فارسی", en: "انگلیسی", ar: "عربی", de: "آلمانی", fr: "فرانسوی", tr: "ترکی" };

type FilterDefinition = {
  label: string;
  group: "price" | "primary" | "advanced" | "location";
  kind?: "number" | "date";
  options?: Record<string, string>;
  read: (course: Course) => string | number | readonly string[] | null;
  compare?: "min" | "max";
  exclude?: boolean;
};

function booleanValue(value: boolean | null) {
  return value === null ? null : String(value);
}

export const filterDefinitions = {
  min_price: { label: "حداقل قیمت (تومان)", group: "price", kind: "number", read: (course) => course.price_toman, compare: "min" },
  max_price: { label: "حداکثر قیمت (تومان)", group: "price", kind: "number", read: (course) => course.price_toman, compare: "max" },
  pricing: { label: "نوع قیمت", group: "price", options: priceLabels, read: (course) => course.price_toman === null ? null : course.price_toman === 0 ? "free" : "paid" },
  language: { label: "زبان دوره", group: "primary", read: (course) => course.language?.toLowerCase() ?? null },
  provider: { label: "ارائه‌دهنده", group: "primary", read: (course) => courseProviderId(course) ?? course.provider },
  exclude_provider: { label: "به‌جز ارائه‌دهنده", group: "advanced", exclude: true, read: (course) => courseProviderId(course) },
  delivery: { label: "شیوه برگزاری", group: "primary", options: deliveryLabels, read: (course) => course.delivery_mode },
  level: { label: "سطح دوره", group: "primary", options: levelLabels, read: (course) => course.level },
  exclude_level: { label: "به‌جز سطح", group: "advanced", options: levelLabels, exclude: true, read: (course) => course.level },
  exclude_language: { label: "به‌جز زبان", group: "advanced", exclude: true, read: (course) => course.language?.toLowerCase() ?? null },
  exclude_delivery: { label: "به‌جز شیوه برگزاری", group: "advanced", options: deliveryLabels, exclude: true, read: (course) => course.delivery_mode },
  province: { label: "استان", group: "location", read: (course) => course.province },
  city: { label: "شهر", group: "location", read: (course) => course.city },
  certificate: { label: "مدرک پایان دوره", group: "advanced", options: booleanLabels, read: (course) => booleanValue(course.has_certificate) },
  max_minutes: { label: "حداکثر مدت (دقیقه)", group: "advanced", kind: "number", read: (course) => course.duration_minutes, compare: "max" },
  min_minutes: { label: "حداقل مدت (دقیقه)", group: "advanced", kind: "number", read: (course) => course.duration_minutes, compare: "min" },
  project: { label: "پروژه عملی", group: "advanced", options: booleanLabels, read: (course) => booleanValue(course.project_based) },
  prerequisite: { label: "پیش‌نیاز", group: "advanced", read: (course) => course.prerequisites },
  syllabus: { label: "سرفصل", group: "advanced", read: (course) => course.syllabus },
  format: { label: "نوع محتوا", group: "advanced", options: formatLabels, read: (course) => course.content_type },
  instructor: { label: "مدرس", group: "advanced", read: (course) => course.instructor },
  online_format: { label: "نوع آموزش آنلاین", group: "advanced", options: onlineLabels, read: (course) => course.online_format },
  updated_after: { label: "به‌روزرسانی محتوا از تاریخ", group: "advanced", kind: "date", read: (course) => course.content_updated_at, compare: "min" },
} satisfies Record<string, FilterDefinition>;

export type FilterKey = keyof typeof filterDefinitions;
export type Sort = keyof typeof sortLabels;
export type UrlValues = Record<string, string | string[] | undefined>;
export type CatalogScope = { kind: "all" } | { kind: "category" | "provider" | "topic"; id: string };
export type BrowseState = {
  query: string;
  keywords?: string;
  topic?: string;
  category: string | undefined;
  sort: Sort;
  filters: Partial<Record<FilterKey, string>>;
};

const keys = Object.keys(filterDefinitions) as FilterKey[];
const filterSpec = (key: FilterKey): FilterDefinition => filterDefinitions[key];

function readValue(params: UrlValues, key: string) {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function parseBrowseNumber(raw: string): string | null {
  const normalized = normalizePersian(raw);
  if (!/^(?:\d+|\d{1,3}(?:[٬,]\d{3})+)$/u.test(normalized)) return null;
  const value = Number(normalized.replace(/[٬,]/gu, ""));
  return Number.isSafeInteger(value) ? String(value) : null;
}

export function parseBrowseState(params: UrlValues): BrowseState {
  const filters: BrowseState["filters"] = {};
  for (const key of keys) {
    if (key === "provider" || key === "exclude_provider") {
      const submitted = params[key];
      const ids = (Array.isArray(submitted) ? submitted : [submitted ?? ""]).join(",").split(",").map((value) => value.trim()).filter(Boolean);
      const normalized = [...new Set(ids.map((value) => registeredProviderId(value) ?? value))].sort().join(",");
      if (normalized && normalized.length <= 240) filters[key] = normalized;
      continue;
    }
    const raw = readValue(params, key);
    if (!raw) continue;
    const { kind, options } = filterSpec(key);
    if (kind === "number") {
      const value = parseBrowseNumber(raw);
      if (value !== null) filters[key] = value;
    } else if (kind === "date") {
      const value = normalizePersian(raw);
      const date = new Date(value);
      if (/^\d{4}-\d{2}-\d{2}$/u.test(value) && Number.isFinite(date.getTime()) &&
          date.toISOString().startsWith(value + "T")) filters[key] = value;
    } else if ((!options || Object.hasOwn(options, raw)) && raw.length <= 240) {
      filters[key] = raw;
    }
  }
  const sort = readValue(params, "sort");
  const category = readValue(params, "category");
  const topic = readValue(params, "topic");
  return {
    query: readValue(params, "q"),
    ...(readValue(params, "keywords") ? { keywords: readValue(params, "keywords").slice(0, 500) } : {}),
    ...(topicById.has(topic) ? { topic } : {}),
    category: categoryById.has(category) ? category : undefined,
    sort: Object.hasOwn(sortLabels, sort) ? sort as Sort : "relevance",
    filters,
  };
}

export function browseParams(state: BrowseState) {
  const params = new URLSearchParams();
  if (state.query) params.set("q", state.query);
  if (state.keywords) params.set("keywords", state.keywords);
  if (state.topic) params.set("topic", state.topic);
  if (state.category) params.set("category", state.category);
  if (state.sort !== "relevance") params.set("sort", state.sort);
  for (const key of keys) {
    const value = state.filters[key];
    if (value) params.set(key, value);
  }
  return params;
}

export function browseUrl(path: string, state: BrowseState) {
  const query = browseParams(state).toString();
  return query ? path + "?" + query : path;
}

export function globalSearchFields(path: string, params: UrlValues) {
  if (path !== "/results") return [];
  const current = parseBrowseState(params);
  if (current.filters.delivery === "online") {
    delete current.filters.city;
    delete current.filters.province;
  }
  return [...browseParams({ query: "", category: undefined, sort: current.sort, filters: current.filters })];
}

export function providerFilterLeavesScope(state: BrowseState, providerId: string) {
  return Boolean(state.filters.provider && state.filters.provider !== providerId);
}

export function inScope(course: Course, scope: CatalogScope) {
  switch (scope.kind) {
    case "all": return true;
    case "category": return courseCategoryIds(course).includes(scope.id);
    case "provider": return courseProviderId(course) === scope.id;
    case "topic": return courseTopicIds(course).includes(scope.id);
  }
}

export function matchesFilters(course: Course, filters: BrowseState["filters"]) {
  return keys.every((key) => {
    const expected = filters[key];
    if (expected === undefined) return true;
    const spec = filterSpec(key);
    const actual = spec.read(course);
    if (actual === null) return false;
    if (key === "province" || key === "city") {
      if (course.delivery_mode !== "onsite" && course.delivery_mode !== "hybrid") return false;
    }
    if (spec.kind === "number") {
      return typeof actual === "number" && (spec.compare === "min" ? actual >= Number(expected) : actual <= Number(expected));
    }
    if (spec.kind === "date") return typeof actual === "string" && actual >= expected;
    if (key === "online_format" && actual === "mixed") return true;
    if (key === "provider" || key === "exclude_provider") {
      const matched = typeof actual === "string" && expected.split(",").includes(actual);
      return spec.exclude ? !matched : matched;
    }
    const matched = typeof actual === "string" ? actual === expected : typeof actual !== "number" && actual.includes(expected);
    return spec.exclude ? !matched : matched;
  });
}

export function sortCourses(courses: Course[], sort: Sort) {
  if (sort === "relevance") return courses;
  const field = sort.startsWith("price") ? "price_toman" : "duration_minutes";
  const direction = sort.endsWith("asc") ? 1 : -1;
  return [...courses].sort((left, right) => {
    const a = left[field];
    const b = right[field];
    if (a === null) return b === null ? 0 : 1;
    if (b === null) return -1;
    return (a - b) * direction;
  });
}

function optionLabel(key: FilterKey, value: string) {
  if (key === "provider" || key === "exclude_provider") return value.split(",").map((id) => providerById.get(id)?.title ?? id).join("، ");
  if (key === "language" || key === "exclude_language") return languageLabels[value] ?? value;
  const spec = filterSpec(key);
  if (spec.kind === "number") return formatNumber(Number(value));
  if (spec.kind === "date") return new Intl.NumberFormat("fa-IR", { useGrouping: false }).format(Number(value.slice(0, 4))) +
    value.slice(4).replace(/\d/gu, (digit) => formatNumber(Number(digit)));
  return spec.options?.[value] ?? value;
}

export type Facet = {
  key: FilterKey;
  label: string;
  group: FilterDefinition["group"];
  kind: "number" | "date" | "select";
  options: { value: string; label: string }[];
};

export function getFacets(courses: readonly Course[], active: BrowseState["filters"], providerChoices = courses): Facet[] {
  return keys.flatMap((key) => {
    // The exclusion still works in URLs and intelligent search, and has its own removable chip.
    if (key === "exclude_level") return [];
    const spec = filterSpec(key);
    const values = new Set<string>();
    for (const course of key === "provider" ? providerChoices : courses) {
      const value = spec.read(course);
      if (value === null) continue;
      if (typeof value === "string" || typeof value === "number") {
        if (String(value).trim()) values.add(String(value));
        if (key === "online_format" && value === "mixed") {
          values.add("recorded");
          values.add("live");
        }
      } else {
        for (const item of value) if (item.trim()) values.add(item);
      }
    }
    const selected = active[key];
    if (selected !== undefined) {
      for (const value of key === "provider" ? selected.split(",") : [selected]) values.add(value);
    }
    if (!values.size) return [];
    const options = spec.kind ? [] : [...values].map((value) => ({ value, label: optionLabel(key, value) }))
      .sort((left, right) => left.label.localeCompare(right.label, "fa"));
    return { key, label: spec.label, group: spec.group, kind: spec.kind ?? "select", options };
  });
}

export function activeFilters(state: BrowseState) {
  return keys.flatMap((key) => {
    const value = state.filters[key];
    return value === undefined ? [] : [{ key, text: filterSpec(key).label + " · " + optionLabel(key, value) }];
  });
}
