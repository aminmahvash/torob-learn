
import { ArrowUpLeft, Building2, Compass, Search } from "lucide-react";
import Link from "next/link";
import { AdvisorButton } from "@/components/advisor";
import { CategoryIcon } from "@/components/category-navigation";
import { RecentSearches } from "@/components/recent-searches";
import { SearchBar } from "@/components/search-bar";
import { categoryHref, topCategories, topicById, topicHref } from "@/lib/discovery/registry";
import { searchUrl } from "@/lib/search/urls";

const examples = ["آموزش پایتون از صفر", "یادگیری ماشین", "آموزش React"];
const featured = ["python_beginner", "machine_learning", "react", "physics_2_university"].flatMap((id) => topicById.get(id) ?? []);

export default function Home() {
  return (
    <main id="main-content" className="home-page" tabIndex={-1}>
      <div className="site-width home-shell">
        <section className="home-hero" aria-labelledby="home-heading">
          <div className="hero-content">
            <h1 id="home-heading">مهارت بعدی‌ات را <em>پیدا کن.</em></h1>
            <p>دوره‌های آموزشی را بر اساس مهارت، درس یا ارائه‌دهنده پیدا کنید.</p>
            <div className="hero-search"><SearchBar prominent /></div>
            <ul className="hero-examples" aria-label="نمونه‌های جست‌وجو">
              {examples.map((query) => (
                <li key={query}><Link href={searchUrl(query)} className="topic-chip"><Search size={14} aria-hidden="true" /><bdi>{query}</bdi></Link></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="home-categories" aria-labelledby="category-heading">
          <div className="section-title">
            <h2 id="category-heading">دسته‌های آموزشی</h2>
            <Link className="text-button" href="/providers"><Building2 size={16} aria-hidden="true" /> ارائه‌دهندگان</Link>
          </div>
          <ul className="category-tiles">
            {topCategories.map((category) => (
              <li key={category.id}>
                <Link href={categoryHref(category.slug)} className="category-tile">
                  <span className="category-icon"><CategoryIcon id={category.id} /></span>
                  <span>{category.title}</span>
                  <ArrowUpLeft size={15} className="category-arrow" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <RecentSearches />

        <div className="home-discovery">
          <section aria-labelledby="featured-title">
            <div className="section-title"><h2 id="featured-title"><Compass size={20} aria-hidden="true" /> مرور موضوع‌ها</h2></div>
            <div className="chip-list">
              {featured.map((topic) => <Link className="topic-chip" key={topic.id} href={topicHref(topic.slug)}>{topic.title}</Link>)}
            </div>
          </section>
          <section className="home-advisor" aria-labelledby="home-advisor-title">
            <h2 id="home-advisor-title">نمی‌دانید از کجا شروع کنید؟</h2>
            <AdvisorButton className="outline-button" />
          </section>
        </div>
      </div>
    </main>
  );
}
