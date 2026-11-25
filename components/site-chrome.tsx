
import Link from "next/link";
import { getCourseCatalog } from "@/lib/courses/catalog";
import { formatDate } from "@/lib/format";
import { Brand } from "./site-header";

export function Footer() {
  const snapshot = getCourseCatalog();
  const catalog = snapshot.ok ? snapshot.catalog : null;
  let collection = "تاریخ گردآوری دوره‌ها هنوز ثبت نشده است.";

  if (!catalog) {
    collection = "تاریخ گردآوری در دسترس نیست.";
  } else if (catalog.earliest && catalog.latest) {
    const first = formatDate(catalog.earliest);
    const last = formatDate(catalog.latest);
    collection = first === last ? "تاریخ گردآوری دوره‌ها: " + first : "گردآوری دوره‌ها از " + first + " تا " + last;
  }

  return (
    <footer className="site-footer">
      <div className="site-width footer-inner">
        <div>
          <Brand />
          <p>ترب آموزش پروژه‌ای مستقل برای چالش استخدامی مدیر محصول هوش مصنوعی است و محصول رسمی ترب نیست.</p>
        </div>
        <div className="footer-meta"><Link href="/providers">ارائه‌دهندگان آموزشی</Link><p>{collection}</p></div>
      </div>
    </footer>
  );
}
