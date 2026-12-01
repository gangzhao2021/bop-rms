import base from "./.playwright-rv3.config";
export default { ...base, outputDir: "test-results-rv3-shot", projects: base.projects.map((p) => ({ ...p, use: { ...p.use, screenshot: "on" as const } })) };
