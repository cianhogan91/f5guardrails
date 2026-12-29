import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app is fully dynamic (per-user, auth-gated), so partial prerendering /
  // Cache Components add friction without benefit — the pages always render at
  // request time. Left off deliberately.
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
