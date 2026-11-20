import { recordTokens } from "../usage/index.js";
import {
	builderOf,
	checkReviewer,
	type Reviewer,
	reviewerName,
} from "./ai-review-reviewers.js";
import { spawnReviewer } from "./ai-review-steps.js";
import {
	type Clock,
	type ReviewReply,
	readReply,
	waitForReviewer,
} from "./ai-review-wait.js";
import type { Ports } from "./ports.js";
import {
	type Gate,
	heldReason,
	reviewerDown,
	reviewerUp,
	threadError,
} from "./reviewer-gate.js";
import type { Run } from "./say.js";
import type { AiReviewParams } from "./types.js";

export type Reviewed = Extract<ReviewReply, { verdict: string }>;

// A verdict, who gave it, its thread, and why the reviewers before it did not run.
export type Verdicted = Reviewed & {
	reviewer: Reviewer;
	threadId: string;
	replaced: string[];
};

export const substituteLine = (reviewer: Reviewer, replaced: string[]) =>
	`Reviewed by the fallback reviewer ${reviewer.model}: the primary is unavailable - ${replaced.join("; ")}`;

type Input = Omit<
	Parameters<typeof spawnReviewer>[2],
	"params" | "reviewer" | "suffix"
> & {
	// Where a later probe of a reviewer that is down can run (ADR 0076).
	place?: Gate["place"];
};

// A later candidate's durable steps get their own names; the first keeps the old ones.
const suffixOf = (index: number) => (index === 0 ? "" : ` #${index + 1}`);

// Tries the reviewers in order and returns the first verdict. A reviewer is passed over when it is the
// builder's own model, its provider or model is not available, the thread cannot start (no host, no
// authorisation) or the thread ends as an error or is gone. Each is a fresh thread with no context of the
// builder. A reviewer that ran but did not finish (timeout, blocked approval) is not replaced: the
// review ran, only without an answer.
export const reviewWithFallback = async (
	ports: Ports,
	run: Run,
	params: AiReviewParams,
	reviewers: Reviewer[],
	clock: Clock,
	input: Input,
): Promise<Verdicted | { error: string }> => {
	const builder = builderOf(ports, run.task.data.threadId);
	const passedOver: string[] = [];
	const fails: string[] = [];

	for (const [index, reviewer] of reviewers.entries()) {
		const suffix = suffixOf(index);
		const name = reviewerName(reviewer);
		const gate: Gate = {
			prefix: "ai review",
			suffix,
			reviewer,
			machine: input.machineId,
			place: input.place ?? null,
		};
		// Known to be down: not spawned again within the hold, the next candidate reviews (ADR 0076).
		const held = await heldReason(ports, run, gate);

		if (held) {
			passedOver.push(held);
			fails.push(held);
			continue;
		}

		const checked = await run.step(`ai review: model${suffix}`, () =>
			checkReviewer(ports, reviewer, builder),
		);

		if ("skip" in checked) {
			await reviewerDown(ports, run, gate, checked.skip);
			passedOver.push(checked.skip);
			fails.push(checked.skip);
			continue;
		}

		const { place: _place, ...spawnInput } = input;
		const spawned = await spawnReviewer(ports, run, {
			...spawnInput,
			params,
			reviewer,
			suffix,
		});

		if ("error" in spawned) {
			await reviewerDown(ports, run, gate, spawned.error);
			passedOver.push(`${name}: failed to start (${spawned.error})`);
			fails.push(`could not start the reviewer: ${spawned.error}`);
			continue;
		}

		const { threadId } = spawned;
		const waited = await run.step(`ai review: wait${suffix}`, (signal) =>
			waitForReviewer(ports.agents, threadId, params, clock, signal),
		);

		await run.step(`tokens: ${threadId}`, () => recordTokens(ports, threadId));

		if (waited.outcome !== "idle") {
			await run.step(`ai review: stop${suffix}`, async () => {
				await ports.agents.stop(threadId).catch(() => {});

				return true;
			});

			const detail = waited.detail ? ` (${waited.detail})` : "";
			const ended = `the reviewer thread ${threadId} ended as ${waited.outcome}${detail}`;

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
				fails.push(ended);
				continue;
			}

			return { error: ended };
		}

		await reviewerUp(ports, run, gate);

		const reply = await run.step(`ai review: verdict${suffix}`, (signal) =>
			readReply(ports.agents, threadId, clock, signal),
		);

		return "error" in reply
			? reply
			: { ...reply, reviewer, threadId, replaced: passedOver };
	}

	// With one candidate the reason is its own; with several, all of them.
	return {
		error:
			reviewers.length === 1
				? (fails[0] ?? "no reviewer")
				: `no reviewer is available: ${passedOver.join("; ")}`,
	};
};
