import type { Tracker } from "../board/ui.js";
import { pickable, pickerOption } from "./project-pick.js";

// What the brief needs from a project's flow: a goal needs planning, a code task needs git. Mirrors the server's
// refusal (src/intake/approve.ts), so the window shows the problem before Approve instead of after it.
export type BriefNeeds = { goal: boolean; code: boolean };

export type CreateInOption = {
	value: string;
	label: string;
	disabled: boolean;
	// Why the project cannot take the brief, null when it can.
	reason: string | null;
};

const reasonOf = (tracker: Tracker, needs: BriefNeeds): string | null => {
	const found = tracker.capabilities;

	// Unknown capabilities refuse nothing; the server decides.
	if (!found) {
		return null;
	}

	if (needs.goal && !found.planning) {
		return "its flow has no planning, which a goal needs";
	}

	if (needs.code && !found.git) {
		return "its flow works in a plain directory without git, which a code task needs";
	}

	return null;
};

// The choices of "Create in": every active project, those that cannot take the brief disabled with the reason.
export const createInOptions = (
	trackers: readonly Tracker[],
	needs: BriefNeeds,
): CreateInOption[] =>
	pickable(trackers).map((tracker) => {
		const option = pickerOption(tracker);
		const reason = reasonOf(tracker, needs);

		return {
			...option,
			disabled: option.disabled || reason !== null,
			reason,
			label: reason ? `${option.label} (${reason})` : option.label,
		};
	});

// The project selected at first: the one the interview ran in while it can take the brief, else the first
// that can; null when none can.
export const defaultCreateIn = (
	options: readonly CreateInOption[],
	interviewProject: string | null,
): string | null =>
	options.find((item) => item.value === interviewProject && !item.disabled)
		?.value ??
	options.find((item) => !item.disabled)?.value ??
	null;
