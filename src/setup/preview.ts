import { applyChecks } from "../engine/index.js";
import { applyWarnings } from "../versions/index.js";
import { activeOf, baseOf } from "./active.js";
import { canonicalJson } from "./canonical.js";
import { customLines } from "./custom-lines.js";
import { specDiff } from "./diff.js";
import { diffLines } from "./diff-lines.js";
import { openTaskCount } from "./open-tasks.js";
import { previewColumns } from "./preview-columns.js";
import type { SetupPorts } from "./types.js";
import type { FlowPreview, Refused } from "./types-rpc.js";

export const STARTING: Refused = {
	ok: false,
	issues: ["Gaffer engine is starting"],
};

// applyChecks issues, or the spec with applyWarnings, columns, changes (plus customLines) against the active spec and
// openTasks; writes nothing (ADR 0026). baseVersion and base come from store.latestFlowVersion, not
// from activeOf, so an unreadable version keeps its number; then only specDiff's current is null.
export const flowPreview = async (
	ports: SetupPorts,
	trackerId: string,
	spec: unknown,
): Promise<FlowPreview> => {
	const engine = ports.engine();

	if (!engine) {
		return STARTING;
	}

	const checked = applyChecks(engine, trackerId, spec);

	if ("issues" in checked) {
		return { ok: false, issues: checked.issues };
	}

	const active = activeOf(ports, trackerId);
	const current = active.ok ? active.spec : null;
	const baseVersion = ports.store.latestFlowVersion(trackerId)?.version ?? null;
	const currentIssue = active.ok ? null : active.reason;

	return {
		ok: true,
		spec: checked.spec,
		warnings: applyWarnings(checked.spec),
		columns: previewColumns(checked.spec),
		changes: [
			...diffLines(specDiff(current, checked.spec)),
			...customLines(current, checked.spec),
		],
		baseVersion,
		base: baseOf(baseVersion),
		same:
			baseVersion !== null &&
			current !== null &&
			canonicalJson(current) === canonicalJson(checked.spec),
		openTasks: await openTaskCount(engine, trackerId),
		currentIssue,
	};
};
