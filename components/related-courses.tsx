
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import type { CourseEvidence } from "@/lib/courses/evidence";
import { pricePerInstructionHour } from "@/lib/courses/evidence";
import { courseHref } from "@/lib/courses/links";
import type { CatalogMode, ObservedPrice } from "@/lib/courses/mode";
import { relatedFilterKeys, type findRelatedCourses, type RelatedCourse } from "@/lib/courses/related";
import { activeFilters, browseParams, browseUrl, getFacets, levelLabels, type BrowseState } from "@/lib/discovery/browse";
import { formatDate, formatDuration, formatNumber } from "@/lib/format";
import { CatalogFilterField, ProviderChoices, UrlForm } from "./catalog-filters";
import { CompareToggle } from "./comparison";
import { CourseProviderLink, ExternalCourseLink, formatPrice, ObservedPriceText, PriceDisplay } from "./course-presentation";
import { TopicArtwork } from "./topic-artwork";

const target = "related-courses";

type Display = {
  mode: CatalogMode;
  observations?: Map<string, ObservedPrice>;
  evidence?: Map<string, CourseEvidence>;
};

function RelatedList({ entries, mode, observations, evidence }: Display & { entries: RelatedCourse[] }) {
  return <ul className="related-course-list">
    {entries.map(({ course, reason }) => {
      const verification = evidence?.get(course.id);
      const observed = observations?.get(course.id);
      const rate = pricePerInstructionHour(course, verification);
      return <li key={course.id} className="related-course">
        <div className="course-label">
          <TopicArtwork course={course} />
          <div className="min-w-0">
            <h4 className="wrap-anywhere font-semibold"><Link href={courseHref(course.id)}>{course.title}</Link></h4>
            <p className="text-sm text-muted-foreground"><CourseProviderLink course={course} />
              {course.instructor && <> · <bdi>{course.instructor}</bdi></>}
            </p>
          </div>
        </div>
        <div className="related-course-facts">
          <p>
            {course.duration_minutes === null ? "مدت نامشخص" : formatDuration(course.duration_minutes)}{" · "}
            {course.level ? levelLabels[course.level] : "سطح نامشخص"}{" · "}
            {course.has_certificate === null ? "مدرک نامشخص" : course.has_certificate ? "دارای مدرک" : "بدون مدرک"}
          </p>
          <p className="text-muted-foreground">{reason}</p>
        </div>
        <div className="related-course-price">
          <PriceDisplay current={course.price_toman} original={course.original_price_toman} />
          {verification?.priceAt && <p className="text-xs text-muted-foreground">
            تاریخ تأیید قیمت <time dateTime={verification.priceAt}>{formatDate(verification.priceAt)}</time>
          </p>}
          {observed && <ObservedPriceText observation={observed} />}
          {mode === "demo" && <p className="text-xs text-muted-foreground">قیمت نمونه</p>}
          {(mode === "acquisition" || mode === "reference") && <p className="text-xs text-muted-foreground">دسترسی تأیید نشده</p>}
          {rate !== null && <p className="text-xs text-muted-foreground">هر ساعت {formatPrice(rate)}</p>}
        </div>
        <div className="related-course-actions">
          <ExternalCourseLink course={course} mode={mode} />
          <CompareToggle mode={mode} id={course.id} title={course.title} />
        </div>
      </li>;
    })}
  </ul>;
}

export function RelatedCoursesSection({ result, unfiltered, state, ...display }: Display & {
  result: NonNullable<ReturnType<typeof findRelatedCourses>>;
  unfiltered: NonNullable<ReturnType<typeof findRelatedCourses>>;
  state: BrowseState;
}) {
  const path = courseHref(result.anchor.id);
  const candidates = [...unfiltered.comparable, ...unfiltered.related].map(({ course }) => course);
  const count = result.comparable.length + result.related.length;
  const facets = getFacets(candidates, state.filters).filter((facet) => relatedFilterKeys.some((key) => key === facet.key)).map((facet) =>
    facet.key === "pricing"
      ? { ...facet, options: [{ value: "free", label: display.mode === "demo" ? "رایگان در دادهٔ نمونه" : "رایگان تأییدشده" }] }
      : facet);
  const chips = activeFilters(state);
  const labels = { price_asc: "ارزان‌ترین", price_desc: "گران‌ترین", relevance: "مرتبط‌ترین", duration_desc: "بیشترین مدت آموزش", duration_asc: "کمترین مدت آموزش" };
  return <section id={target} className="related-courses" aria-labelledby="related-title">
    <div className="related-heading">
      <h2 id="related-title">مقایسه قیمت دوره‌های مرتبط</h2>
      <span>{formatNumber(count)} گزینه</span>
    </div>
    {candidates.length > 0 && <>
      <div className="related-toolbar">
        <UrlForm path={path} anchor={target} className="related-sort" key={state.sort}>
          {[...browseParams({ ...state, sort: "relevance" })].map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
          <label className="filter-field">
            <span>ترتیب نمایش</span>
            <select name="sort" aria-label="ترتیب نمایش" defaultValue={state.sort}>
              {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button type="submit" className="outline-button">مرتب‌سازی</button>
        </UrlForm>
        {!candidates.some((course) => course.price_toman !== null) && <p className="text-sm text-muted-foreground">قیمت تأییدشده‌ای برای گزینه‌های مرتبط ثبت نشده است.</p>}
      </div>
      {facets.length > 0 && <details className="related-filters">
        <summary><SlidersHorizontal size={16} aria-hidden="true" /> فیلترهای دوره‌های مرتبط</summary>
        <UrlForm path={path} anchor={target} className="related-filter-form" key={browseUrl(path, state)}>
          <input type="hidden" name="sort" value={state.sort} />
          {facets.map((facet) => facet.key === "provider"
            ? <fieldset key={facet.key} className="related-provider-filter"><legend>{facet.label}</legend>
              <ProviderChoices facet={facet} value={state.filters.provider} />
            </fieldset>
            : <CatalogFilterField key={facet.key} facet={facet} value={state.filters[facet.key]} />)}
          <button type="submit" className="solid-button">اعمال فیلترها</button>
        </UrlForm>
      </details>}
      {chips.length > 0 && <div className="active-filters" aria-label="فیلترهای فعال دوره‌های مرتبط">
        {chips.map(({ key, text }) => <Link key={key} className="topic-chip chip-active"
          href={browseUrl(path, { ...state, filters: { ...state.filters, [key]: undefined } }) + "#" + target}>
          {text}<span className="sr-only"> حذف فیلتر</span>
        </Link>)}
        <Link className="text-button" href={browseUrl(path, { ...state, filters: {} }) + "#" + target}>پاک کردن فیلترها</Link>
      </div>}
    </>}
    {result.comparable.length > 0 && <section aria-label="دوره‌های نزدیک">
      <h3 className="related-group-title">دوره‌های نزدیک</h3>
      <RelatedList entries={result.comparable} {...display} />
    </section>}
    {result.related.length > 0 && <section aria-label="گزینه‌های مرتبط دیگر">
      <h3 className="related-group-title">گزینه‌های مرتبط دیگر</h3>
      <RelatedList entries={result.related} {...display} />
    </section>}
    {!count && <div className="related-empty">
      {candidates.length ? <><p>دورهٔ مرتبطی مطابق این فیلترها پیدا نشد.</p>
        <Link className="text-button" href={browseUrl(path, { ...state, filters: {} }) + "#" + target}>پاک کردن فیلترها</Link></>
        : <><p>در فهرست فعلی گزینهٔ مناسبی برای مقایسه با این دوره پیدا نشد.</p>
          <Link className="text-button" href="/results">جست‌وجو در همهٔ دوره‌ها</Link></>}
    </div>}
  </section>;
}
