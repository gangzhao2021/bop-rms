import base from "./.playwright-cust63.config";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  ...base,
  outputDir: "test-results-cust63-linux",
  use: {
    ...base.use,
    connectOptions: { wsEndpoint: "ws://127.0.0.1:6796/", exposeNetwork: "<loopback>" },
  },
});
