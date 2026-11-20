import { buildReviewPrompt } from "../review/index.js";
import { LiveStatus, type Preset } from "../store/index.js";
import type { Reviewer } from "./ai-review-reviewers.js";
import type { Ports } from "./ports.js";
import { messageOf, type Run } from "./say.js";
import { serviceHidden } from "./service-hidden.js";
import type { SpawnTarget } from "./target.js";
import type { AiReviewParams } from "./types.js";

export type Failed = { error: string };
export type Diff = { sha: string; files: string[]; diffStat: string };

// Errors become `{ error }` unless the step was aborted, so a stop still stops the launch.
const guarded = <Value>(
	run: Run,
	name: string,
	work: (signal: AbortSignal) => Promise<Value>,
): Promise<Value | Failed> =>
	run.step(name, async (signal): Promise<Value | Failed> => {
		try {
			return await work(signal);
		} catch (error) {
			if (signal.aborted) {
				throw error;
			}

			return { error: messageOf(error) };
		}
	});

// The reviewed commit and what changed since base, through the git port only.
export const readDiff = (
	ports: Ports,
	run: Run,
	worktreePath: string,
	base: string,
) =>
	guarded(run, "ai review: diff", async (signal): Promise<Diff> => {
		const { git } = ports;
		const sha = await git.revParse("HEAD", worktreePath, signal);
		const files = (await git.numstat(worktreePath, base, "HEAD", signal)).map(
			(change) => change.path,
		);
		const diffStat = (await git.diffStat(worktreePath, base, signal)).slice(
			0,
			1500,
		);

		return { sha, files, diffStat };
	});

// The reviewer's checkout: next to the task's worktree, on the same machine, detached at the reviewed commit.
export const reviewDirOf = (worktreePath: string) =>
	`${worktreePath.replace(/\/+$/, "")}.ai-review`;

export const prepareWorkspace = (
	ports: Ports,
	run: Run,
	worktreePath: string,
	sha: string,
	// The project's install command: the copy installs its own dependencies.
	install: string | null = null,
) =>
	guarded(run, "ai review: workspace", async (signal) => {
		await ports.git.addDetachedWorktree(
			worktreePath,
			reviewDirOf(worktreePath),
			sha,
			signal,
			install,
		);

		return { ok: true as const };
	});

export const removeWorkspace = (ports: Ports, run: Run, worktreePath: string) =>
	guarded(run, "ai review: cleanup", async (signal) => {
		await ports.git.removeWorktree(
			worktreePath,
			reviewDirOf(worktreePath),
			signal,
		);

		return { ok: true as const };
	});

// The reviewer as a preset: the chosen model, on the machine of the project's agent.
export const reviewerPreset = (
	reviewer: Reviewer,
	machineId: string | null,
): Preset => ({
	id: "ai-review",
	name: "ai-review",
	providerId: reviewer.provider,
	modelId: reviewer.model,
	reasoningLevel: reviewer.reasoning,
	permissionMode: reviewer.permission,
	environmentKind: "unmanaged",
	baseBranch: null,
	machineId,
	instructions: "",
});

type SpawnInput = {
	target: SpawnTarget;
	params: AiReviewParams;
	reviewer: Reviewer;
	// Added to the step names of a later candidate, so each attempt has its own durable steps.
	suffix: string;
	machineId: string | null;
	base: string;
	diff: Diff;
	round: number;
};

// The owner's answered questions of the task: decisions the reviewer must respect.
const answeredOf = (ports: Ports, taskId: string) =>
	ports.store
		.listOwnerQuestions(taskId)
		.flatMap((item) =>
			item.answer === null
				? []
				: [{ question: item.question, answer: item.answer }],
		);

export const spawnReviewer = async (
	ports: Ports,
	run: Run,
	{
		target,
		params,
		reviewer,
		suffix,
		machineId,
		base,
		diff,
		round,
	}: SpawnInput,
): Promise<{ threadId: string } | Failed> => {
	const { task } = target;
	const title = `AI review ${task.key} r${round}`;
	const spawned = await guarded(run, `ai review: spawn${suffix}`, async () => {
		const hostId = await ports.agents.resolveHostId(machineId);

		if (!hostId) {
			throw new Error("no connected host to run the reviewer on");
		}

		const threadId = await ports.agents.spawn({
			projectId: target.bbProjectId,
			preset: reviewerPreset(reviewer, machineId),
			title,
			prompt: buildReviewPrompt({
				key: task.key,
				title: task.title,
				description: task.description.slice(0, 4000),
				base,
				sha: diff.sha.slice(0, 12),
				round,
				maxRounds: params.maxRounds,
				diffStat: diff.diffStat,
				decisions: answeredOf(ports, task.id),
			}),
			worktreePath: reviewDirOf(target.worktreePath),
			hostId,
			hidden: serviceHidden(ports, task.id),
		});

		return { threadId };
	});

	if ("error" in spawned) {
		return spawned;
	}

	// Attached so the thread shows on the task and a stop or cancel stops it too.
	await guarded(run, `ai review: attach${suffix}`, async () => {
		ports.store.attachThread({
			taskId: task.id,
			threadId: spawned.threadId,
			presetName: "ai-review",
			title,
			liveStatus: LiveStatus.Starting,
		});

		return { ok: true as const };
	});

	return spawned;
};

// A durable comment signed by the reviewer.
export const reviewComment = (
	ports: Ports,
	run: Run,
	author: string,
	body: string,
) =>
	run.step("ai review: comment", async () => {
		ports.comment(run.task.data.taskId, body, author);

		return true;
	});
