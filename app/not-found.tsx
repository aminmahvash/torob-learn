
import Link from "next/link";
import { ResultState } from "@/components/result-state";

export default function NotFound() {
  return (
    <main id="main-content" className="site-width catalog-page" tabIndex={-1}>
      <h1 className="sr-only">صفحه پیدا نشد</h1>
      <ResultState kind="noResults" title="این صفحه پیدا نشد." description="از جست‌وجو یا دسته‌های آموزشی برای پیدا کردن صفحهٔ موردنظر استفاده کنید.">
        <Link className="outline-button" href="/">صفحهٔ اصلی</Link>
      </ResultState>
    </main>
  );
}
