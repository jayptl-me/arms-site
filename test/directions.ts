import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/* Previews moved out of the shipped build (15 Dec ruling): the sources live in
   preview-src/look/ and must NOT be built into dist. Gate config unchanged. */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

if (existsSync(join(root, "src", "pages", "look"))) {
  console.error("preview pages still inside the route tree (src/pages/look)");
  process.exit(1);
}
if (existsSync(join(dist, "look"))) {
  console.error("preview routes shipped in dist (dist/look exists)");
  process.exit(1);
}
if (!existsSync(join(root, "src", "lib", "directions.ts"))) {
  console.error("shared direction data missing from src/lib");
  process.exit(1);
}
if (!existsSync(join(root, "preview-src", "look", "directions", "index.astro"))) {
  console.error("preview sources missing from preview-src/look/directions");
  process.exit(1);
}

/* Shipped pages must not carry the dead repo href or open-source claims. */
const shipped = [
  join(dist, "index.html"),
  join(dist, "privacy", "index.html"),
  join(dist, "terms", "index.html"),
];
for (const file of shipped) {
  const html = readFileSync(file, "utf8");
  for (const banned of [
    "github.com/Whyknot-live/ARMS",
    "open-source",
    "open source",
    "Get ARMS on GitHub",
  ]) {
    if (html.includes(banned)) {
      console.error(`${file} carries banned shipped copy: ${banned}`);
      process.exit(1);
    }
  }
}
const home = readFileSync(join(dist, "index.html"), "utf8");
if (!home.includes("Request early access")) {
  console.error("home missing the early-access button");
  process.exit(1);
}
if (!home.includes("issues/new?title=Early%20access%20request")) {
  console.error("home early-access href missing");
  process.exit(1);
}

console.log("previews out of shipped build: ok");
