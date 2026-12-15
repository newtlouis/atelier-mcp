import { defineConfig } from "vitest/config";

// Evals call a real model. Kept apart from the test suite so that `npm test`
// never spends money; run them with `npm run eval`.
export default defineConfig({
  test: {
    include: ["evals/**/*.eval.ts"],
    globalSetup: ["tests/preparer-base.ts"],
    // One case at a time: the latency of a case should not include another's.
    fileParallelism: false,
    sequence: { concurrent: false },
  },
});
