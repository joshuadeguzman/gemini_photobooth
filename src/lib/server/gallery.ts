import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { STYLES, type StyleId } from "@/config/prompts";
import { sceneById } from "@/scenes";
import { listBlobFilms } from "./storage";
import { splitBlurhash, withBlurhash } from "@/lib/filmName";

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
  /** Blurry preview shown while the film loads, if the name carries one. */
  blurhash: string | null;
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
  return /^[A-Za-z0-9_-]+\.mp4$/.test(name) && !name.startsWith("-") && name.length <= 180;
}

export function parseName(file: string): { sceneId: string; style: StyleId } | null {
  const m = NAME.exec(file);
  if (!m) return null;
  return { sceneId: m[1]!, style: m[2] as StyleId };
}

/**
 * When a film was made, for sorting. The name's own stamp (pixel-booth-...-YYYYMMDD-HHMM[SS].mp4)
 * wins, because file times change when the repo is checked out on a deployment.
 */
export function stampOf(file: string): number | null {
  const m = /-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})?\.mp4$/.exec(file);
  if (!m) return null;
  const [, y, mo, d, h, mi, se] = m;
  const t = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(se ?? 0)).getTime();
  return Number.isFinite(t) ? t : null;
}

function toItem(file: string, url: string, fileTime: number): GalleryItem {
  const { name: plain, blurhash } = splitBlurhash(file);
  const addedAt = stampOf(plain) ?? fileTime;
  const meta = parseName(plain);
  const scene = meta ? sceneById(meta.sceneId) : undefined;
  return {
    file,
    blurhash,
    url,
    sceneId: scene?.id ?? "cebu",
    place: scene?.name ?? "Cebu",
    move: scene?.move ?? "",
    style: meta ? STYLES[meta.style].name : "",
    addedAt,
  };
}

/** Films committed to gallery/ plus films added on a deployment (Vercel Blob), newest first. */
export async function listGallery(): Promise<GalleryItem[]> {
  const blob = (await listBlobFilms().catch(() => []))
    .filter((f) => isSafeName(f.stored))
    .map((f) => ({ ...toItem(f.file, `/api/gallery/${f.stored}`, f.uploadedAt), file: f.stored }));
  const disk = await listDiskFilms();
  const seen = new Set(blob.map((b) => b.file));
  return [...blob, ...disk.filter((d) => !seen.has(d.file))].sort((a, b) => b.addedAt - a.addedAt);
}

async function listDiskFilms(): Promise<GalleryItem[]> {
  let names: string[];
  try {
    names = await fs.readdir(GALLERY_DIR);
  } catch {
    return [];
  }
  const items: GalleryItem[] = [];
  for (const file of names) {
    if (!isSafeName(file)) continue;
    const st = await fs.stat(path.join(GALLERY_DIR, file)).catch(() => null);
    if (!st?.isFile()) continue;
    items.push(toItem(file, `/api/gallery/${file}`, st.mtimeMs));
  }
  return items;
}

export function newFileName(sceneId: string, style: StyleId, now = new Date(), blurhash?: string | null): string {
  const p = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  return withBlurhash(`pixel-booth-${sceneId}-${style}-${stamp}.mp4`, blurhash);
}
