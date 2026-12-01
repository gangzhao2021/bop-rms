import base from "./playwright.config";
import { defineConfig } from "@playwright/test";

const developmentUrl = "http://127.0.0.1:7295";
const productionUrl = "http://127.0.0.1:6795";
const out = "/private/tmp/claude-501/-Users-ryanzhao-yashirq-bop-rms/2886a4fc-5269-431d-8a73-467d890a1cde/scratchpad/cust63-dist";

export default defineConfig({
  ...base,
  outputDir: "test-results-cust63",
  webServer: [
    {
      command: "VITE_BOP_LOCAL_CUSTOMER_DEMO=1 pnpm exec vite --host 127.0.0.1 --port 7295 --strictPort",
      url: developmentUrl,
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command: `VITE_BOP_LOCAL_CUSTOMER_DEMO=1 pnpm exec vite build --outDir ${out} --emptyOutDir && pnpm exec vite preview --outDir ${out} --host 127.0.0.1 --port 6795 --strictPort`,
      env: {
        VITE_BOP_STRIPE_PUBLISHABLE_KEY: "pk_test_SyntheticBrowserOnly",
        VITE_BOP_PAYMENT_RETURN_URL: "https://synthetic-return.invalid/return",
      },
      url: productionUrl,
      reuseExistingServer: false,
      timeout: 180_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
  projects: (base.projects ?? []).map((p) => ({
    ...p,
    use: { ...p.use, baseURL: p.name.startsWith("demo") ? developmentUrl : productionUrl },
  })),
});
