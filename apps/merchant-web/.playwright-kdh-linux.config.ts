import base from "./.playwright-kdh.config";
export default {
  ...base,
  projects: base.projects.map((project) => ({
    ...project,
    use: {
      ...project.use,
      connectOptions: { wsEndpoint: "ws://127.0.0.1:6721/", exposeNetwork: "<loopback>" },
    },
  })),
};
