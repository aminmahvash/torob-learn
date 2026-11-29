
"use client";

import { BookOpen, BriefcaseBusiness, ChevronDown, CodeXml, Compass, GraduationCap, Languages, LayoutGrid, Palette, Wrench, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { categories, categoryChildren, categoryHref, categoryPath, topCategories, type Category } from "@/lib/discovery/registry";
import { Dialog } from "./dialog";

const icons = {
  school: BookOpen, university: GraduationCap, technology: CodeXml, languages: Languages,
  arts: Palette, business: BriefcaseBusiness, vocational: Wrench, lifestyle: Compass,
};
const shortcuts = ["technology", "university", "school"].flatMap((id) => topCategories.find((item) => item.id === id) ?? []);

type MenuMode = "closed" | "hover" | "focus" | "pinned";

function CategoryTree({ active, select, close }: {
  active: Category;
  select: (id: string) => void;
  close: () => void;
}) {
  return (
    <div className="category-menu-grid">
      <div className="menu-roots" role="group" aria-label="دسته‌های اصلی">
        {topCategories.map((item) => {
          const Icon = icons[item.id as keyof typeof icons] ?? LayoutGrid;
          return (
            <button key={item.id} type="button" onClick={() => select(item.id)} aria-pressed={active.id === item.id}>
              <Icon size={17} strokeWidth={1.8} aria-hidden="true" />{item.title}
            </button>
          );
        })}
        <Link className="menu-provider-link" href="/providers" onClick={close}>ارائه‌دهندگان</Link>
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
  );
}

function MenuLabel() {
  return <><LayoutGrid size={15} aria-hidden="true" /> همه دسته‌بندی‌ها <ChevronDown size={13} aria-hidden="true" /></>;
}

export function CategoryNavigation() {
  const pathname = usePathname();
  const current = categories.find((item) => pathname === categoryHref(item.slug));
  const currentRoot = current ? categoryPath(current.id)[0]?.id : undefined;
  const [selection, setSelection] = useState<string | null>(null);
  const [mode, setMode] = useState<MenuMode>("closed");
  const [drawer, setDrawer] = useState(false);
  const desktopOpen = mode !== "closed";
  const active = topCategories.find((item) => item.id === (selection ?? currentRoot ?? "technology")) ?? topCategories[0];
  const desktop = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const hoverTimer = useRef(0);
  const dismissingFocus = useRef(false);
  const cancelHover = useCallback(() => window.clearTimeout(hoverTimer.current), []);
  const closeDesktop = useCallback((restoreFocus = false) => {
    cancelHover();
    if (restoreFocus && desktop.current?.contains(document.activeElement)) {
      dismissingFocus.current = true;
      trigger.current?.focus({ preventScroll: true });
      dismissingFocus.current = false;
    }
    setMode("closed");
  }, [cancelHover]);

  useEffect(() => {
    const desktopLayout = window.matchMedia("(min-width: 640px)");
    function closeOnResize() {
      closeDesktop();
      setDrawer(false);
    }
    desktopLayout.addEventListener("change", closeOnResize);
    return () => {
      desktopLayout.removeEventListener("change", closeOnResize);
      cancelHover();
    };
  }, [cancelHover, closeDesktop]);

  useEffect(() => {
    if (!desktopOpen) return;
    const ignoreOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !desktop.current?.contains(event.target)) closeDesktop();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDesktop(true);
      }
    };
    document.addEventListener("pointerdown", ignoreOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", ignoreOutside);
      document.removeEventListener("keydown", escape);
    };
  }, [desktopOpen, closeDesktop]);

  return (
    <>
      <nav aria-label="دسته‌های آموزشی" className="nav-row">
        <div className="site-width nav-inner">
          <div ref={desktop} className="category-disclosure"
            onPointerEnter={(event) => {
              if (event.pointerType !== "mouse") return;
              cancelHover();
              hoverTimer.current = window.setTimeout(() => setMode((current) => current === "closed" ? "hover" : current), 120);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType !== "mouse") return;
              cancelHover();
              hoverTimer.current = window.setTimeout(() => {
                if (!desktop.current?.contains(document.activeElement)) setMode((current) => current === "hover" ? "closed" : current);
              }, 180);
            }}
            onBlur={(event) => {
              if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) closeDesktop();
            }}>
            <button ref={trigger} type="button" className="all-categories"
              aria-expanded={desktopOpen} aria-controls="desktop-category-menu"
              onFocus={(event) => {
                if (!dismissingFocus.current && event.currentTarget.matches(":focus-visible")) {
                  cancelHover();
                  setMode((current) => current === "pinned" ? current : "focus");
                }
              }}
              onClick={() => {
                cancelHover();
                setMode((current) => current === "pinned" ? "closed" : "pinned");
              }}
              onKeyDown={(event) => {
                if (event.key !== "ArrowDown") return;
                event.preventDefault();
                cancelHover();
                setMode("focus");
                window.requestAnimationFrame(() => desktop.current?.querySelector<HTMLButtonElement>(".menu-roots button")?.focus());
              }}>
              <MenuLabel />
            </button>
            <section id="desktop-category-menu" className="desktop-category-menu" aria-label="همه دسته‌بندی‌ها" hidden={!desktopOpen}>
              <CategoryTree active={active} select={setSelection} close={() => closeDesktop(true)} />
            </section>
          </div>
          <button type="button" className="all-categories category-drawer-button" aria-haspopup="dialog"
            onClick={() => setDrawer(true)}>
            <MenuLabel />
          </button>
          <div className="nav-categories">
            {shortcuts.map((item) => (
              <Link key={item.id} className={currentRoot === item.id ? "nav-active" : undefined}
                aria-current={current?.id === item.id ? "page" : undefined} href={categoryHref(item.slug)}>{item.title}</Link>
            ))}
            <Link aria-current={pathname === "/providers" ? "page" : undefined} href="/providers">ارائه‌دهندگان</Link>
          </div>
        </div>
      </nav>
      <Dialog open={drawer} onClose={() => setDrawer(false)} labelId="category-menu-title" className="category-dialog">
        <section>
          <header className="dialog-heading">
            <h2 id="category-menu-title">همه دسته‌بندی‌ها</h2>
            <button type="button" className="icon-button" onClick={() => setDrawer(false)} aria-label="بستن دسته‌ها">
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          <CategoryTree active={active} select={setSelection} close={() => setDrawer(false)} />
        </section>
      </Dialog>
    </>
  );
}
