# Notes for AI agents working in this repo

- Task you will most likely get: **add a scene**. Follow docs/adding-a-scene.md exactly:
  one new file in src/scenes/, one import plus one array entry in src/scenes/index.ts. Touch nothing else.
- Never call real Gemini APIs in tests. Tests mock /api routes. Never commit keys or .env files.
- Before you finish: `npm test && npm run lint`. Run `npm run test:e2e` if you changed UI code.
- Model IDs, prices and limits live only in src/config/models.ts. Shared prompt text only in src/config/prompts.ts.
- Writing style for all copy and docs: plain sentences, no em dashes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
