import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const api = process.env.API_URL || "http://localhost:8000";
const routes =
  "^/(auth|medicines|customers|sales|suppliers|purchases|inventory|notifications|forecasts|users|credit|financial|reports|audit|system|shifts|stock-counts|insurance|health)(/|\\?|$)";

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { [routes]: api } },
  preview: { port: 4173, proxy: { [routes]: api } },
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
