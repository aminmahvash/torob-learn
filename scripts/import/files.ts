
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";

export const staging = new URL("../../data/staging/", import.meta.url);
export const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
export const jsonText = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

export async function readJson(location: URL) {
  const bytes = await readFile(location);
  const value: unknown = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/u, ""));
  return { value, hash: sha256(bytes) };
}

export async function writeJson(location: URL, value: unknown) {
  const folder = new URL(".", location);
  const temporary = new URL(location.pathname.split("/").at(-1) + "." + randomUUID() + ".tmp", folder);
  await mkdir(folder, { recursive: true });
  try {
    await writeFile(temporary, jsonText(value), { encoding: "utf8", flag: "wx" });
    await rename(temporary, location);
  } finally {
    await rm(temporary, { force: true });
  }
}
