/**
 * Scene registry. To add a place:
 *   1. Copy src/scenes/_template.ts to src/scenes/<your-id>.ts and fill it in.
 *   2. Import it below and add it to SCENES.
 * Tests in tests/unit/scenes.test.ts check that every registered scene is valid.
 */
import type { SceneDef } from "./types";
import { itpark } from "./itpark";
import { moalboal } from "./moalboal";
import { shrine } from "./shrine";
import { sinulog } from "./sinulog";
import { leah } from "./leah";
import { kawasan } from "./kawasan";

export const SCENES: SceneDef[] = [itpark, moalboal, shrine, sinulog, leah, kawasan];

export function sceneById(id: string): SceneDef | undefined {
  return SCENES.find((s) => s.id === id);
}

export type { SceneDef } from "./types";
