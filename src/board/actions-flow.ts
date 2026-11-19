import { ActionKind, checkedCall } from "../engine/index.js";
import type { Task } from "../store/index.js";
import { addUserComment } from "./comment.js";
import { detailByKey, requireTaskByKey } from "./detail.js";
import { sayBy } from "./effect-run.js";
import { requireEngine } from "./guard.js";
import { refuseHermes } from "./hermes-rows.js";
import type { RunActionInput } from "./input-types.js";
import type { WriteResult } from "./schema-detail.js";
import type { BoardPorts } from "./types.js";

// checkedCall's last step: refuses a built-in action, a change request without its comment and a
// comment on any other kind; writes a change request as the user's newest comment, which rework reads.
const prepareFor =
	(ports: BoardPorts, task: Task, comment: string | undefined) =>
	async (kind: ActionKind, label: string) => {
		if (kind === ActionKind.BuiltIn) {
			return `Gaffer: ${label} is a built-in action; use the board's buttons or moves`;
		}

		if (kind === ActionKind.NeedsComment && comment === undefined) {
			return `Gaffer: ${label} needs a change request`;
		}

		if (kind !== ActionKind.NeedsComment && comment !== undefined) {
			return `Gaffer: ${label} takes no comment`;
		}

		if (comment !== undefined) {
			await addUserComment(ports, task, comment, false);
		}

		return undefined;
	};

// Spec actions (ADR 0025). runAction runs a builtIn=false action through checkedCall: BuiltIn,
// NeedsComment without a comment and a comment on any other kind are refused before anything is
// written; a change request goes through addUserComment; success writes `<label> by You`.
export const specActionHandlers = (ports: BoardPorts) => ({
	runAction: async (input: RunActionInput): Promise<WriteResult> => {
		const task = requireTaskByKey(ports, input.key);

		refuseHermes(ports.store, task.id);
		const result = await checkedCall(
			requireEngine(ports),
			task.id,
			input.effect,
			prepareFor(ports, task, input.comment),
		);

		if (!result.ok) {
			throw new Error(result.reason);
		}

		sayBy(ports, task, result.label);

		return { ok: true, detail: await detailByKey(ports, input.key) };
	},
});
