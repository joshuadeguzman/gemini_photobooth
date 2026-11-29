# Notes for AI agents working in this repo

- Task you will most likely get: **add a scene**. Follow docs/adding-a-scene.md exactly:
  one new file in src/scenes/, one import plus one array entry in src/scenes/index.ts. Touch nothing else.
- Never call real Gemini APIs in tests. Tests mock /api routes. Never commit keys or .env files.
- Before you finish: `npm test && npm run lint`. Run `npm run test:e2e` if you changed UI code.
- Model IDs, prices and limits live only in src/config/models.ts. Shared prompt text only in src/config/prompts.ts.
- Writing style for all copy and docs: plain sentences, no em dashes.
