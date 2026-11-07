import type { PluginCliResult } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { StageName } from "../../src/flow/index.js";
import { type FlowSpec, parseFlowSpec } from "../../src/spec/index.js";
import type { ApplyMode } from "../../src/versions/index.js";
import type { VersionedCli } from "./types.js";

// The agent's steps from the skill, for flow integration tests. Files live under WORK_DIR, the
// invoking thread's cwd.
export const WORK_DIR = "/work";

const shownBody = z.object({
	version: z.number().nullable(),
	spec: z.unknown(),
});

// One `flow show --json` response: the spec to edit and the --base for it.
export const snapshotOf = async (
	cli: VersionedCli,
	prefix: string,
): Promise<{ version: number | null; spec: FlowSpec }> => {
	const shown = await cli.json(["flow", "show", "--project", prefix]);
	const { version, spec } = shownBody.parse(shown.body);
	const parsed = parseFlowSpec(spec);

	if ("issues" in parsed) {
		throw new Error(parsed.issues.join("\n"));
	}

	return { version, spec: parsed.spec };
};

// Writes flow.json and runs `flow apply flow.json --base <version|builtin> [--mode]`.
export const applySnapshot = async (
	cli: VersionedCli,
	prefix: string,
	spec: FlowSpec,
	version: number | null,
	mode?: ApplyMode,
): Promise<PluginCliResult> => {
	cli.files[`${WORK_DIR}/flow.json`] = JSON.stringify(spec);
	const base = version === null ? "builtin" : String(version);
	const argv = ["flow", "apply", "flow.json", "--project", prefix];

	return cli.run([...argv, "--base", base, ...(mode ? ["--mode", mode] : [])], {
		cwd: WORK_DIR,
	});
};

// Finishes each displaced core task through hooks.finish(id, StageName.NeedsHuman).
export const settleDisplaced = async (
	cli: VersionedCli,
	coreTaskIds: string[],
): Promise<void> => {
	for (const coreTaskId of coreTaskIds) {
		cli.fake.hooks.finish(coreTaskId, StageName.NeedsHuman);
	}
};
