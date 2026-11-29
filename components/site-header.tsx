
"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { globalSearchFields } from "@/lib/discovery/browse";
import { AdvisorButton } from "./advisor";
import { Brand } from "./brand";
import { CategoryNavigation } from "./category-navigation";
import { SearchBar } from "./search-bar";
import { ThemeControl } from "./theme-control";

function HeaderSearch({ path }: { path: string }) {
  const params = useSearchParams();
  const fields = globalSearchFields(path, { ...Object.fromEntries(params), provider: params.getAll("provider"),
    exclude_provider: params.getAll("exclude_provider") });
  return <SearchBar query={params.get("q") ?? ""} fields={fields} />;
}

export function SiteHeader() {
  const path = usePathname();
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      // Retain the current state between thresholds to avoid flickering near the switch point.
      setCompact((current) => current ? y > 24 : y >= 72);
    };
    const scroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pageshow", scroll);
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pageshow", scroll);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="sticky-header-slot">
      <header className="site-header" data-compact={compact}>
        <div className="site-width header-primary">
          <Brand compact={path !== "/"} />
          {path !== "/" && (
            <div className="header-search">
              <Suspense fallback={<SearchBar />}>
                <HeaderSearch path={path} />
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
    </div>
  );
}
