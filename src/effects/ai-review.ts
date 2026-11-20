import type { Effect, Result } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { compactFindings, isDocsOnly } from "../review/index.js";
import { reviewersOf } from "./ai-review-reviewers.js";
import {
	reviewWithFallback,
	substituteLine,
	type Verdicted,
} from "./ai-review-run.js";
import {
	prepareWorkspace,
	readDiff,
	removeWorkspace,
	reviewComment,
} from "./ai-review-steps.js";
import { type Clock, realClock } from "./ai-review-wait.js";
import { baseRefOf } from "./base-ref.js";
import { stopIfOver } from "./budget.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import { readSettings } from "./settings.js";
import { needsHuman } from "./shared.js";
import { spawnTarget } from "./target.js";
import type { AiReviewParams } from "./types.js";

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
		`**AI review did not run.** ${reason}. The task is unchecked and waits for your decision.`,
	);

	const parked = needsHuman(`AI review did not run: ${reason}`);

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
	reply: Verdicted,
	sha: string,
): Promise<Result<BoardData>> => {
	const label = `AI review (${reply.reviewer.model}), round ${round}/${params.maxRounds}`;
	const lead = reply.summary ? `Summary: ${reply.summary}\n\n` : "";
	// A review by a fallback says so, with why the earlier reviewers did not run (ADR 0043).
	const substitute =
		reply.replaced.length > 0
			? `${substituteLine(reply.reviewer, reply.replaced)}\n\n`
			: "";
	const say = (verdict: string) =>
		reviewComment(
			ports,
			run,
			params.author,
			`${substitute}**${label}: ${verdict}.**\n\n${lead}${reply.findings}`,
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
			`AI review: blocking findings remain after ${round} of ${params.maxRounds} rounds: ${short}`,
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
			const diff = await readDiff(
				ports,
				run,
				worktreePath,
				baseRefOf(settings),
			);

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
				settings.install,
			);

			if ("error" in workspace) {
				return unavailable(
					ports,
					run,
					params,
					`could not prepare the reviewer's checkout: ${workspace.error}`,
				);
			}

			const reply = await reviewWithFallback(
				ports,
				run,
				params,
				reviewersOf(params),
				clock,
				{
					target,
					machineId: target.preset.machineId,
					place: {
						bbProjectId: target.bbProjectId,
						path: settings.repoPath ?? target.worktreePath,
					},
					base: settings.base,
					diff,
					round,
				},
			);

			await removeWorkspace(ports, run, worktreePath);

			if ("error" in reply) {
				return unavailable(ports, run, params, reply.error);
			}

			// The reviewer's turn may have used up the task's budget: its verdict is kept as a comment, not applied.
			const over = await stopIfOver(ports, run, settings, reply.threadId);

			if (over) {
				await reviewComment(
					ports,
					run,
					params.author,
					`**AI review (${reply.reviewer.model}): ${reply.verdict}, not applied: the task's token budget is used up.**\n\n${reply.findings}`,
				);

				return over;
			}

			return decide(ports, run, params, round, task.key, reply, diff.sha);
		},
	});

export const aiReviewEffect = aiReviewEffectWith(realClock);
