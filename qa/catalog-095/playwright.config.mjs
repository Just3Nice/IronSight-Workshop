import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const htmlPath = process.env.WORKSHOP_HTML;
const gunsPath = process.env.WORKSHOP_GUNS;

if (!htmlPath || !gunsPath) {
  throw new Error(
    "Set WORKSHOP_HTML to the full path of Workshop_095.html and WORKSHOP_GUNS to the full path of its guns directory."
  );
}

export default defineConfig({
  testDir: ".",
  testMatch: "catalog.spec.mjs",
  timeout: 90_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4179",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    ...devices["Desktop Chrome"]
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "node server.mjs",
    cwd: path.dirname(fileURLToPath(import.meta.url)),
    url: "http://127.0.0.1:4179",
    reuseExistingServer: !process.env.CI,
    timeout: 15_000
  }
});
