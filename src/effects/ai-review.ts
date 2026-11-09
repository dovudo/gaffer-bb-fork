import type { Effect, Result } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { compactFindings, isDocsOnly } from "../review/index.js";
import {
	prepareWorkspace,
	readDiff,
	removeWorkspace,
	reviewComment,
	spawnReviewer,
} from "./ai-review-steps.js";
import {
	type Clock,
	type ReviewReply,
	readReply,
	realClock,
	waitForReviewer,
} from "./ai-review-wait.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import { readSettings } from "./settings.js";
import { needsHuman } from "./shared.js";
import { spawnTarget } from "./target.js";
import type { AiReviewParams } from "./types.js";

type Reviewed = Extract<ReviewReply, { verdict: string }>;

// The review could not run. By default a person decides; `onUnavailable: "pass"` goes on unchecked.
const unavailable = async (
	ports: Ports,
	run: Run,
	params: AiReviewParams,
	reason: string,
): Promise<Result<BoardData>> => {
	if (params.onUnavailable === "pass") {
		await reviewComment(
			ports,
			run,
			params.author,
			`**AI review unavailable.** ${reason}. The task goes to human review unchecked.`,
		);

		return {
			data: (latest) => ({
				...latest,
				aiReviewRound: null,
				aiVerdict: null,
				reason: null,
			}),
			goto: params.pass,
		};
	}

	await reviewComment(
		ports,
		run,
		params.author,
		`**AI-ревью не выполнено.** ${reason}. Задача не проверена и ждёт вашего решения.`,
	);

	const parked = needsHuman(`AI-ревью не выполнено: ${reason}`);

	return {
		...parked,
		data: (latest) => ({
			...(parked.data ? parked.data(latest) : latest),
			aiReviewRound: null,
			aiVerdict: null,
		}),
	};
};

const decide = async (
	ports: Ports,
	run: Run,
	params: AiReviewParams,
	round: number,
	key: string,
	reply: Reviewed,
	sha: string,
): Promise<Result<BoardData>> => {
	const label = `AI review (${params.model}), round ${round}/${params.maxRounds}`;
	const lead = reply.summary ? `Summary: ${reply.summary}\n\n` : "";
	const say = (verdict: string) =>
		reviewComment(
			ports,
			run,
			params.author,
			`**${label}: ${verdict}.**\n\n${lead}${reply.findings}`,
		);

	if (reply.verdict === "PASS") {
		await say("passed");

		return {
			data: (latest) => ({
				...latest,
				aiReviewRound: null,
				aiVerdict: { sha, verdict: "passed" },
				reason: null,
			}),
			goto: params.pass,
		};
	}

	const short = compactFindings(reply.findings);

	if (round >= params.maxRounds) {
		await say("still has blocking findings, so it is left to you");

		const parked = needsHuman(
			`AI-ревью: после ${round} из ${params.maxRounds} кругов остались блокирующие замечания: ${short}`,
		);

		return {
			...parked,
			data: (latest) => ({
				...(parked.data ? parked.data(latest) : latest),
				aiReviewRound: null,
				aiVerdict: null,
			}),
		};
	}

	await say("changes requested");

	const reason =
		`AI review round ${round}/${params.maxRounds}: ${short} (full text: bb gaffer-bb show ${key})`.slice(
			0,
			480,
		);

	return {
		data: (latest) => ({
			...latest,
			aiReviewRound: round,
			aiVerdict: null,
			reason,
		}),
		goto: params.fail,
	};
};

// The built-in cross-model review between verify and the human review (port of review/ai-review.mjs).
// Steps: settings, diff, [workspace, spawn, attach, wait, stop?, verdict, cleanup], comment.
export const aiReviewEffectWith =
	(clock: Clock) =>
	(ports: Ports, params: AiReviewParams): Effect<BoardData> => ({
		run: async (run) => {
			const { data } = run.task;
			const round = (data.aiReviewRound ?? 0) + 1;
			const read = await readSettings(ports, run);

			if ("error" in read) {
				return unavailable(ports, run, params, read.error);
			}

			const { settings } = read;
			const target = spawnTarget(ports, data, settings);

			if ("error" in target) {
				return unavailable(ports, run, params, target.error);
			}

			const { worktreePath, task } = target;
			const diff = await readDiff(ports, run, worktreePath, settings.base);

			if ("error" in diff) {
				return unavailable(
					ports,
					run,
					params,
					`could not read the diff: ${diff.error}`,
				);
			}

			if (
				params.skipDocsOnly &&
				isDocsOnly(diff.files, params.docsOnlyPatterns)
			) {
				await reviewComment(
					ports,
					run,
					params.author,
					`**AI review skipped: documentation only.**\n\nSummary: Only documentation changed (${diff.files.slice(0, 5).join(", ")}), so no independent review was run.`,
				);

				return {
					data: (latest) => ({
						...latest,
						aiReviewRound: null,
						aiVerdict: { sha: diff.sha, verdict: "skipped_docs" },
						reason: null,
					}),
					goto: params.pass,
				};
			}

			const workspace = await prepareWorkspace(
				ports,
				run,
				worktreePath,
				diff.sha,
			);

			if ("error" in workspace) {
				return unavailable(
					ports,
					run,
					params,
					`could not prepare the reviewer's checkout: ${workspace.error}`,
				);
			}

			const reply = await review(ports, run, params, clock, {
				target,
				machineId: target.preset.machineId,
				base: settings.base,
				diff,
				round,
			});

			await removeWorkspace(ports, run, worktreePath);

			return "error" in reply
				? unavailable(ports, run, params, reply.error)
				: decide(ports, run, params, round, task.key, reply, diff.sha);
		},
	});

const review = async (
	ports: Ports,
	run: Run,
	params: AiReviewParams,
	clock: Clock,
	input: Omit<Parameters<typeof spawnReviewer>[2], "params">,
): Promise<ReviewReply> => {
	const spawned = await spawnReviewer(ports, run, { ...input, params });

	if ("error" in spawned) {
		return { error: `could not start the reviewer: ${spawned.error}` };
	}

	const { threadId } = spawned;
	const waited = await run.step("ai review: wait", (signal) =>
		waitForReviewer(ports.agents, threadId, params, clock, signal),
	);

	if (waited.outcome !== "idle") {
		await run.step("ai review: stop", async () => {
			await ports.agents.stop(threadId).catch(() => {});

			return true;
		});

		const detail = waited.detail ? ` (${waited.detail})` : "";

		return {
			error: `the reviewer thread ${threadId} ended as ${waited.outcome}${detail}`,
		};
	}

	return run.step("ai review: verdict", (signal) =>
		readReply(ports.agents, threadId, clock, signal),
	);
};

export const aiReviewEffect = aiReviewEffectWith(realClock);
