import { defineConfig } from "vitest/config";

// Separate from vite.config.ts so that tests don't start the asset pipeline
export default defineConfig({
  test: { include: ["src/**/*.test.ts"] },
});
