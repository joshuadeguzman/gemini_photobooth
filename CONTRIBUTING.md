# Contributing

Thanks for helping make the booth better. Small, focused pull requests are easiest to review.

## Set up

```bash
npm install
npm run dev        # http://localhost:3000
```

You don't need a Gemini key to work on the booth: the free pixel preview runs without one. Never commit keys or `.env` files.

## Before you open a pull request

```bash
npm run lint       # TypeScript strict check
npm test           # unit tests
npm run test:e2e   # full flow in Chrome, with every Gemini route mocked
```

The tests never call Gemini, so they cost nothing.

## The most common change: add a place

Adding a place means one new file in `src/scenes/` and one line in `src/scenes/index.ts`. Follow [docs/adding-a-scene.md](docs/adding-a-scene.md). The scene tests check the rules for you.

## Where things live

| What | Where |
|---|---|
| Model IDs, prices, video lengths, limits | `src/config/models.ts` |
| Shared prompt text and styles | `src/config/prompts.ts` |
| How the app fits together | [docs/architecture.md](docs/architecture.md) |
| Which Gemini models and why | [docs/models.md](docs/models.md) |

## Style

- TypeScript strict. Keep components readable and comment the "why".
- Copy and docs: plain, short sentences. No em dashes.
- No brand logos in the art. Place names are fine.
- Films in `gallery/` show real people. Only add films whose people agreed.
