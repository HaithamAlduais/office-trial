import type { NextConfig } from "next";
import { join } from "node:path";

// The Brain (/brain) serves, at run time, its bundle (brain-ui/ at the repository's root), the pages' data that brain
// generate wrote before the build (.brain/data/), the pictures under brain/, and, for an order's sketch frame, the
// orders and the map. A hosted test site must carry them, so they are traced into the build from the repository's root.
const repo = join(process.cwd(), "..");

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  outputFileTracingRoot: repo,
  turbopack: { root: repo },
  outputFileTracingIncludes: {
    "/brain/**": ["../brain-ui/*", "./.brain/data/*", "../brain/map.json", "../brain/shots/*", "../brain/orders/**/*"],
  },
};

export default config;
