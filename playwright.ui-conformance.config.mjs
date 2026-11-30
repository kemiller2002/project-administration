import { defineConfig } from "@playwright/test";

// `npm run ui:conformance`: visual-engineering/UI-LAYOUT-INTERACTION@1.0.0
// evidence for the knowledge portal in dist/ (run
// `python3 scripts/knowledge.py build` first). Chromium only: text scaling
// uses the DevTools protocol. Evidence is written to
// test-results/ui-conformance/evidence.json.
const port = Number(process.env.UI_CONFORMANCE_PORT ?? 4473);
const executablePath = process.env.UI_CONFORMANCE_CHROMIUM || undefined;

export default defineConfig({
  testDir: "./tests/ui-conformance",
  testMatch: "*.spec.mjs",
  outputDir: "test-results/ui-conformance/artifacts",
  fullyParallel: true,
  // The machine and CI runners are shared: keep concurrency low.
  workers: Number(process.env.UI_CONFORMANCE_WORKERS ?? 2),
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [[process.env.CI ? "line" : "list"], ["./tests/ui-conformance/evidence-reporter.mjs"]],
  timeout: 60_000,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: executablePath ? { executablePath } : {}
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: "node tests/ui-conformance/serve.mjs",
    url: `http://127.0.0.1:${port}/index.html`,
    reuseExistingServer: false,
    env: { UI_CONFORMANCE_PORT: String(port) }
  }
});
