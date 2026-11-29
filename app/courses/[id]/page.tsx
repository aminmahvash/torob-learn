
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdvisorButton } from "@/components/advisor";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CompareToggle } from "@/components/comparison";
import { CourseProviderLink, ExternalCourseLink, formatPrice, ObservedPriceText, PriceDisplay } from "@/components/course-presentation";
import { RelatedCoursesSection } from "@/components/related-courses";
import { TopicArtwork } from "@/components/topic-artwork";
import { getCourseCatalog } from "@/lib/courses/catalog";
import { pricePerInstructionHour } from "@/lib/courses/evidence";
import { findRelatedCourses, parseRelatedBrowseState } from "@/lib/courses/related";
import { deliveryLabels, formatLabels, languageLabels, levelLabels, onlineLabels, type UrlValues } from "@/lib/discovery/browse";
import { courseProviderId, courseTopicIds, providerById, providerHref, topicById, topicHref } from "@/lib/discovery/registry";
import { formatDate, formatDuration } from "@/lib/format";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<UrlValues> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const snapshot = getCourseCatalog();
  const course = snapshot.ok ? snapshot.catalog.courses.find((item) => item.id === id) : undefined;
  return { title: course?.title ?? "جزئیات دوره" };
}

function CourseNotes({ title, values }: { title: string; values: string[] | null }) {
  return <section className="course-notes">
    <h2>{title}</h2>
    {values?.length ? <ul>{values.map((value, index) => <li key={index} dir="auto">{value}</li>)}</ul>
      : <p className="text-muted-foreground">اطلاعاتی ثبت نشده است.</p>}
  </section>;
}

export default async function CoursePage({ params, searchParams }: Props) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  const snapshot = getCourseCatalog();
  if (!snapshot.ok) throw new Error("Course catalog unavailable");
  const { catalog } = snapshot;
  const state = parseRelatedBrowseState(raw);
  const result = findRelatedCourses(catalog, id, state);
  if (!result) notFound();
  const { anchor: course } = result;
  const unfiltered = Object.keys(state.filters).length ? findRelatedCourses(catalog, id) ?? result : result;
  const verification = catalog.evidence?.get(id);
  const observed = catalog.observedPrices?.get(id);
  const rate = pricePerInstructionHour(course, verification);
  const provider = providerById.get(courseProviderId(course) ?? "");
  const topics = courseTopicIds(course).flatMap((topicId) => topicById.get(topicId) ?? []);
  const facts = [
    ["مدت آموزش", course.duration_minutes === null ? null : formatDuration(course.duration_minutes)],
    ["سطح", course.level ? levelLabels[course.level] : null],
    ["زبان", course.language ? languageLabels[course.language.toLowerCase()] ?? course.language : null],
    ["مدرک پایان دوره", course.has_certificate === null ? null : course.has_certificate ? "دارد" : "ندارد"],
    ["یادگیری پروژه‌محور", course.project_based === null ? null : course.project_based ? "دارد" : "ندارد"],
    ["شیوهٔ ارائه", [course.delivery_mode ? deliveryLabels[course.delivery_mode] : null,
      course.online_format ? onlineLabels[course.online_format] : null].filter(Boolean).join(" · ") || null],
  ];
  const status = catalog.mode === "demo" ? "دوره و قیمت نمونه"
    : catalog.mode === "reference" ? "مرجع آموزشی · دسترسی تأیید نشده"
    : catalog.mode === "acquisition" ? "دادهٔ در حال بررسی · دسترسی تأیید نشده"
    : verification ? "دسترسی هنگام بررسی تأیید شده است" : "سند تفصیلی بررسی در دسترس نیست";

  return <main id="main-content" tabIndex={-1} className="site-width catalog-page course-detail">
    <Breadcrumbs items={[{ label: "دوره‌ها", href: "/results" },
      ...(provider ? [{ label: provider.title, href: providerHref(provider.slug) }] : []), { label: "جزئیات دوره" }]} />
    <section className="course-summary" aria-labelledby="course-title">
      <div>
        <div className="course-label course-detail-title">
          <TopicArtwork course={course} />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">دورهٔ انتخاب‌شده · {formatLabels[course.content_type]}</p>
            <h1 id="course-title" dir="auto" className="wrap-anywhere">{course.title}</h1>
            <p className="text-sm"><CourseProviderLink course={course} />{" · "}مدرس <bdi>{course.instructor ?? "نامشخص"}</bdi></p>
          </div>
        </div>
        <dl className="course-facts">
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><bdi>{value ?? "نامشخص"}</bdi></dd></div>)}
        </dl>
        {topics.length > 0 && <nav className="chip-list" aria-label="موضوع‌های دوره">
          {topics.map((topic) => <Link className="topic-chip" key={topic.id} href={topicHref(topic.slug)}>{topic.title}</Link>)}
        </nav>}
      </div>
      <div className="course-summary-price">
        <h2>{verification?.priceAt ? "قیمت تأییدشده در کاتالوگ" : catalog.mode === "demo" ? "قیمت نمونه" : "قیمت دوره"}</h2>
        <PriceDisplay current={course.price_toman} original={course.original_price_toman} />
        {observed && <ObservedPriceText observation={observed} />}
        {verification?.priceAt && <p className="text-xs text-muted-foreground">
          تاریخ تأیید قیمت <time dateTime={verification.priceAt}>{formatDate(verification.priceAt)}</time>
        </p>}
        {rate !== null && <p className="text-sm">هزینهٔ هر ساعت آموزش {formatPrice(rate)}</p>}
        <div className="course-status">
          <p>{status}{verification?.availabilityAt && <>{" · "}<time dateTime={verification.availabilityAt}>{formatDate(verification.availabilityAt)}</time></>}</p>
          <p>گردآوری <time dateTime={course.collected_at}>{formatDate(course.collected_at)}</time></p>
        </div>
        <div className="course-detail-actions">
          <ExternalCourseLink course={course} mode={catalog.mode} outlined />
          <CompareToggle id={id} title={course.title} mode={catalog.mode} />
          <AdvisorButton className="text-button" label="پرسش دربارهٔ این دوره" />
        </div>
      </div>
    </section>
    <RelatedCoursesSection result={result} unfiltered={unfiltered} state={state}
      mode={catalog.mode} observations={catalog.observedPrices} evidence={catalog.evidence} />
    <div className="course-detail-notes">
      <section className="course-notes">
        <h2>دربارهٔ دوره</h2>
        {course.description ? <p dir="auto" className="whitespace-pre-line wrap-anywhere">{course.description}</p>
          : <p className="text-muted-foreground">توضیحی ثبت نشده است.</p>}
      </section>
      <CourseNotes title="سرفصل‌های ثبت‌شده" values={course.syllabus} />
      <CourseNotes title="پیش‌نیازها" values={course.prerequisites} />
    </div>
  </main>;
}
