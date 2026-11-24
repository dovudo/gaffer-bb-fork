import type { Settings } from "../settings/index.js";
import {
	buildReview,
	commitLeftovers,
	failureOf,
	runChecks,
} from "./checks.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import { checkUnreachable } from "./verify-lost.js";
import { mergedElsewhere } from "./verify-merged.js";

export const inspect = async (
	ports: Ports,
	run: Run,
	cwd: string,
	settings: Settings,
) => {
	const { base } = settings;
	const ahead = await commitLeftovers(ports, run, cwd, base);

	if (ahead === 0 && (await mergedElsewhere(ports, run, cwd))) {
		return { merged: true as const };
	}

	const verify =
		ahead > 0
			? await runChecks(ports, run, cwd, settings.verify, settings.machineId)
			: [];
	const review = await buildReview(ports, run, cwd, base, verify);
	const failed = verify.find((result) => !result.ok);

	return {
		merged: false as const,
		review,
		failure: ahead === 0 ? `no commits ahead of ${base}` : failureOf(verify),
		// The first failed check never reached the machine: the connection failed, not the check.
		unreachable: failed !== undefined && checkUnreachable(failed.output),
	};
};
