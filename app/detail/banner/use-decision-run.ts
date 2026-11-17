import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../../src/board/index.js";
import type { LayoutAction } from "../../../src/board/ui.js";
import {
	answerNote,
	type Submission,
	SubmitCall,
} from "../../../src/ui/index.js";
import { messageOf } from "../../shared/index.js";
import { type TaskActions, useTaskActions } from "../task-actions/index.js";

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

/** Runs what the decision card sends; `error` is a refusal, `note` says where an answer went. */
export const useDecisionRun = (stageActions: readonly LayoutAction[]) => {
	const actions = useTaskActions();
	const rpc = useRpc<typeof rpcContract>();
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [note, setNote] = useState<string | null>(null);

	const effect = (name: string, comment?: string) => {
		const builtIn = stageActions.find((item) => item.effect === name)?.builtIn;
		const own = builtIn ? BUILT_IN[name] : undefined;

		return own ? own(actions, comment ?? "") : actions.runAction(name, comment);
	};

	// The answer is stored first; when it only waits for the next round and the stage offers one, that round
	// starts now with the answer as its change request, so the person does not have to press a second button.
	const answer = async (
		sent: Extract<Submission, { call: SubmitCall.Answer }>,
	) => {
		const reply = await rpc.call("questionAnswer", {
			id: sent.questionId,
			answer: sent.text,
		});

		if (reply.delivery !== "next_round" || !sent.next) {
			setNote(answerNote(reply.delivery, false));

			return null;
		}

		// The server's note (why it was not resumed) does not matter once the round starts.
		const refused = await effect(sent.next.effect, sent.next.comment);

		setNote(refused ? null : answerNote(reply.delivery, true));

		return refused
			? `Ответ сохранён, но новый раунд не начался: ${refused}`
			: null;
	};

	const send = async (sent: Submission, which: string) => {
		setBusy(which);
		setError(null);
		setNote(null);

		try {
			const refused =
				sent.call === SubmitCall.Answer
					? await answer(sent)
					: await effect(sent.effect, sent.comment);

			setError(refused);

			return refused === null;
		} catch (cause) {
			setError(messageOf(cause));

			return false;
		} finally {
			setBusy(null);
		}
	};

	return { busy, error, note, send };
};
