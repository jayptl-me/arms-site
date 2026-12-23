// Browser gate: every page under the host's real Content-Security-Policy, at phone and desktop width.
// Three runs per width: scripts on, scripts off, and the page's own script files refused.
// Fails if the console reports anything, a .reveal block stays hidden, or a filter does not work.
//   bun scripts/live-browser.ts [--dist <folder>]         the build, with scripts/live-policy.txt as the header
//   bun scripts/live-browser.ts --url https://<site>      the live site, with the header it really sends
//   add --shots <folder> for full-page pictures
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";

const value = (name: string) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : "");
const dist = resolve(value("--dist") || "dist");
const url = value("--url").replace(/\/+$/, "");
const shots = value("--shots");
if (!existsSync(join(dist, "index.html"))) {
  console.error(`LIVE NOT RUN: no build at ${dist} to list the pages from`);
  process.exit(97);
}
if (shots) mkdirSync(shots, { recursive: true });

const policy = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "live-policy.txt"), "utf8").trim();
// Dropped for the local run only: it would turn this plain-http test server's files into https requests.
const localPolicy = policy.replace(/;\s*upgrade-insecure-requests/, "");
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".txt": "text/plain",
};
const server = url ? undefined : Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch(request) {
    let file = join(dist, decodeURIComponent(new URL(request.url).pathname));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    const found = existsSync(file);
    return new Response(readFileSync(found ? file : join(dist, "404.html")), {
      status: found ? 200 : 404,
      headers: { "content-type": found ? types[extname(file)] ?? "application/octet-stream" : types[".html"], "content-security-policy": localPolicy },
    });
  },
});
const base = url || `http://127.0.0.1:${server!.port}`;
const pages = readdirSync(dist, { recursive: true }).map(String)
  .filter((f) => f.endsWith("index.html"))
  .map((f) => "/" + f.replace(/index\.html$/, ""))
  .sort();
pages.push("/no-such-page/");

let fails = 0;
let runs = 0;
const fail = (message: string) => {
  fails++;
  console.error("LIVE FAIL " + message);
};
const hiddenBlocks = (page: Page) =>
  page.locator(".reveal").evaluateAll((blocks) => blocks.filter((b) => getComputedStyle(b).opacity !== "1").length);

async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 300) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, 0));
}

const browser = await chromium.launch();
try {
  for (const path of pages) {
    for (const [width, height] of [[390, 844], [1440, 900]] as const) {
      for (const mode of ["scripts-on", "scripts-off", "scripts-refused"] as const) {
        const label = `${path} ${width}px ${mode}`;
        const context = await browser.newContext({ viewport: { width, height }, javaScriptEnabled: mode !== "scripts-off" });
        const page = await context.newPage();
        const messages: string[] = [];
        page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") messages.push(m.text()); });
        page.on("pageerror", (e) => messages.push(e.message));
        let refused = 0;
        if (mode === "scripts-refused") await page.route("**/*.js", (route) => { refused++; return route.abort(); });
        runs++;
        // A slow answer gets one more try. A second one is a failure of this run, not the end of the whole check.
        const open = () => page.goto(base + path, { waitUntil: "load", timeout: 20_000 }).catch((error: Error) => error);
        let response = await open();
        if (response instanceof Error) {
          console.log(`LIVE RETRY ${label}: ${response.message.split("\n")[0]}`);
          messages.length = 0;
          response = await open();
        }
        if (response instanceof Error) {
          fail(`${label}: did not load twice: ${response.message.split("\n")[0]}`);
          await context.close();
          continue;
        }
        if (mode === "scripts-refused" && refused === 0) fail(`${label}: no script file was refused, so this proves nothing`);
        if (!response?.headers()["content-security-policy"]?.includes("script-src")) fail(`${label}: no policy header, so this proves nothing`);
        const expected = path === "/no-such-page/" ? 404 : 200;
        if (response?.status() !== expected) fail(`${label}: status ${response?.status()}`);

        if (mode === "scripts-on") await scrollThrough(page);
        else await page.waitForTimeout(1100);
        const hidden = await hiddenBlocks(page);
        if (hidden) fail(`${label}: ${hidden} .reveal block(s) hidden`);
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (sideways > 0) fail(`${label}: page is ${sideways}px wider than the screen`);
        if (path === "/" && (await page.locator(".reveal").count()) < 10) fail(`${label}: found too few .reveal blocks to trust this check`);
        if (shots) await page.screenshot({ path: join(shots, `${path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home"}-${width}-${mode}.png`), fullPage: true });

        if (mode === "scripts-on") {
          if (path === "/") {
            await page.locator('[data-filter="DENIED_HARNESS_TOOL"]').click();
            const left = await page.locator(".v2-table-row:visible").evaluateAll((r) => r.map((x) => (x as HTMLElement).dataset.verdict));
            if (left.length === 0 || left.some((v) => v !== "DENIED_HARNESS_TOOL")) fail(`${label}: the Denied filter shows ${left.join(",") || "nothing"}`);
          }
          if (path === "/log/") {
            const all = await page.locator("#logbody tr:visible").count();
            await page.locator('.fchip[data-v="denied"]').click();
            const left = await page.locator("#logbody tr:visible").count();
            if (left === 0 || left >= all) fail(`${label}: the denied filter shows ${left} of ${all} rows`);
          }
          if (path === "/parts/") {
            await page.getByRole("button", { name: "Open dialog" }).click();
            if (!(await page.getByText("Dialog body content.").isVisible())) fail(`${label}: the dialog demo did not open`);
          }
        }
        // A refused file and a missing page log their own network errors; those are what the run sets up.
        const real = messages.filter((m) => !(/Failed to load resource/.test(m) && (mode === "scripts-refused" || expected === 404)));
        if (real.length) fail(`${label}: console: ${real.join(" | ").slice(0, 400)}`);
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  server?.stop(true);
}
console.log(`LIVE ${url || "build"} pages=${pages.length} runs=${runs} fails=${fails}`);
process.exit(fails ? 1 : 0);
