import type { Metadata } from "next";
import { BRAND } from "@/config/brand";
import { DEFAULT_EVENT, EVENTS } from "@/config/events";
import { Gallery } from "@/components/Gallery";
import { listGallery } from "@/lib/server/gallery";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Films · ${BRAND.name}`,
  description: `Films made in the ${BRAND.name} with Gemini Omni.`,
};

/** Reads the gallery folder on every visit, so new films show up right away. */
export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ tag?: string | string[] }> }) {
  const items = await listGallery();
  // A tab for every event, plus any other tag found in a film name.
  const tabs = [
    ...EVENTS.map((e) => ({ id: e.id as string, label: e.name as string })),
    ...[...new Set(items.map((f) => f.tag))].filter((t) => !EVENTS.some((e) => e.id === t)).map((t) => ({ id: t, label: `#${t}` })),
  ];
  // ?tag=cebu opens on that tab, so a link or QR code can point at one event.
  const asked = String((await searchParams).tag ?? "").replace(/^#/, "").toLowerCase();
  const firstTab = tabs.some((t) => t.id === asked) ? asked : DEFAULT_EVENT;
  return (
    <Gallery
      tabs={tabs}
      firstTab={firstTab}
      films={items.map(({ file, blurhash, url, place, move, style, tag, addedAt }) => ({ file, blurhash, url, place, move, style, tag, addedAt }))}
    />
  );
}
