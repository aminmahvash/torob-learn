import { execFile } from "node:child_process";

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { parseMarkdownIndex } from "./markdown.ts";
import type { CourseSource } from "./types.ts";

const revision = "568ce843220bc898456a0f5e793db93bd8c24de6";
const indexSha256 = "784d0f54bc2deb29914ce7314bcd0fef8a56183f396f89f86e1b84b9ceed4bd3";
const repo = "EbookFoundation/free-programming-books";
const path = "courses/free-courses-fa_IR.md";
const github = "https://github.com/" + repo;
const raw = "https://raw.githubusercontent.com/" + repo + "/" + revision + "/" + path;

async function downloadIndex() {
  let response: Response;
  try {
    response = await fetch(raw, { signal: AbortSignal.timeout(15_000), redirect: "error" });
  } catch (networkError) {
    // curl handles some network and proxy setups that Node fetch cannot reach.
    // Both clients are limited to the exact same pinned GitHub URL.
    try {
      const command = process.platform === "win32" ? "curl.exe" : "curl";
      const { stdout } = await promisify(execFile)(command, [
        "--disable", "--proto", "=https", "--fail", "--silent", "--show-error", "--max-time", "15", raw,
      ], { encoding: "buffer", maxBuffer: 1024 * 1024, timeout: 16_000 });
      return stdout;
    } catch (curlError) {
      throw new Error("Could not download the pinned index. Supply a local copy with --input.", {
        cause: new AggregateError([networkError, curlError]),
      });
    }
  }
  if (!response.ok) throw new Error("Pinned index returned HTTP " + response.status);
  return Buffer.from(await response.arrayBuffer());
}

export function ebookFoundation(input?: string): CourseSource {
  return {
    attribution: {
      title: "List of Free Learning Resources In Many Languages — Persian/Farsi courses",
      creator: "EbookFoundation/free-programming-books contributors",
      contributors_url: github + "/commits/" + revision + "/" + path,
      source_url: github + "/blob/" + revision + "/" + path,
      revision,
      license: "CC-BY-4.0",
      license_url: "https://creativecommons.org/licenses/by/4.0/",
      license_file_url: github + "/blob/" + revision + "/LICENSE",
      modifications: "Converted Markdown listings to JSON, removed formatting and directional markers, normalized and classified fields, and omitted unresolved or duplicate references. Linked resources have separate terms.",
    },
    async read() {
      // Fetch only the licensed index. Never fetch the references listed in it.
      const snapshot = input ? await readFile(input) : await downloadIndex();
      if (createHash("sha256").update(snapshot).digest("hex") !== indexSha256) {
        throw new Error("The Markdown input does not match the verified pinned snapshot");
      }
      return parseMarkdownIndex(new TextDecoder("utf-8", { fatal: true }).decode(snapshot));
    },
  };
}
