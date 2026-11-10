import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import {
	plainRules,
	plainSteerText,
	steerText,
	workspaceRules,
} from "../prompt/index.js";
import { stopIfOver } from "./budget.js";
import type { Ports } from "./ports.js";
import { readSettings } from "./settings.js";
import { needsHuman } from "./shared.js";
import { spawnAgent } from "./spawn.js";
import type { BuildParams } from "./types.js";

const isAlive = async (ports: Ports, threadId: string) => {
	try {
		const info = await ports.agents.get(threadId);

		return !info.deleted && info.status !== "error";
	} catch {
		return false;
	}
};

const hasFinished = async (ports: Ports, threadId: string) => {
	try {
		const info = await ports.agents.get(threadId);

		return info.status === "idle" || info.status === "error";
	} catch {
		return false;
	}
};

// Steers the live build thread, else spawns one in the task's worktree.
export const buildEffect = (
	ports: Ports,
	targets: BuildParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { step } = run;
		const { data } = run.task;
		const { threadId, worktreePath, branch, noGit } = data;

		if (!worktreePath || (!branch && !noGit)) {
			return needsHuman("build: the task has no worktree");
		}

		const rules = branch
			? workspaceRules(worktreePath, branch)
			: plainRules(worktreePath);
		const steer = branch
			? steerText(data.reason, worktreePath, branch)
			: plainSteerText(data.reason, worktreePath);

		// Before the thread check, so an unconfigured project reaches no agent.
		const read = await readSettings(ports, run);

		if ("error" in read) {
			return needsHuman(`build: ${read.error}`);
		}

		// A fresh round (ADR 0052) never continues the earlier thread: a new context, seeded from the contract.
		if (
			!targets.fresh &&
			threadId &&
			(await step("check thread", () => isAlive(ports, threadId)))
		) {
			await step("steer thread", async () => {
				await ports.agents.send(threadId, steer);

				return true;
			});

			return { data: (latest) => ({ ...latest, reason: null }) };
		}

		if (targets.fresh && threadId) {
			await step("stop previous thread", async () => {
				await ports.agents.stop(threadId).catch(() => {});

				return true;
			});
		}

		const previous = data.reason ? `Previous attempt: ${data.reason}. ` : "";
		const spawned = await spawnAgent(ports, run, read.settings, {
			extra: previous + rules,
			...(targets.preset === undefined ? {} : { preset: targets.preset }),
			builder: true,
			...(targets.fresh
				? {
						round: {
							number: (data.evalRound ?? 0) + 1,
							next: data.evalNext ?? null,
						},
					}
				: {}),
		});

		if ("error" in spawned) {
			return needsHuman(`build: could not spawn the agent: ${spawned.error}`);
		}

		// An idle event during this effect is dropped, so a fast agent is caught here.
		const finished = await step("check finished", () =>
			hasFinished(ports, spawned.threadId),
		);

		const attached = (latest: BoardData): BoardData => ({
			...latest,
			threadId: spawned.threadId,
			reason: null,
		});

		if (finished) {
			// The idle event of a fast agent was dropped, so its turn is counted here.
			const over = await stopIfOver(
				ports,
				run,
				read.settings,
				spawned.threadId,
			);

			if (over) {
				return {
					...over,
					data: (latest) => over.data?.(attached(latest)) ?? attached(latest),
				};
			}
		}

		return {
			data: attached,
			...(finished ? { goto: targets.finished } : {}),
		};
	},
});
