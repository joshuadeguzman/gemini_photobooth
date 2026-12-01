import type { NextConfig } from "next";

/**
 * Content-Security-Policy. Guests' Gemini keys live in localStorage, so the page
 * must only run its own code. Next.js injects inline bootstrap scripts, hence
 * 'unsafe-inline' for scripts; external scripts are still blocked. Fonts come
 * from Google Fonts; films can come from the Vercel Blob CDN (public stores).
 */
const BLOB = "https://*.public.blob.vercel-storage.com https://*.private.blob.vercel-storage.com";
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  `media-src 'self' data: blob: ${BLOB}`,
  `connect-src 'self' ${BLOB}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
          // Production only: the dev server's hot reload needs eval.
          ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: CSP }] : []),
        ],
      },
    ];
  },
  // The gallery reads gallery/*.mp4 at request time. Bundle those files with the
  // routes that need them, so the films are there on Vercel too.
  // Functions never need these; keep them out of the bundles.
  outputFileTracingExcludes: {
    "*": ["./docs/**", "./reference/**", "./tests/**", "./samples/**", "./test-results/**", "./playwright-report/**"],
  },
  // ffmpeg runs as a separate program to shrink finished videos (src/lib/server/compress.ts).
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: {
    "/api/video": ["./node_modules/ffmpeg-static/ffmpeg"],
    "/api/video/status": ["./node_modules/ffmpeg-static/ffmpeg"],
    "/gallery": ["./gallery/*.mp4"],
    "/api/gallery": ["./gallery/*.mp4"],
    "/api/gallery/[name]": ["./gallery/*.mp4"],
  },
};

export default nextConfig;
