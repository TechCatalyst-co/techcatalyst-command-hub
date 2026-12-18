import { defineConfig } from "tsup";

export default defineConfig({
  entry: [
    "src/index.ts",
    "src/scripts/ensure-indexes.ts",
    "src/scripts/bootstrap.ts",
    "src/scripts/health-check.ts",
  ],
  format: ["esm"],
  platform: "node",
  target: "node22",
  sourcemap: true,
  clean: true,
  // Bundle the workspace package (shipped as TypeScript source); keep real
  // npm dependencies external so they load from node_modules.
  noExternal: ["@techcatalyst/shared"],
});
