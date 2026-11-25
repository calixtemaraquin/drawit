import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL: "http://127.0.0.1:5210",
    viewport: { width: 1024, height: 768 },
  },
  projects: [
    {
      name: "firefox",
      use: {
        browserName: "firefox",
        launchOptions: {
          executablePath: process.env.DRAWIT_FIREFOX_EXECUTABLE,
        },
      },
    },
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: {
          executablePath: process.env.DRAWIT_CHROMIUM_EXECUTABLE,
        },
      },
    },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: [
    {
      command: "npm run dev -- --port 5210 --strictPort",
      url: "http://127.0.0.1:5210",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "node tests/e2e/pwa-server.mjs",
      url: "http://127.0.0.1:5211",
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
    },
  ],
});
