import { IMAGE_MODEL, VIDEO_MODEL } from "@/config/models";
import { PROMPT_PARTS, STYLES, type StyleId } from "@/config/prompts";
import type { SceneDef } from "@/scenes/types";

export type Output = "photo" | "video";

export interface PromptInput {
  scene: Pick<SceneDef, "photoPrompt" | "videoPrompt">;
  style: StyleId;
  out: Output;
  /** Video length in seconds. Ignored for photos. */
  seconds?: number;
}

export interface BuiltPrompt {
  /** Short description of where the prompt goes, shown under "The prompt for Gemini". */
  model: string;
  text: string;
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Pure function: same input, same prompt. Used by the UI and by the API routes. */
export function buildPrompt(r: PromptInput): BuiltPrompt {
  const style = STYLES[r.style];
  if (!style) throw new Error(`Unknown style: ${r.style}`);

  if (r.out === "photo") {
    return {
      model: `Image model: ${IMAGE_MODEL.label} (${IMAGE_MODEL.id}) · input: your face + this prompt`,
      text: clean(
        [PROMPT_PARTS.photoOpening, r.scene.photoPrompt, PROMPT_PARTS.photoRules, style.line].join(" "),
      ),
    };
  }

  const seconds = r.seconds ?? VIDEO_MODEL.defaultSeconds;
  return {
    model: `Video model: ${VIDEO_MODEL.label} (${VIDEO_MODEL.id}) · input: your face as the reference image + this prompt · ${seconds} seconds`,
    text: clean(
      [PROMPT_PARTS.videoOpening(seconds), r.scene.videoPrompt, PROMPT_PARTS.videoRules, style.line].join(" "),
    ),
  };
}
