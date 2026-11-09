import type { ModelChoice } from "../import/index.js";
import { PLANNER_PRESET } from "../plan/index.js";
import type { Settings } from "../settings/index.js";
import { LiveStatus, type Preset } from "../store/index.js";
import { baseRefOf, fetchBase } from "./base-ref.js";
import type { Ports } from "./ports.js";
import { messageOf, type Run } from "./say.js";

export type Failed = { error: string };
export type Workspace = { directory: string; repoPath: string | null };

const quoted = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;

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

// The planner's own checkout: a detached copy of the base next to the worktrees, so a planner that ignores
// "read only" cannot touch the repository's working tree. A project without a repository gets an empty directory.
export const prepareWorkspace = (ports: Ports, run: Run, settings: Settings) =>
	guarded(run, "planner: workspace", async (signal): Promise<Workspace> => {
		const located = await ports.projects.locate(run.task.data.taskId, signal);
		const directory = `${settings.worktreeRoot.replace(/\/+$/, "")}/${located.key}.plan`;
		const repoPath = located.repoPath ?? settings.repoPath;

		if (!repoPath) {
			const made = await ports.git.run(
				`mkdir -p ${quoted(directory)}`,
				"/",
				signal,
			);

			if (!made.ok) {
				throw new Error(made.output.trim() || "mkdir failed");
			}

			return { directory, repoPath: null };
		}

		await fetchBase(ports, repoPath, settings, signal);

		const sha = await ports.git.revParse(baseRefOf(settings), repoPath, signal);

		await ports.git.addDetachedWorktree(repoPath, directory, sha, signal);

		return { directory, repoPath };
	});

export const removeWorkspace = (ports: Ports, run: Run, workspace: Workspace) =>
	guarded(run, "planner: cleanup", async (signal) => {
		if (workspace.repoPath) {
			await ports.git.removeWorktree(
				workspace.repoPath,
				workspace.directory,
				signal,
			);
		} else {
			await ports.git.run(`rm -rf ${quoted(workspace.directory)}`, "/", signal);
		}

		return { ok: true as const };
	});

// The planner as a preset: the picked model, strong reasoning, on the project's machine.
export const plannerPreset = (
	choice: ModelChoice,
	machineId: string | null,
): Preset => ({
	id: PLANNER_PRESET,
	name: PLANNER_PRESET,
	providerId: choice.provider,
	modelId: choice.model,
	reasoningLevel: "high",
	permissionMode: "auto",
	environmentKind: "unmanaged",
	baseBranch: null,
	machineId,
	instructions: "",
});

type SpawnInput = {
	taskId: string;
	bbProjectId: string;
	title: string;
	prompt: string;
	choice: ModelChoice;
	machineId: string | null;
	directory: string;
};

// Spawns the planner with the metadata that gives it (and only it) the plan tool, then attaches it to the epic.
export const spawnPlanner = async (
	ports: Ports,
	run: Run,
	input: SpawnInput,
): Promise<{ threadId: string } | Failed> => {
	const spawned = await guarded(run, "planner: spawn", async () => {
		const hostId = await ports.agents.resolveHostId(input.machineId);

		if (!hostId) {
			throw new Error("no connected host to run the planner on");
		}

		const threadId = await ports.agents.spawn({
			projectId: input.bbProjectId,
			preset: plannerPreset(input.choice, input.machineId),
			title: input.title,
			prompt: input.prompt,
			worktreePath: input.directory,
			hostId,
			metadata: { gafferRole: PLANNER_PRESET, gafferEpic: input.taskId },
		});

		return { threadId };
	});

	if ("error" in spawned) {
		return spawned;
	}

	await guarded(run, "planner: attach", async () => {
		ports.store.attachThread({
			taskId: input.taskId,
			threadId: spawned.threadId,
			presetName: PLANNER_PRESET,
			title: input.title,
			liveStatus: LiveStatus.Starting,
		});

		return { ok: true as const };
	});

	return spawned;
};
