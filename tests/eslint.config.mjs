import vitest from "@vitest/eslint-plugin";

export default [
  {
    files: ["**/*.test.mjs"],
    plugins: { vitest },
    rules: {
      ...vitest.configs.recommended.rules,
      "vitest/no-focused-tests": "error",
      "vitest/no-disabled-tests": "error",
      "vitest/expect-expect": "error",
    },
  },
];
