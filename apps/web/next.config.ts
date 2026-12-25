import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@anytoons/shared"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
