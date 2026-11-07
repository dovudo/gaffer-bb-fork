import { applyFlowVersion } from "../engine/index.js";
import { ApplyMode } from "../versions/index.js";
import { STARTING } from "./preview.js";
import type { SetupPorts } from "./types.js";
import type { SetupApplyInput, SetupApplyResult } from "./types-rpc.js";

// Drain-only: applyFlowVersion with `{ latest: baseVersion }`, checked inside the project lock;
// settled() on success, never changed(). Throws become issues (ADR 0026).
export const setupApply = async (
	ports: SetupPorts,
	input: SetupApplyInput,
): Promise<SetupApplyResult> => {
	const engine = ports.engine();

	if (!engine) {
		return STARTING;
	}

	try {
		const result = await applyFlowVersion(
			engine,
			input.trackerId,
			input.spec,
			ApplyMode.Drain,
			{ latest: input.baseVersion },
		);

		if (!result.ok) {
			return { ok: false, issues: result.issues };
		}

		ports.settled();

		return { ok: true, version: result.version, warnings: result.warnings };
	} catch (error) {
		return {
			ok: false,
			issues: [error instanceof Error ? error.message : String(error)],
		};
	}
};
