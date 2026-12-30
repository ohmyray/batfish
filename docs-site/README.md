# Batfish documentation site

This directory contains the documentation site for Batfish, built by Batfish
itself. It renders the repository's Markdown docs alongside custom React pages,
a shared docs layout, English/Chinese locales (`/` and `/zh/`), localized
full-text search, and a light/dark theme.

## Commands

Run these scripts from the repository root:

- `npm run docs:build` — build the packages and site. The docs API plugin
  generates API reference pages from source JSDoc and prepares docs pages
  before the static site is written to `docs-site/dist`.
- `npm run docs:dev` — build the packages and start the Batfish development
  server; the docs API plugin generates/prepares pages and watches its docs
  config and listed source files for changes.
- `npm run docs:serve` — serve the existing `docs-site/dist` output.

## How it works

- `batfish.config.mts` is a Batfish configuration module written in TypeScript.
  The CLI accepts default-exported configuration modules. It loads
  `@israyyo/batfish-plugin-docs-api` through `plugins` to generate API reference
  pages; a second `docs-site-prepare` plugin injects `batfishDocsApi`, runs
  `prepareDocsSite` once at startup, and subscribes to
  `batfish/docs-api/generated` to prepare pages after each regeneration pass.
- `scripts/prepare-docs-site.ts` copies `README.md`, `docs/**`, and package
  READMEs into ignored `.md` pages under `docs-site/src/pages`, adding front
  matter and assets. Edit the source docs, not the generated pages.
- `src/components/` contains the docs layout, home page, 404 page, and Markdown
  wrapper. `src/pages/index.tsx` and `404.tsx` are the hand-authored TSX pages.
- `src/rehype-docs-links.ts` rewrites relative Markdown links and images into
  docs routes, points examples at GitHub, and removes redundant in-page tables
  of contents.
- `src/i18n.ts` owns locale detection, localized paths, and canonical URLs.
  `src/site-meta.ts` defines the origin and `/batfish` base path; every internal
  link and asset URL is generated through those helpers.
- `scripts/prepare-docs-site.ts` only writes files whose content changed, so
  repeated runs keep mtimes stable and Rspack's persistent cache reusable.
- `batfish.config.mts` versions the persistent cache with a fingerprint of the
  Markdown wrapper/rehype pipeline, so plugin edits invalidate the cache while
  ordinary page edits stay incremental. It also supplies the bilingual sitemap
  `alternates` resolver and emits `robots.txt` from the pages directory.

Generated pages, copied images, search indexes, `dist`, and `.batfish_tmp` are
gitignored.
