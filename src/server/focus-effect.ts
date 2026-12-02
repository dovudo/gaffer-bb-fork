import { rpcContract } from "../board/index.js";
import { runActionCall } from "../ui/index.js";
import { BUILT_IN, said } from "./focus-built-in.js";
import type { EffectHandlers, FocusTask } from "./focus-types.js";

// A stage action of the task (ADR 0094): its own handler for a built-in one, else runAction; the refusal or null.
export const focusEffect =
	(handlers: EffectHandlers, task: FocusTask) =>
	async (name: string, comment?: string): Promise<string | null> => {
		const builtIn = task.actions.find((item) => item.effect === name)?.builtIn;
		const own = builtIn ? BUILT_IN[name] : undefined;

		try {
			if (own) {
				return await own(handlers, task, comment ?? "");
			}

			const call = runActionCall(task.key, task.version, name, comment);

			return said(
				await handlers.runAction(rpcContract.runAction.input.parse(call)),
			);
		} catch (error) {
			return error instanceof Error ? error.message : String(error);
		}
	};
