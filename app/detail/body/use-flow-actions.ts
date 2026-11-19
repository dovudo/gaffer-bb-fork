import { useState } from "react";
import type { LayoutAction } from "../../../src/board/ui.js";
import { flowPick, flowSettled } from "../../../src/ui/index.js";
import { useTaskActions } from "../task-actions/index.js";

// Flow actions' state: the action running, the change request being written and the last refusal
// (flowPick and flowSettled decide each step).
export const useFlowActions = () => {
	const actions = useTaskActions();
	const [busy, setBusy] = useState<string | null>(null);
	const [asking, setAsking] = useState<string | null>(null);
	const [comment, setComment] = useState("");
	const [error, setError] = useState<string | null>(null);

	const run = async (effect: string, text?: string, label?: string) => {
		setBusy(effect);
		setError(null);

		try {
			const next = flowSettled(
				{ asking, comment },
				await actions.runAction(effect, text, label),
			);

			setAsking(next.asking);
			setComment(next.comment);
			setError(next.error);
		} finally {
			setBusy(null);
		}
	};

	const pick = (action: LayoutAction) => {
		const next = flowPick(asking, action);

		setAsking(next.asking);

		if (next.run && busy === null) {
			void run(action.effect, undefined, action.label);
		}
	};

	return { busy, asking, setAsking, comment, setComment, error, run, pick };
};
