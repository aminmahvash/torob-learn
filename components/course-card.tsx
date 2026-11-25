import { BadgeCheck, BookOpen, Building2, Clock, Layers, Signal } from "lucide-react";
import Link from "next/link";
import { courseProviderId, providerById, providerHref } from "@/lib/discovery/registry";
import { formatLabels, levelLabels } from "@/lib/discovery/browse";
import type { Course } from "@/lib/courses/validate";
import { formatDate, formatDuration, formatNumber } from "@/lib/format";
import { buttonVariants } from "@/components/ui/button";

function formatPrice(amount: number) {
  return `${formatNumber(amount)} تومان`;
}

export function PriceDisplay({ current, original }: { current: number | null; original: number | null }) {
  return (
    <div className="text-sm">
      <p className="font-bold">
        {current === null ? "قیمت نامشخص" : current === 0 ? "رایگان" : formatPrice(current)}
      </p>
      {original !== null && original !== current && (
        <p className="text-xs text-muted-foreground">
          قیمت اولیه{" "}
          <span className={current !== null && original > current ? "line-through" : undefined}>
            {formatPrice(original)}
          </span>
        </p>
      )}
    </div>
  );
}

export function CourseCard({ course }: { course: Course }) {
  const provider = providerById.get(courseProviderId(course) ?? "");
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
    <article className="flex h-full min-w-0 flex-col rounded-card border border-border bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-button bg-secondary text-secondary-foreground">
          <BookOpen className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 dir="auto" className="text-lg leading-snug font-semibold wrap-anywhere">{course.title}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-secondary-foreground wrap-anywhere">
            <Building2 className="size-4 shrink-0" aria-hidden="true" />
            {provider ? <Link href={providerHref(provider.slug)} className="provider-name"><bdi>{provider.title}</bdi></Link> : <bdi>{course.provider}</bdi>}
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
          <a className={buttonVariants({ variant: "outline" })} href={course.source_url} aria-label={`مشاهده در سایت ارائه‌دهنده: ${course.title}`}>
            مشاهده در سایت ارائه‌دهنده
          </a>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          تاریخ گردآوری داده‌ها: <time dateTime={course.collected_at}>{formatDate(course.collected_at)}</time>
        </p>
      </div>
    </article>
  );
}
