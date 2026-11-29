# Security

## Reporting a problem

Please don't open a public issue for security problems. Use GitHub's **Report a vulnerability** button on this repo's Security tab, which reaches the maintainer privately.

## How the booth handles secrets

- **Gemini keys.**
  - A visitor's key stays in their browser (`localStorage`) and is sent only to this app's own `/api` routes, for one call.
  - The server never logs, stores or returns it, and error logs scrub key-shaped text.
  - The booth's own key (`GEMINI_API_KEY`) is spent only on free films, which are capped (`FREE_VIDEO_LIMIT`, default 30, one per device, 4 s each). Visitor keys always come first.
- **The passcode gate** (`BOOTH_PASSCODE`) puts every page and API route behind a passcode.
  - The cookie holds a PBKDF2 hash, never the passcode.
  - Wrong tries are slowed down and rate limited per instance.
  - It is a light gate for events, not account security. Use a long passcode on a public URL.
- **Films** show real people.
  - On Vercel they are kept in a private Blob store and served only through the app, behind the gate.
  - Job files expire after a day.
  - "Add to gallery" always asks first.
