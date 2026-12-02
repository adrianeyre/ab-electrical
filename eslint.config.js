// @ts-check
import eslint from "@eslint/js";
import prettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["dist/", "coverage/", "test-results/", "playwright-report/"]),
  eslint.configs.recommended,
  // The site's own script: a classic browser script, no build step.
  {
    files: ["assets/**/*.js"],
    languageOptions: {
      sourceType: "script",
      globals: globals.browser,
    },
    rules: {
      // Storage and showModal() may throw; the script carries on without
      // them, so an unused, empty catch is intended.
      "no-unused-vars": ["error", { caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  // The tooling: TypeScript run by Node 26, type-checked rules.
  {
    files: ["**/*.ts"],
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["*.config.js"],
    languageOptions: { globals: globals.node },
  },
  // Formatting is Prettier's job; this turns off every rule that disagrees.
  prettier,
);
