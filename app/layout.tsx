
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import "@fontsource-variable/vazirmatn";
import "./globals.css";
import { AdvisorProvider } from "@/components/advisor";
import { SearchHistoryTracker } from "@/components/recent-searches";
import { Footer } from "@/components/site-chrome";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: {
    default: "ترب آموزش | جست‌وجوی دوره‌های آموزشی",
    template: "%s | ترب آموزش",
  },
  description: "جست‌وجوی فارسی دوره‌های آموزشی بر اساس موضوع، دسته‌بندی و ارائه‌دهنده.",
};

const initialTheme = "(function(){try{var t=localStorage.getItem('torob-learn-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch{}})();";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: initialTheme }} /></head>
      <body>
        <a href="#main-content" className="skip-link">پرش به محتوای اصلی</a>
        <AdvisorProvider>
          <SiteHeader />
          {children}
          <Footer />
        </AdvisorProvider>
        <Suspense><SearchHistoryTracker /></Suspense>
      </body>
    </html>
  );
}
