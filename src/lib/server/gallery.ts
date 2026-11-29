import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { STYLES, type StyleId } from "@/config/prompts";
import { sceneById } from "@/scenes";

/**
 * The gallery is a plain folder of MP4s (default ./gallery, or GALLERY_DIR).
 * No database: the file name carries the place and style, and the file's
 * modification time is the date. See gallery/README.md.
 */
export const GALLERY_DIR = path.resolve(process.env.GALLERY_DIR || path.join(process.cwd(), "gallery"));

/** Largest film accepted by "Add to gallery". Omni 720p clips are ~1 MB per second. */
export const GALLERY_MAX_BYTES = 40 * 1024 * 1024;

export interface GalleryItem {
  file: string;
  url: string;
  sceneId: string;
  place: string;
  move: string;
  style: string;
  addedAt: number;
}

const NAME = /^pixel-booth-([a-z0-9-]+?)-(pixel|real|comic)(?:-[a-z0-9-]+)?\.mp4$/;

/** Only names we generate or accept: no paths, no dots tricks. */
export function isSafeName(name: string): boolean {
  return /^[a-z0-9-]+\.mp4$/.test(name) && name.length <= 120;
}

export function parseName(file: string): { sceneId: string; style: StyleId } | null {
  const m = NAME.exec(file);
  if (!m) return null;
  return { sceneId: m[1]!, style: m[2] as StyleId };
}

export async function listGallery(): Promise<GalleryItem[]> {
  let names: string[];
  try {
    names = await fs.readdir(GALLERY_DIR);
  } catch {
    return [];
  }
  const items: GalleryItem[] = [];
  for (const file of names) {
    if (!isSafeName(file)) continue;
    const meta = parseName(file);
    const scene = meta ? sceneById(meta.sceneId) : undefined;
    const st = await fs.stat(path.join(GALLERY_DIR, file)).catch(() => null);
    if (!st?.isFile()) continue;
    items.push({
      file,
      url: `/api/gallery/${file}`,
      sceneId: scene?.id ?? "cebu",
      place: scene?.name ?? "Cebu",
      move: scene?.move ?? "",
      style: meta ? STYLES[meta.style].name : "",
      addedAt: st.mtimeMs,
    });
  }
  return items.sort((a, b) => b.addedAt - a.addedAt);
}

export function newFileName(sceneId: string, style: StyleId, now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  return `pixel-booth-${sceneId}-${style}-${stamp}.mp4`;
}
