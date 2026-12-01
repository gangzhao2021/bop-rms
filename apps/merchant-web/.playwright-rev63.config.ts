// Local only (not committed): production project on port 6791, serving a prebuilt dist.
import base from "./playwright.config";
const url = "http://127.0.0.1:6791";
export default {
  ...base,
  outputDir: "test-results-rev63",
  webServer: [
    {
      command: "pnpm exec vite preview --host 127.0.0.1 --port 6791 --strictPort",
      url: `${url}/app`,
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: "ignore" as const,
      stderr: "pipe" as const,
    },
  ],
  projects: (base.projects ?? [])
    .filter((p) => p.name === "production-fail-closed")
    .map((p) => ({ ...p, use: { ...p.use, baseURL: url } })),
};
