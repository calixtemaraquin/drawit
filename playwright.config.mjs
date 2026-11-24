import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL: "http://127.0.0.1:5210",
    browserName: "firefox",
    viewport: { width: 1024, height: 768 },
    launchOptions: { executablePath: process.env.DRAWIT_FIREFOX_EXECUTABLE },
  },
  webServer: {
    command: "npm run dev -- --port 5210 --strictPort",
    url: "http://127.0.0.1:5210",
    reuseExistingServer: !process.env.CI,
  },
});
