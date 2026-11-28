import type { NextConfig } from "next";
import { join } from "node:path";

// The Brain (/brain) reads the repository beside the product at run time: brain/, the product's own source files and
// the markdown files. A hosted test site must carry them, so they are traced into the build from the repository's root.
const repo = join(process.cwd(), "..");

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  outputFileTracingRoot: repo,
  turbopack: { root: repo },
  outputFileTracingIncludes: {
    "/brain/**": ["../brain/**/*", "../**/*.md", "./app/**/*.{ts,tsx}", "./lib/**/*.ts"],
  },
};

export default config;
