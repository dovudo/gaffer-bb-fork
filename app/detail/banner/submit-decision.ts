import type { LayoutAction } from "../../../src/board/ui.js";
import {
	answerNote,
	type Submission,
	SubmitCall,
} from "../../../src/ui/index.js";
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

export type Submitted = { refused: string | null; note: string | null };

/**
 * What the decision card's «Ответить» sends, the card and «Принять все рекомендации» alike (ADR 0074). The answer
 * is stored first; when it only waits for the next round and the stage offers one, that round starts now with
 * the answer as its change request, so the person does not have to press a second button.
 */
export const submitDecision = async (
	rpc: Rpc,
	effect: ReturnType<typeof stageEffect>,
	sent: Submission,
): Promise<Submitted> => {
	if (sent.call === SubmitCall.Effect) {
		return { refused: await effect(sent.effect, sent.comment), note: null };
	}

	const reply = await rpc.call("questionAnswer", {
		id: sent.questionId,
		answer: sent.text,
	});

	if (reply.delivery !== "next_round" || !sent.next) {
		return { refused: null, note: answerNote(reply.delivery, false) };
	}

	// The server's note (why it was not resumed) does not matter once the round starts.
	const refused = await effect(sent.next.effect, sent.next.comment);

	return refused
		? {
				refused: `Ответ сохранён, но новый раунд не начался: ${refused}`,
				note: null,
			}
		: { refused: null, note: answerNote(reply.delivery, true) };
};
