
import { AdvisorButton } from "@/components/advisor";
import { BrandIdentity } from "@/components/brand";
import { SearchBar } from "@/components/search-bar";
import { liveRuntime } from "@/lib/server/private-runtime";

export default function Home() {
  const liveEnabled = liveRuntime();
  return (
    <main id="main-content" className="site-width home-page" tabIndex={-1}>
      <section className="home-search" aria-labelledby="home-heading">
        <h1 id="home-heading" className="home-brand"><BrandIdentity /></h1>
        <p className="home-intro">دوره‌های آموزشی را بر اساس مهارت، درس یا ارائه‌دهنده پیدا کنید.</p>
        <SearchBar prominent />
        <section className="home-advisor" aria-labelledby="home-advisor-heading">
          <h2 id="home-advisor-heading">نمی‌دونی از کجا شروع کنی؟</h2>
          <p>{liveEnabled ? "با هوش مصنوعی، مسیر یادگیری مناسب خودت رو پیدا کن." : "مسیر یادگیری و دوره‌های متناسب با هدفتان را از بین فهرست همین محیط پیدا کنید."}</p>
          <AdvisorButton className="outline-button" label={liveEnabled ? "شروع گفتگو با مشاور هوشمند" : "شروع گفتگو با مشاور آفلاین"} />
          <small>{liveEnabled ? "مشاور با پاسخ‌گویی آفلاین و اتصال اختیاری به مدل" : "مشاور آفلاین مبتنی بر قواعد — بدون نیاز به کلید API و سرویس خارجی"}</small>
        </section>
      </section>
    </main>
  );
}
