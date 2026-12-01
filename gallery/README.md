# Gallery

Films shown on `/gallery`. Drop MP4s here, or use "Add to gallery" on a result.

- Name files `gemini-photobooth-<place>-<style>-<tag>-<YYYYMMDD-HHMMSS>.mp4`, for example
  `gemini-photobooth-kawasan-pixel-zamboanga-20261202-101500.mp4`. The place id must match a scene in `src/scenes/`.
  The tag is the event id from `src/config/events.ts`; the gallery shows one tab per event. Without a tag, a film goes to its place's event.
- After adding films, run `npm run gallery:blurhash`. It renames each film to `...-bh<hash>.mp4`, which gives it a blurry loading preview in the gallery.
- Newest films show first, by the time in their name.
- Films here are committed to the repo and bundled with the deployment (see `outputFileTracingIncludes` in `next.config.ts`), so the deployed `/gallery` shows them.
- They show real people: only commit films whose people agreed.
- "Add to gallery" saves here on a local booth. On Vercel the file system is read-only, so add films by committing them.
- Change the folder with `GALLERY_DIR` in `.env.local`.
