import type { FlowSpec } from "../../src/spec/index.js";
import type { VersionedCli } from "./types.js";

// Runs `flow validate flow.json` on `spec` in text and JSON mode, and reports what it left behind.
export const validateRun = async (cli: VersionedCli, spec: FlowSpec) => {
	cli.files["/work/flow.json"] = JSON.stringify(spec);
	const argv = ["flow", "validate", "flow.json"];
	const text = await cli.run(argv, { cwd: "/work" });
	const json = await cli.json(argv, { cwd: "/work" });

	return {
		stderr: text.stderr ?? "",
		body: json.body,
		stored: cli.store.listFlowVersions(cli.project.id).length,
		published: cli.published.length,
	};
};
