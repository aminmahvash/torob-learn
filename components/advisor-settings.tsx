
"use client";

import { ChevronDown, RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { connectionAdvice, readConnectionDiagnostic, type ConnectionCategory, type ConnectionDiagnostic } from "@/lib/ai/connection-contract";
import type { AdvisorFailure, AdvisorMode, AdvisorSettings } from "@/lib/ai/advisor-types";
import { formatNumber } from "@/lib/format";
import { Dialog } from "./dialog";

const date = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });
const sources = { application: "ترب لرن", gemini: "Gemini", infrastructure: "زیرساخت ارتباطی", network: "شبکه", browser: "مرورگر" };
const modes: readonly (readonly [AdvisorMode, string])[] = [
  ["offline", "آفلاین"], ["server", "کلید تنظیم‌شده در سرور"], ["personal", "کلید شخصی موقت"],
];
export function advisorFailureText(failure: AdvisorFailure) {
  return failure === "quota" ? "نوع محدودیت اتصال مشخص نیست." : connectionAdvice[failure];
}

function browserFailure(category: ConnectionCategory, model: string | null, httpStatus: number | null = null): ConnectionDiagnostic {
  return {
    provider: "Gemini", model, actualModel: null, source: "browser", status: "failed", category, httpStatus,
    retryAfterSeconds: null, explanation: connectionAdvice[category], testedAt: new Date().toISOString(), upstreamLatencyMs: null,
  };
}

export function AdvisorSettingsDialog({
  mode, changeMode, personalKey, changeKey, model, changeModel, diagnostic, saveDiagnostic, close,
}: {
  mode: AdvisorMode; changeMode: (mode: AdvisorMode) => void; personalKey: string; changeKey: (value: string) => void;
  model: string; changeModel: (value: string) => void; diagnostic?: ConnectionDiagnostic;
  saveDiagnostic: (value: ConnectionDiagnostic | undefined) => void; close: () => void;
}) {
  const active = useRef<AbortController | null>(null);
  const [settings, setSettings] = useState<AdvisorSettings>();
  const [metadataFailed, setMetadataFailed] = useState(false);
  const [listing, setListing] = useState<ConnectionDiagnostic>();
  const [pending, setPending] = useState<"test" | "models">();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const request = new AbortController();
    fetch("/api/advisor/connection", { signal: request.signal, cache: "no-store" }).then((response) => {
      if (!response.ok) throw new Error("Settings unavailable");
      return response.json();
    }).then((value: AdvisorSettings) => {
      if (!request.signal.aborted) setSettings(value);
    }).catch(() => {
      if (!request.signal.aborted) setMetadataFailed(true);
    });
    return () => { request.abort(); active.current?.abort(); active.current = null; };
  }, []);

  const selected = model || settings?.model || null;
  const canRequest = mode === "server" ? Boolean(settings?.serverAvailable)
    : mode === "personal" && Boolean(settings?.personalAvailable && personalKey);
  const retryUntil = Math.max(0, ...[diagnostic, listing].map((info) =>
    info?.retryAfterSeconds ? Date.parse(info.testedAt) + info.retryAfterSeconds * 1000 : 0));
  const retry = Math.max(0, Math.ceil((retryUntil - now) / 1000));
  useEffect(() => {
    if (!retryUntil || retryUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      if (tick >= retryUntil) window.clearInterval(timer);
    }, 500);
    return () => window.clearInterval(timer);
  }, [retryUntil]);

  async function request(action: "test" | "models") {
    if (!canRequest || mode === "offline" || active.current || Date.now() < retryUntil || (action === "test" && !selected)) return;
    const run = new AbortController();
    active.current = run;
    setPending(action);
    const apply = action === "test" ? saveDiagnostic : setListing;
    const timeout = AbortSignal.timeout(12500);
    try {
      const response = await fetch("/api/advisor/connection", {
        method: "POST", headers: { "Content-Type": "application/json",
          ...(mode === "personal" && location.protocol === "https:" ? { "X-Torob-Gemini-Key": personalKey } : {}) },
        body: JSON.stringify({ mode, action, ...(model && action === "test" ? { model } : {}) }),
        signal: AbortSignal.any([run.signal, timeout]),
      });
      const result = readConnectionDiagnostic(await response.json().catch(() => null));
      if (run.signal.aborted) return;
      const expected = action === "test" ? "connected" : "models_ready";
      apply(result && (result.status === "failed" || response.ok && result.status === expected) ? result
        : browserFailure(response.ok ? "invalid_response" : "infrastructure_error", selected, response.status));
    } catch {
      if (!run.signal.aborted) apply(browserFailure(timeout.aborted ? "timeout" : "network_error", selected));
    } finally {
      if (active.current === run) { active.current = null; setPending(undefined); setNow(Date.now()); }
    }
  }

  const availableModels = [...new Set([...(model ? [model] : []), ...(listing?.models ?? [])])].filter((id) => id !== settings?.model);
  const result = pending ? "در حال بررسی اتصال…" : mode === "offline" ? "حالت آفلاین فعال است."
    : diagnostic?.status === "connected" ? "اتصال آنلاین برقرار است"
    : diagnostic?.status === "failed" ? "اتصال ناموفق؛ حالت آفلاین برای پاسخ در دسترس است."
    : mode === "server" && settings?.serverKeyState === "missing" ? "کلید API تنظیم نشده است"
    : mode === "server" && settings?.serverKeyState === "invalid" ? "قالب کلید تنظیم‌شده پذیرفته نشد."
    : canRequest ? "کلید API تنظیم شده؛ اتصال هنوز آزموده نشده"
    : mode === "personal" ? "کلید API تنظیم نشده است" : "اتصال آنلاین در این اجرا در دسترس نیست.";

  return <Dialog open onClose={close} labelId="advisor-settings-title" className="advisor-settings-dialog">
    <section className="advisor-settings-content">
      <header className="dialog-heading"><h2 id="advisor-settings-title">تنظیمات هوش مصنوعی</h2>
        <button className="icon-button" type="button" onClick={close} aria-label="بستن تنظیمات"><X size={17} aria-hidden="true" /></button></header>
      <div className="advisor-settings-fields">
        <dl className="advisor-config">
          <div><dt>ارائه‌دهنده</dt><dd><bdi>Gemini</bdi></dd></div>
          <div><dt>کلید سرور</dt><dd>{settings?.serverKeyState === "present" ? "تنظیم شده" :
            settings?.serverKeyState === "invalid" ? "قالب نامعتبر" : settings?.serverKeyState === "missing" ? "تنظیم نشده" : "در این اجرا در دسترس نیست"}</dd></div>
        </dl>
        {metadataFailed && <p role="alert">خواندن تنظیمات محلی ناموفق بود. پنجره را دوباره باز کنید.</p>}
        <fieldset disabled={Boolean(pending)}><legend>روش اتصال</legend>
          {modes.filter(([value]) => value === "offline" || value === "server" && (settings?.liveAvailable || mode === "server") ||
            value === "personal" && (settings?.personalAvailable || mode === "personal")).map(([value, label]) => <label key={value}>
            <input type="radio" name="advisor-mode" value={value} checked={value === mode}
              onChange={() => { changeMode(value); changeModel(""); saveDiagnostic(undefined); setListing(undefined); }} />{label}
          </label>)}
        </fieldset>
        {mode === "personal" && settings?.personalAvailable && <>
          <label htmlFor="advisor-api-key">کلید شخصی Gemini</label>
          <input id="advisor-api-key" type="password" value={personalKey} autoComplete="off" spellCheck={false} maxLength={180}
            disabled={Boolean(pending)} onChange={(event) => {
              changeKey(event.currentTarget.value.trim()); changeModel(""); saveDiagnostic(undefined); setListing(undefined);
            }} />
          {personalKey && <button className="text-button" type="button" disabled={Boolean(pending)} onClick={() => {
            changeKey(""); changeMode("offline"); changeModel(""); saveDiagnostic(undefined); setListing(undefined);
          }}>پاک کردن کلید</button>}
        </>}
        <label className="advisor-model-label" htmlFor="advisor-model">مدل انتخاب‌شده</label>
        <div className="advisor-model">
          <div className="advisor-model-select">
            <select id="advisor-model" dir="ltr" value={model} disabled={Boolean(pending) || mode === "offline"}
              onChange={(event) => { changeModel(event.currentTarget.value); saveDiagnostic(undefined); }}>
              <option value="">{settings?.model ?? "مدل سرور تنظیم نشده"}</option>
              {availableModels.map((id) => <option key={id} value={id}>{id}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </div>
          <button className="outline-button" type="button" disabled={Boolean(pending) || !canRequest || retry > 0}
            onClick={() => void request("models")}><RefreshCw size={14} aria-hidden="true" /> تازه‌سازی مدل‌ها</button>
        </div>
        {mode !== "offline" && <p className="advisor-settings-hint">در پاسخ آنلاین، پیام‌های اخیر به Gemini فرستاده می‌شوند. اطلاعات شخصی وارد نکنید.</p>}
        {listing && <p className="advisor-settings-hint" role="status">
          {listing.explanation}{listing.modelsTruncated ? " بخشی از فهرست دریافت شد." : ""}
        </p>}
        <div className="advisor-diagnostic" data-connected={mode !== "offline" && diagnostic?.status === "connected"}>
          <p role="status">{result}</p>
          {mode !== "offline" && diagnostic && <>
            <dl className="advisor-config">
              <div><dt>آخرین آزمون</dt><dd><time dateTime={diagnostic.testedAt}>{date.format(new Date(diagnostic.testedAt))}</time></dd></div>
              <div><dt>منشأ</dt><dd>{sources[diagnostic.source]}</dd></div>
              {diagnostic.httpStatus !== null && <div><dt>وضعیت HTTP</dt><dd>{formatNumber(diagnostic.httpStatus)}</dd></div>}
              {diagnostic.upstreamLatencyMs !== null && <div><dt>زمان پاسخ سرویس</dt><dd>{formatNumber(diagnostic.upstreamLatencyMs)} میلی‌ثانیه</dd></div>}
              {diagnostic.actualModel && <div><dt>نسخهٔ پاسخ‌دهنده</dt><dd><bdi>{diagnostic.actualModel}</bdi></dd></div>}
              {diagnostic.category && <div><dt>دستهٔ خطا</dt><dd><bdi>{diagnostic.category}</bdi></dd></div>}
            </dl>
            {diagnostic.status === "failed" && <p className="advisor-settings-hint">{diagnostic.explanation}</p>}
          </>}
          {retry > 0 && <p className="advisor-settings-hint">زمان انتظار {formatNumber(retry)} ثانیه</p>}
        </div>
        <button className="solid-button" type="button" disabled={Boolean(pending) || !canRequest || !selected || retry > 0}
          onClick={() => void request("test")}>آزمون اتصال</button>
      </div>
    </section>
  </Dialog>;
}
