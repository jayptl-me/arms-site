import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const file = join(dirname(fileURLToPath(import.meta.url)), "..", "dist/index.html");
const html = readFileSync(file, "utf8");

function text(pattern: RegExp, label: string): string {
  const match = pattern.exec(html);
  if (!match) {
    console.error("missing " + label);
    process.exit(1);
  }
  return match[1].replace(/\s+/g, " ").trim();
}

const headline = text(/<h1 class="sharpen">([^<]+)<\/h1>/, "headline");
const sentence = text(/<p class="v2-lead[^"]*">([^<]+)<\/p>/, "sentence");
const action = text(
  /<a class="ss-button[^"]*ss-button--primary[^"]*" href="https:\/\/github\.com\/jayptl-me\/arms-site\/issues\/new\?title=Early%20access%20request"[^>]*>\s*<span class="ss-button__label">([^<]*)<\/span>/,
  "action",
);
if (!html.includes("https://github.com/jayptl-me/arms-site/issues")) {
  // early-access href carries the same base; presence check below covers it
  console.error("site issue link missing");
  process.exit(1);
}

if (!html.includes("ss-button--primary")) {
  console.error("primary control is not the UIFoundry button");
  process.exit(1);
}
for (const phrase of ["Claude Code", "Connection map.", "GitHub", "Gmail", "Encrypted vault."]) {
  if (!html.includes(phrase)) {
    console.error("product claim missing: " + phrase);
    process.exit(1);
  }
}
if (!html.includes('href="/privacy/"') || !html.includes('href="/terms/"')) {
  console.error("legal links missing");
  process.exit(1);
}

if (!html.includes('rel="canonical" href="https://arms.whyknot.live/"')) {
  console.error("canonical link missing on home");
  process.exit(1);
}

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const robots = readFileSync(join(dist, "robots.txt"), "utf8");
if (!robots.includes("User-agent: *") || !robots.includes("Disallow: /look/")) {
  console.error("robots.txt missing or preview routes crawlable");
  process.exit(1);
}
// A crawler can only obey the noindex on /parts/ if robots.txt lets it fetch the page.
if (robots.includes("Disallow: /parts") || !readFileSync(join(dist, "parts/index.html"), "utf8").includes('content="noindex, nofollow"')) {
  console.error("/parts/ must be crawlable and noindex");
  process.exit(1);
}

const sitemap = readFileSync(join(dist, "sitemap-0.xml"), "utf8");
if (!sitemap.includes("<loc>https://arms.whyknot.live/</loc>") || sitemap.includes("/look/") || sitemap.includes("/parts")) {
  console.error("sitemap missing home or leaks preview routes");
  process.exit(1);
}

const securityTxt = readFileSync(join(dist, ".well-known/security.txt"), "utf8");
if (!securityTxt.includes("Contact:") || !securityTxt.includes("Expires:")) {
  console.error("security.txt missing or lacks Contact/Expires");
  process.exit(1);
}

const homeHtml = readFileSync(join(dist, "index.html"), "utf8");
const ld = homeHtml.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/);
if (!ld || !JSON.parse(ld[1]) || JSON.parse(ld[1])["@type"] !== "SoftwareApplication" || "aggregateRating" in JSON.parse(ld[1])) {
  console.error("home ld+json missing, unparseable, wrong type, or carries a rating");
  process.exit(1);
}

const blocks = [...homeHtml.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
if (!blocks.some((b) => b["@type"] === "WebSite" && b.name === "ARMS" && b.url === "https://arms.whyknot.live/")) {
  console.error("home WebSite block missing: search engines get no site name");
  process.exit(1);
}

// The gateway refuses some calls without an audit entry, so the log page must not promise every call.
if (/every call|every verdict|each decision/i.test(readFileSync(join(dist, "log/index.html"), "utf8"))) {
  console.error("/log/ claims every call is logged");
  process.exit(1);
}
// Its rows are made up, so they must say so before the first one.
const logHtml = readFileSync(join(dist, "log/index.html"), "utf8");
if (!(logHtml.indexOf("Example data") > 0 && logHtml.indexOf("Example data") < logHtml.indexOf('class="latest"'))) {
  console.error("/log/ shows example rows without the label");
  process.exit(1);
}

const shareCard = readFileSync(join(dist, "share-card.jpg"));
if (shareCard[0] !== 0xff || shareCard[1] !== 0xd8) {
  console.error("share-card.jpg is not a JPEG");
  process.exit(1);
}
for (const page of ["", "log", "privacy", "terms"]) {
  const pageHtml = readFileSync(join(dist, page, "index.html"), "utf8");
  if (!pageHtml.includes('property="og:image" content="https://arms.whyknot.live/share-card.jpg"') || !pageHtml.includes('content="summary_large_image"')) {
    console.error("/" + page + " has no share picture");
    process.exit(1);
  }
  if (/href="\/(log|privacy|terms)"/.test(pageHtml)) {
    console.error("/" + page + " links to an address without its trailing slash");
    process.exit(1);
  }
}

for (const [page, heading] of [
  ["privacy", "ARMS — Privacy Policy"],
  ["terms", "ARMS — Terms of Service"],
] as const) {
  const legal = readFileSync(join(dist, page, "index.html"), "utf8");
  if (!legal.includes("<h1>" + heading + "</h1>") || !legal.includes('id="content"')) {
    console.error(page + " page missing its heading or the shell");
    process.exit(1);
  }
}

console.log("headline: " + headline);
console.log("sentence: " + sentence);
console.log("action: " + action);
