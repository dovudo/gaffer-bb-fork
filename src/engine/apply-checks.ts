import { type FlowSpec, parseFlowSpec } from "../spec/index.js";
import { applyIssues, buildIssues, presetIssues } from "../versions/index.js";
import type { Engine } from "./types.js";
import type { ExpectedLatest } from "./types-state.js";

export const STALE_FLOW = "the flow changed since the preview; preview again";

// The parsed spec, or every reason to refuse it; nothing is written. With `expected`, a latest stored
// version other than expected.latest is refused with STALE_FLOW right after the project check (ADR 0029).
export const applyChecks = (
	engine: Engine,
	projectId: string,
	input: unknown,
	expected?: ExpectedLatest,
) => {
	if (!engine.store.getProject(projectId)) {
		return { issues: [`Project not found: ${projectId}`] };
	}

	const latest = engine.store.latestFlowVersion(projectId)?.version ?? null;

	if (expected && expected.latest !== latest) {
		return { issues: [STALE_FLOW] };
	}

	const parsed = parseFlowSpec(input);

	if ("issues" in parsed) {
		return parsed;
	}

	const registered = engine.versions.pinned
		.all()
		.flatMap((read): FlowSpec[] => (read.ok ? [read.spec] : []));
	const issues = [
		...applyIssues(registered, parsed.spec),
		...buildIssues(parsed.spec),
		...presetIssues(parsed.spec, (name) =>
			Boolean(engine.store.getPreset(name)),
		),
	];

	return issues.length > 0 ? { issues } : parsed;
};
