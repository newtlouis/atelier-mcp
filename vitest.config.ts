import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["tests/preparer-base.ts"],
    // The tests share one database that globalSetup fills once.
    fileParallelism: false,
  },
});
