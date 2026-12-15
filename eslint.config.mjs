import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // 僅移植自 prototype 的純函式與其測試暫時保留 any；
  // 新寫的 src/app、src/components 等一律啟用 no-explicit-any。
  // 型別化這些移植檔排在遷移後續工單，不放寬整體閘門。
  { files: ["src/lib/**/*.ts", "src/tests/**/*.ts", "src/types/opencv-js.d.ts"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
  globalIgnores([".next/**", "node_modules/**", "prototype/**", "playwright-report/**", "test-results/**", "public/assets/vendor/**"]),
]);
