import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  /* config options here */
  // Self-contained server bundle for the Docker image on the VPS.
  output: "standalone",
  // Do not announce the framework in responses.
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Firebase's sign-in handler, served from our own domain so the Google popup
  // works on dashboard.finstreak.app. Requires NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
  // to be the dashboard domain in production.
  async rewrites() {
    return [
      {
        source: "/__/auth/:path*",
        destination: "https://finella-dev.firebaseapp.com/__/auth/:path*",
      },
    ];
  },
  turbopack: {
    // Pin the project root so Next does not pick up unrelated lockfiles above it.
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
