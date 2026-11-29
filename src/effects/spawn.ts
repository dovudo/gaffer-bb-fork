import { readContract } from "../contract/index.js";
import {
	autonomyRules,
	BUILDER_ROLE,
	ownerAnswersOf,
	type Round,
	seedPrompt,
} from "../prompt/index.js";
import { Autonomy, type Settings, ThreadsMode } from "../settings/index.js";
import { LiveStatus } from "../store/index.js";
import { linkProblem } from "./link-guard.js";
import type { Ports } from "./ports.js";
import { messageOf, type Run, say } from "./say.js";
import { spawnTarget } from "./target.js";
import { stageChoice } from "./task-preset.js";

// The owner's answers to this task's questions join a fresh round's prompt (ADR 0057); none, no change.
const withAnswers = (
	round: Round,
	questions: Parameters<typeof ownerAnswersOf>[0],
): Round => {
	const answers = ownerAnswersOf(questions);

	return answers.length === 0 ? round : { ...round, answers };
};

export type Spawned = { threadId: string } | { error: string };

type Options = {
	extra: string;
	model?: string;
	title?: string;
	// The stage's preset (a block param); without it the project's preset. The task's own preset wins (ADR 0090).
	preset?: string;
	// A service thread (the investigator) starts hidden when the project tidies threads (ADR 0072).
	service?: boolean;
	// `builder`: the thread builds the task, so it gets the autonomy rules when the project asks for them.
	builder?: boolean;
	// A fresh round of the evaluator loop (ADR 0052): the seed names the round and carries the evaluator's instructions.
	round?: Round;
};

// Spawns an agent in the task's worktree, then attaches the thread to the task.
export const spawnAgent = async (
	ports: Ports,
	run: Run,
	settings: Settings,
	options: Options,
): Promise<Spawned> => {
	const { store } = ports;
	const chosen = stageChoice(
		store.taskPresetOverride(run.task.data.taskId),
		options,
	);
	const target = spawnTarget(ports, run.task.data, settings, chosen.preset);

	if ("error" in target) {
		return { error: target.error };
	}

	const problem = await linkProblem(ports, run, settings);

	if (problem) {
		return { error: problem };
	}

	const { task, project, preset } = target;
	const title = options.title ?? `${task.key} · ${task.title}`;
	const autonomous = options.builder && settings.autonomy === Autonomy.Strict;
	const contract = options.builder ? readContract(store, task.id) : undefined;

	const spawned = await run.step("spawn", async (): Promise<Spawned> => {
		try {
			const hostId = await ports.agents.resolveHostId(preset.machineId);

			if (!hostId) {
				return { error: "no connected host to run the agent on" };
			}

			const threadId = await ports.agents.spawn({
				projectId: target.bbProjectId,
				preset,
				...(chosen.model === undefined ? {} : { model: chosen.model }),
				title,
				prompt: seedPrompt({
					task,
					project,
					comments: store.listComments(task.id),
					presetInstructions: preset.instructions,
					extraInstructions: options.extra,
					...(autonomous ? { autonomy: autonomyRules(task.key) } : {}),
					...(contract ? { contract } : {}),
					...(options.builder && settings.runbook
						? { runbook: settings.runbook }
						: {}),
					...(options.round
						? {
								round: withAnswers(
									options.round,
									store.listOwnerQuestions(task.id),
								),
							}
						: {}),
				}),
				worktreePath: target.worktreePath,
				hostId,
				...(options.service
					? { hidden: settings.threads === ThreadsMode.Tidy }
					: {}),
				...(autonomous
					? {
							metadata: {
								role: BUILDER_ROLE,
								autonomy: settings.autonomy,
								taskKey: task.key,
							},
						}
					: {}),
			});

			return { threadId };
		} catch (error) {
			return { error: messageOf(error) };
		}
	});

	if ("error" in spawned) {
		return spawned;
	}

	const attached = await run.step("attach", async (): Promise<Spawned> => {
		try {
			store.attachThread({
				taskId: task.id,
				threadId: spawned.threadId,
				presetName: preset.name,
				title,
				liveStatus: LiveStatus.Starting,
			});

			return spawned;
		} catch (error) {
			await ports.agents.stop(spawned.threadId).catch(() => {});

			return { error: `could not attach the thread: ${messageOf(error)}` };
		}
	});

	if ("threadId" in attached) {
		await say(ports, run, `dispatched to ${preset.name}`);
	}

	return attached;
};
