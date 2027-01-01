import { defineConfig } from "@playwright/test";

/**
 * Runs the real screens against the real server.
 *
 *   npm run build
 *   E2E_DATABASE_URL=postgresql+psycopg2://... npm run test:e2e
 *
 * The URL must name an empty, migrated database kept for tests. PLAYWRIGHT_CHANNEL=chrome uses the
 * installed Chrome instead of a downloaded browser.
 */
const database = process.env.E2E_DATABASE_URL ?? "";
if (!/e2e|test/.test(database.split("/").pop() ?? "")) throw new Error("E2E_DATABASE_URL must name a test database");

const env = { DATABASE_URL: database, ENV: "test", SECRET_KEY: "only-for-the-browser-tests-0123456789abcdef" };

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL: "http://localhost:4173",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: 'python scripts/create_admin.py --username owner --full-name "Owner" --password owner-password --primary && python -m uvicorn app.main:app --port 8011',
      cwd: "..",
      url: "http://localhost:8011/health",
      env,
      timeout: 60_000,
    },
    { command: "npx vite preview --port 4173 --strictPort", url: "http://localhost:4173", env: { API_URL: "http://127.0.0.1:8011" } },
  ],
});
