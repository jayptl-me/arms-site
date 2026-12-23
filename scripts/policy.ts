// Policy gate, no browser: the build may ship only what the host's Content-Security-Policy allows.
// scripts/live-policy.txt is the exact header arms.whyknot.live sends. When the host's policy changes,
// save the new header there. Fails on an inline script or style whose hash is not listed, an event
// handler or style attribute, or a file loaded from another site.
//   bun scripts/policy.ts [--dist <folder>]
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const arg = process.argv.indexOf("--dist");
const dist = resolve(arg > 0 ? process.argv[arg + 1] : "dist");
if (!existsSync(join(dist, "index.html"))) {
  console.error(`POLICY NOT RUN: no build at ${dist}`);
  process.exit(97);
}

const policy = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "live-policy.txt"), "utf8");
const listed = (directive: string) => {
  const rule = policy.split(";").map((part) => part.trim()).find((part) => part.startsWith(directive + " ")) ?? "";
  return new Set([...rule.matchAll(/'(sha256-[^']+)'/g)].map((m) => m[1]));
};
const allowed = { script: listed("script-src"), style: listed("style-src") };
if (allowed.script.size === 0) {
  console.error("POLICY NOT RUN: live-policy.txt lists no script hashes");
  process.exit(97);
}

let fails = 0;
const fail = (file: string, message: string) => {
  fails++;
  console.error(`POLICY FAIL ${file}: ${message}`);
};
const files = readdirSync(dist, { recursive: true }).map(String).filter((f) => f.endsWith(".html"));
for (const file of files) {
  const html = readFileSync(join(dist, file), "utf8");
  for (const [, kind, attributes, body] of html.matchAll(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const src = /\bsrc=["']([^"']+)["']/i.exec(attributes)?.[1];
    if (src) {
      if (/^(https?:)?\/\//i.test(src)) fail(file, `script from another site: ${src}`);
      continue;
    }
    if (/type=["']application\/(ld\+)?json["']/i.test(attributes)) continue; // data, never run
    const hash = "sha256-" + createHash("sha256").update(body).digest("base64");
    if (!allowed[kind.toLowerCase() as "script" | "style"].has(hash)) {
      fail(file, `inline ${kind} of ${body.length} characters is not in the policy: ${body.trim().slice(0, 60).replace(/\s+/g, " ")}`);
    }
  }
  const markup = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "");
  for (const [tag] of markup.matchAll(/<[a-z][^>]*\s(?:on[a-z]+|style)=["'][^>]*>/gi)) fail(file, `blocked attribute in ${tag.slice(0, 80)}`);
}
console.log(`POLICY pages=${files.length} fails=${fails}`);
process.exit(fails ? 1 : 0);
