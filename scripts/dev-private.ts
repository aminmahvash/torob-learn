import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import { isPrivateCatalogMode } from "../lib/courses/mode.ts";

const { values } = parseArgs({ options: {
  catalog: { type: "string", default: "production" }, live: { type: "boolean" },
  https: { type: "boolean" }, port: { type: "string", default: "3000" },
} });
if ((values.catalog !== "production" && !isPrivateCatalogMode(values.catalog)) || !/^[0-9]{1,5}$/u.test(values.port)) {
  throw new Error("Use --catalog production|reference|demo|acquisition and a valid --port");
}
const next = new URL("../node_modules/next/dist/bin/next", import.meta.url);
const args = ["dev", "--webpack", "--hostname", "127.0.0.1", "--port", values.port];
if (values.https) args.push("--experimental-https");
const server = spawn(process.execPath, [fileURLToPath(next), ...args], {
  stdio: "inherit",
  cwd: fileURLToPath(new URL("../", import.meta.url)),
  env: { ...process.env, TOROB_PRIVATE_DEV: "true", TOROB_CATALOG: values.catalog, TOROB_PRIVATE_LIVE: String(values.live === true) },
});
server.on("error", () => { process.exitCode = 1; });
server.on("exit", (code) => { process.exitCode = code ?? 1; });
