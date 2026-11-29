
import { Building2, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CatalogView } from "@/components/catalog-view";
import { getCourseCatalog } from "@/lib/courses/catalog";
import { browseUrl, inScope, parseBrowseState, providerFilterLeavesScope, type UrlValues } from "@/lib/discovery/browse";
import { categoryChildren, courseCategoryIds, providerHref, providers, topCategories } from "@/lib/discovery/registry";
import { formatNumber } from "@/lib/format";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<UrlValues> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: providers.find((item) => item.slug === slug)?.title };
}

export default async function ProviderPage({ params, searchParams }: Props) {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  const provider = providers.find((item) => item.slug === slug);
  if (!provider) notFound();
  const path = providerHref(slug);
  const scope = { kind: "provider" as const, id: provider.id };
  const state = parseBrowseState(raw);
  if (providerFilterLeavesScope(state, provider.id)) redirect(browseUrl("/results", { ...state, category: undefined, topic: undefined }));
  const snapshot = getCourseCatalog();
  const courses = snapshot.ok ? snapshot.catalog.courses.filter((course) => inScope(course, scope)) : [];
  const ids = new Set(courses.flatMap(courseCategoryIds));
  const categoryNav = ids.size ? topCategories.filter((item) => ids.has(item.id)) : topCategories;
  const subcategories = state.category ? categoryChildren(state.category).filter((item) => !ids.size || ids.has(item.id)) : [];
  const description = !snapshot.ok ? "وضعیت فهرست در دسترس نیست." : courses.length
    ? formatNumber(courses.length) + " دوره در فهرست این ارائه‌دهنده"
    : "در انتظار دادهٔ تأییدشده";
  return (
    <CatalogView path={path} state={state} scope={scope} title={provider.title} description={description}
      crumbs={[{ label: "ارائه‌دهندگان", href: "/providers" }, { label: provider.title }]} Icon={Building2}
      actions={<div className="provider-actions catalog-links">
        <a className="outline-button" href={provider.website}><ExternalLink size={16} aria-hidden="true" /> وب‌سایت رسمی ارائه‌دهنده</a>
        <nav aria-label="دسته‌های این ارائه‌دهنده" className="chip-list">
          <Link className={!state.category ? "topic-chip chip-active" : "topic-chip"} href={browseUrl(path, { ...state, category: undefined })}>
            همهٔ دسته‌ها
          </Link>
          {categoryNav.map((item) => (
            <Link key={item.id} className={state.category === item.id ? "topic-chip chip-active" : "topic-chip"}
              href={browseUrl(path, { ...state, category: item.id })}>{item.title}</Link>
          ))}
        </nav>
        {subcategories.length > 0 && (
          <nav aria-label="زیردسته‌های این ارائه‌دهنده" className="chip-list">
            {subcategories.map((item) => (
              <Link className="topic-chip topic-chip-accent" key={item.id} href={browseUrl(path, { ...state, category: item.id })}>{item.title}</Link>
            ))}
          </nav>
        )}
      </div>} />
  );
}
