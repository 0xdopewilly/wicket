import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // The list share card reads the Plex fonts from disk at request time.
  outputFileTracingIncludes: {
    "/l/**": ["./assets/fonts/**"],
  },
};

export default config;
