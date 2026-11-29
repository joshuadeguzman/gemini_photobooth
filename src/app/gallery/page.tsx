import type { Metadata } from "next";
import { Gallery } from "@/components/Gallery";
import { listGallery } from "@/lib/server/gallery";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cebu Films · Pixel Booth Cebu",
  description: "Films made in the Pixel Booth at DevFest Cebu with Gemini Omni.",
};

/** Reads the gallery folder on every visit, so new films show up right away. */
export default async function GalleryPage() {
  const items = await listGallery();
  return <Gallery films={items.map(({ file, blurhash, url, place, move, style, addedAt }) => ({ file, blurhash, url, place, move, style, addedAt }))} />;
}
