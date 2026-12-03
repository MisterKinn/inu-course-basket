import { defineConfig, devices } from "@playwright/test";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: { command: process.env.E2E_COMMAND ?? (process.env.E2E_PRODUCTION ? "npm run start -- --port 3100" : "npm run dev -- --port 3100"), cwd: process.env.E2E_APP_DIR ?? process.cwd(), url: "http://localhost:3100", reuseExistingServer: false, timeout: 120000 },
});
