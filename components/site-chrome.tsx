
import Link from "next/link";
import { getCourseCatalog } from "@/lib/courses/catalog";
import { formatDate } from "@/lib/format";
import { Brand } from "./brand";

export function Footer() {
  const snapshot = getCourseCatalog();
  const catalog = snapshot.ok ? snapshot.catalog : null;
  let collection: string | undefined;

  if (catalog?.earliest && catalog.latest) {
    const first = formatDate(catalog.earliest);
    const last = formatDate(catalog.latest);
    collection = first === last ? "تاریخ گردآوری دوره‌ها: " + first : "گردآوری دوره‌ها از " + first + " تا " + last;
  }

  return (
    <footer className="site-footer">
      <div className="site-width footer-inner">
        <div>
          <Brand />
          <p>سامانهٔ مستقل جست‌وجو و مقایسهٔ دوره‌های آموزشی</p>
        </div>
        <div className="footer-meta">
          <nav aria-label="پیوندهای پایین صفحه">
            <Link href="/providers">ارائه‌دهندگان آموزشی</Link>
            <Link href="/results">فهرست دوره‌ها</Link>
          </nav>
          {collection && <p>{collection}</p>}
        </div>
      </div>
    </footer>
  );
}
