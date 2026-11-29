# Gallery

Films shown on `/gallery`. Drop MP4s here, or use "Add to gallery" on a result.

- Name files `pixel-booth-<place>-<style>[-anything].mp4`, for example
  `pixel-booth-kawasan-pixel-20261129-1144.mp4`. The place id must match a scene in `src/scenes/`.
  This is the name the booth's Save button already uses.
- After adding films, run `npm run gallery:blurhash`. It renames each film to `...-bh<hash>.mp4`, which gives it a blurry loading preview in the gallery.
- Newest films show first, by the time in their name.
- Films here are committed to the repo and bundled with the deployment (see `outputFileTracingIncludes` in `next.config.ts`), so the deployed `/gallery` shows them.
- They show real people: only commit films whose people agreed.
- "Add to gallery" saves here on a local booth. On Vercel the file system is read-only, so add films by committing them.
- Change the folder with `GALLERY_DIR` in `.env.local`.
