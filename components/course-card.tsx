import { BadgeCheck, Building2, Clock, Layers, Signal } from "lucide-react";
import Link from "next/link";
import { courseHref } from "@/lib/courses/links";
import { formatLabels, levelLabels } from "@/lib/discovery/browse";
import type { Course } from "@/lib/courses/validate";
import { formatDate, formatDuration } from "@/lib/format";
import { CompareToggle } from "@/components/comparison";
import type { CatalogMode, ObservedPrice } from "@/lib/courses/mode";
import { TopicArtwork } from "./topic-artwork";
import { SyllabusEvidence } from "./syllabus-evidence";
import type { ConceptCoverage } from "@/lib/search/concepts";
import { CourseProviderLink, ExternalCourseLink, ObservedPriceText, PriceDisplay } from "./course-presentation";

export function CourseCard({ course, mode = "production", observedPrice, evidence }: {
  course: Course; mode?: CatalogMode; observedPrice?: ObservedPrice; evidence?: ConceptCoverage;
}) {
  const details = [
    { label: formatLabels[course.content_type], Icon: Layers },
    { label: course.duration_minutes === null ? null : formatDuration(course.duration_minutes), Icon: Clock },
    { label: course.level === null ? null : levelLabels[course.level], Icon: Signal },
    {
      label: course.has_certificate === null ? null : course.has_certificate ? "دارای مدرک" : "بدون مدرک",
      Icon: BadgeCheck,
    },
  ];

  return (
    <article className="course-card flex h-full min-w-0 flex-col rounded-card border border-border bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex items-start gap-3">
        <TopicArtwork course={course} />
        <div className="min-w-0">
          <h2 dir="auto" className="text-lg leading-snug font-semibold wrap-anywhere">
            <Link className="course-primary-link" href={courseHref(course.id)} prefetch={false}>{course.title}</Link>
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-secondary-foreground wrap-anywhere">
            <Building2 className="size-4 shrink-0" aria-hidden="true" />
            <CourseProviderLink course={course} />
          </p>
        </div>
      </div>
      {course.instructor && <p className="mt-3 text-sm text-secondary-foreground">مدرس <bdi>{course.instructor}</bdi></p>}
      {course.description && (
        <p dir="auto" className="mt-3 line-clamp-3 text-sm text-secondary-foreground wrap-anywhere">{course.description}</p>
      )}
      <ul aria-label="مشخصات دوره" className="my-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-secondary-foreground">
        {details.map(({ label, Icon }) => label && (
          <li key={label} className="flex items-center gap-1.5">
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
      {evidence && <SyllabusEvidence evidence={evidence} sample={mode === "demo"} />}
      {course.topics && course.topics.length > 0 && (
        <ul aria-label="موضوعات دوره" className="mb-4 flex flex-wrap gap-1.5 text-xs text-secondary-foreground">
          {course.topics.map((topic) => (
            <li key={topic} className="max-w-full rounded-md bg-secondary px-2 py-1 wrap-anywhere"><bdi>{topic}</bdi></li>
          ))}
        </ul>
      )}
      <div className="mt-auto border-t border-border pt-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PriceDisplay current={course.price_toman} original={course.original_price_toman} />
          <ExternalCourseLink mode={mode} course={course} outlined />
        </div>
        {mode === "reference" && <p className="text-sm">مرجع آموزشی · دسترسی تأیید نشده</p>}
        {mode === "demo" && <p className="text-sm">دوره و قیمت نمونه</p>}
        {mode === "acquisition" && <div className="mt-2 text-sm text-muted-foreground">
          <p>دسترسی به دوره تأیید نشده</p>
          {observedPrice && <ObservedPriceText observation={observedPrice} />}
        </div>}
        <CompareToggle id={course.id} title={course.title} mode={mode} />
        <p className="mt-2 text-xs text-muted-foreground">
          تاریخ گردآوری داده‌ها: <time dateTime={course.collected_at}>{formatDate(course.collected_at)}</time>
        </p>
      </div>
    </article>
  );
}
