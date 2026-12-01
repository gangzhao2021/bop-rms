import base from "./playwright.config";
const url = "http://127.0.0.1:6720";
export default {
  ...base,
  webServer: [
    {
      command: "pnpm exec vite preview --host 127.0.0.1 --port 6720 --strictPort",
      url: `${url}/app`,
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
  projects: [
    {
      name: "production-fail-closed",
      grep: /@production/u,
      use: { baseURL: url, browserName: "chromium", viewport: { width: 1440, height: 900 } },
    },
  ],
};
