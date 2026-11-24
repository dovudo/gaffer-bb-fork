import path from "node:path";
import type { Effect } from "gaffer";
import { type BoardData, resetEvaluation } from "../flow/index.js";
import { linkProblem } from "./link-guard.js";
import { machineAware } from "./machine-aware.js";
import { linkLost, waitForMachine } from "./machine-wait.js";
import type { Ports } from "./ports.js";
import { messageOf, say } from "./say.js";
import { readSettings } from "./settings.js";
import { needsHuman } from "./shared.js";
import type { WorkdirParams } from "./types.js";

const quoted = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;

// A task's own directory without git: <worktreeRoot>/<key>, made on the project's machine. The task needs
// no repository; build then runs the agent there with plain rules (no branch, no commits).
export const workdirEffect = (
	ports: Ports,
	{ next }: WorkdirParams,
): Effect<BoardData> =>
	machineAware(ports, {
		run: async (run) => {
			const { taskId } = run.task.data;

			try {
				const read = await readSettings(ports, run);

				if ("error" in read) {
					throw new Error(read.error);
				}

				const problem = await linkProblem(ports, run, read.settings);

				if (problem) {
					await say(ports, run, problem);

					return needsHuman(problem);
				}

				const task = ports.store.getTaskById(taskId);

				if (!task) {
					throw new Error(`task ${taskId} not found`);
				}

				const directory = path.posix.join(read.settings.worktreeRoot, task.key);
				const made = await run.step("make directory", (signal) =>
					ports.git.run(`mkdir -p ${quoted(directory)}`, "/", signal),
				);

				if (!made.ok) {
					throw new Error(made.output.trim() || "mkdir failed");
				}

				await say(ports, run, `working directory ${directory} (no git)`);

				return {
					data: ({ threadId: _previous, ...latest }) => ({
						...resetEvaluation(latest),
						worktreePath: directory,
						noGit: true,
						attempts: 0,
						reason: null,
					}),
					goto: next,
				};
			} catch (error) {
				const message = messageOf(error);

				// A lost link is not the task's fault: it waits for the machine and goes on by itself (ADR 0087).
				if (linkLost(message)) {
					return waitForMachine(ports, run, message);
				}

				const reason = `workdir failed: ${message}`;

				await say(ports, run, reason);

				return needsHuman(reason);
			}
		},
	});
