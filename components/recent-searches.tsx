
"use client";

import { Clock3, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { readList, setPreference, usePreference } from "@/lib/client/preferences";
import { searchUrl } from "@/lib/search/urls";

const key = "torob-learn-recent";

export function SearchHistoryTracker() {
  const query = useSearchParams().get("q")?.trim().slice(0, 160);
  useEffect(() => {
    if (!query) return;
    let existing: string[] = [];
    try { existing = readList(localStorage.getItem(key) ?? ""); } catch { /* Storage may be blocked. */ }
    if (existing[0] === query) return;
    const recent = [query, ...existing.filter((value) => value !== query)].slice(0, 6);
    setPreference(key, "localStorage", JSON.stringify(recent));
  }, [query]);
  return null;
}

export function RecentSearches() {
  const recent = readList(usePreference(key, "localStorage"));
  if (!recent.length) return null;
  return (
    <section className="recent-section" aria-labelledby="recent-title">
      <div className="section-title">
        <h2 id="recent-title">جست‌وجوهای اخیر</h2>
        <button type="button" className="text-button" onClick={() => setPreference(key, "localStorage", "")}>
          <Trash2 size={15} aria-hidden="true" /> پاک کردن تاریخچه
        </button>
      </div>
      <div className="chip-list">
        {recent.map((query) => <Link className="topic-chip" key={query} href={searchUrl(query)}><Clock3 size={15} aria-hidden="true" /><bdi>{query}</bdi></Link>)}
      </div>
    </section>
  );
}
