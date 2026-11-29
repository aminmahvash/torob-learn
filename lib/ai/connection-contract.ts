
export const connectionCategories = [
  "disabled", "missing_key", "invalid_credentials", "permission_denied", "region_restricted", "model_not_found",
  "unsupported_model", "invalid_model", "zero_quota", "rpm_limit", "tpm_limit", "daily_quota", "quota_unknown",
  "billing_required", "internal_rate_limit", "internal_session_limit", "request_pending", "invalid_request",
  "network_error", "timeout", "aborted", "provider_error", "invalid_response", "infrastructure_error",
] as const;

export type ConnectionCategory = typeof connectionCategories[number];
export type ConnectionSource = "application" | "gemini" | "network" | "infrastructure" | "browser";
export type DiagnosticFailure = { source: ConnectionSource; category: ConnectionCategory; httpStatus: number | null; retryAfterSeconds?: number };
export type ConnectionDiagnostic = {
  status: "connected" | "failed" | "models_ready";
  provider: "Gemini";
  model: string | null;
  actualModel: string | null;
  source: ConnectionSource;
  httpStatus: number | null;
  category: ConnectionCategory | null;
  retryAfterSeconds: number | null;
  explanation: string;
  testedAt: string;
  upstreamLatencyMs: number | null;
  models?: string[];
  modelsTruncated?: boolean;
};

export const modelIdPattern = /^gemini-[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
export function isModelId(value: unknown): value is string {
  return typeof value === "string" && value.length <= 100 && modelIdPattern.test(value);
}

export const connectionAdvice: Record<ConnectionCategory, string> = {
  disabled: "آزمون آنلاین فقط در اجرای خصوصیِ واجد شرایط با گزینهٔ --live در دسترس است.",
  missing_key: "کلید API تنظیم نشده است. مقدار کلید را در تنظیمات محلی وارد کنید.",
  invalid_credentials: "کلید API پذیرفته نشد. مقدار و وضعیت کلید را در Google AI Studio بررسی کنید.",
  permission_denied: "دسترسی به Gemini رد شد. محدودیت‌های کلید و مجوز پروژه را بررسی کنید.",
  region_restricted: "این حساب یا منطقه برای درخواست فعلی واجد شرایط نیست. شرایط دسترسی Google را بررسی کنید.",
  model_not_found: "مدل انتخاب‌شده در دسترس نیست. فهرست مدل‌های این کلید را بررسی کنید.",
  unsupported_model: "مدل انتخاب‌شده از قابلیت موردنیاز پشتیبانی نمی‌کند. یک مدل سازگار را انتخاب کنید.",
  invalid_model: "شناسهٔ مدل نامعتبر یا برای این کلید ثبت نشده است. فهرست را تازه‌سازی کنید یا مدل پیکربندی‌شده را بررسی کنید.",
  zero_quota: "محدودیت سهمیه از سمت Gemini. سهمیهٔ مدل در این پروژه صفر است. وضعیت پروژه را در AI Studio بررسی کنید.",
  rpm_limit: "محدودیت سهمیه از سمت Gemini. سقف درخواست در دقیقه پر شده است. پس از زمان اعلام‌شده دوباره امتحان کنید.",
  tpm_limit: "محدودیت سهمیه از سمت Gemini. سقف توکن در دقیقه پر شده است. پس از انتظار، درخواست کوتاه‌تر بفرستید.",
  daily_quota: "محدودیت سهمیه از سمت Gemini. سقف روزانه پر شده است. زمان بازنشانی سهمیه را در AI Studio بررسی کنید.",
  quota_unknown: "محدودیت سهمیه از سمت Gemini. نوع دقیق سهمیه در پاسخ مشخص نیست. محدودیت‌های پروژه را در AI Studio بررسی کنید.",
  billing_required: "پروژه برای این درخواست به تنظیمات صورتحساب واجد شرایط نیاز دارد. وضعیت پروژه را در Google بررسی کنید.",
  internal_rate_limit: "محدودیت درخواست از سمت ترب لرن. پس از زمان اعلام‌شده دوباره امتحان کنید.",
  internal_session_limit: "سقف آزمون آنلاین این اجرای محلی ترب لرن پر شده است.",
  request_pending: "یک آزمون برای این کلید در حال اجراست. منتظر نتیجه بمانید.",
  invalid_request: "درخواست آزمون معتبر نبود. گزینه‌های اتصال را بررسی کنید.",
  network_error: "ارتباط شبکه با سرویس برقرار نشد. اتصال شبکه را بررسی کنید.",
  timeout: "پاسخ در زمان تعیین‌شده نرسید. در صورت نیاز آزمون را دوباره اجرا کنید.",
  aborted: "آزمون اتصال متوقف شد.",
  provider_error: "Gemini خطای سرویس برگرداند. می‌توانید فعلاً از مشاور آفلاین استفاده کنید.",
  invalid_response: "پاسخ برای تأیید تولید متن و نسخهٔ مدل کافی نبود. مدل انتخاب‌شده را بررسی کنید.",
  infrastructure_error: "خطا در مسیر ارتباطی رخ داد. پاسخ، منشأ قطعی Gemini یا نوع محدودیت را مشخص نمی‌کند.",
};

export function readConnectionDiagnostic(value: unknown): ConnectionDiagnostic | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<ConnectionDiagnostic>;
  if (v.provider !== "Gemini" || typeof v.explanation !== "string" || !v.testedAt || !Number.isFinite(Date.parse(v.testedAt))) return null;
  if (v.status === "connected") {
    if (v.source !== "gemini" || v.httpStatus !== 200 || v.category !== null || !isModelId(v.model) ||
        !isModelId(v.actualModel) || typeof v.upstreamLatencyMs !== "number" ||
        !Number.isFinite(v.upstreamLatencyMs) || v.upstreamLatencyMs < 0) return null;
  } else if (v.status === "models_ready") {
    if (v.source !== "gemini" || !Array.isArray(v.models) || !v.models.every(isModelId)) return null;
  } else if (v.status !== "failed" || !v.category || !connectionCategories.includes(v.category)) return null;
  return v as ConnectionDiagnostic;
}
