import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { TopicArtwork } from "@/components/topic-artwork";
import { ExternalCourseLink, formatPrice, ObservedPriceText, PriceDisplay } from "@/components/course-presentation";
import { getCourseCatalog } from "@/lib/courses/catalog";
import { compareCourses } from "@/lib/courses/compare";
import { courseHref } from "@/lib/courses/links";
import { pricePerInstructionHour } from "@/lib/courses/evidence";
import { deliveryLabels, languageLabels, levelLabels, onlineLabels } from "@/lib/discovery/browse";
import { formatDuration } from "@/lib/format";
import type { Course } from "@/lib/courses/validate";

const fields: Array<[string, (course: Course) => string | null]> = [
  ["مدت", (course) => course.duration_minutes === null ? null : formatDuration(course.duration_minutes)],
  ["ارائه‌دهنده", (course) => course.provider],
  ["مدرس", (course) => course.instructor],
  ["سطح", (course) => course.level ? levelLabels[course.level] : null],
  ["مدرک", (course) => course.has_certificate === null ? null : course.has_certificate ? "دارد" : "ندارد"],
  ["زبان", (course) => course.language ? languageLabels[course.language.toLowerCase()] ?? course.language : null],
  ["موضوع‌ها", (course) => course.topics?.join("، ") || null],
  ["پیش‌نیازها", (course) => course.prerequisites?.join("، ") || null],
  ["شیوهٔ ارائه", (course) => {
    const mode = course.delivery_mode ? deliveryLabels[course.delivery_mode] : null;
    const format = course.online_format ? onlineLabels[course.online_format] : null;
    return [mode, format].filter(Boolean).join(" · ") || null;
  }],
];

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string | string[] }> }) {
  const { ids } = await searchParams;
  const snapshot = getCourseCatalog();
  const catalog = snapshot.ok ? snapshot.catalog : undefined;
  const selected = catalog && typeof ids === "string" && ids.length <= 365 ? compareCourses(catalog.courses, ids.split(",")) : null;
  const rates = selected?.map((course) => pricePerInstructionHour(course, catalog?.evidence?.get(course.id)));
  return <main id="main-content" tabIndex={-1} className="site-width catalog-page">
    <Breadcrumbs items={[{ label: "مقایسهٔ دوره‌ها" }]} />
    <h1 className="search-results-heading">مقایسهٔ دوره‌ها</h1>
    {selected ? <div className="compare-scroll" role="region" aria-label="جدول مقایسهٔ دوره‌ها" tabIndex={0}>
      <table className="compare-table">
        <thead><tr><th scope="col">ویژگی</th>{selected.map((course) => <th scope="col" key={course.id}>
          <span className="course-label"><TopicArtwork course={course} /><Link href={courseHref(course.id)}>{course.title}</Link></span>
        </th>)}</tr></thead>
        <tbody>
          <tr><th scope="row">{catalog?.mode === "demo" ? "قیمت نمونه" : "قیمت"}</th>
            {selected.map((course) => {
              const observed = catalog?.observedPrices?.get(course.id);
              return <td key={course.id}><PriceDisplay current={course.price_toman} original={course.original_price_toman} />
                {observed && <ObservedPriceText observation={observed} />}
              </td>;
            })}</tr>
          {rates?.some((rate) => rate !== null) && <tr><th scope="row">هزینهٔ هر ساعت آموزش</th>
            {rates.map((rate, index) => <td key={selected[index].id}>{rate === null ? "نامشخص" : formatPrice(rate)}</td>)}
          </tr>}
          {fields.map(([label, read]) => <tr key={label}><th scope="row">{label}</th>
            {selected.map((course) => <td key={course.id}>{read(course) ?? "نامشخص"}</td>)}</tr>)}
          {catalog && catalog.mode !== "demo" && <tr><th scope="row">منبع</th>
            {selected.map((course) => <td key={course.id}><ExternalCourseLink course={course} mode={catalog.mode} /></td>)}</tr>}
        </tbody>
      </table>
    </div> : <p>برای مقایسه، دو یا سه دورهٔ موجود را از نتایج انتخاب کنید.</p>}
    <Link className="text-button" href="/results">بازگشت به دوره‌ها</Link>
  </main>;
}
