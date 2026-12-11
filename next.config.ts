import type { NextConfig } from "next";

/**
 * Where the Azim API listens. The browser only ever talks to this app: /api and /media are
 * rewritten to the API, so the session cookie stays first-party and no CORS is needed.
 * Rewrites are resolved when the app is built or `next dev` starts.
 */
const apiUrl = (process.env.API_URL ?? "http://127.0.0.1:4000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // For the Docker image: .next/standalone holds the server and only the files it needs. Not set
  // otherwise, because `next start` (npm start) does not serve a standalone build.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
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
  // No page of the admin may be framed, so another site cannot trick a signed-in click.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${apiUrl}/api/:path*` },
      { source: "/media/:path*", destination: `${apiUrl}/media/:path*` },
    ];
  },
};

export default nextConfig;
