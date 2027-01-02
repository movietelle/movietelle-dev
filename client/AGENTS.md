<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Workspace context

- Workspace-wide conventions, commands, and architecture: see `../AGENTS.md`.
- Next.js **16.4.6** with `cacheComponents` + `partialPrefetching` (`next.config.ts`).
- Keep `useSearchParams` / `useParams` behind a `<Suspense>` boundary; await async `params` / `searchParams`.
- No `<img>`; use `next/image` with `sizes` (`priority` for LCP). Fonts via `next/font` in `app/layout.tsx`.
- Server Components by default; add `"use client"` only to interactive modules.
