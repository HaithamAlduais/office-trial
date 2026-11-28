import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// The structure, as a check (brain/rules.md, «Where a rule lives»): the four rules and the store belong to the back
// end. A page or a part that reads the store, or decides a rule itself, is stopped here.
const BACK_END_ONLY = {
  patterns: [
    { group: ["**/lib/store", "**/lib/store.ts"], message: "Only a route under app/api reads or writes the store." },
    { group: ["**/lib/rules", "**/lib/rules.ts"], message: "Only a route under app/api decides a rule; a page asks the route." },
  ],
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  {
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}"],
    ignores: ["app/api/**"],
    rules: {
      "no-restricted-imports": ["error", BACK_END_ONLY],
    },
  },
  globalIgnores([".next/**", "node_modules/**", "playwright-report/**", "test-results/**", "next-env.d.ts"]),
]);
