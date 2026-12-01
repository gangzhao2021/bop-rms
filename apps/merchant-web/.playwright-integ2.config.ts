// Local only (not committed): the production project on its own port, since 4173 is taken.
import base from "./playwright.config";
const url = "http://127.0.0.1:4194";
export default {
  ...base,
  webServer: [
    {
      command:
        "VITE_BOP_LOCAL_DEMO=1 pnpm exec vite build && pnpm exec vite preview --host 127.0.0.1 --port 4194 --strictPort",
      url: `${url}/app`,
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: "ignore" as const,
      stderr: "pipe" as const,
    },
  ],
  projects: (base.projects ?? []).map((p) =>
    p.name === "production-fail-closed" ? { ...p, use: { ...p.use, baseURL: url } } : p,
  ),
};
