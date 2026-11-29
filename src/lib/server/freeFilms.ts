import "server-only";
import { del, get, list, put } from "@vercel/blob";
import { FREE_FILMS } from "@/config/models";
import { boothKey } from "./gemini";
import { blobAccess, usingBlob } from "./storage";

/**
 * Free films on the booth's key, capped at FREE_FILMS.videos.
 *
 * Each free film claims a numbered slot, `free/slot-<n>.json`. Blob refuses to
 * overwrite an existing slot (allowOverwrite: false), so a slot can only be
 * claimed once, even when two guests press Roll it at the same moment. That
 * keeps the count exact, so spend can't go past the cap. A device marker,
 * `free/device-<clientId>.json`, allows one free film per device. If Gemini
 * refuses or fails, the slot and the marker are released.
 *
 * Locally (no Blob store) the same rules run in memory.
 */

const g = globalThis as unknown as { __pbcFree?: { slots: Set<number>; devices: Set<string> } };
const mem = (g.__pbcFree ??= { slots: new Set(), devices: new Set() });

const slotPath = (n: number) => `free/slot-${String(n).padStart(3, "0")}.json`;
const devicePath = (id: string) => `free/device-${id}.json`;

export function freeFilmsOn(): boolean {
  return Boolean(boothKey()) && FREE_FILMS.videos > 0;
}

async function usedSlots(): Promise<number> {
  if (!usingBlob()) return mem.slots.size;
  let n = 0;
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "free/slot-", cursor, limit: 1000 });
    n += page.blobs.length;
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return n;
}

async function deviceUsed(clientId: string): Promise<boolean> {
  if (!usingBlob()) return mem.devices.has(clientId);
  const r = await get(devicePath(clientId), { access: blobAccess(), useCache: false }).catch(() => null);
  return Boolean(r && r.statusCode === 200);
}

/** Cached so page loads don't spend a Blob list call each time. */
let cache: { at: number; used: number } | null = null;
const CACHE_MS = 20_000;

export interface FreeStatus {
  on: boolean;
  limit: number;
  left: number;
  seconds: number;
  /** This device already made its free film. */
  usedHere: boolean;
}

export async function freeStatus(clientId: string | null): Promise<FreeStatus> {
  const base = { limit: FREE_FILMS.videos, seconds: FREE_FILMS.seconds };
  if (!freeFilmsOn()) return { ...base, on: false, left: 0, usedHere: false };
  if (!cache || Date.now() - cache.at > CACHE_MS) cache = { at: Date.now(), used: await usedSlots().catch(() => FREE_FILMS.videos) };
  const usedHere = clientId ? await deviceUsed(clientId).catch(() => false) : false;
  return { ...base, on: true, left: Math.max(0, FREE_FILMS.videos - cache.used), usedHere };
}

export type Claim = { ok: true; slot: number } | { ok: false; reason: "free_gone" | "free_used" };

/** Claim one free film for this device. Exact: a slot number can only be taken once. */
export async function claimFreeFilm(clientId: string): Promise<Claim> {
  if (!freeFilmsOn()) return { ok: false, reason: "free_gone" };
  if (await deviceUsed(clientId)) return { ok: false, reason: "free_used" };

  if (!usingBlob()) {
    for (let n = 1; n <= FREE_FILMS.videos; n++) {
      if (!mem.slots.has(n)) {
        mem.slots.add(n);
        mem.devices.add(clientId);
        cache = null;
        return { ok: true, slot: n };
      }
    }
    return { ok: false, reason: "free_gone" };
  }

  const start = (await usedSlots()) + 1;
  for (let n = Math.max(1, start - 2); n <= FREE_FILMS.videos; n++) {
    try {
      await put(slotPath(n), JSON.stringify({ clientId, at: Date.now() }), {
        access: blobAccess(),
        addRandomSuffix: false,
        allowOverwrite: false, // the lock: fails if someone already took slot n
        contentType: "application/json",
      });
    } catch {
      continue; // taken, try the next number
    }
    await put(devicePath(clientId), JSON.stringify({ slot: n }), {
      access: blobAccess(),
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    }).catch(() => undefined);
    cache = null;
    return { ok: true, slot: n };
  }
  cache = null;
  return { ok: false, reason: "free_gone" };
}

/** Give a slot back when Gemini refused or failed, so nobody loses a free film to an error. */
export async function releaseFreeFilm(clientId: string, slot: number): Promise<void> {
  cache = null;
  if (!usingBlob()) {
    mem.slots.delete(slot);
    mem.devices.delete(clientId);
    return;
  }
  await del([slotPath(slot), devicePath(clientId)]).catch(() => undefined);
}
