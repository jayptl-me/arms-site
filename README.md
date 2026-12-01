# ARMS site

The public website for ARMS, a local-first, open-source gateway that gives
AI agents real tools, starting with a native Gmail connector.

The site is a static Astro build, run with Bun. It hosts the landing page
plus the privacy policy and terms of service that the Gmail connector's
Google OAuth consent screen links to.

- **Landing page.** `src/pages/index.astro` introduces ARMS, its
  approval-gated Gmail connector and its bring-your-own-OAuth model.
- **Privacy policy.** `src/pages/privacy.astro` covers which Gmail scopes
  the connector requests, where data is stored and how to revoke access.
- **Terms of service.** `src/pages/terms.astro` sets out the self-hosted
  terms, user responsibilities and the warranty disclaimer.
- **Static output.** `bun run build` writes plain HTML and CSS to `dist/`;
  any static file host or CDN can serve that directory as-is.

## Run it

Needs Bun.

```bash
bun install --frozen-lockfile
bun run dev        # local preview
bun run build      # static site in dist/
bun run grade      # every check, each with its own exit line
```

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
