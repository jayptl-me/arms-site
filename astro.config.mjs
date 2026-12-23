import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

// Static output. React parts render to HTML at build time; a page that needs script imports a file from src/scripts.
export default defineConfig({
  site: "https://arms.whyknot.live",
  output: "static",
  // The host allows files from this site and a short list of inline hashes, so ship files.
  build: { format: "directory", inlineStylesheets: "never" },
  vite: { build: { assetsInlineLimit: 0 } },
  integrations: [react(), sitemap({ filter: (page) => !page.includes("/look/") && !page.endsWith("/parts") && !page.endsWith("/parts/") })],
  devToolbar: { enabled: false },
});
