import { defineConfig } from "@playwright/test";

const dev = "http://localhost:4321";
// SITE tests the public website instead, for example SITE=https://...workers.dev
const cloudflare = process.env.SITE ?? "http://localhost:4324";

export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  // Several browsers make files at the same time, so each one is slower.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  outputDir: "node_modules/.cache/playwright",
  // Uses the Chrome that is already on the computer, so nothing extra to download.
  use: { channel: "chrome" },
  projects: [
    // Tests parts of the engine, which only "npm run dev" can hand out.
    { name: "engine", testMatch: "engine.browser.ts", use: { baseURL: dev } },
    // Tests the finished website with the same security rules as on Cloudflare.
    { name: "website", testMatch: ["tool.browser.ts", "custom.browser.ts", "launch.browser.ts", "night.browser.ts"], use: { baseURL: cloudflare } },
  ],
  webServer: process.env.SITE ? [] : [
    // Astro allows only one server per project, so use the running one if there is one.
    { command: "npm run dev", url: dev, reuseExistingServer: true },
    // Always a fresh build, so we never test an old one.
    { command: "npm run cloudflare", url: cloudflare, reuseExistingServer: false },
  ],
});
