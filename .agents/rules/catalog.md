---
trigger: always_on
---

# RULE: catalog — Public capability lists stay in sync

## Core Mandate — ALWAYS ON
A new or changed public tool is incomplete until every catalog below names it. Do not finish the task with the feature only in the page component.

Every workspace change also bumps `package.json` and the root `package-lock.json` version. Use SemVer from `.agents/rules/git.md`: `minor` for a new tool or capability, `patch` for docs, fixes, and this catalog sync, `major` for a breaking change.

## Required updates for a new route
Update all of these in the same change:

- `README.md`: top links, a Core Tools section, the capability table, and the local route list
- `public/llms.txt`: the opening summary, the Tools bullet, and the Resources link
- `public/sitemap.xml`: one `<url>` for the route
- `public/.well-known/ai-catalog.json`: one entry with `url`, `description`, and `privacy`
- `public/manifest.json`: the description when it enumerates tools
- `src/utils/i18n/locales/en/footer.json`: one tool card
- `src/utils/i18n/locales/en/meta.json` and `index.html`: title, description, and `featureList` when the home page describes the suite
- `metadata.json`: the application description
- `CONTRIBUTING.md`: the local route list
- Route wiring: `src/RootRouter.tsx`, `vite.config.ts`, `src/worker-edge.ts`, and the route's `*.html` entry

## Required updates for a capability on an existing route
If a route gains a user-facing ability, name that ability in the same places that already describe the route: `README.md`, `public/llms.txt`, `public/.well-known/ai-catalog.json`, the route `*.html` description and FAQ JSON-LD, and the page locale JSON. Add a sitemap row only when the URL is new.

## Check before finishing
The route strings in `footer.json`, `README.md`, `llms.txt`, and `sitemap.xml` must match. A catalog that still describes only the older tools is a bug.
