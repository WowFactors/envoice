import type { NextConfig } from "next";

// Envoice is a client-rendered app (data comes from Supabase / the browser at runtime),
// so Cache Components / instant-navigation prerendering are not used.
const nextConfig: NextConfig = {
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
