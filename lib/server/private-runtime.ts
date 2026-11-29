import { env } from "node:process";

export function privateRuntime() {
  return env.NODE_ENV === "development" && env.TOROB_PRIVATE_DEV === "true";
}

export function liveRuntime() {
  return privateRuntime() && env.TOROB_PRIVATE_LIVE === "true" && env.AI_ENABLED === "true" &&
    env.AI_PROVIDER === "gemini";
}

export function privateRequest(request: Request) {
  if (!liveRuntime()) return false;
  const host = request.headers.get("host") ?? new URL(request.url).host;
  return /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/u.test(host) &&
    !request.headers.get("forwarded") &&
    !request.headers.get("x-forwarded-for")?.split(",").some((ip) => !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip.trim()));
}

export function securePrivateRequest(request: Request) {
  return privateRequest(request) && new URL(request.url).protocol === "https:";
}
