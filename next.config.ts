import type { NextConfig } from "next";

/**
 * Where the Azim API listens. The browser only ever talks to this app: /api and /media are
 * rewritten to the API, so the session cookie stays first-party and no CORS is needed.
 * Rewrites are resolved when the app is built or `next dev` starts.
 */
const apiUrl = (process.env.API_URL ?? "http://127.0.0.1:4000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${apiUrl}/api/:path*` },
      { source: "/media/:path*", destination: `${apiUrl}/media/:path*` },
    ];
  },
};

export default nextConfig;
