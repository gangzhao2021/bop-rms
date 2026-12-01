import base from "./.playwright-st66.config";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  ...base,
  outputDir: "test-results-st66-linux",
  use: {
    ...base.use,
    connectOptions: { wsEndpoint: "ws://127.0.0.1:6798/", exposeNetwork: "<loopback>" },
  },
});
