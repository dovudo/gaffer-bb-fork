import type { boardHandlers } from "../board/index.js";
import { rpcContract } from "../board/index.js";
import type { FocusSource } from "../focus/index.js";
import type { Store } from "../store/index.js";
import { focusEffect } from "./focus-effect.js";

type Handlers = ReturnType<typeof boardHandlers>;

const refusalOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// `queue`, `decide` and `steer` over the board's own handlers (ADR 0094): the reads and writes the Focus view
// makes over RPC, each input checked against the RPC contract as bb's bridge checks it, said to be by the owner.
export const focusSource = (
	handlers: Handlers,
	store: Pick<Store, "getProject">,
): FocusSource => ({
	rows: (trackerId) => handlers.board({ trackerId }),
	layout: async (trackerId) => handlers.layout({ trackerId }),
	reads: {
		task: (key) => handlers.task({ key }),
		questions: (key) => handlers.questionList({ key }),
		packet: (key) => handlers.reviewDecision({ key }),
		hermes: (key) => handlers.hermesGet({ key }),
	},
	writes: (task) => ({
		effect: focusEffect(handlers, task),
		answer: (id, answer) =>
			handlers.questionAnswer(
				rpcContract.questionAnswer.input.parse({ id, answer }),
			),
		hermesAnswer: (choices, text) =>
			handlers.hermesAnswer(
				rpcContract.hermesAnswer.input.parse({ key: task.key, choices, text }),
			),
		hermesAct: (act) => handlers.hermesAct({ key: task.key, act }),
		comment: (body) =>
			handlers
				.comment(rpcContract.comment.input.parse({ key: task.key, body }))
				.then(() => null, refusalOf),
		start: () =>
			handlers.proposalAccept({ key: task.key }).then(() => null, refusalOf),
	}),
	projectName: (trackerId) => store.getProject(trackerId)?.name ?? null,
	now: Date.now,
});
