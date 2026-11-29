import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  outputFileTracingExcludes: {
    "/**": [
      "./data/staging/**",
      "./data/incoming/**",
      "./data/templates/**",
      "./data/raw/**",
      "./data/tmp/**",
    ],
  },
};

export default config;
