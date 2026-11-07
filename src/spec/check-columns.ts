import { hasStage } from "./has.js";
import type { FlowSpec, Issue } from "./types.js";

const columnIssue = (
	spec: FlowSpec,
	seen: Set<string>,
	stageId: string,
): string | undefined => {
	if (!hasStage(spec, stageId)) {
		return `unknown stage "${stageId}"`;
	}

	return seen.has(stageId) ? `stage "${stageId}" is listed twice` : undefined;
};

export const checkColumns = (spec: FlowSpec): Issue[] => {
	const seen = new Set<string>();
	const issues: Issue[] = [];

	for (const [index, column] of spec.columns.entries()) {
		const message = columnIssue(spec, seen, column.stage);

		if (message !== undefined) {
			issues.push({ path: ["columns", index, "stage"], message });
		}

		seen.add(column.stage);
	}

	for (const stageId of Object.keys(spec.stages)) {
		if (!seen.has(stageId)) {
			issues.push({
				path: ["columns"],
				message: `stage "${stageId}" has no column`,
			});
		}
	}

	return issues;
};
