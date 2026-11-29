import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The gallery reads gallery/*.mp4 at request time. Bundle those files with the
  // routes that need them, so the films are there on Vercel too.
  outputFileTracingIncludes: {
    "/gallery": ["./gallery/*.mp4"],
    "/api/gallery": ["./gallery/*.mp4"],
    "/api/gallery/[name]": ["./gallery/*.mp4"],
  },
};

export default nextConfig;
