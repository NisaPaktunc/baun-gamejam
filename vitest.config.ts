import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { setupFiles: ["dotenv/config"], fileParallelism: false, include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"] },
});
