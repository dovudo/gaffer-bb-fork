import { contextText, type Verdict, verdict } from "../evaluator/index.js";
import { recordTokens } from "../usage/index.js";
import {
	builderOf,
	checkReviewer,
	type Reviewer,
	reviewerName,
} from "./ai-review-reviewers.js";
import { type Clock, POLL_MS, waitForReviewer } from "./ai-review-wait.js";
import { NUDGE, spawnEvaluator } from "./evaluate-steps.js";
import type { Ports } from "./ports.js";
import {
	type Gate,
	heldReason,
	reviewerDown,
	reviewerUp,
	threadError,
} from "./reviewer-gate.js";
import type { Run } from "./say.js";
import type { SpawnTarget } from "./target.js";
import type { EvaluateParams } from "./types.js";

export type Evaluated = {
	verdict: Verdict;
	reviewer: Reviewer;
	threadId: string;
	replaced: string[];
};

type Input = {
	target: SpawnTarget;
	machineId: string | null;
	directory: string;
	prompt: string;
	round: number;
	pivoted: boolean;
	stalled: number;
	majorDrift: number;
	maxRounds: number;
	// Where a later probe of a reviewer that is down can run (ADR 0076).
	place?: Gate["place"];
};

const suffixOf = (index: number) => (index === 0 ? "" : ` #${index + 1}`);

// What the evaluator left through its tool: the verdict, or null when it left none.
const stored = (ports: Ports, run: Run, name: string, threadId: string) =>
	run.step(name, async (): Promise<Verdict | null> => {
		const row = ports.store.getVerdictData(run.task.data.taskId);

		return row?.threadId === threadId && row.body !== null
			? verdict.parse(JSON.parse(row.body))
			: null;
	});

// Tries the evaluators in order and returns the first verdict. A candidate is passed over when it is the builder's
// own model, its provider or model is not available, the thread cannot start, ends as an error or is gone, or ends
// twice without a verdict. A thread that ran but did not finish (timeout, blocked approval) is not replaced.
export const evaluateWithFallback = async (
	ports: Ports,
	run: Run,
	params: EvaluateParams,
	candidates: Reviewer[],
	clock: Clock,
	input: Input,
): Promise<Evaluated | { error: string }> => {
	const builder = builderOf(ports, run.task.data.threadId);
	const passedOver: string[] = [];
	const limits = {
		waitSeconds: params.waitSeconds,
		approvalGraceSeconds: params.approvalGraceSeconds,
	};

	for (const [index, reviewer] of candidates.entries()) {
		const suffix = suffixOf(index);
		const name = reviewerName(reviewer);
		const gate: Gate = {
			prefix: "evaluate",
			suffix,
			reviewer,
			machine: input.machineId,
			place: input.place ?? null,
		};
		// Known to be down: not spawned again within the hold, the next candidate judges (ADR 0076).
		const held = await heldReason(ports, run, gate);

		if (held) {
			passedOver.push(held);
			continue;
		}

		const checked = await run.step(`evaluate: model${suffix}`, () =>
			checkReviewer(ports, reviewer, builder),
		);

		if ("skip" in checked) {
			await reviewerDown(ports, run, gate, checked.skip);
			passedOver.push(checked.skip);
			continue;
		}

		const { place: _place, ...spawnInput } = input;
		const spawned = await spawnEvaluator(ports, run, {
			...spawnInput,
			target: input.target,
			reviewer,
			suffix,
		});

		if ("error" in spawned) {
			await reviewerDown(ports, run, gate, spawned.error);
			passedOver.push(`${name}: failed to start (${spawned.error})`);
			continue;
		}

		const { threadId } = spawned;

		await run.step(`evaluate: arm${suffix}`, async () => {
			ports.store.armVerdict(
				run.task.data.taskId,
				threadId,
				contextText({
					round: input.round,
					pivoted: input.pivoted,
					stalled: input.stalled,
					majorDrift: input.majorDrift,
					maxRounds: input.maxRounds,
				}),
			);

			return true;
		});

		const wait = (label: string) =>
			run.step(`evaluate: ${label}${suffix}`, (signal) =>
				waitForReviewer(ports.agents, threadId, limits, clock, signal),
			);
		const waited = await wait("wait");

		await run.step(`tokens: ${threadId}`, () => recordTokens(ports, threadId));

		if (waited.outcome !== "idle") {
			await run.step(`evaluate: stop${suffix}`, async () => {
				await ports.agents.stop(threadId).catch(() => {});

				return true;
			});

			const detail = waited.detail ? ` (${waited.detail})` : "";

			if (waited.outcome === "error") {
				await reviewerDown(
					ports,
					run,
					gate,
					await threadError(ports, run, gate, threadId),
				);
			}

			if (waited.outcome === "error" || waited.outcome === "gone") {
				passedOver.push(`${name}: the thread ended as ${waited.outcome}`);
				continue;
			}

			return {
				error: `the evaluator thread ${threadId} ended as ${waited.outcome}${detail}`,
			};
		}

		await reviewerUp(ports, run, gate);

		const first = await stored(
			ports,
			run,
			`evaluate: verdict${suffix}`,
			threadId,
		);

		if (first) {
			return { verdict: first, reviewer, threadId, replaced: passedOver };
		}

		// bb may still report the thread idle for a moment after the message: let it start before the next look.
		await run.step(`evaluate: nudge${suffix}`, async (signal) => {
			await ports.agents.send(threadId, NUDGE);
			await clock.sleep(POLL_MS, signal);

			return true;
		});

		const again =
			(await wait("wait again")).outcome === "idle"
				? await stored(ports, run, `evaluate: verdict again${suffix}`, threadId)
				: null;

		if (again) {
			return { verdict: again, reviewer, threadId, replaced: passedOver };
		}

		await run.step(`evaluate: stop again${suffix}`, async () => {
			await ports.agents.stop(threadId).catch(() => {});

			return true;
		});
		passedOver.push(`${name}: gave no verdict`);
	}

	return {
		error:
			candidates.length === 1
				? (passedOver[0] ?? "no evaluator")
				: `no evaluator is available: ${passedOver.join("; ")}`,
	};
};
