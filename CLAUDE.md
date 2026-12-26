# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Part of `personal-os`

This repo is a satellite of [`personal-os`](file:///Users/jmattiello/Workspace/personal-os) at `~/Workspace/personal-os`. A fresh agent session here should read `personal-os/AGENTS.md` first for shared conventions:

- **`VOICE.md`** — voice rules for any public-facing prose (marketing copy on this site falls under it).
- **`decisions/`** — cross-repo MADR-numbered ADRs.
- **`journal/`** — daily orchestration log; touch entries when shipping work in this repo.
- **`INBOX.md`** — things-to-act-on across all projects.
- **`wiki/projects-index.md`** — registry of every active repo and how it relates to this one.

Don't edit `personal-os/raw/` from a satellite — that's the central drop-zone, one-way.

## Project Overview

Official website for the Provenance iOS/tvOS multi-emulator app, built with Hugo static site generator. Hosted at https://provenance-emu.com via GitHub Pages.

## Build & Development Commands

```bash
# Local development server (requires Hugo installed)
hugo server

# Local dev server with drafts
hugo server --buildDrafts

# Production build (what CI runs)
hugo --minify

# Docker-based development (uses version from .env)
docker-compose up

# Full production-like build
hugo --gc --minify
```

Local dev server runs at http://localhost:1313/

## Deployment

Automated via GitHub Actions (`.github/workflows/gh-pages.yml`). Pushing to `main` triggers a build with Hugo extended (latest) and deploys to the `gh-pages` branch with CNAME `provenance-emu.com`. Pull requests get a build check but no deployment.

### HTML audit fixes

For issues labeled `html-check`, download the linked `htmlproofer-output` artifact and use it to locate the failing pages and URLs. Fix genuine HTML and broken-link errors in their source files. Make checker policy or invocation fixes in `scripts/check-site-html.sh`, which both the Site Audit workflow and the local audit run. Claude can commit and push this script with its existing GitHub App permissions.

Build with `hugo --minify`, then run `bash scripts/check-site-html.sh`. In GitHub Actions, use the branch assigned by Claude Code. Commit and push the fix, then open a PR against `main` that references the audit issue.

## Architecture

### Theme System

The site uses a **multi-theme chain** defined in `config.toml`. Earlier themes in the list win, so a file in `provenance-dark` overrides the same path in `small-apps-prov`:
```
theme = ["provenance-dark", "hugo-social-metadata", "hugo-redirect", "hugo-cloak-email", "small-apps-prov"]
```

- **`provenance-dark`** — Dark-default override theme (in `themes/provenance-dark/`, not a submodule). It provides `partials/head.html`, `partials/header.html`, `partials/theme-selector.html`, `static/css/{dark,light}-theme.css`, and the SCSS entry point `assets/scss/style.scss` plus `_variables.scss`/`_dark-overrides.scss` (the other SCSS partials still come from `small-apps-prov`). **Its `head.html` is the one that renders**; `themes/small-apps-prov/layouts/partials/head.html` is dead code, so edit the `provenance-dark` copy.
- **`small-apps-prov`** — The primary custom theme (in `themes/small-apps-prov/`). Every other layout, partial (including `footer.html`), and the SCSS live here.
- The other three themes are git submodules providing social metadata, URL redirects, and email obfuscation.
- `hugo-universal-theme` is also a submodule but is not in the active theme chain; it serves as a reference/base.

### Content is Data-Driven

The homepage and most static pages are **not built from Markdown content** — they are driven by YAML data files in `data/`:

- `data/homepage.yml` — Main homepage content (hero, features, systems list, download section, social proof, comparison table, carousel)
- `data/faq.yml`, `data/about.yml`, `data/contact.yml`, `data/privacy.yml`, `data/team.yml` — Page-specific data
- `data/plus.yml`, `data/press.yml` — Plus and Press page data
- `data/carousel/`, `data/features/`, `data/releases/` — Structured data for homepage sections

The homepage template that consumes this data is `themes/small-apps-prov/layouts/index.html` (~410 lines).

### Markdown Content Sections

Several sections use traditional Markdown with front matter:

- `content/blog/` — Blog posts (title, date, tags, author, image)
- `content/guides/` — How-to guide pages with `single.html` layout
- `content/compare/` — "Provenance vs" comparison pages with `single.html` layout
- `content/systems/` — System-specific landing pages (NES, SNES, GBA, PSX, etc.) with `single.html` layout

### Custom Styling

- `static/css/provenance-custom.css` — Site-wide custom CSS overrides (~510 lines), loaded as a plugin via `config.toml`
- Theme SCSS — entry point `themes/provenance-dark/assets/scss/style.scss`, which imports partials from `themes/small-apps-prov/assets/scss/`; compiled by Hugo Pipes

### Key Layouts

All in `themes/small-apps-prov/layouts/` unless noted:
- `index.html` — Homepage (complex, data-driven, most editing happens here)
- `_default/baseof.html` — Base template wrapper
- `partials/footer.html` — Shared footer and scripts
- `partials/head.html`, `partials/header.html` — **in `themes/provenance-dark/layouts/`** (they override the `small-apps-prov` copies)
- `partials/feature-webp-source.html` — WebP `<source>` for homepage feature mockups; uses `imageSrcset`/`imageSizes` from `data/homepage.yml` when present
- `partials/jsonld.html` — JSON-LD structured data partial
- Page-specific layouts: `about/`, `product/`, `faq/`, `privacy/`, `contact/`, `team/`
- `plus/list.html`, `press/list.html` — Plus and Press pages (data-driven)
- `guides/list.html`, `guides/single.html` — How-to guide index and individual pages
- `compare/list.html`, `compare/single.html` — Comparison page index and individual pages
- `systems/list.html`, `systems/single.html` — System-specific landing page index and individual pages
- `layouts/donate/list.html` — Custom donate page (in root layouts dir, overrides theme)

### Homepage background video

`assets/js/hero-motion.js` autoplays `static/video/hero-gameplay.mp4` after the page's `load` event. It stays off, and the file is not requested, with `prefers-reduced-motion`, on small screens, on `saveData`/2G/3G connections, or when the visitor paused it before (`localStorage` key `prov-hero-motion` = `off`). Safari and Firefox have no Network Information API, so there a page load over 4 s counts as slow. Keep `preload="none"` and `data-src` on the element, or the file downloads for everyone.

### Configuration

`config.toml` controls: menus, social links, plugins (Bootstrap, jQuery, Owl Carousel, Fancybox, AOS animations), Disqus comments, Google Analytics, CTA section, and widget toggles. Many homepage sections (carousel, features, testimonials, clients, recent_posts) have enable/disable flags.

### Submodules

Clone with `--recursive` or run `git submodule update --init --recursive` after cloning. Required for themes to resolve.

### `_site/` Directory

`_site/` is a separate git worktree or checkout of another branch (not the main source). Do not edit files there — changes will not affect the main site build. The actual source files are at the repo root.

### SEO files

- `/sitemap.xml` comes from `layouts/_default/sitemap.xml`, which lists every page except `sitemap: {disable: true}` pages, `type = "redirect"` stubs and the noindex `friends-and-family` section. `lastmod` is git-based (`enableGitInfo`; deploy checks out full history).
- `/llms.txt` and `/llms-full.txt` are Hugo output formats on the home page (`[outputs] home`, templates `layouts/index.llms.txt` / `layouts/index.llmsfull.txt`, page set in `layouts/partials/llms-pages.html`). New blog posts, guides and system pages appear automatically; give each a `description`. Pages built from data files have no `.Plain`: `index.llmsfull.txt` writes out the FAQ and Plus data and falls back to the description for the rest, so add a branch there when a data page gains text agents need.
- Favicons: `static/favicon.ico` (16/32/48) and `static/images/icons/icon.{48,96,192,512}x*.png`, linked from the `provenance-dark` head with `static/site.webmanifest`. Google Search needs a multiple of 48 px.
- `scripts/check-site-html.sh` swaps `https://provenance-emu.com/` links back to local paths, so a link to a page that is not built fails. `/skins/` and `/emulator-content-server/` are other repos' Pages sites and are skipped.

### `static/apps.json`

Auto-updated weekly by `.github/workflows/update-altstore-source.yml`, which pulls from GitHub Releases. Do not manually edit this file; it will be overwritten.

## ⚠️ Hard Rules — Do Not Change Without Understanding Why

### Layout CSS must stay render-blocking
`themes/provenance-dark/layouts/partials/head.html` loads the layout stylesheets (`params.plugins.css`, the homepage OWL CSS, the main SCSS bundle) and the Font Awesome subset with plain `<link rel="stylesheet">`. **Do not convert them to `media="print"`/`rel="preload"`, and do not reintroduce an `html{opacity:0}` reveal gate.**

Why: async CSS let the page paint unstyled and then reflow, which scored Lighthouse CLS 0.945 / LCP 7.6 s / performance 51 (#116). #104, #106 and #111 went back and forth on this. Only Google Fonts stays async (it uses `display=swap`).

### AOS CSS must be inline and synchronous
The AOS animation rules are inlined in a `<style>` block in `themes/provenance-dark/layouts/partials/head.html` (homepage only) — **never move them to an async stylesheet**.

Why: AOS sets `opacity:0` on `[data-aos]` elements via CSS. If the CSS loads after `AOS.init()` runs (which happens when CSS is async), the opacity is never reset to 1 — elements become permanently invisible. This broke the status page and homepage multiple times.

### Font Awesome is a generated subset — regenerate after adding icons
Font Awesome is self-hosted from `static/plugins/fontawesome/`, containing only the icons the site uses (about 8 KB of fonts instead of ~270 KB from cdnjs). Adding or renaming any `fa-*` icon requires re-running the generator, or the icon renders as a blank box:
```bash
python3 -m venv .venv && .venv/bin/pip install fonttools brotli   # once
.venv/bin/python scripts/build-fa-subset.py
```
Commit the regenerated CSS and webfonts. Don't hand-edit `fontawesome.min.css`.

### No inline scripts or `on*=` handlers (CSP)
`themes/provenance-dark/layouts/partials/head.html` sets a `<meta>` Content-Security-Policy whose `script-src` has no `'unsafe-inline'` (it is what the MDN Observatory grades). An inline `<script>` or an `onclick=`/`onerror=`/`onload=` attribute is silently blocked in the browser. Put JS in `assets/js/` and load it with `resources.Get … | minify | fingerprint` plus `integrity`. Image fallbacks use `data-fallback="url"` (or `"hide"`) and async stylesheets use `data-async-style`; `assets/js/head.js` handles both. A new third-party origin needs adding to that policy. JSON-LD and inline `<style>` are fine.

### All `<script>` tags must have `data-cfasync="false"`
Every `<script>` in `footer.html` has `data-cfasync="false"`. This bypasses Cloudflare Rocket Loader, which rewrites script tags and breaks our deferred execution order. Do not remove these attributes.

### Do not add `data-aos` to functional/dashboard pages
The `/status/` page layout (`themes/small-apps-prov/layouts/status/list.html`) intentionally has no `data-aos` attributes. AOS animations are for marketing pages only — adding them to functional dashboards causes invisible content if timing is off.

## GitHub Issues & PR Conventions

### Epic Issues
Issues labeled `epic` are parent tracking issues that group multiple related PRs. They must **never** be auto-closed by a PR merge.

- **NEVER** use `Closes #N`, `Fixes #N`, or `Resolves #N` when referencing an epic issue in a PR description.
- **ALWAYS** use `Part of #N` or `Related to #N` when a PR addresses work from an epic.
- Child/sub-issues (individual tasks) CAN be closed by PRs using `Closes #N`.
- If you create a PR that fully completes all tasks in an epic, manually close the epic after human review — do not rely on keyword auto-close.

### PR Description Template
```
## Summary
- Brief bullets of what changed

## Part of
- Part of #N (epic title)

## Test plan
- [ ] Hugo builds without errors
- [ ] Page renders correctly at localhost:1313
```
