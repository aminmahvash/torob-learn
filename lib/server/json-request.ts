const maxBytes = 8192;

export function apiJson(value: unknown, status = 200, headers?: HeadersInit) {
  const result = new Headers(headers);
  result.set("Cache-Control", "no-store");
  return Response.json(value, { status, headers: result });
}

export function apiError(status: number, error: string) {
  return apiJson({ error }, status);
}

export function requestLimit(max: number) {
  let windowStart = 0;
  let requests = 0;
  return () => {
    const now = Date.now();
    if (now - windowStart >= 60_000) {
      windowStart = now;
      requests = 0;
    }
    if (requests >= max) {
      return apiJson({ error: "rate_limited" }, 429, { "Retry-After": String(Math.ceil((windowStart + 60_000 - now) / 1000)) });
    }
    requests += 1;
    return null;
  };
}

export async function jsonBody(request: Request, byteLimit = maxBytes): Promise<{ body: unknown } | { error: Response }> {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  // The browser knows its origin even when Next reconstructs the URL with an internal hostname.
  if (site === "cross-site" ||
      (origin && site !== "same-origin" && origin !== new URL(request.url).origin)) {
    return { error: apiError(403, "origin_not_allowed") };
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return { error: apiError(415, "json_required") };
  }
  if (Number(request.headers.get("content-length")) > byteLimit) return { error: apiError(413, "body_too_large") };
  const reader = request.body?.getReader();
  if (!reader) return { error: apiError(400, "invalid_json") };

  let timeout: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => { timeout = setTimeout(() => resolve(null), 3000); });
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let raw = "";
  try {
    while (true) {
      const chunk = await Promise.race([reader.read(), deadline]);
      if (!chunk) return { error: apiError(408, "body_timeout") };
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > byteLimit) return { error: apiError(413, "body_too_large") };
      raw += decoder.decode(chunk.value, { stream: true });
    }
    const body: unknown = JSON.parse(raw + decoder.decode());
    return { body };
  } catch {
    return { error: apiError(400, "invalid_json") };
  } finally {
    clearTimeout(timeout);
    void reader.cancel().catch(() => {});
  }
}
