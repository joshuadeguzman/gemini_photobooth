import type { NextConfig } from "next";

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
