
import { providers } from "../../lib/discovery/registry.ts";

export const hostKey = (host: string) => host.replace(/^www\./u, "");
export const providersByDomain = new Map(providers.map((provider) => [hostKey(new URL(provider.website).hostname), provider]));

export function parseCourseUrl(raw: string) {
  if (!/^https?:\/\/[^/?#\\]/u.test(raw) || /[\s\\]/u.test(raw)) return null;
  const url = URL.parse(raw);
  return url?.hostname && !url.username && !url.password && !url.port ? url : null;
}

export function youtubePlaylistId(url: URL) {
  return hostKey(url.hostname) === "youtube.com" && (url.pathname === "/playlist" || url.pathname === "/watch")
    ? url.searchParams.get("list") : null;
}

export function courseUrlKey(url: URL) {
  const playlist = youtubePlaylistId(url);
  if (playlist) return "youtube.com/playlist?list=" + playlist;
  const domain = hostKey(url.hostname);
  // Keep query and path intact. A fragment does not identify a different course.
  return (providersByDomain.has(domain) ? domain : url.hostname) + url.pathname + url.search;
}
