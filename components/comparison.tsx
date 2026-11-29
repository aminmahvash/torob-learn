"use client";

import Link from "next/link";
import { useState } from "react";
import { compareHref, maxCompare } from "@/lib/courses/compare";
import type { CatalogMode } from "@/lib/courses/mode";
import { readList, setPreference, usePreference } from "@/lib/client/preferences";
import { formatNumber } from "@/lib/format";

export function useComparison(mode: CatalogMode) {
  const key = "torob-compare-" + mode;
  const ids = [...new Set(readList(usePreference(key, "sessionStorage")))].slice(0, maxCompare);
  return { ids, update: (next: string[]) => setPreference(key, "sessionStorage", JSON.stringify(next)) };
}

export function CompareToggle({ id, title, mode }: { id: string; title: string; mode: CatalogMode }) {
  const { ids, update } = useComparison(mode);
  const [full, setFull] = useState(false);
  const selected = ids.includes(id);
  return <div>
    <button className="text-button compare-toggle" type="button" aria-pressed={selected} aria-label={"مقایسهٔ " + title}
      onClick={() => {
        if (!selected && ids.length === maxCompare) { setFull(true); return; }
        setFull(false);
        update(selected ? ids.filter((value) => value !== id) : [...ids, id]);
      }}>{selected ? "حذف از مقایسه" : "افزودن به مقایسه"}</button>
    {full && ids.length === maxCompare && <p role="status" className="text-sm">ابتدا یکی از سه انتخاب را حذف کنید.</p>}
  </div>;
}

export function CompareTray({ mode }: { mode: CatalogMode }) {
  const { ids, update } = useComparison(mode);
  if (!ids.length) return null;
  return <aside className="compare-tray" aria-label="دوره‌های انتخاب‌شده">
    <span>{formatNumber(ids.length)} دوره</span>
    {ids.length >= 2 && <Link className="solid-button" href={compareHref(ids)}>مقایسهٔ دوره‌ها</Link>}
    <button className="text-button" type="button" onClick={() => update([])}>پاک کردن انتخاب</button>
  </aside>;
}
