import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
