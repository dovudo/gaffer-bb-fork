import { EVALUATOR_PRESET, VERDICT_TOOL } from "../evaluator/index.js";
import { LiveStatus, type Preset } from "../store/index.js";
import type { Reviewer } from "./ai-review-reviewers.js";
import { reviewDirOf, reviewerPreset } from "./ai-review-steps.js";
import type { Ports } from "./ports.js";
import { messageOf, type Run } from "./say.js";
import { serviceHidden } from "./service-hidden.js";
import type { SpawnTarget } from "./target.js";

export type Failed = { error: string };

// Errors become `{ error }` unless the step was aborted, so a stop still stops the launch.
export const guarded = <Value>(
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

export type Changes = { sha: string; files: string[] };

// What changed since base, through the git port only (so it works on a remote machine).
export const readChanges = (
	ports: Ports,
	run: Run,
	worktreePath: string,
	base: string,
) =>
	guarded(run, "evaluate: changes", async (signal): Promise<Changes> => {
		const sha = await ports.git.revParse("HEAD", worktreePath, signal);
		const files = (
			await ports.git.numstat(worktreePath, base, "HEAD", signal)
		).map((change) => change.path);

		return { sha, files };
	});

// The evaluator reads a detached copy next to the worktree, never the builder's own working copy. It is the
// directory of the AI review: the two never run at the same time and a stop already removes it.
export const prepareCopy = (
	ports: Ports,
	run: Run,
	worktreePath: string,
	sha: string,
	// The project's install command: the copy installs its own dependencies.
	install: string | null = null,
) =>
	guarded(run, "evaluate: workspace", async (signal) => {
		await ports.git.addDetachedWorktree(
			worktreePath,
			reviewDirOf(worktreePath),
			sha,
			signal,
			install,
		);

		return { ok: true as const };
	});

export const removeCopy = (ports: Ports, run: Run, worktreePath: string) =>
	guarded(run, "evaluate: cleanup", async (signal) => {
		await ports.git.removeWorktree(
			worktreePath,
			reviewDirOf(worktreePath),
			signal,
		);

		return { ok: true as const };
	});

const MAX_PROGRESS_READ = 60_000;

// The builder's PROGRESS.md as it is now; null when there is none.
export const readProgress = (ports: Ports, run: Run, directory: string) =>
	run.step("evaluate: progress", async (signal): Promise<string | null> => {
		try {
			const read = await ports.git.exec(
				"cat",
				["PROGRESS.md"],
				directory,
				signal,
			);

			return read.ok ? read.stdout.slice(-MAX_PROGRESS_READ) : null;
		} catch (error) {
			if (signal.aborted) {
				throw error;
			}

			return null;
		}
	});

export const evaluatorPreset = (
	reviewer: Reviewer,
	machineId: string | null,
): Preset => ({
	...reviewerPreset(reviewer, machineId),
	id: EVALUATOR_PRESET,
	name: EVALUATOR_PRESET,
});

type SpawnInput = {
	target: SpawnTarget;
	reviewer: Reviewer;
	// Added to the step names of a later candidate, so each attempt has its own durable steps.
	suffix: string;
	machineId: string | null;
	directory: string;
	prompt: string;
	round: number;
};

// Spawns the evaluator with the metadata that gives it (and only it) the verdict tool, then attaches it to the task.
export const spawnEvaluator = async (
	ports: Ports,
	run: Run,
	input: SpawnInput,
): Promise<{ threadId: string } | Failed> => {
	const { task } = input.target;
	const title = `Evaluate ${task.key} r${input.round}`;
	const spawned = await guarded(
		run,
		`evaluate: spawn${input.suffix}`,
		async () => {
			const hostId = await ports.agents.resolveHostId(input.machineId);

			if (!hostId) {
				throw new Error("no connected host to run the evaluator on");
			}

			const threadId = await ports.agents.spawn({
				projectId: input.target.bbProjectId,
				preset: evaluatorPreset(input.reviewer, input.machineId),
				title,
				prompt: input.prompt,
				worktreePath: input.directory,
				hostId,
				metadata: { gafferRole: EVALUATOR_PRESET, gafferTask: task.id },
				hidden: serviceHidden(ports, task.id),
			});

			return { threadId };
		},
	);

	if ("error" in spawned) {
		return spawned;
	}

	await guarded(run, `evaluate: attach${input.suffix}`, async () => {
		ports.store.attachThread({
			taskId: task.id,
			threadId: spawned.threadId,
			presetName: EVALUATOR_PRESET,
			title,
			liveStatus: LiveStatus.Starting,
		});

		return { ok: true as const };
	});

	return spawned;
};

export const NUDGE = `You have not handed over a verdict. Call the tool ${VERDICT_TOOL} now with the status and evidence of every criterion; if it refuses the report, fix the listed problems and call it again.`;
