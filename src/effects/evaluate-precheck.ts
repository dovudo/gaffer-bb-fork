import type { Contract } from "../contract/index.js";
import type { Decision, Route, Verdict } from "../evaluator/index.js";
import { Drift } from "../evaluator/index.js";
import type { PreCheck } from "../flow/index.js";
import {
	exhaustedText,
	type Gate,
	preReview,
	returnText,
} from "../precheck/index.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import type { EvaluateParams } from "./types.js";

type Input = {
	params: EvaluateParams;
	decision: Decision;
	route: Route;
	verdict: Verdict;
	contract: Contract;
	judged: string | null;
	round: number;
	// The route ends the task without a person (`auto`, ADR 0056): no Review, no check.
	auto: boolean;
};

// The evaluator's words for the Review card (ADR 0084), only those it gave.
const packetOf = (verdict: Verdict) => ({
	...(verdict.howToCheck ? { howToCheck: verdict.howToCheck } : {}),
	...(verdict.unchecked ? { unchecked: verdict.unchecked } : {}),
	...(verdict.risks ? { risks: verdict.risks } : {}),
});

// Without the port every mark counts: the check never passes a task for want of its flow.
const ALL = { ai: true, evaluator: true };

type Checked = { decision: Decision; route: Route; record: PreCheck | null };

const blockingOpen = (ports: Ports, taskId: string) =>
	ports.store
		.listOwnerQuestions(taskId)
		.filter((item) => item.blocking && item.answer === null).length;

const ownerStep = (route: Route, verdict: Verdict) => {
	if (route.to !== "done" || !route.human) {
		return null;
	}

	return (
		route.why ??
		(verdict.gate ? "evaluator отметил действие, которое делаете вы" : null)
	);
};

// A failed check is a round like the evaluator's own `continue`: the builder gets the reason; the last round
// stops the task for the owner instead (ADR 0083).
const sentBack = (
	input: Input,
	reason: string,
): Pick<Checked, "decision" | "route"> => {
	const { decision, round, params } = input;
	const data = { ...decision.data, evalRound: round };
	const route: Route =
		round >= params.maxRounds
			? { to: "human", reason: exhaustedText(reason, params.maxRounds) }
			: {
					to: "rework",
					next: `Pre-review check failed: ${reason}. Fix exactly this, then update PROGRESS.md.`,
				};

	return { decision: { ...decision, data }, route };
};

// The check before Review at the evaluator's `done` (ADR 0083). Steps: pre-review, then return notice and return
// comment (failed and rounds left) or pre-review clear (passed). A replay reads the recorded answers, so it routes the same way.
export const checkBeforeReview = async (
	ports: Ports,
	run: Run,
	input: Input,
): Promise<Checked> => {
	const { route, verdict, params } = input;
	const { data } = run.task;

	if (route.to !== "done" || input.auto) {
		return { decision: input.decision, route, record: null };
	}

	const gate = await run.step(
		"evaluate: pre-review",
		async (): Promise<Gate> =>
			preReview({
				data,
				judged: input.judged,
				contract: input.contract,
				majorDrift: verdict.drift === Drift.Major,
				minorDrift: verdict.drift === Drift.Minor,
				driftNote: verdict.driftNote,
				applies: ports.marksApply?.(data.flowVersionId) ?? ALL,
				blocking: blockingOpen(ports, data.taskId),
				ownerStep: ownerStep(route, verdict),
			}),
	);

	if (gate.passed) {
		await run.step("evaluate: pre-review clear", async () => {
			ports.store.clearReviewReturn(data.taskId);

			return true;
		});

		return {
			decision: input.decision,
			route,
			record: { ...gate.record, ...packetOf(verdict) },
		};
	}

	const back = sentBack(input, gate.reason);

	if (back.route.to === "rework") {
		const next = input.round + 1;

		// The core counter of this evaluation keys the row: a replay of the step does not count the return twice.
		await run.step("evaluate: return notice", async () => {
			ports.store.recordReviewReturn({
				taskId: data.taskId,
				reason: gate.reason,
				round: next,
				maxRounds: params.maxRounds,
				returnedAt: (ports.now ?? Date.now)(),
				counter: run.task.counter,
			});

			return true;
		});
		await run.step("evaluate: return comment", async () => {
			ports.comment(
				data.taskId,
				returnText(gate.reason, next, params.maxRounds),
				params.author,
			);

			return true;
		});
	}

	return { ...back, record: null };
};
