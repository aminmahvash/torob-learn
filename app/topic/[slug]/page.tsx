
import { LibraryBig } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogView } from "@/components/catalog-view";
import { parseBrowseState, type UrlValues } from "@/lib/discovery/browse";
import { categoryById, categoryHref, categoryPath, topicHref, topics } from "@/lib/discovery/registry";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<UrlValues> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: topics.find((item) => item.slug === slug)?.title };
}

export default async function TopicPage({ params, searchParams }: Props) {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  const topic = topics.find((item) => item.slug === slug);
  if (!topic) notFound();
  const path = categoryPath(topic.category_ids[0]);
  const description = topic.context === "university" ? "درس دانشگاهی"
    : topic.context === "school" ? "درس دبیرستان" : topic.context === "technology" ? "موضوع آموزشی فناوری" : "موضوع آموزشی";
  return (
    <CatalogView path={topicHref(slug)} state={parseBrowseState(raw)} scope={{ kind: "topic", id: topic.id }}
      title={topic.title} description={description} Icon={LibraryBig} currentTopic={topic} outsideFocus={topic.context !== "technology"}
      crumbs={[...path.map((item) => ({ label: item.title, href: categoryHref(item.slug) })), { label: topic.title }]}
      actions={<nav className="catalog-links chip-list" aria-label="دسته‌های مرتبط">
        {topic.category_ids.flatMap((id) => categoryById.get(id) ?? []).map((item) => (
          <Link className="topic-chip" key={item.id} href={categoryHref(item.slug)}>{item.title}</Link>
        ))}
      </nav>} />
  );
}
