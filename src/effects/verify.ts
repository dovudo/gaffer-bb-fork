import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { machineAware } from "./machine-aware.js";
import { linkLost, waitForMachine } from "./machine-wait.js";
import type { Ports } from "./ports.js";
import { messageOf, say } from "./say.js";
import { readSettings } from "./settings.js";
import { needsHuman } from "./shared.js";
import type { VerifyParams } from "./types.js";
import { inspect } from "./verify-inspect.js";
import { closeMerged } from "./verify-merged.js";
import { outcome } from "./verify-outcome.js";

export const verifyEffect = (
	ports: Ports,
	targets: VerifyParams,
): Effect<BoardData> =>
	machineAware(ports, {
		run: async (run) => {
			const { worktreePath, attempts: before = 0 } = run.task.data;
			const attempts = before + 1;

			try {
				const read = await readSettings(ports, run);

				if ("error" in read) {
					throw new Error(read.error);
				}

				const { settings } = read;

				if (!worktreePath) {
					throw new Error("the task has no worktree");
				}

				const inspected = await inspect(ports, run, worktreePath, settings);

				if (inspected.merged) {
					return closeMerged(ports, run, settings.base);
				}

				const { review, failure, unreachable } = inspected;
				const max = settings.maxAttempts;

				// A check that never reached the machine is not an attempt: the task waits for the machine (ADR 0087).
				if (failure && unreachable) {
					return waitForMachine(ports, run, failure);
				}

				await say(
					ports,
					run,
					failure
						? `verify failed (attempt ${attempts}/${max}): ${failure}`
						: "checks passed",
				);

				return outcome(review, failure, attempts, max, targets);
			} catch (error) {
				const message = messageOf(error);

				if (linkLost(message)) {
					return waitForMachine(ports, run, message);
				}

				const reason = `verify failed: ${message}`;

				await say(ports, run, reason);

				return needsHuman(reason);
			}
		},
	});
