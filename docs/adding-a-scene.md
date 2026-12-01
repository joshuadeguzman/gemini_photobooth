# Adding a scene

A scene is one place at an event plus one move. Adding a scene means adding one file and registering it. To add a whole event, first add it to `src/config/events.ts`, then give each of its scenes `event: "<id>"`.

## Steps

1. **Copy the template.**
   ```bash
   cp src/scenes/_template.ts src/scenes/oslob.ts
   ```
2. **Fill it in.** Rename the export (for example `export const oslob: SceneDef = {...}`), then set:
   | Field | What to write |
   |---|---|
   | `id` | Lowercase, unique, letters, digits and dashes. Used in file names and API calls. |
   | `event` | The event it belongs to, an id from `src/config/events.ts`. Its films go to that event's gallery tab. |
   | `name` | Place name on the card, for example "Oslob". |
   | `move` | The hero's action, under the name, for example "Swim beside a whale shark". |
   | `shirt` | Hero shirt colour as `#rrggbb`. Pick one that stands out from the scene. |
   | `still` | Time in seconds of the best frame. It is used for the free still photo. |
   | `preview.layers` | 3 or 4 layers ordered far to near: `sky` (depth 0, fills the whole 90x120), `far` (about 0.3), `mid` (about 0.6), `ground` (1). Add an optional `front` layer (depth above 1) for things in front of the hero, such as confetti. |
   | `preview.floorRow` | The row (0 to 120) where the ground meets the horizon. Below this row, the ground tilts back as a floor in the 3D preview. |
   | `preview.heroDepth` | Depth of the hero's plane, usually 0.7 to 0.9. |
   | `preview.heroAt(t)` | Top-left of the hero's head at time `t`. The follow camera tracks it. |
   | `preview.drawHero(g, t, face, shirt)` | Draw the action with `hero(g, x, y, pose, t, shirt, face)` from `src/lib/hero.ts`. The poses are `run`, `swim`, `dance`, `jump` and `camera`. |
   | `preview.overlay` | Optional. A screen-space effect such as film grain. |
   | `photoPrompt` | The place, the action, **the camera position and the lens**. |
   | `videoPrompt` | The action beat by beat, **one clear camera move**, and the sound. |
3. **Register it** in `src/scenes/index.ts`:
   ```ts
   import { oslob } from "./oslob";
   export const SCENES: SceneDef[] = [itpark, moalboal, shrine, sinulog, leah, kawasan, oslob];
   ```
4. **Check it.**
   ```bash
   npm test          # scene registry rules
   npm run lint      # types
   npm run dev       # look at the card on "Pick a place"
   ```

## Prompt rules

`buildPrompt()` in `src/lib/prompt.ts` adds the shared parts for you, so **do not repeat them** in the scene. A test fails if you do. The shared parts are:

- the opening: "Start from the face of the person in the attached photo..."
- the face rules: recognizable, the same in every frame, one main character
- "no added text", the aspect ratio (3:4 or 9:16) and the length
- the style line (Pixel, Real or Comic)

Good scene prompts are concrete about the camera:

- Photo: "Low wide-angle shot from street level...", "Underwater wide shot from slightly below...", "Shot from right at the water's surface..."
- Video: "Tracking shot running alongside them...", "Crane shot that rises as they jump...", "Handheld camera moving backward in front of them..."

Other rules:

- Write "they" and "them" for the person.
- Keep each prompt to one or two sentences of action and one camera move. Short clips cannot fit a whole story.
- Name the real place and city, for example "Oslob, Cebu".
- Do not ask for brand logos, celebrities or text on screen.

## Pixel layer tips

- The world is 90x120 pixels. Use `rect`, `bands`, `R(seed)` (a seeded random, so frames are stable) and `text` from `src/lib/pixel.ts`.
- Animate with `t`, which is in seconds.
- Make the `sky` layer cover all 90x120 pixels. Then camera pans never show an edge.
- Small things on near layers move more. That is what makes the parallax read.
- Keep each layer cheap. Every layer is redrawn about 15 times a second on all six cards.
