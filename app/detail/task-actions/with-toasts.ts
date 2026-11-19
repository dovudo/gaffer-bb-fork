import { actionToast, stopToast } from "../../../src/ui/index.js";
import { toastingDanger } from "../../actions/index.js";
import { notifyDone } from "../../shared/index.js";
import type { TaskActions } from "./types.js";

// The task's actions, each with one short success toast (actionToast); a refusal stays next to its control.
// Approve shows its own "merging" state, comments and edits show in place, Investigate opens a thread.
export const withToasts = (key: string, actions: TaskActions): TaskActions => {
	const toastWith = async (text: string, run: Promise<string | null>) => {
		const message = await run;

		if (message === null) {
			notifyDone(key, text);
		}

		return message;
	};
	const toasted = (
		effect: string,
		run: Promise<string | null>,
		label?: string,
	) => toastWith(actionToast(effect, key, label), run);

	return {
		...actions,
		requestChanges: (comment) =>
			toasted("rework", actions.requestChanges(comment)),
		revert: (cancel) =>
			toasted(cancel ? "cancelRevert" : "revert", actions.revert(cancel)),
		adopt: () => toasted("adopt", actions.adopt()),
		retry: () => toasted("retry", actions.retry()),
		continueBudget: (limit) =>
			toasted("continueBudget", actions.continueBudget(limit)),
		resolveConflicts: () =>
			toasted("resolveConflicts", actions.resolveConflicts()),
		rebuild: () => toasted("rebuild", actions.rebuild()),
		cancel: () => toasted("cancel", actions.cancel()),
		markMerged: (force) => toasted("markMerged", actions.markMerged(force)),
		stop: (to) => toastWith(stopToast(to, key), actions.stop(to)),
		runAction: (effect, comment, label) =>
			toasted(effect, actions.runAction(effect, comment), label),
		danger: toastingDanger(key, actions.danger),
	};
};
