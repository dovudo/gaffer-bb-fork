import type { ProbePlace, ReviewerKey } from "../reviewer-health/index.js";
import type { Reviewer } from "./ai-review-reviewers.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";

// The AI review's and the evaluator's view of reviewers that are down (ADR 0076). Without the port nothing is
// recorded or held. Each call is a durable step, so a replay neither counts twice nor decides differently.
export type Gate = {
	// "ai review" or "evaluate": the prefix of the step names.
	prefix: string;
	suffix: string;
	reviewer: Reviewer;
	machine: string | null;
	place: ProbePlace | null;
};

const keyOf = (gate: Gate): ReviewerKey => ({
	provider: gate.reviewer.provider,
	model: gate.reviewer.model,
	machine: gate.machine,
});

const BUILDER_SKIP = /same as the builder model/;

// Why the reviewer is not tried now, or null to try it. The words match the outage rule of src/ui/needs-you-ask.ts.
export const heldReason = async (ports: Ports, run: Run, gate: Gate) => {
	const health = ports.reviewers;

	if (!health) {
		return null;
	}

	const held = await run.step(`${gate.prefix}: health${gate.suffix}`, () =>
		health.held(keyOf(gate)),
	);

	return held
		? `${gate.reviewer.provider}/${gate.reviewer.model}: provider not available (down since ${new Date(held.firstAt).toISOString()}: ${held.error})`
		: null;
};

// A failure that is not about the task: the provider refused, the thread did not start or ended as an error.
export const reviewerDown = async (
	ports: Ports,
	run: Run,
	gate: Gate,
	error: string,
) => {
	const health = ports.reviewers;

	if (!health || BUILDER_SKIP.test(error)) {
		return;
	}

	await run.step(`${gate.prefix}: down${gate.suffix}`, async () => {
		await health.failed({ ...keyOf(gate), error, place: gate.place });

		return true;
	});
};

// The thread of a reviewer that ended as an error: the first line it left, else the outcome.
export const threadError = (
	ports: Ports,
	run: Run,
	gate: Gate,
	threadId: string,
) =>
	run.step(`${gate.prefix}: error${gate.suffix}`, async () => {
		const said = await ports.agents.output(threadId).catch(() => null);

		return said?.trim() || "the thread ended as error";
	});

export const reviewerUp = async (ports: Ports, run: Run, gate: Gate) => {
	const health = ports.reviewers;

	if (!health) {
		return;
	}

	await run.step(`${gate.prefix}: up${gate.suffix}`, async () => {
		await health.ok(keyOf(gate));

		return true;
	});
};
