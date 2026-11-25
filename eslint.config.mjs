import tseslint from "typescript-eslint";

export default [
  {
    ignores: ["dist/**", "output/**", "test-results/**", ".playwright-cli/**"],
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parser: tseslint.parser },
    rules: {
      "no-debugger": "error",
      "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
    },
  },
];
