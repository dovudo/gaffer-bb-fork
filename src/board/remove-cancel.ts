import { callUnlocked, type Engine } from "../engine/index.js";
import { EffectName } from "../flow/index.js";
import type { Task } from "../store/index.js";
import { sayBy } from "./effect-run.js";
import type { CoreTask } from "./engine-tasks.js";
import { allowedEffect } from "./guard.js";
import type { BoardPorts } from "./types.js";

// removeTask's cancel inside the held project key: allowedEffect, then callUnlocked fenced on the checked
// snapshot's counter (callEffect would wait on its own key), then sayBy with the pinned label; a refusal
// throws its reason.
// Without a checked snapshot (no core task yet) the gate's own snapshot is fenced.
export const cancelUnlocked = async (
	ports: BoardPorts,
	engine: Engine,
	task: Task,
	core: CoreTask | undefined,
): Promise<void> => {
	const matched = await allowedEffect(ports, task, [EffectName.Cancel]);
	const result = await callUnlocked(
		engine,
		task.id,
		EffectName.Cancel,
		core?.counter,
	);

	if (!result.ok) {
		throw new Error(result.reason);
	}

	sayBy(ports, task, matched.label);
};
