
"use client";

import { BookOpen } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { categories, providers, topics } from "@/lib/discovery/registry";
import { AdvisorButton } from "./advisor";
import { CategoryNavigation } from "./category-navigation";
import { SearchBar } from "./search-bar";
import { ThemeControl } from "./theme-control";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className={"brand" + (compact ? " brand-compact" : "")} aria-label="ترب آموزش، صفحهٔ اصلی">
      <span className="brand-symbol"><BookOpen size={23} strokeWidth={2} aria-hidden="true" /><i /></span>
      <span className="brand-name">ترب <strong>آموزش</strong></span>
    </Link>
  );
}

function HeaderSearch({ action, scope }: { action: string; scope?: string }) {
  const params = useSearchParams();
  const fields = action === "/results" || scope
    ? [...params.entries()].filter(([name], index, entries) => name !== "q" && entries.findIndex(([key]) => key === name) === index)
    : [];
  return <SearchBar query={params.get("q") ?? ""} action={action} scope={scope} fields={fields} />;
}

export function SiteHeader() {
  const path = usePathname();
  const pathParts = path.split("/");
  const slug = pathParts[2];
  const scoped = pathParts[1] === "categories" ? categories.find((item) => item.slug === slug)
    : pathParts[1] === "topic" ? topics.find((item) => item.slug === slug)
    : pathParts[1] === "providers" ? providers.find((item) => item.slug === slug)
    : undefined;
  const action = scoped ? path : "/results";

  return (
    <header className="site-header">
      <div className="site-width header-primary">
        <Brand compact={path !== "/"} />
        {path !== "/" && (
          <div className="header-search">
            <Suspense fallback={<SearchBar action={action} scope={scoped?.title} />}>
              <HeaderSearch action={action} scope={scoped?.title} />
            </Suspense>
          </div>
        )}
        <div className="header-actions">
          <AdvisorButton className="header-advisor" compact />
          <ThemeControl />
        </div>
      </div>
      <CategoryNavigation />
    </header>
  );
}
