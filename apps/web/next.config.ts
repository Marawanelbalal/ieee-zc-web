import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig: NextConfig = {
  agentRules: false,
  transpilePackages: ["@ieee-zc/shared"],
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return nextConfig;

  const file = resolve("../../.env");
  if (existsSync(file)) loadEnvFile(file);

  return {
    ...nextConfig,
    async rewrites() {
      return [{
        source: "/api/:path*",
        destination: `http://127.0.0.1:${process.env.API_PORT ?? 4000}/api/:path*`,
      }];
    },
  };
}
