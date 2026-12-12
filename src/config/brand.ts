/**
 * Name and wording. Change these to make the booth your own.
 *
 * Events can put their own line on every film card without touching code:
 *   NEXT_PUBLIC_FILM_HEADLINE="Made in DevFest Cebu."
 */
export const BRAND = {
  /** Page titles and docs. */
  name: "Gemini Omni Photobooth",
  /** The pixel logo, top left: first part in ink, second in pink. */
  logo: ["GEMINI OMNI", "PHOTOBOOTH"] as const,
  /** Small caps line above the film-card headline. */
  cardEyebrow: "Your film",
  /** Big serif headline on every film card, print and gallery card. */
  filmHeadline: process.env.NEXT_PUBLIC_FILM_HEADLINE || "Made with Gemini Omni.",
  /** Small caps line above the gallery headline. */
  galleryEyebrow: "The films",
  /** Hashtags guests are asked to post their own film with. Override with NEXT_PUBLIC_SHARE_TAGS. */
  shareTags: process.env.NEXT_PUBLIC_SHARE_TAGS || "#geminiphotobooth #devfest2026",
} as const;
