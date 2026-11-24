import type { Review, VerifyResult } from "../flow/index.js";
import type { VerifyCommand } from "../settings/index.js";
import { heavy } from "./heavy.js";
import { runHeavy } from "./heavy-run.js";
import { plainOutput, tailLines } from "./plain-output.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";

// Run every configured verify command, one durable step each, one check at a time on the machine.
export const runChecks = async (
	ports: Ports,
	run: Run,
	cwd: string,
	verify: VerifyCommand[],
	machine: string | null,
) => {
	const results: VerifyResult[] = [];

	for (const check of verify) {
		const result = await run.step(`verify ${check.name}`, (signal) =>
			heavy(
				ports,
				run,
				machine,
				`check ${check.name}`,
				() =>
					runHeavy(ports, run, `check ${check.name}`, check.run, cwd, signal),
				signal,
			),
		);

		results.push({
			name: check.name,
			ok: result.ok,
			output: plainOutput(result.output),
		});
	}

	return results;
};

// Commit leftovers, then count the commits ahead of base.
export const commitLeftovers = (
	ports: Ports,
	run: Run,
	cwd: string,
	base: string,
) =>
	run.step("commit leftovers", async (signal) => {
		const { git } = ports;

		if (await git.isDirty(cwd, signal)) {
			await git.commitAll(cwd, "gaffer: commit agent changes", signal);
		}

		return git.aheadCount(cwd, base, signal);
	});

export const buildReview = (
	ports: Ports,
	run: Run,
	cwd: string,
	base: string,
	verify: VerifyResult[],
): Promise<Review> =>
	run.step("review", async (signal) => ({
		reviewedSha: await ports.git.revParse("HEAD", cwd, signal),
		commits: await ports.git.commitLines(cwd, base, signal),
		diffStat: await ports.git.diffStat(cwd, base, signal),
		verify,
	}));

// How much of a failed check's output a comment, the stop reason and the builder's retry prompt carry.
const FAILURE_TAIL = 1500;
const FENCE = "```";

// The first failed check: its name, then the last whole lines of its output without terminal escapes; several
// lines go in a code block, so every Markdown view (comment, stop reason) keeps them as lines.
export const failureOf = (verify: VerifyResult[]) => {
	const failed = verify.find((result) => !result.ok);

	if (!failed) {
		return null;
	}

	const tail = tailLines(plainOutput(failed.output), FAILURE_TAIL);

	return tail.includes("\n")
		? `${failed.name}:\n${FENCE}\n${tail.replaceAll(FENCE, "~~~")}\n${FENCE}`
		: `${failed.name}: ${tail}`;
};
