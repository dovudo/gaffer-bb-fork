import type { Effect, Result } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { pickModel } from "../import/index.js";
import {
	AUTHOR,
	type Plan,
	PlanStatus,
	PROPOSE_TOOL,
	plannerPrompt,
	readRecord,
	updateRecord,
} from "../plan/index.js";
import { type Clock, realClock, waitForReviewer } from "./ai-review-wait.js";
import { linkProblem } from "./link-guard.js";
import {
	prepareWorkspace,
	removeWorkspace,
	spawnPlanner,
} from "./plan-steps.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import { readSettings } from "./settings.js";
import { needsHuman } from "./shared.js";
import type { PlanParams } from "./types.js";

const WAIT_SECONDS = 1800;
const APPROVAL_GRACE_SECONDS = 180;
const NUDGE = `You have not handed over a valid plan. Call the tool ${PROPOSE_TOOL} with summary and tasks now; if it refuses the plan, fix the listed problems and call it again.`;

const comment = (ports: Ports, run: Run, body: string) =>
	run.step(`planner: note ${body.slice(0, 60)}`, async () => {
		ports.comment(run.task.data.taskId, body, AUTHOR);

		return true;
	});

// The plan could not be made: recorded for the person, the epic waits in needs_human.
const failed = async (
	ports: Ports,
	run: Run,
	reason: string,
): Promise<Result<BoardData>> => {
	await run.step("planner: failed", async () => {
		updateRecord(ports.store, run.task.data.taskId, (record) => ({
			...record,
			status: PlanStatus.Failed,
			error: reason,
		}));

		return true;
	});
	await comment(ports, run, `**No plan received.** ${reason}`);

	return needsHuman(`No plan received: ${reason}`);
};

const wait = (ports: Ports, run: Run, clock: Clock, name: string, id: string) =>
	run.step(name, (signal) =>
		waitForReviewer(
			ports.agents,
			id,
			{
				waitSeconds: WAIT_SECONDS,
				approvalGraceSeconds: APPROVAL_GRACE_SECONDS,
			},
			clock,
			signal,
		),
	);

const draftOf = (ports: Ports, run: Run, name: string) =>
	run.step(
		name,
		async () => readRecord(ports.store, run.task.data.taskId)?.draft ?? null,
	);

type Collected = { draft: Plan } | { error: string };

// Waits for the planner to stop, then reads what the tool recorded. A planner that stops without a valid
// plan is asked once more in the same thread; a second miss is the person's problem.
const collect = async (
	ports: Ports,
	run: Run,
	clock: Clock,
	threadId: string,
): Promise<Collected> => {
	const first = await wait(ports, run, clock, "planner: wait", threadId);

	if (first.outcome !== "idle") {
		return {
			error: `the planner thread ${threadId} ended as ${first.outcome}`,
		};
	}

	const draft = await draftOf(ports, run, "planner: draft");

	if (draft) {
		return { draft };
	}

	await run.step("planner: nudge", async () => {
		await ports.agents.send(threadId, NUDGE);

		return true;
	});

	const second = await wait(ports, run, clock, "planner: wait again", threadId);
	const again =
		second.outcome === "idle"
			? await draftOf(ports, run, "planner: draft again")
			: null;

	return again
		? { draft: again }
		: { error: "the planner did not hand over a valid plan" };
};

// Goal → plan. Steps: settings, model, start, workspace, spawn, attach, wait, draft, [nudge, wait, draft], cleanup.
// The tool (src/plan/propose.ts) validates and stores the plan; this effect only waits and reads it.
export const planEffectWith =
	(clock: Clock) =>
	(ports: Ports, params: PlanParams): Effect<BoardData> => ({
		run: async (run) => {
			const { taskId } = run.task.data;
			const task = ports.store.getTaskById(taskId);
			const project = task && ports.store.getProject(task.projectId);

			if (!task || !project || !readRecord(ports.store, taskId)) {
				return needsHuman("planner: the task has no goal to plan");
			}

			const read = await readSettings(ports, run);

			if ("error" in read) {
				return failed(ports, run, read.error);
			}

			if (!project.bbProjectId) {
				return failed(
					ports,
					run,
					`project ${project.name} is not linked to a bb project`,
				);
			}

			const problem = await linkProblem(ports, run, read.settings);

			if (problem) {
				return failed(ports, run, problem);
			}

			const picked = await run.step("planner: model", async () =>
				pickModel(await ports.plans.models(), ports.plans.catalog),
			);

			if (!picked.ok) {
				return failed(ports, run, `planner unavailable: ${picked.error}`);
			}

			const maxTasks = await run.step("planner: limits", () =>
				ports.plans.maxTasks(),
			);
			const record = await run.step("planner: start", async () =>
				updateRecord(ports.store, taskId, (current) => ({
					...current,
					status: PlanStatus.Planning,
					draft: null,
					threadId: null,
					error: null,
					model: picked.choice,
				})),
			);
			const workspace = await prepareWorkspace(ports, run, read.settings);

			if ("error" in workspace) {
				return failed(ports, run, `working copy: ${workspace.error}`);
			}

			const outcome = await plan(ports, run, clock, {
				input: {
					taskId,
					bbProjectId: project.bbProjectId,
					title: `Plan ${task.key} r${record.round}`,
					prompt: plannerPrompt({
						key: task.key,
						projectName: project.name,
						record,
						maxTasks,
						directory: workspace.directory,
					}),
					choice: picked.choice,
					machineId: read.settings.machineId,
					directory: workspace.directory,
				},
			});

			const cleaned = await removeWorkspace(ports, run, workspace);

			if ("error" in cleaned) {
				await comment(
					ports,
					run,
					`Planner copy ${workspace.directory} not removed: ${cleaned.error}`,
				);
			}

			if ("error" in outcome) {
				return failed(ports, run, outcome.error);
			}

			await run.step("planner: ready", async () => {
				updateRecord(ports.store, taskId, (current) => ({
					...current,
					status: PlanStatus.Review,
					draft: outcome.draft,
				}));
				ports.comment(
					taskId,
					`**Plan ready** (${picked.choice.provider}/${picked.choice.model}, round ${record.round}): ${outcome.draft.tasks.length} task(s). Review and approve it, or send it back with a comment.\n\n${outcome.draft.summary}`,
					AUTHOR,
				);

				return true;
			});

			return {
				data: (latest) => ({ ...latest, reason: null }),
				goto: params.review,
			};
		},
	});

type Inputs = { input: Parameters<typeof spawnPlanner>[2] };

// Spawn, record the thread, wait and read. No catch-all: an aborted step (a stop or cancel) must stop the launch.
const plan = async (
	ports: Ports,
	run: Run,
	clock: Clock,
	inputs: Inputs,
): Promise<Collected> => {
	const spawned = await spawnPlanner(ports, run, inputs.input);

	if ("error" in spawned) {
		return { error: `could not start the planner: ${spawned.error}` };
	}

	await run.step("planner: thread", async () => {
		updateRecord(ports.store, inputs.input.taskId, (current) => ({
			...current,
			threadId: spawned.threadId,
		}));

		return true;
	});

	return collect(ports, run, clock, spawned.threadId);
};

export const planEffect = planEffectWith(realClock);
