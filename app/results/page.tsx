
import { Search } from "lucide-react";
import { CatalogView } from "@/components/catalog-view";
import { parseBrowseState, type UrlValues } from "@/lib/discovery/browse";

export default async function ResultsPage({ searchParams }: { searchParams: Promise<UrlValues> }) {
  const state = parseBrowseState(await searchParams);
  return <CatalogView path="/results" state={state} scope={{ kind: "all" }} title="نتایج جست‌وجو"
    description="دوره‌ها را با جست‌وجو و فیلترهای فهرست پیدا کنید." crumbs={[{ label: "نتایج جست‌وجو" }]} Icon={Search} />;
}
