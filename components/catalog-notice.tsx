import { catalogMode, getCourseCatalog } from "@/lib/courses/catalog";
import { demoNotice, referenceNotice } from "@/lib/courses/mode";

export function CatalogNotice() {
  const mode = catalogMode();
  if (mode === "production" || mode === "acquisition") return null;
  if (mode === "demo") return <aside className="catalog-mode-notice">{demoNotice}</aside>;
  const snapshot = getCourseCatalog();
  const attribution = snapshot.ok ? snapshot.catalog.attribution : undefined;
  return <aside className="catalog-mode-notice" data-mode="reference">
    {referenceNotice}{" "}
    {attribution && <>
      <span>{attribution.creator} · تبدیل فهرست به دادهٔ قابل جست‌وجو</span>{" "}
      <a href={attribution.source_url}>شاخص اصلی</a>{" "}
      <a href={attribution.license_url}>CC BY 4.0</a>
    </>}
  </aside>;
}
