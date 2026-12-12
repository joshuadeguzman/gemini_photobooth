# Security

## Reporting a problem

Please don't open a public issue for security problems. Use GitHub's **Report a vulnerability** button on this repo's Security tab, which reaches the maintainer privately.

## How the booth handles secrets

- **Gemini keys.**
  - A visitor's key stays in their browser (`localStorage`) and is sent only to this app's own `/api` routes, for one call.
  - The server never logs, stores or returns it, and error logs scrub key-shaped text.
  - The booth's own key (`GEMINI_API_KEY`) is spent only on free films, which are capped (`FREE_VIDEO_LIMIT`, and only while `FREE_FILMS=on`, so it is never spent unless you opt in, 4 s each, first come first served). Visitor keys always come first.
- **The passcode gate** (`BOOTH_PASSCODE`) puts every page and API route behind a passcode.
  - The cookie holds a PBKDF2 hash, never the passcode.
  - Wrong tries are slowed down and rate limited per instance.
  - It is a light gate for events, not account security. Use a long passcode on a public URL.
- **Films** show real people.
  - On Vercel they are kept in a private Blob store and served only through the app, behind the gate.
  - Job files expire after a day.
  - "Add to gallery" always asks first.

## Limits and abuse

- Starting videos is rate limited per address (6 per 10 minutes) and photos (10 per 10 minutes). This is per server instance; add a Vercel Firewall rule on `/api/video` for a hard, global limit.
- The production deployment has that Firewall rule ("Limit film starts"): at most 6 `POST /api/video` per IP per 10 minutes, answered with 429. The browser shows its own "wait a few minutes" message for it. Guests on one venue Wi-Fi often share an IP, so don't set it much lower than the expected film rate at the booth.
- Restrict the booth's Gemini key to the Generative Language API in Google Cloud and add a budget alert on its project. The free-film cap lives in this app, so a leaked key would not be capped.
- Keys must look like real keys (letters, digits, `.`, `_`, `-`, 30 to 200 characters) before a job can start.
- The booth key is only ever sent to `generativelanguage.googleapis.com`.
- Only the browser that made a film can add it to the gallery.
- A Content-Security-Policy is sent in production: the page runs only its own scripts, so a bad script can't easily read a guest's key from `localStorage`.
- Free films: a free slot is returned only when Gemini produced nothing (bad key, refusal, failure to start). A timeout or a failure after the video came back keeps the slot, so spend can't pass `FREE_VIDEO_LIMIT`. There is no per-device limit, so one guest can use several; the total still cannot pass the cap. Keep the passcode on if that matters.
