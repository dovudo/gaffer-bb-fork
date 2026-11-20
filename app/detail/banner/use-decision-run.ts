import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../../src/board/index.js";
import type { LayoutAction } from "../../../src/board/ui.js";
import type { Submission } from "../../../src/ui/index.js";
import { messageOf } from "../../shared/index.js";
import { useTaskActions } from "../task-actions/index.js";
import { stageEffect, submitDecision } from "./submit-decision.js";

/** Runs what the decision card sends; `error` is a refusal, `note` says where an answer went. */
export const useDecisionRun = (stageActions: readonly LayoutAction[]) => {
	const actions = useTaskActions();
	const rpc = useRpc<typeof rpcContract>();
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [note, setNote] = useState<string | null>(null);

	const send = async (sent: Submission, which: string) => {
		setBusy(which);
		setError(null);
		setNote(null);

		try {
			const done = await submitDecision(
				rpc,
				stageEffect(actions, stageActions),
				sent,
			);

			setError(done.refused);
			setNote(done.note);

			return done.refused === null;
		} catch (cause) {
			setError(messageOf(cause));

			return false;
		} finally {
			setBusy(null);
		}
	};

	return { busy, error, note, send };
};
