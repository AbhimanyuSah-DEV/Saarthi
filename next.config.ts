import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Saarthi is a client-heavy, mock-backed app: Cache Components / partial prefetching are
  // intentionally off so client pages may use Date/Math.random/localStorage-backed state freely.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
