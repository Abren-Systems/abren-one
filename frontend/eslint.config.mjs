import pluginVue from "eslint-plugin-vue";
import oxlint from "eslint-plugin-oxlint";
import tseslintParser from "@typescript-eslint/parser";

export default [
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "src/auto-imports.d.ts",
      "src/components.d.ts",
      "src/types/openapi.d.ts",
      "**/*.ts",
      "**/*.tsx",
      "**/*.mts",
      "**/*.cts",
      "**/*.js",
      "**/*.jsx",
      "**/*.mjs",
      "**/*.cjs",
    ],
  },
  ...pluginVue.configs["flat/recommended-error"],
  pluginVue.configs["no-layout-rules"],
  {
    files: ["**/*.vue"],
    languageOptions: {
      parserOptions: {
        parser: tseslintParser,
        sourceType: "module",
      },
    },
    rules: {
      "vue/attributes-order": "off",
    },
  },
  ...oxlint.buildFromOxlintConfigFile("./.oxlintrc.json"),
];
