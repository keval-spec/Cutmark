import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Pin the workspace root so Turbopack/Vercel don't infer it from a parent
  // lockfile higher up the tree.
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Native renderer — load from node_modules at runtime instead of bundling.
  serverExternalPackages: ["@resvg/resvg-js"],
  // Server-side text fitting and the PDF/PNG engines read the TTFs from disk;
  // make sure Vercel ships them with every function.
  outputFileTracingIncludes: {
    "/**/*": ["./public/fonts/*.ttf"],
  },
};

export default nextConfig;
