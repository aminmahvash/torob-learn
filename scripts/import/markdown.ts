
import type { CourseReference } from "./types.ts";

const entities: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", lrm: "", rlm: "" };

function cleanText(text: string): string {
  return text
    .replace(/\\([\\()[\]#|*_])/gu, "$1")
    .replace(/&(amp|quot|apos|lt|gt|nbsp|lrm|rlm);/gu, (match, entity: string) => entities[entity] ?? match)
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function closingDelimiter(text: string, start: number, open: string, close: string): number {
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === "\\") {
      index += 1;
    } else if (text[index] === open) {
      depth += 1;
    } else if (text[index] === close && --depth === 0) {
      return index;
    }
  }
  return -1;
}

function parseLink(line: string, lineNumber: number) {
  if (line[0] !== "[") throw new Error("Expected an inline resource link at Markdown line " + lineNumber);
  const titleEnd = closingDelimiter(line, 0, "[", "]");
  const urlStart = titleEnd + 1;
  if (titleEnd < 0 || line[urlStart] !== "(") throw new Error("Invalid link at Markdown line " + lineNumber);
  const urlEnd = closingDelimiter(line, urlStart, "(", ")");
  if (urlEnd < 0) throw new Error("Unclosed link at Markdown line " + lineNumber);
  const title = cleanText(line.slice(1, titleEnd));
  if (!title) throw new Error("Blank resource title at Markdown line " + lineNumber);
  const url = line.slice(urlStart + 1, urlEnd).trim()
    .replace(/^<([^<>]+)>$/u, "$1").replace(/\\([()])/gu, "$1").replace(/&amp;/gu, "&");
  const tail = line.slice(urlEnd + 1).trim();
  const noteMatch = /\s*\*\(([^*]+)\)\*\s*$/u.exec(tail);
  const credit = tail.slice(0, noteMatch?.index ?? tail.length).trim();
  if (credit && !/^[-–—]\s+/u.test(credit)) throw new Error("Unexpected resource annotation at Markdown line " + lineNumber);
  return {
    title,
    url,
    instructor: cleanText(credit.replace(/^[-–—]\s+/u, "")) || null,
    note: noteMatch ? cleanText(noteMatch[1]) || null : null,
    locator: String(lineNumber),
  };
}

// The licensed index uses single-line inline links under ATX headings.
export function parseMarkdownIndex(markdown: string): CourseReference[] {
  const sections: { level: number; title: string }[] = [];
  const references: CourseReference[] = [];
  let fence: string | null = null;
  for (const [index, line] of markdown.split(/\r?\n/u).entries()) {
    const marker = /^\s*([\x60~]{3,})/u.exec(line)?.[1];
    if (marker) {
      if (fence === null) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length) fence = null;
      continue;
    }
    if (fence) continue;

    const heading = /^\s*(#{1,6})[ \t]+(.+?)\s*$/u.exec(line);
    if (heading) {
      const level = heading[1].length;
      const title = cleanText(heading[2].replace(/\s+#+\s*$/u, "").replace(/<a\b[^>]*>\s*<\/a>/giu, ""));
      while (sections.length && (sections.at(-1)?.level ?? 0) >= level) sections.pop();
      sections.push({ level, title });
      continue;
    }

    const bullet = /^\s*[-*+]\s+(.+)$/u.exec(line);
    if (!bullet || sections.length === 0 || sections.some(({ title }) => /^index$/iu.test(title))) continue;
    const link = parseLink(bullet[1], index + 1);
    if (link.url.startsWith("#")) continue;
    references.push({ ...link, topics: sections.map(({ title }) => title) });
  }
  if (references.length === 0) throw new Error("The Markdown index contains no course references");
  return references;
}
