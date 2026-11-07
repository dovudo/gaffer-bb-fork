import type { Engine } from "../engine/index.js";
import { EffectName } from "../flow/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import type { Task } from "../store/index.js";
import { stageOf } from "../versions/index.js";
import { runEffect } from "./effect-run.js";
import { type CoreTask, stageFor } from "./engine-tasks.js";
import { cancelUnlocked } from "./remove-cancel.js";
import type { BoardPorts } from "./types.js";
import { WORKING } from "./working.js";

// removeTask's working-stage branch, inside the held project key. A task in a WORKING stage is canceled
// first: refused when KANBAN_SPEC's stage lacks cancel (`<key> cannot be deleted while it is <stage>`)
// or without force; then cancelUnlocked with an engine, else runEffect(cancel). Other stages pass.
export const cancelWorking = async (
	ports: BoardPorts,
	engine: Engine | null,
	task: Task,
	core: CoreTask | undefined,
	key: string,
	force: boolean,
): Promise<void> => {
	const stage = stageFor(task, core);

	if (!WORKING.includes(stage)) {
		return;
	}

	if (
		stageOf(KANBAN_SPEC, stage)?.actions.includes(EffectName.Cancel) !== true
	) {
		throw new Error(`Gaffer: ${key} cannot be deleted while it is ${stage}`);
	}

	if (!force) {
		throw new Error(
			"Gaffer is working on this task; stop it first, or delete with force",
		);
	}

	await (engine
		? cancelUnlocked(ports, engine, task, core)
		: runEffect(ports, task, EffectName.Cancel));
};
