import { defineConfig } from "vitest/config";

// `pnpm test --coverage` measures the site's script and the tooling's own
// source with V8 and writes coverage/lcov.info, which CI sends to Codecov.
// CI runs the tests in shards (`--shard=1/2` and so on), each sending its
// own report; Codecov merges them into the commit's figure.
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // The release tests run semantic-release against throwaway repositories,
    // which can take a few seconds on a cold runner.
    testTimeout: 30_000,
    coverage: {
      provider: "v8",
      include: ["assets/**/*.js", "scripts/**/*.ts", "release/**/*.ts"],
      reporter: ["text-summary", "lcov"],
      reportsDirectory: "coverage",
    },
  },
});
