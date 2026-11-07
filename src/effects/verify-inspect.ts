import type { Settings } from "../settings/index.js";
import {
	buildReview,
	commitLeftovers,
	failureOf,
	runChecks,
} from "./checks.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";

export const inspect = async (
	ports: Ports,
	run: Run,
	cwd: string,
	settings: Settings,
) => {
	const { base } = settings;
	const ahead = await commitLeftovers(ports, run, cwd, base);
	const verify =
		ahead > 0 ? await runChecks(ports, run, cwd, settings.verify) : [];
	const review = await buildReview(ports, run, cwd, base, verify);

	return {
		review,
		failure: ahead === 0 ? `no commits ahead of ${base}` : failureOf(verify),
	};
};
