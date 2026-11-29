"use client";

import { ArrowDown, Maximize2, Minimize2, Minus, Plus, Settings, Sparkles, Square, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type UIEvent } from "react";
import type { ConnectionDiagnostic } from "@/lib/ai/connection-contract";
import { maxAdvisorMessage, maxAdvisorTurns, type AdvisorAnswer, type AdvisorMode } from "@/lib/ai/advisor-types";
import { setPreference, usePreference } from "@/lib/client/preferences";
import { acquisitionNotice, demoNotice, referenceNotice, type CatalogMode } from "@/lib/courses/mode";
import { courseIdPattern, maxCompare, minCompare } from "@/lib/courses/compare";
import { courseHref, courseIdFromPath } from "@/lib/courses/links";
import { providerById, providers } from "@/lib/discovery/registry";
import { formatDuration, formatNumber } from "@/lib/format";
import { levelLabels, parseBrowseState } from "@/lib/discovery/browse";
import { AdvisorSettingsDialog, advisorFailureText } from "./advisor-settings";
import { brandName } from "./brand";
import { CompareToggle, useComparison } from "./comparison";
import { ObservedPriceText, priceText } from "./course-presentation";
import { Dialog } from "./dialog";
import { TopicArtwork } from "./topic-artwork";
import { SyllabusEvidence } from "./syllabus-evidence";

const storageKey = "torob-learn-advisor";
const starters = ["می‌خوام هوش مصنوعی رو از صفر شروع کنم.", "پایتون بلدم، بعدش چی یاد بگیرم؟",
  "برای یادگیری برنامه‌نویسی دو میلیون بودجه دارم.", "می‌خوام حسابداری یاد بگیرم."];
const empty: Session = { open: false, turns: [] };
type Turn = { message: string; courseId?: string; answer?: AdvisorAnswer };
type Session = { open: boolean; turns: Turn[] };
const AdvisorActions = createContext<(() => void) | null>(null);
const AdvisorLiveContext = createContext(false);

function readSession(raw: string, mode: CatalogMode): Session {
  try {
    const parsed: Session | null = JSON.parse(raw || "null");
    if (!parsed) return empty;
    const turns = Array.isArray(parsed.turns) ? parsed.turns.slice(0, maxAdvisorTurns).flatMap((turn) => {
      if (typeof turn?.message !== "string" || !turn.message.trim() || turn.message.length > maxAdvisorMessage) return [];
      return [{ message: turn.message, ...(typeof turn.courseId === "string" && courseIdPattern.test(turn.courseId) ? { courseId: turn.courseId } : {}),
        ...(turn.answer?.mode === mode ? { answer: turn.answer } : {}) }];
    }) : [];
    return { open: parsed.open === true, turns };
  } catch {
    return empty;
  }
}

export function AdvisorButton({ className = "", compact = false, label }: {
  className?: string; compact?: boolean; label?: string;
}) {
  const open = useContext(AdvisorActions);
  const liveEnabled = useContext(AdvisorLiveContext);
  const text = label ?? (liveEnabled ? "مشاور یادگیری" : "مشاور آفلاین");
  return <button type="button" onClick={open ?? undefined} className={className} aria-haspopup="dialog" aria-label={text} title={compact ? text : undefined}>
    <Sparkles size={19} aria-hidden="true" />
    <span className={compact ? "max-sm:sr-only" : ""}>{text}</span>
  </button>;
}

function AdvisorReply({ answer, minimize }: { answer: AdvisorAnswer; minimize: () => void }) {
  const titles = new Map(answer.steps.map(({ id, title }) => [id, title]));
  const recommendations = new Map(answer.recommendations?.map((entry) => [entry.courseId, entry]));
  return <div className="advisor-reply">
    <small>{answer.source === "gemini" ? "پاسخ با Gemini" : "پاسخ مشاور آفلاین (مبتنی بر قواعد)"}
      {answer.onlineLatencyMs !== undefined && " · " + formatNumber(answer.onlineLatencyMs) + " میلی‌ثانیه"}
    </small>
    {answer.failure && <p className="advisor-fallback" role="status">اتصال ناموفق؛ حالت آفلاین فعال است. {advisorFailureText(answer.failure)}</p>}
    {answer.guidance && <div className="advisor-guidance"><strong>راهنمای یادگیری</strong><AdvisorText text={answer.guidance} /></div>}
    <AdvisorText text={answer.message} />
    {answer.toolCalls?.some(({ source }) => source === "model") && <small>ابزار فهرست با انتخاب مدل اجرا شد.</small>}
    {answer.source === "gemini" && answer.toolCalls?.some(({ source }) => source === "rules") &&
      <small>بازیابی تکمیلی با قواعد جست‌وجو انجام شد.</small>}
    {!!answer.providerIds?.length && <p>محدودهٔ جست‌وجو {answer.providerIds.map((id) => providerById.get(id)?.title ?? id).join("، ")}</p>}
    {answer.courseContext && <Link className="text-button" href={answer.courseContext.href + "#related-courses"} onClick={minimize}>
      گزینه‌های مرتبط با «{answer.courseContext.title}»
    </Link>}
    {answer.skills.length > 0 && <p>مهارت‌های ثبت‌شده <bdi>{answer.skills.map((skill) => skill === "python" ? "پایتون" : skill).join("، ")}</bdi></p>}
    {answer.budget && <p>{answer.budget.scope === "total" ? "سقف بودجهٔ کل مسیر" : "سقف بودجهٔ هر دوره"} {formatNumber(answer.budget.max)} تومان</p>}
    {answer.steps.length > 0 && <ol className="advisor-steps">
      {answer.steps.map((step, index) => <li key={step.id}>
        <span className="step-number" aria-hidden="true">{formatNumber(index + 1)}</span>
        <div>
          <h3>{step.title}</h3><p>{step.why}</p>
          {step.dependsOn.length > 0 && <p>پیش‌نیاز گام {step.dependsOn.map((id) => titles.get(id)).join("، ")}</p>}
          <Link href={step.href} onClick={minimize}>جست‌وجوی دوره‌های این گام</Link>
        </div>
      </li>)}
    </ol>}
    {answer.searchHref && <Link className="text-button" href={answer.searchHref} onClick={minimize}>جست‌وجوی منابع مرتبط</Link>}
    {answer.courses.length > 0 && <>
      <h3>گزینه‌های فهرست</h3>
      <ul className="advisor-courses">{answer.courses.map((course) => {
        const evidence = recommendations.get(course.id);
        const observed = answer.observedPrices?.[course.id];
        const details = [priceText(course.price_toman),
          course.duration_minutes === null ? null : formatDuration(course.duration_minutes), course.level ? levelLabels[course.level] : null].filter(Boolean);
        return <li key={course.id}>
          <div className="course-label">
            <TopicArtwork course={course} />
            <Link href={courseHref(course.id)} onClick={minimize}>{course.title}</Link>
          </div>
          <p className="advisor-course-meta">{course.provider} · {details.join(" · ")}{answer.mode === "demo" && " · قیمت نمونه"}</p>
          {observed && <ObservedPriceText observation={observed} />}
          {evidence && <><p className="advisor-course-meta">{evidence.reason}</p><SyllabusEvidence evidence={evidence} sample={answer.mode === "demo"} /></>}
          {answer.mode === "reference" && <p>مرجع آموزشی · دسترسی تأیید نشده</p>}
          {answer.mode === "acquisition" && <p>دسترسی به دوره تأیید نشده</p>}
          <CompareToggle id={course.id} title={course.title} mode={answer.mode} />
        </li>;
      })}</ul>
    </>}
    {answer.comparison?.recommendation && <p>{answer.comparison.recommendation}</p>}
    {answer.comparison && <Link className="text-button" href={answer.comparison.href} onClick={minimize}>
      مقایسهٔ {formatNumber(answer.comparison.titles.length)} دوره
    </Link>}
  </div>;
}

function AdvisorText({ text }: { text: string }) {
  return text.trim().split(/\n{2,}/u).map((block, index) => {
    if (/^```[^\n]*\n[\s\S]*\n```$/u.test(block)) {
      return <pre key={index} dir="ltr"><code>{block.slice(block.indexOf("\n") + 1, block.lastIndexOf("\n"))}</code></pre>;
    }
    const lines = block.split("\n");
    if (lines.length > 1 && lines.every((line) => /^(?:[-*]|\d+\.) /u.test(line))) {
      const List = /^\d/u.test(lines[0]) ? "ol" : "ul";
      return <List key={index} className="advisor-text-list">{lines.map((line, number) => <li key={number}>
        {line.replace(/^(?:[-*]|\d+\.) /u, "")}
      </li>)}</List>;
    }
    if (lines.length > 1 && lines.every((line) => /^\|.*\|$/u.test(line))) return <pre key={index} dir="auto">{block}</pre>;
    return <p key={index} className="advisor-text" dir="auto">{block.replace(/^#{1,6}\s+/gmu, "")}</p>;
  });
}

export function AdvisorProvider({ children, mode, liveEnabled = false }: { children: ReactNode; mode: CatalogMode; liveEnabled?: boolean }) {
  const path = usePathname();
  const currentId = courseIdFromPath(path);
  const key = storageKey + "-" + mode;
  const stored = usePreference(key, "sessionStorage");
  const session = useMemo(() => readSession(stored, mode), [stored, mode]);
  const latest = useRef(session);
  const controller = useRef<AbortController | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const nearBottom = useRef(true);
  const lastScroll = useRef(0);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiMode, setAiMode] = useState<AdvisorMode>("offline");
  const [model, setModel] = useState("");
  const [diagnostic, setDiagnostic] = useState<ConnectionDiagnostic>();
  const [expanded, setExpanded] = useState(false);
  const [showLatest, setShowLatest] = useState(false);
  const [personalKey, setPersonalKey] = useState("");
  const { ids } = useComparison(mode);
  useEffect(() => { latest.current = session; }, [session]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    const area = content.current;
    if (!session.open || !area) return;
    const restore = () => { area.scrollTop = nearBottom.current ? area.scrollHeight : lastScroll.current; };
    const frame = window.requestAnimationFrame(restore);
    const history = area.firstElementChild;
    const observer = new ResizeObserver(() => { if (nearBottom.current) area.scrollTop = area.scrollHeight; });
    if (history) observer.observe(history);
    return () => { window.cancelAnimationFrame(frame); observer.disconnect(); };
  }, [session.open]);

  useEffect(() => {
    const box = composer.current;
    if (!box || !session.open) return;
    box.style.height = "auto";
    box.style.height = Math.min(box.scrollHeight + 2, 116) + "px";
  }, [draft, session.open, expanded]);

  useEffect(() => {
    const dialog = content.current?.closest("dialog");
    const viewport = window.visualViewport;
    if (!dialog || !viewport) return;
    const update = () => {
      dialog.style.setProperty("--advisor-viewport-height", viewport.height + "px");
      dialog.style.setProperty("--advisor-viewport-top", viewport.offsetTop + "px");
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => { viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); };
  }, []);

  function trackScroll(event: UIEvent<HTMLDivElement>) {
    const area = event.currentTarget;
    if (!area.clientHeight) return;
    lastScroll.current = area.scrollTop;
    nearBottom.current = area.scrollHeight - area.clientHeight - area.scrollTop <= 56;
    setShowLatest(!nearBottom.current);
  }
  function jumpToLatest() {
    const area = content.current;
    if (!area) return;
    nearBottom.current = true;
    area.scrollTop = area.scrollHeight;
    setShowLatest(false);
  }

  function update(next: Session) {
    latest.current = next;
    setPreference(key, "sessionStorage", next.turns.length || next.open ? JSON.stringify(next) : "");
  }

  const open = () => update({ ...latest.current, open: true });
  const minimize = () => { setSettingsOpen(false); update({ ...latest.current, open: false }); };

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setPending(false);
  }

  function reset(openAfter: boolean) {
    cancel();
    setDraft("");
    setError("");
    nearBottom.current = true;
    lastScroll.current = 0;
    setShowLatest(false);
    update({ open: openAfter, turns: [] });
  }

  async function submit(message?: string) {
    if (controller.current) return;
    const current = latest.current;
    const next = message?.trim();
    const lastTurn = current.turns.at(-1);
    const retry = lastTurn && !lastTurn.answer && (!next || next === lastTurn.message);
    if (next && (next.length > maxAdvisorMessage || current.turns.length >= maxAdvisorTurns && !retry)) return;
    if (next && (/AIza[A-Za-z0-9_-]{25,}/u.test(next) || (personalKey.length >= 16 && next.includes(personalKey)))) {
      setError("کلید API را از تنظیمات وارد کنید.");
      return;
    }
    const remembered = current.turns.findLast((turn) => turn.courseId)?.courseId;
    const courseId = next && !retry ? currentId ?? (path === "/compare" ? undefined : remembered) : lastTurn?.courseId;
    const turns = next && !retry ? [...current.turns, { message: next, ...(courseId ? { courseId } : {}) }] : current.turns;
    if (!turns.length || (!next && turns.at(-1)?.answer)) return;
    const run = new AbortController();
    controller.current = run;
    update({ ...current, turns });
    if (next || retry) setDraft((value) => !next && value.trim() !== lastTurn?.message ? value : "");
    setError("");
    setPending(true);
    try {
      const url = new URL(window.location.href);
      const routeProvider = providers.find(({ slug }) => url.pathname === "/providers/" + slug)?.id;
      const providerIds = (parseBrowseState({ provider: url.searchParams.getAll("provider") }).filters.provider?.split(",") ?? [])
        .filter((id) => providerById.has(id));
      const requestMode = !liveEnabled ? "offline" : aiMode === "personal" && url.protocol !== "https:" ? "offline" : aiMode;
      const compareIds = url.pathname === "/compare" ? (url.searchParams.get("ids") ?? "").split(",") : [];
      const selectedIds = compareIds.length >= minCompare && compareIds.length <= maxCompare &&
        new Set(compareIds).size === compareIds.length && compareIds.every((id) => courseIdPattern.test(id)) ? compareIds : ids;
      const response = await fetch("/api/advisor", {
        method: "POST", headers: { "Content-Type": "application/json",
          ...(requestMode === "personal" && personalKey ? { "X-Torob-Gemini-Key": personalKey } : {}) },
        body: JSON.stringify({ messages: turns.map((turn) => turn.message), mode: requestMode, selectedIds,
          ...(requestMode !== "offline" && model ? { model } : {}),
          ...(courseId ? { courseId } : {}),
          ...(routeProvider ? { providerId: routeProvider } : providerIds.length ? { providerIds } : {}) }),
        signal: AbortSignal.any([run.signal, AbortSignal.timeout(14000)]),
      });
      if (!response.ok) throw new Error("advisor unavailable");
      const answer: AdvisorAnswer = await response.json();
      if (controller.current === run) {
        update({ ...latest.current, turns: [...turns.slice(0, -1), { ...turns.at(-1)!, answer }] });
      }
    } catch {
      if (controller.current === run) {
        setError("گرفتن پاسخ ناموفق بود. دوباره تلاش کنید.");
        setDraft((value) => value || turns.at(-1)!.message);
      }
    } finally {
      if (controller.current === run) { controller.current = null; setPending(false); }
    }
  }

  function composerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey ||
        event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (draft.trim() && !pending) void submit(draft);
  }

  const last = session.turns.at(-1);
  const suggestions = !last && currentId ? ["دوره‌های مشابه این دوره رو پیدا کن.", "یه جایگزین رایگان برای این دوره پیدا کن."]
    : !last ? starters : last.answer?.suggestions ?? [];
  const full = session.turns.length >= maxAdvisorTurns;
  return <AdvisorLiveContext.Provider value={liveEnabled}><AdvisorActions.Provider value={open}>
    {children}
    <AdvisorButton className="advisor-launcher" compact />
    <Dialog open={session.open} onClose={minimize} labelId="advisor-title" className={expanded ? "advisor-dialog advisor-expanded" : "advisor-dialog"}>
      <section className="advisor-panel">
        <header className="advisor-header">
          <span className="category-icon"><Sparkles size={20} aria-hidden="true" /></span>
          <div><h2 id="advisor-title">{liveEnabled ? "مشاور یادگیری " + brandName : "مشاور آفلاین " + brandName}</h2>
            <p>{!liveEnabled ? "پاسخ‌گویی مبتنی بر قواعد · فهرست همین محیط"
              : aiMode === "offline" ? "حالت آفلاین" : diagnostic?.status === "connected" ? "اتصال آنلاین برقرار است"
              : diagnostic?.status === "failed" ? "اتصال ناموفق · پاسخ آفلاین در دسترس است" : "Gemini · اتصال آزموده نشده"}</p></div>
          <div className="advisor-header-tools">
            <button type="button" className="icon-button" title="گفت‌وگوی جدید" onClick={() => reset(true)} aria-label="گفت‌وگوی جدید"><Plus size={17} aria-hidden="true" /></button>
            {!!last && <button type="button" className="icon-button advisor-clear" title="پاک کردن گفت‌وگو" onClick={() => reset(false)} aria-label="پاک کردن گفت‌وگو"><Trash2 size={15} aria-hidden="true" /></button>}
            {liveEnabled && <button type="button" className="icon-button" title="تنظیمات هوش مصنوعی" onClick={() => setSettingsOpen(true)} aria-label="تنظیمات هوش مصنوعی"><Settings size={17} aria-hidden="true" /></button>}
            <button type="button" className="icon-button advisor-expand" title={expanded ? "بازگرداندن اندازه" : "بزرگ کردن مشاور"}
              onClick={() => setExpanded(!expanded)} aria-pressed={expanded} aria-label={expanded ? "بازگرداندن اندازه" : "بزرگ کردن مشاور"}>
              {expanded ? <Minimize2 size={17} aria-hidden="true" /> : <Maximize2 size={17} aria-hidden="true" />}
            </button>
            <button type="button" className="icon-button" title="کوچک کردن مشاور" onClick={minimize} aria-label="کوچک کردن مشاور"><Minus size={18} aria-hidden="true" /></button>
          </div>
        </header>
        {mode !== "production" && <p className="advisor-mode-note">
          {mode === "demo" ? demoNotice : mode === "acquisition" ? acquisitionNotice : referenceNotice}
        </p>}
        <div className="advisor-conversation">
        <div className="advisor-content" ref={content} onScroll={trackScroll} role="log" aria-label="تاریخچهٔ گفت‌وگو" aria-live="polite" tabIndex={0}>
          <div className="advisor-history">
          {!last && <p>هدف یادگیری، مهارت فعلی یا بودجه‌تان را بنویسید.</p>}
          {session.turns.map((turn, index) => <div key={index}>
            <p className="advisor-prompt" dir="auto">{turn.message}</p>
            {turn.answer && <AdvisorReply answer={turn.answer} minimize={minimize} />}
          </div>)}
          {pending && <p role="status">در حال آماده‌کردن پاسخ…</p>}
          {error && <p role="alert">{error}</p>}
          {!pending && last && !last.answer && <button type="button" className="text-button" onClick={() => void submit()}>تلاش دوباره</button>}
          {!pending && !full && <div className="advisor-suggestions">
            {suggestions.map((text) => <button type="button" className="topic-chip" key={text} onClick={() => void submit(text)}>{text}</button>)}
          </div>}
          </div>
        </div>
          {showLatest && <button className="outline-button advisor-jump" type="button" onClick={jumpToLatest}>
            <ArrowDown size={15} aria-hidden="true" /> آخرین پیام
          </button>}
        </div>
        {full && <p className="advisor-mode-note">این گفت‌وگو به سقف پیام رسیده است. برای ادامه گفت‌وگوی تازه باز کنید.</p>}
        <form className="advisor-composer" onSubmit={(event) => { event.preventDefault(); if (draft.trim()) void submit(draft); }}>
          <label className="sr-only" htmlFor="advisor-message">پیام شما به مشاور</label>
          <textarea ref={composer} id="advisor-message" name="message" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={composerKey}
            placeholder="سؤال آموزشی‌تان را بنویسید" maxLength={maxAdvisorMessage} rows={1} dir="auto" disabled={full && Boolean(last?.answer)} />
          {pending ? <button type="button" onClick={() => { cancel(); setError("پاسخ متوقف شد."); setDraft((value) => value || latest.current.turns.at(-1)?.message || ""); }} className="outline-button">
            <Square size={14} aria-hidden="true" /> توقف
          </button> : <button className="solid-button" disabled={!draft.trim() || full && draft.trim() !== last?.message}>ارسال</button>}
        </form>
      </section>
    </Dialog>
    {liveEnabled && settingsOpen && <AdvisorSettingsDialog close={() => setSettingsOpen(false)} mode={aiMode} changeMode={setAiMode}
      personalKey={personalKey} changeKey={setPersonalKey} model={model} changeModel={setModel} diagnostic={diagnostic} saveDiagnostic={setDiagnostic} />}
  </AdvisorActions.Provider></AdvisorLiveContext.Provider>;
}
