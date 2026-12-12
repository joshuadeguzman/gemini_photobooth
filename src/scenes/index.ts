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
import { vinta } from "./vinta";
import { hermosa } from "./hermosa";
import { fortpilar } from "./fortpilar";
import { santacruz } from "./santacruz";
import { paseo } from "./paseo";
import { pasonanca } from "./pasonanca";
import { armenianstreet } from "./armenianstreet";
import { chewjetty } from "./chewjetty";
import { penanghill } from "./penanghill";
import { keklok } from "./keklok";
import { gurney } from "./gurney";
import { trishaw } from "./trishaw";

export const SCENES: SceneDef[] = [
  // DevFest Zamboanga
  vinta, hermosa, fortpilar, santacruz, paseo, pasonanca,
  // DevFest Cebu
  itpark, moalboal, shrine, sinulog, leah, kawasan,
  // George Town, Penang
  armenianstreet, chewjetty, penanghill, keklok, gurney, trishaw,
];

export function sceneById(id: string): SceneDef | undefined {
  return SCENES.find((s) => s.id === id);
}

export type { SceneDef } from "./types";
