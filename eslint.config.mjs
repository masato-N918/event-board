import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  // 整形は Prettier に任せるため、ぶつかる規則を最後に無効にする
  prettier,
  // mock/ は見た目の手本で、アプリのコードではない
  globalIgnores([
    ".next/**",
    "out/**",
    "coverage/**",
    "next-env.d.ts",
    "src/generated/**",
    "mock/**",
  ]),
]);
