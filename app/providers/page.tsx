
import { ArrowUpLeft, Building2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getCourseCatalog } from "@/lib/courses/catalog";
import { courseProviderId, providerHref, providers } from "@/lib/discovery/registry";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "ارائه‌دهندگان آموزشی" };

export default function ProvidersPage() {
  const snapshot = getCourseCatalog();
  const counts = new Map<string, number>();
  if (snapshot.ok) {
    for (const course of snapshot.catalog.courses) {
      const id = courseProviderId(course);
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className="site-width catalog-page">
      <Breadcrumbs items={[{ label: "ارائه‌دهندگان" }]} />
      <section className="catalog-heading">
        <span className="heading-icon"><Building2 size={27} aria-hidden="true" /></span>
        <div><h1>ارائه‌دهندگان آموزشی</h1><p>فهرست دوره‌های ثبت‌شده را برای هر ارائه‌دهنده مرور کنید.</p></div>
      </section>
      {!snapshot.ok && <p role="status">وضعیت فهرست دوره‌ها در دسترس نیست.</p>}
      <ul className="provider-grid">
        {providers.map((provider) => {
          const count = counts.get(provider.id) ?? 0;
          return (
            <li key={provider.id}>
              <Link className="provider-tile" href={providerHref(provider.slug)}>
                <span className="category-icon"><Building2 size={20} aria-hidden="true" /></span>
                <div><h2>{provider.title}</h2>
                  <p>{!snapshot.ok ? "وضعیت فهرست نامشخص" : count ? formatNumber(count) + " دورهٔ ثبت‌شده" : "در انتظار دادهٔ تأییدشده"}</p>
                </div>
                <ArrowUpLeft size={16} aria-hidden="true" className="provider-arrow" />
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
