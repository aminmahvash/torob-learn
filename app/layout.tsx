
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import "@fontsource-variable/vazirmatn";
import "./globals.css";
import { brandName } from "@/components/brand";
import { AdvisorProvider } from "@/components/advisor";
import { SearchHistoryTracker } from "@/components/recent-searches";
import { Footer } from "@/components/site-chrome";
import { SiteHeader } from "@/components/site-header";
import { CatalogNotice } from "@/components/catalog-notice";
import { CompareTray } from "@/components/comparison";
import { catalogMode } from "@/lib/courses/catalog";
import { liveRuntime } from "@/lib/server/private-runtime";

export const metadata: Metadata = {
  title: {
    default: brandName + " | جست‌وجوی دوره‌های آموزشی",
    template: "%s | " + brandName,
  },
  description: "جست‌وجوی فارسی دوره‌های آموزشی در " + brandName + " بر اساس موضوع، دسته‌بندی و ارائه‌دهنده.",
};

const initialTheme = "(function(){try{var t=localStorage.getItem('torob-learn-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch{}})();";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: initialTheme }} /></head>
      <body>
        <a href="#main-content" className="skip-link">پرش به محتوای اصلی</a>
        <AdvisorProvider mode={catalogMode()} liveEnabled={liveRuntime()}>
          <CatalogNotice />
          <SiteHeader />
          {children}
          <Footer />
        </AdvisorProvider>
        <CompareTray mode={catalogMode()} />
        <Suspense><SearchHistoryTracker /></Suspense>
      </body>
    </html>
  );
}
