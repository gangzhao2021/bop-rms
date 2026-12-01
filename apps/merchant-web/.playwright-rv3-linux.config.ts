import base from "./.playwright-rv3.config";
export default {
  ...base,
  outputDir: "test-results-rv3-linux",
  projects: base.projects.map((project) => ({
    ...project,
    use: {
      ...project.use,
      connectOptions: { wsEndpoint: "ws://127.0.0.1:6724/", exposeNetwork: "<loopback>" },
    },
  })),
};
