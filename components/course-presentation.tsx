
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import type { CatalogMode, ObservedPrice } from "@/lib/courses/mode";
import type { Course } from "@/lib/courses/validate";
import { courseProviderId, providerById, providerHref } from "@/lib/discovery/registry";
import { formatDate, formatNumber } from "@/lib/format";
import { buttonVariants } from "./ui/button";

export function formatPrice(amount: number) {
  return formatNumber(amount) + " تومان";
}

export function priceText(amount: number | null) {
  return amount === null ? "قیمت نامشخص" : amount === 0 ? "رایگان" : formatPrice(amount);
}

export function PriceDisplay({ current, original }: { current: number | null; original: number | null }) {
  return <div className="text-sm">
    <p className="font-bold">{priceText(current)}</p>
    {original !== null && original !== current && <p className="text-xs text-muted-foreground">
      قیمت اولیه{" "}<span className={current !== null && original > current ? "line-through" : undefined}>{formatPrice(original)}</span>
    </p>}
  </div>;
}

export function ObservedPriceText({ observation }: { observation: ObservedPrice }) {
  return <p className="text-xs text-muted-foreground">
    قیمت مشاهده‌شده {observation.distinctOfferTiers && "برای تعرفهٔ کاملِ ثبت‌شده "}
    {formatPrice(observation.amountToman)}{" · "}
    <time dateTime={observation.checkedAt}>{formatDate(observation.checkedAt)}</time>{" · تأیید نشده"}
  </p>;
}

export function CourseProviderLink({ course }: { course: Course }) {
  const provider = providerById.get(courseProviderId(course) ?? "");
  return provider ? <Link href={providerHref(provider.slug)} className="provider-name"><bdi>{provider.title}</bdi></Link> : <bdi>{course.provider}</bdi>;
}

export function ExternalCourseLink({ course, mode, outlined = false }: { course: Course; mode: CatalogMode; outlined?: boolean }) {
  if (mode === "demo") return null;
  return <a href={course.source_url} className={outlined ? buttonVariants({ variant: "outline" }) : "course-external-link"}
    aria-label={"مشاهده در سایت ارائه‌دهنده: " + course.title}>
    <ExternalLink size={15} aria-hidden="true" /> مشاهده در سایت ارائه‌دهنده
  </a>;
}
