# Gallery

Films shown on `/gallery`. Drop MP4s here, or use "Add to gallery" on a result.

- Name files `pixel-booth-<place>-<style>[-anything].mp4`, for example
  `pixel-booth-kawasan-pixel-20261129-1144.mp4`. The place id must match a scene in `src/scenes/`.
  This is the name the booth's Save button already uses.
- Newest files show first, by modification time.
- The video files are git-ignored because they show real people. Only this README is committed.
- Change the folder with `GALLERY_DIR` in `.env.local`.
