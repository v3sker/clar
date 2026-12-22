import type { NextConfig } from "next";
import { copyPhpRuntime } from "./scripts/php-runtime.mjs";

copyPhpRuntime();

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default config;
