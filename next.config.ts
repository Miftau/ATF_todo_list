import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_TEST_DIST_DIR || ".next",
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  experimental:
    process.platform === "win32"
      ? {
          turbopackPluginRuntimeStrategy: "forceWorkerThreads" as never,
        }
      : undefined,
};

export default nextConfig;
