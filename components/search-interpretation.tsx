"use client";

import { PencilLine, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { maxQueryLength, type ParseIssue, type ParseResult } from "@/lib/ai/types";
import { activeFilters, browseUrl, filterDefinitions, parseBrowseState, type BrowseState, type FilterKey } from "@/lib/discovery/browse";
import { providerById, providers, topicById } from "@/lib/discovery/registry";

const sources = { gemini: "تفسیر با مدل Gemini", rules: "تفسیر مبتنی بر قواعد", keyword: "جست‌وجوی واژه‌ای" };
const issues: Record<ParseIssue, string> = {
  goal_unspecified: "موضوعی را که می‌خواهید یاد بگیرید به عبارت اضافه کنید.",
  goal_ambiguous: "موضوع یا مقطع مبهم است. عبارت را دقیق‌تر بنویسید.",
  constraint_unclear: "بخشی از محدودیت روشن نیست. مقدار، واحد یا شرط را دقیق‌تر بنویسید.",
  constraint_conflict: "عبارت شامل شرط‌های ناسازگار است. آن‌ها را در جست‌وجو اصلاح کنید.",
  certificate_quality: "اعتبار یا نوع مدرک در فهرست قابل بررسی نیست. اگر وجود مدرک کافی است، عبارت را اصلاح کنید.",
};

function editValue(key: FilterKey, raw: string) {
  const value = parseBrowseState({ [key]: raw }).filters[key];
  if (value && (key === "provider" || key === "exclude_provider") && !value.split(",").every((id) => providerById.has(id))) return undefined;
  if (value && (key === "language" || key === "exclude_language") && !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/u.test(value)) return undefined;
  return value;
}

export function SearchInterpretation({ state, remoteEnabled }: { state: BrowseState; remoteEnabled: boolean }) {
  const router = useRouter();
  const [result, setResult] = useState<ParseResult>();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<BrowseState["filters"]>({});
  const [terms, setTerms] = useState("");
  const [editing, setEditing] = useState<FilterKey>();
  const [invalid, setInvalid] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const planned = { ...state, keywords: terms.trim(), filters: draft };
  const selected = activeFilters(planned);
  const conflict = selected.some(({ key }) => state.filters[key] !== undefined && state.filters[key] !== draft[key]);
  const extraction = result?.interpretation;
  const academic = extraction?.topicIds.filter((id) => {
    const context = topicById.get(id)?.context;
    return context === "school" || context === "university";
  });

  async function interpret() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: state.query }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6500)]),
      });
      if (!response.ok) throw new Error("Query interpretation unavailable");
      const parsed: ParseResult = await response.json();
      if (controller.signal.aborted) return;
      setDraft(parsed.interpretation.filters);
      setTerms(parsed.interpretation.keywords);
      setEditing(undefined);
      setInvalid(false);
      setResult(parsed);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function changeKeywordQuery() {
    const input = document.querySelector<HTMLInputElement>(".header-search input[type=search]");
    input?.focus();
    input?.select();
  }

  const editor = editing ? filterDefinitions[editing] : null;
  const providerEditing = editing === "provider" || editing === "exclude_provider";
  const options = providerEditing ? providers.map((provider) => [provider.id, provider.title])
    : editor && "options" in editor ? Object.entries(editor.options) : [];

  return (
    <section className="search-interpretation" aria-labelledby="interpretation-title">
      <div className="interpretation-heading">
        <h2 id="interpretation-title">برداشت ما از جست‌وجوی شما</h2>
        <button type="button" className="text-button" disabled={pending || state.query.length > maxQueryLength} onClick={interpret}>
          {pending ? "در حال بررسی…" : result ? "بررسی دوباره" : "تفسیر جست‌وجو"}
        </button>
      </div>
      {remoteEnabled && !result && <p>برای تفسیر، عبارت به Gemini فرستاده می‌شود. اطلاعات شخصی وارد نکنید.</p>}
      <div aria-live="polite">
        {failed && <p>تفسیر در دسترس نیست. جست‌وجوی واژه‌ای یا فیلترها را ادامه دهید.</p>}
        {result && <p>{sources[result.source]}{result.reason && result.reason !== "disabled" ? " · مدل در دسترس نیست یا پاسخ آن قابل استفاده نبود." : ""}</p>}
        {state.keywords && <p>واژه‌های اعمال‌شده <bdi>{state.keywords}</bdi>{" "}
            <button type="button" className="text-button" onClick={() => router.push(browseUrl("/results", { ...state, keywords: undefined, topic: undefined }))}>بازگشت به عبارت اصلی</button>
          </p>}
      </div>
      {extraction && result.source !== "keyword" && <>
        {extraction.existingSkills.length > 0 && <p>مهارت‌های فعلی <bdi>{extraction.existingSkills.join("، ")}</bdi></p>}
        {extraction.topicIds.length > 0 && <p>موضوع‌ها <bdi>{extraction.topicIds.map((id) => topicById.get(id)?.title ?? id).join("، ")}</bdi></p>}
        <label className="interpretation-terms">واژه‌های جست‌وجو
          <input value={terms} maxLength={maxQueryLength} onChange={(event) => setTerms(event.target.value)} dir="auto" />
        </label>
        {selected.length > 0 && <ul className="chip-list interpretation-chips" aria-label="فیلترهای پیشنهادی">
          {selected.map(({ key, text }) => <li key={key} className="topic-chip">
            <button type="button" onClick={() => { setEditing(key); setInvalid(false); }} aria-label={"ویرایش " + text}>
              <bdi>{text}</bdi><PencilLine size={13} aria-hidden="true" />
            </button>
            <button type="button" aria-label={"حذف " + text} onClick={() => {
              setDraft({ ...draft, [key]: undefined });
              if (editing === key) setEditing(undefined);
            }}><X size={15} aria-hidden="true" /></button>
          </li>)}
        </ul>}
        {editing && editor && <form className="interpretation-edit" key={editing} onSubmit={(event) => {
          event.preventDefault();
          const raw = new FormData(event.currentTarget).get("value");
          const value = typeof raw === "string" ? editValue(editing, raw) : undefined;
          if (value === undefined) { setInvalid(true); return; }
          setDraft({ ...draft, [editing]: value });
          setEditing(undefined);
        }}>
          <label className="interpretation-terms">{editor.label}
            {options.length ? <select name="value" defaultValue={draft[editing]}>
              {!options.some(([value]) => value === draft[editing]) && <option value={draft[editing]}>{draft[editing]}</option>}
              {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select> : <input name="value" defaultValue={draft[editing]} dir="auto" required maxLength={240}
              inputMode={"kind" in editor && editor.kind === "number" ? "numeric" : undefined} />}
          </label>
          <button className="text-button" type="submit">ذخیرهٔ فیلتر</button>
          <button className="text-button" type="button" onClick={() => setEditing(undefined)}>لغو ویرایش</button>
          {invalid && <p role="status">مقدار واردشده معتبر نیست.</p>}
        </form>}
        {extraction.issues.map((key) => <p key={key}>{issues[key]}</p>)}
        {conflict && <p>یکی از فیلترهای پیشنهادی با فیلتر فعال تفاوت دارد. پیش از اعمال، یکی را ویرایش یا حذف کنید.</p>}
        <div className="interpretation-actions">
          <button type="button" className="outline-button"
            disabled={!planned.keywords || Boolean(extraction.issues.length) || conflict || Boolean(editing)}
            onClick={() => router.push(browseUrl("/results", {
              ...state, keywords: planned.keywords,
              topic: academic?.length === 1 && terms.trim() === extraction.keywords ? academic[0] : state.topic,
              filters: { ...state.filters, ...Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== undefined)) },
            }))}>اعمال برداشت</button>
          <button type="button" className="text-button" onClick={changeKeywordQuery}>اصلاح عبارت</button>
        </div>
      </>}
    </section>
  );
}
