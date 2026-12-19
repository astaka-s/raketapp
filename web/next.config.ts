import type { NextConfig } from "next";

/**
 * GITHUB_PAGES=true builds a static export for GitHub Pages, served under
 * /<repo>. Pages cannot run server redirects, so the root redirect is an
 * index.html the deploy workflow writes instead.
 */
const pages = process.env.GITHUB_PAGES === "true";
const basePath = pages ? (process.env.PAGES_BASE_PATH ?? "") : "";

const nextConfig: NextConfig = {
  // Static export does not support Cache Components yet, so Pages builds turn it off.
  cacheComponents: !pages,
  partialPrefetching: !pages,
  ...(pages
    ? { output: "export", basePath, trailingSlash: true, images: { unoptimized: true } }
    : {
        async redirects() {
          // Bahasa Indonesia is the default locale (AGENTS.md).
          return [{ source: "/", destination: "/id/player", permanent: false }];
        },
      }),
};

export default nextConfig;
