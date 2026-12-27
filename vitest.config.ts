import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Image work takes a few seconds, and longer on a busy computer.
    testTimeout: 20_000,
  },
});
