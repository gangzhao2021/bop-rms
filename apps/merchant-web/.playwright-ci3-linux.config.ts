import base from "./.playwright-ci3.config";
export default {
  ...base,
  outputDir: "test-results-ci3-linux",
  projects: base.projects.map((project) => ({
    ...project,
    use: {
      ...project.use,
      connectOptions: { wsEndpoint: "ws://127.0.0.1:6723/", exposeNetwork: "<loopback>" },
    },
  })),
};
