
import { ArrowDownWideNarrow, ArrowUpLeft, BookOpen, ChevronDown, Compass, Sparkles, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { getCourseCatalog } from "@/lib/courses/catalog";
import { activeFilters, browseParams, browseUrl, getFacets, sortLabels, type BrowseState, type CatalogScope } from "@/lib/discovery/browse";
import { retrieveCourses } from "@/lib/search/retrieve";
import { liveRuntime } from "@/lib/server/private-runtime";
import { TopicArtwork } from "./topic-artwork";
import { categoryById, suggestedTopics, topicById, topicHref, type Topic } from "@/lib/discovery/registry";
import { formatNumber } from "@/lib/format";
import { AdvisorButton } from "./advisor";
import { Breadcrumbs, type Crumb } from "./breadcrumbs";
import { DesktopFilters, MobileFilters, UrlForm } from "./catalog-filters";
import { CourseCard } from "./course-card";
import { ResultState } from "./result-state";
import { SearchInterpretation } from "./search-interpretation";
import { RetryButton } from "@/app/results/retry-button";

function AdvisorTeaser() {
  return (
    <div className="advisor-teaser">
      <Sparkles size={20} aria-hidden="true" />
      <h2>برای شروع کمک می‌خواهید؟</h2>
      <p>هدفتان را بنویسید تا مسیر یادگیری و گزینه‌های فهرست را بررسی کنید.</p>
      <AdvisorButton className="text-button" />
    </div>
  );
}

function TopicLinks({ topics }: { topics: Topic[] }) {
  if (!topics.length) return null;
  return (
    <section className="related-section" aria-labelledby="related-heading">
      <h2 id="related-heading"><Compass size={19} aria-hidden="true" /> موضوع‌های مرتبط</h2>
      <div className="chip-list">
        {topics.map((topic) => <Link key={topic.id} className="topic-chip" href={topicHref(topic.slug)}>{topic.title}<ArrowUpLeft size={14} aria-hidden="true" /></Link>)}
      </div>
    </section>
  );
}

export function CatalogView({ path, state, scope, crumbs, title, description, Icon = BookOpen, actions, currentTopic, outsideFocus = false }: {
  path: string;
  state: BrowseState;
  scope: CatalogScope;
  crumbs: Crumb[];
  title: string;
  description?: string;
  Icon?: typeof BookOpen;
  actions?: ReactNode;
  currentTopic?: Topic;
  outsideFocus?: boolean;
}) {
  const snapshot = getCourseCatalog();
  const catalog = snapshot.ok ? snapshot.catalog : undefined;
  const { scoped, base, results, coverage } = retrieveCourses(catalog, state, scope);
  const categoryScope = state.category;
  const chips = activeFilters(state);
  const baseParams = [...browseParams({ ...state, filters: { exclude_level: state.filters.exclude_level } })];
  const available = getFacets(base, state.filters, scope.kind === "provider" ? catalog?.courses : undefined);
  const locations = base.flatMap((course) =>
    (course.delivery_mode === "onsite" || course.delivery_mode === "hybrid") && course.province
      ? [{ mode: course.delivery_mode, province: course.province, city: course.city }] : [],
  );
  const filterProps = { path, stateKey: browseUrl(path, state), active: state.filters, params: baseParams, facets: available, locations,
    providerScoped: scope.kind === "provider", missingPrice: base.length > 0 && !base.some((course) => course.price_toman !== null) };
  const topicLinks = suggestedTopics(state.keywords ?? state.query, results, currentTopic);
  const priceSort = base.some((course) => course.price_toman !== null);
  const durationSort = base.some((course) => course.duration_minutes !== null);
  const options = Object.entries(sortLabels).filter(([key]) => key === "relevance" || key === state.sort ||
    (key.startsWith("price") ? priceSort : durationSort));
  const unavailable = catalog && scoped.length === 0;
  const subtitle = state.query ? <>جست‌وجو برای «<bdi>{state.query}</bdi>»</> : description;
  const compactResults = scope.kind === "all";
  const toolbar = (
    <div className="results-toolbar">
      <div className="result-count">{catalog ? <><strong>{formatNumber(results.length)}</strong> دوره</> : "نتایج دوره‌ها"}</div>
      <MobileFilters {...filterProps} />
      {options.length > 1 && (
        <UrlForm path={path} className="sort-form">
          {[...browseParams({ ...state, sort: "relevance" })].map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
          <label className="select-wrap">
            <span className="sr-only">ترتیب نمایش</span>
            <select name="sort" key={state.sort} defaultValue={state.sort}>
              {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
          <button type="submit" className="outline-button" aria-label="مرتب‌سازی">
            <ArrowDownWideNarrow size={17} aria-hidden="true" /><span>مرتب‌سازی</span>
          </button>
        </UrlForm>
      )}
    </div>
  );
  const filterChips = (chips.length > 0 || categoryScope || state.topic) && (
    <div className="active-filters" aria-label="فیلترهای فعال">
      {categoryScope && (
        <Link className="topic-chip chip-active" href={browseUrl(path, { ...state, category: undefined })}>
          {categoryById.get(categoryScope)?.title}<X size={14} aria-hidden="true" /><span className="sr-only"> حذف دسته</span>
        </Link>
      )}
      {state.topic && (
        <Link className="topic-chip chip-active" href={browseUrl(path, { ...state, topic: undefined })}>
          {topicById.get(state.topic)?.title}<X size={14} aria-hidden="true" /><span className="sr-only"> حذف موضوع</span>
        </Link>
      )}
      {chips.map(({ key, text }) => (
        <Link key={key} className="topic-chip chip-active" href={browseUrl(path, { ...state, filters: { ...state.filters, [key]: undefined } })}>
          <bdi>{text}</bdi><X size={14} aria-hidden="true" /><span className="sr-only"> حذف فیلتر</span>
        </Link>
      ))}
      <Link className="text-button" href={browseUrl(path, { ...state, category: undefined, topic: undefined, filters: {} })}>پاک کردن همه</Link>
    </div>
  );

  return (
    <main id="main-content" tabIndex={-1} className={compactResults ? "site-width catalog-page search-results" : "site-width catalog-page"}>
      <Breadcrumbs items={crumbs} />
      {compactResults ? (
        <h1 className="search-results-heading">{title}</h1>
      ) : (
        <section className="catalog-heading">
          {currentTopic ? <TopicArtwork topicId={currentTopic.id} /> : <span className="heading-icon"><Icon size={27} aria-hidden="true" /></span>}
          <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
        </section>
      )}
      {actions}
      {compactResults && state.query && <SearchInterpretation key={state.query} state={state}
        remoteEnabled={liveRuntime() && Boolean(process.env.GEMINI_API_KEY)} />}
      {compactResults && <>{toolbar}{filterChips}</>}
      <div className="catalog-grid">
        <aside className="catalog-sidebar" aria-label="پالایش دوره‌ها">
          <DesktopFilters {...filterProps} />
          <AdvisorTeaser />
        </aside>
        <div className="catalog-main">
          {!compactResults && <>{toolbar}{filterChips}</>}
          {!snapshot.ok ? (
            <ResultState kind="error" title="مشکلی در دریافت اطلاعات پیش آمد." description="برای دریافت فهرست، دوباره تلاش کنید."><RetryButton /></ResultState>
          ) : unavailable ? (
            <ResultState kind="emptyCatalog"
              title={scope.kind === "all" ? "فهرست دوره‌ها در حال آماده‌سازی است." : "هنوز دورهٔ تأییدشده‌ای ثبت نشده است."}
              description={outsideFocus ? "این بخش بیرون از پوشش فعلی فهرست فناوری است. می‌توانید موضوع‌های دیگر را مرور کنید."
                : scope.kind === "all" ? "تا تکمیل فهرست، موضوع‌ها و ارائه‌دهندگان آموزشی را مرور کنید."
                : "با ثبت داده‌های تأییدشده، دوره‌ها در این صفحه نمایش داده می‌شوند."}>
              <Link className="outline-button" href={scope.kind === "all" ? "/providers" : "/results"}>{scope.kind === "all" ? "مرور ارائه‌دهندگان" : "مشاهدهٔ همهٔ دوره‌ها"}</Link>
            </ResultState>
          ) : !results.length ? (
            <ResultState kind="noResults" title="دوره‌ای مطابق این شرایط پیدا نشد." description="عبارت جست‌وجو یا فیلترها را ویرایش کنید." />
          ) : (
            <ul aria-label="دوره‌های پیدا شده" className="course-grid">
              {results.map((course) => <li key={course.id}><CourseCard course={course} mode={catalog?.mode}
                evidence={coverage.get(course.id)}
                observedPrice={catalog?.observedPrices?.get(course.id)} /></li>)}
            </ul>
          )}
          <TopicLinks topics={topicLinks} />
          <div className="mobile-advisor"><AdvisorTeaser /></div>
        </div>
      </div>
    </main>
  );
}
