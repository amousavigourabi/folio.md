import { defineConfig } from "vitest/config";

// Browser tests against the production build in dist/. Run with `bun run test:e2e`,
// which builds first. Kept separate from vitest.config.mts so `bun run test` stays fast.
export default defineConfig({
  test: {
    include: ["e2e/**/*.test.ts"],
    globalSetup: ["e2e/globalSetup.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Browser state settles asynchronously (scroll observers, view transitions); the 1s default
    // is too tight on a busy machine or CI runner.
    expect: { poll: { timeout: 5_000 } },
  },
});
