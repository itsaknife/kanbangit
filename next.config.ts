import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  async redirects() {
    return [
      { source: "/projects", destination: "/workspace", permanent: false },
      { source: "/repositories", destination: "/workspace", permanent: false },
      { source: "/repositories/:path*", destination: "/projects/:path*", permanent: false },
      {
        source: "/projects/:id/notifications",
        destination: "/projects/:id/settings/notifications",
        permanent: false,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Cho phép hiển thị avatar GitHub bằng next/image
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "*.googleusercontent.com" },
    ],
  },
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
