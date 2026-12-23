import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/* Phase 2 (15 Dec): the live homepage is Option A "Quiet ring" (Jay's pick).
   This test is the contract: every section the signal home had is still on
   the page, the map carries all five connector columns, and no preview or
   banned marker leaks into the shipped page. */
const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const html = readFileSync(join(dist, "index.html"), "utf8");

/* Styles and scripts ship as files, because the host refuses inline ones. Read exactly the files
   this page links to, so a file that is built but never loaded cannot pass. */
function linked(tag: RegExp, address: RegExp, kind: string): string {
  const files = (html.match(tag) ?? []).map((t) => address.exec(t)?.[1]).filter((a): a is string => a !== undefined && a.startsWith("/"));
  if (files.length === 0) {
    console.error(`v2 home links no ${kind} files`);
    process.exit(1);
  }
  return files.map((f) => readFileSync(join(dist, f), "utf8")).join("\n");
}
const styles = linked(/<link\b[^>]*rel="stylesheet"[^>]*>/g, /href="([^"]+)"/, "style");
const scripts = linked(/<script\b[^>]*\ssrc="[^"]+"[^>]*>/g, /src="([^"]+)"/, "script");

function need(phrase: string, label = phrase) {
  if (!html.includes(phrase)) {
    console.error("v2 home missing: " + label);
    process.exit(1);
  }
}

function ban(phrase: string, label = phrase) {
  if ([html, styles, scripts].some((part) => part.includes(phrase))) {
    console.error("v2 home carries banned marker: " + label);
    process.exit(1);
  }
}

need('data-direction="quiet-ring"');
need('class="v2-page"');
need("One gateway for your agents");
need("A local control plane for the tools they call.");
need("/console-proof/dark-overview-tabs.webp");
need("/console-proof/light-overview-tabs.webp");
need("Real ARMS console preview");
need('aria-label="policy filter"');
need('data-filter="DENIED_HARNESS_TOOL"');
need('data-filter="RATE_LIMITED_RPS"');
need("Allowed or blocked, with the verdict.");
need("Open the full policy log");
need("Connection map.");
need("Which harness may reach which tool.");
for (const col of ["Gmail", "GitHub", "Slack", "Plane", "Postgres"]) need(col);
for (const row of ["Claude Code", "Cursor", "Windsurf", "OpenCode", "Claude Desktop"]) need(row);
need("Named tools, no decoration.");
need("What it does");
need("Control plane");
need("Before a call goes out");
need("Still on your machine");
need("Encrypted vault.");
need("The gateway stays inspectable.");
need("ss-button--primary");
need('href="https://github.com/jayptl-me/arms-site/issues/new?title=Early%20access%20request"');
for (const [kind, code] of [["styles", styles], ["scripts", scripts]] as const) {
  if (!code.includes("prefers-reduced-motion")) {
    console.error(`v2 home ${kind} ignore prefers-reduced-motion`);
    process.exit(1);
  }
}

for (const marker of [
  "journey-run",
  "capsule__",
  "lucide",
  "Product Hunt style",
  "Cloudflare style",
  "Compare with B",
  "Compare with C",
  "Why this direction exists",
  "Direction A · raw-and-bold",
  'data-direction="signal-objects"',
  "/look/directions/option-",
]) {
  ban(marker);
}

const connectorCards = html.match(/class="v2-connector"/g) ?? [];
if (connectorCards.length !== 12) {
  console.error(`v2 home connector cards: got ${connectorCards.length}, want 12`);
  process.exit(1);
}

const mapCells = html.match(/class="cell (on|off)"/g) ?? [];
if (mapCells.length !== 25) {
  console.error(`v2 home map cells: got ${mapCells.length}, want 25 (5x5)`);
  process.exit(1);
}

const filterScript = /querySelectorAll\(["'`]\[data-filter\]["'`]\)/.test(scripts);
if (!filterScript) {
  console.error("v2 home filter script missing");
  process.exit(1);
}

console.log("v2 home (quiet ring): present, all sections kept");
