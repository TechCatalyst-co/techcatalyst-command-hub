import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Integration tests share one MongoDB; each file uses its own database.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
