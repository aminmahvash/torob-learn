
"use client";

import { BookOpen, Minus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, Suspense, useContext, type ReactNode } from "react";
import learningPaths from "@/data/learning-paths.json";
import { setPreference, usePreference } from "@/lib/client/preferences";
import { formatNumber } from "@/lib/format";
import { providerById, providers } from "@/lib/discovery/registry";
import { searchUrl } from "@/lib/search/urls";
import { Dialog } from "./dialog";

const storageKey = "torob-learn-advisor";
const empty = { open: false, pathId: null, unscopedProvider: null } satisfies AdvisorSession;
type AdvisorSession = { open: boolean; pathId: string | null; unscopedProvider: string | null };
const AdvisorActions = createContext<(() => void) | null>(null);

function readSession(raw: string): AdvisorSession {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value === "object" && value !== null && "open" in value && "pathId" in value) {
      const pathId = value.pathId;
      const unscoped = "unscopedProvider" in value ? value.unscopedProvider : null;
      return {
        open: value.open === true,
        pathId: typeof pathId === "string" && learningPaths.some((path) => path.id === pathId) ? pathId : null,
        unscopedProvider: typeof unscoped === "string" && providerById.has(unscoped) ? unscoped : null,
      };
    }
  } catch {
    // The empty session also covers unavailable or expired storage.
  }
  return empty;
}

export function AdvisorButton({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const open = useContext(AdvisorActions);
  return (
    <button type="button" onClick={open ?? undefined} className={className} aria-haspopup="dialog" aria-label="مشاور یادگیری">
      <Sparkles size={19} aria-hidden="true" />
      <span className={compact ? "max-sm:sr-only" : ""}>مشاور یادگیری</span>
    </button>
  );
}

function Roadmap({ path, minimize, unscopedProvider, setUnscopedProvider }: {
  path: (typeof learningPaths)[number];
  minimize: () => void;
  unscopedProvider: string | null;
  setUnscopedProvider: (id: string | null) => void;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const routeProvider = providers.find((item) => pathname === "/providers/" + item.slug);
  const provider = routeProvider ?? providerById.get(params.get("provider") ?? "");
  const restrict = provider && unscopedProvider !== provider.id;

  return (
    <>
      {provider && (
        <label className="advisor-scope">
          <input type="checkbox" checked={Boolean(restrict)} onChange={(event) => setUnscopedProvider(event.target.checked ? null : provider.id)} />
          جست‌وجو فقط در {provider.title}
        </label>
      )}
      <ol className="advisor-steps">
        {path.steps.map((step, index) => {
          const url = searchUrl(step.search_query);
          const href = restrict ? url + "&" + new URLSearchParams({ provider: provider.id }) : url;
          return (
            <li key={step.id}>
              <span className="step-number" aria-hidden="true">{formatNumber(index + 1)}</span>
              <div>
                <h3>{step.title}{step.optional && <small>اختیاری</small>}</h3>
                <p>{step.description}</p>
                <Link href={href} onClick={minimize}>جست‌وجوی دوره‌های این گام</Link>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function AdvisorProvider({ children }: { children: ReactNode }) {
  const stored = usePreference(storageKey, "sessionStorage");
  const session = readSession(stored);
  const path = learningPaths.find((item) => item.id === session.pathId);
  function update(state: AdvisorSession) {
    setPreference(storageKey, "sessionStorage", !state.open && state.pathId === null ? "" : JSON.stringify(state));
  }

  const open = () => update({ ...session, open: true });
  const minimize = () => update({ ...session, open: false });

  return (
    <AdvisorActions.Provider value={open}>
      {children}
      <AdvisorButton className="advisor-launcher" compact />
      <Dialog open={session.open} onClose={minimize} labelId="advisor-title" className="advisor-dialog">
        <section className="advisor-panel">
          <header className="advisor-header">
            <span className="category-icon"><Sparkles size={20} aria-hidden="true" /></span>
            <div>
              <h2 id="advisor-title">مشاور یادگیری</h2>
              <p>پیش‌نمایش مسیرهای یادگیری</p>
            </div>
            <button type="button" className="icon-button" onClick={minimize} aria-label="کوچک کردن مشاور"><Minus size={21} aria-hidden="true" /></button>
          </header>
          <div className="advisor-content">
            <p className="preview-notice"><BookOpen size={17} aria-hidden="true" /> مسیرهای این پیش‌نمایش از پیش آماده‌اند.</p>
            {path ? (
              <>
                <p className="advisor-prompt">{path.title}</p>
                <Suspense fallback={<p role="status">در حال آماده‌سازی مسیر…</p>}>
                  <Roadmap path={path} minimize={minimize} unscopedProvider={session.unscopedProvider}
                    setUnscopedProvider={(id) => update({ ...session, unscopedProvider: id })} />
                </Suspense>
              </>
            ) : (
              <div className="advisor-intro">
                <h3>از کجا شروع کنیم؟</h3>
                <p>یک مسیر را انتخاب کنید و دوره‌های مرتبط با هر گام را جست‌وجو کنید.</p>
                {learningPaths.map((item) => (
                  <button type="button" className="topic-chip" key={item.id} onClick={() => update({ ...empty, open: true, pathId: item.id })}>
                    {item.title}
                  </button>
                ))}
              </div>
            )}
          </div>
          {path && (
            <footer className="advisor-actions">
              <button type="button" onClick={() => update({ ...empty, open: true })}><RotateCcw size={16} aria-hidden="true" /> گفت‌وگوی جدید</button>
              <button type="button" onClick={() => update(empty)}><Trash2 size={16} aria-hidden="true" /> پاک کردن گفت‌وگو</button>
            </footer>
          )}
        </section>
      </Dialog>
    </AdvisorActions.Provider>
  );
}
