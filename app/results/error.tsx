
"use client";

import { ResultState } from "@/components/result-state";
import { RetryButton } from "./retry-button";

export default function ResultsError() {
  return (
    <main id="main-content" tabIndex={-1} className="site-width catalog-page">
      <h1 className="sr-only">خطا در جست‌وجو</h1>
      <ResultState kind="error" title="مشکلی در دریافت اطلاعات پیش آمد." description="برای دریافت نتایج دوباره تلاش کنید.">
        <RetryButton />
      </ResultState>
    </main>
  );
}
