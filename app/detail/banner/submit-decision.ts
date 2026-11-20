import type { LayoutAction } from "../../../src/board/ui.js";
import { runSubmission, type Submission } from "../../../src/ui/index.js";
import type { Rpc } from "../../shared/index.js";
import type { TaskActions } from "../task-actions/index.js";

type Run = (actions: TaskActions, comment: string) => Promise<string | null>;

// A built-in action has its own board control and RPC (ADR 0024, 0025); runAction refuses it.
const BUILT_IN: Readonly<Record<string, Run>> = {
	approve: async (actions) => {
		await actions.approve();

		return null;
	},
	rework: (actions, comment) => actions.requestChanges(comment),
	rebuild: (actions) => actions.rebuild(),
	retry: (actions) => actions.retry(),
	cancel: (actions) => actions.cancel(),
	adopt: (actions) => actions.adopt(),
	investigate: (actions) => actions.investigate(),
	markMerged: (actions) => actions.markMerged(false),
	stop: (actions) => actions.stop("todo"),
	backlog: (actions) => actions.stop("backlog"),
};

/** Runs one stage action of the task: its own control for a built-in one, else runAction; the refusal or null. */
export const stageEffect =
	(actions: TaskActions, stageActions: readonly LayoutAction[]) =>
	(name: string, comment?: string) => {
		const builtIn = stageActions.find((item) => item.effect === name)?.builtIn;
		const own = builtIn ? BUILT_IN[name] : undefined;

		return own ? own(actions, comment ?? "") : actions.runAction(name, comment);
	};

export type { Submitted } from "../../../src/ui/index.js";

/** What the decision card's «Ответить» sends, the card and «Принять все рекомендации» alike (ADR 0074): the
 * shared runSubmission over the panel's task actions and the question RPC. */
export const submitDecision = (
	rpc: Rpc,
	effect: ReturnType<typeof stageEffect>,
	sent: Submission,
) =>
	runSubmission(
		{
			effect,
			answer: (id, answer) => rpc.call("questionAnswer", { id, answer }),
		},
		sent,
	);
