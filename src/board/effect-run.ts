import { callEffect } from "../engine/index.js";
import { CommentKind, type Task } from "../store/index.js";
import { allowedButton } from "./button-guard.js";
import { requireEngine } from "./guard.js";
import { type BoardPorts, PERSON } from "./types.js";

// The effect has announced the change already; the comment must not trigger a second one.
export const sayBy = (ports: BoardPorts, task: Task, label: string) => {
	ports.store.addComment({
		taskId: task.id,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body: `${label} by ${ports.actor ?? PERSON}`,
	});
	ports.settled();
};

// The first allowed effect of a control the board shows (allowedButton), called and noted as
// `label ?? matched.label`; a refusal throws so the board shows it. Returns the effect that ran (ADR 0024).
export const runFirstAllowed = async (
	ports: BoardPorts,
	task: Task,
	effects: readonly string[],
	label?: string,
): Promise<string> => {
	const matched = await allowedButton(ports, task, effects);
	const result = await callEffect(
		requireEngine(ports),
		task.id,
		matched.effect,
	);

	if (!result.ok) {
		throw new Error(result.reason);
	}

	sayBy(ports, task, label ?? matched.label);

	return matched.effect;
};

export const runEffect = (
	ports: BoardPorts,
	task: Task,
	effect: string,
	label?: string,
) => runFirstAllowed(ports, task, [effect], label);
