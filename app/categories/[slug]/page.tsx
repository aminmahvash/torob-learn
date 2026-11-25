
import { Layers3 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogView } from "@/components/catalog-view";
import { parseBrowseState, type UrlValues } from "@/lib/discovery/browse";
import { categories, categoryChildren, categoryHref, categoryPath, topicHref, topics } from "@/lib/discovery/registry";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<UrlValues> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: categories.find((item) => item.slug === slug)?.title };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();
  const path = categoryPath(category.id);
  const children = categoryChildren(category.id);
  const groups = topics.filter((topic) => topic.category_ids.some((id) => categoryPath(id).some((part) => part.id === category.id))).slice(0, 6);
  return (
    <CatalogView path={categoryHref(slug)} state={parseBrowseState(raw)}
      scope={{ kind: "category", id: category.id }} title={category.title}
      crumbs={path.map((item) => ({ label: item.title, href: item.id === category.id ? undefined : categoryHref(item.slug) }))}
      description="دوره‌ها و موضوع‌های این دسته را مرور کنید." Icon={Layers3} outsideFocus={path[0]?.id !== "technology"}
      actions={(children.length > 0 || groups.length > 0) && (
        <div className="catalog-links">
          {children.length > 0 && <nav aria-label="زیردسته‌ها" className="chip-list">
            {children.map((item) => <Link className="topic-chip" key={item.id} href={categoryHref(item.slug)}>{item.title}</Link>)}
          </nav>}
          {groups.length > 0 && <nav aria-label="موضوع‌های این دسته" className="chip-list">
            {groups.map((item) => <Link className="topic-chip topic-chip-accent" key={item.id} href={topicHref(item.slug)}>{item.title}</Link>)}
          </nav>}
        </div>
      )} />
  );
}
