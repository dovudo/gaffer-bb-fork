import { parseFlowSpec } from "../spec/index.js";
import type { FlowVersion } from "../store/index.js";
import type { Pinned } from "./types.js";

const parsedJson = (text: string): { value: unknown } | { error: string } => {
	try {
		return { value: JSON.parse(text) };
	} catch (error) {
		return { error: error instanceof Error ? error.message : String(error) };
	}
};

// Parses one stored row; a bad one reads `flow version <n> of project <id> is invalid: <issue>`.
export const readVersion = (row: FlowVersion): Pinned => {
	const invalid = (issue: string): Pinned => ({
		ok: false,
		reason: `flow version ${row.version} of project ${row.projectId} is invalid: ${issue}`,
	});
	const json = parsedJson(row.spec);

	if ("error" in json) {
		return invalid(json.error);
	}

	const parsed = parseFlowSpec(json.value);

	return "issues" in parsed
		? invalid(parsed.issues.join("; "))
		: { ok: true, pin: row.id, version: row.version, spec: parsed.spec };
};

// The stored text as JSON, or null when it is not JSON; flowVersions shows it either way.
export const storedJson = (row: FlowVersion): unknown => {
	const json = parsedJson(row.spec);

	return "error" in json ? null : json.value;
};
