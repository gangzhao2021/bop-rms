// Local only (not committed): reviewer, production project on port 6793, serving dist-rv3.
import base from "./playwright.config";
const url = "http://127.0.0.1:6793";
export default {
  ...base,
  outputDir: "test-results-rv3",
  webServer: [
    {
      command: "pnpm exec vite preview --outDir dist-rv3 --host 127.0.0.1 --port 6793 --strictPort",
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
