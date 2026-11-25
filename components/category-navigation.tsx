
"use client";

import { BookOpen, BriefcaseBusiness, ChevronDown, CodeXml, Compass, GraduationCap, Languages, LayoutGrid, Palette, Wrench, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { categories, categoryChildren, categoryHref, categoryPath, topCategories } from "@/lib/discovery/registry";
import { Dialog } from "./dialog";

const icons = {
  school: BookOpen, university: GraduationCap, technology: CodeXml, languages: Languages,
  arts: Palette, business: BriefcaseBusiness, vocational: Wrench, lifestyle: Compass,
};

export function CategoryIcon({ id, size = 21 }: { id: string; size?: number }) {
  const Icon = icons[id as keyof typeof icons] ?? LayoutGrid;
  return <Icon size={size} aria-hidden="true" strokeWidth={1.8} />;
}

export function CategoryNavigation() {
  const pathname = usePathname();
  const current = categories.find((item) => pathname === categoryHref(item.slug));
  const currentRoot = current ? categoryPath(current.id)[0]?.id : undefined;
  const [selection, setSelection] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const active = topCategories.find((item) => item.id === (selection ?? currentRoot ?? "technology")) ?? topCategories[0];
  const close = () => setOpen(false);

  return (
    <>
      <nav aria-label="دسته‌های آموزشی" className="nav-row">
        <div className="site-width nav-inner">
          <button type="button" className="all-categories" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <LayoutGrid size={17} aria-hidden="true" /> همهٔ دسته‌ها <ChevronDown size={14} aria-hidden="true" />
          </button>
          <div className="nav-categories">
            {topCategories.map((item) =>
              <Link key={item.id} className={currentRoot === item.id ? "nav-active" : undefined}
                aria-current={current?.id === item.id ? "page" : undefined} href={categoryHref(item.slug)}>{item.title}</Link>)}
            <Link aria-current={pathname.startsWith("/providers") ? "page" : undefined} href="/providers">ارائه‌دهندگان</Link>
          </div>
        </div>
      </nav>
      <Dialog open={open} onClose={close} labelId="category-menu-title" className="category-dialog">
        <section>
          <header className="dialog-heading">
            <h2 id="category-menu-title">دسته‌های آموزشی</h2>
            <button type="button" className="icon-button" onClick={close} aria-label="بستن دسته‌ها"><X size={20} aria-hidden="true" /></button>
          </header>
          <div className="category-menu-grid">
            <div className="menu-roots" role="group" aria-label="دسته‌های اصلی">
              {topCategories.map((item) => (
                <button key={item.id} type="button" onClick={() => setSelection(item.id)} aria-pressed={active.id === item.id}>
                  <CategoryIcon id={item.id} size={17} />{item.title}
                </button>
              ))}
            </div>
            <div className="menu-children">
              <Link href={categoryHref(active.slug)} className="menu-primary-link" onClick={close}>همهٔ دوره‌های {active.title}</Link>
              <ul>
                {categoryChildren(active.id).map((item) => (
                  <li key={item.id}>
                    <Link href={categoryHref(item.slug)} onClick={close}>{item.title}</Link>
                    {categoryChildren(item.id).map((child) => (
                      <Link key={child.id} className="menu-child" href={categoryHref(child.slug)} onClick={close}>{child.title}</Link>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </Dialog>
    </>
  );
}
