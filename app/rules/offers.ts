import { useSyncExternalStore } from "react";
import type { LayoutAction } from "../../src/board/ui.js";
import {
	hardAction,
	type OwnerBrief,
	type OwnerOption,
	ruleProposal,
} from "../../src/ui/index.js";

// «Не спрашивать о таком?» after an answer (ADR 0077): what the line proposes for one task. It outlives the card,
// which is gone once the task moves on, and is dropped once the owner saves or says no.
export type RuleOffer = {
	taskKey: string;
	projectId: string;
	projectName: string | null;
	text: string;
	prefer: string;
	// «Всегда так»: the owner asked for the rule before answering, so the field takes the focus.
	asked: boolean;
};

let offers: ReadonlyMap<string, RuleOffer> = new Map();
const listeners = new Set<() => void>();

const publish = (next: ReadonlyMap<string, RuleOffer>) => {
	offers = next;

	for (const listener of listeners) {
		listener();
	}
};

const subscribe = (listener: () => void) => {
	listeners.add(listener);

	return () => listeners.delete(listener);
};

export const dropOffer = (taskKey: string) => {
	const next = new Map(offers);

	next.delete(taskKey);
	publish(next);
};

// Proposes a rule from the option the owner picked; an option Gaffer always asks about gets none.
export const offerRule = (input: {
	taskKey: string;
	projectId: string;
	projectName: string | null;
	owner: OwnerBrief;
	option: OwnerOption;
	actions: readonly LayoutAction[];
	asked?: boolean;
}) => {
	const action = input.actions.find(
		(item) => item.effect === input.option.action,
	);

	if (!action || hardAction(action)) {
		return;
	}

	publish(
		new Map(offers).set(input.taskKey, {
			taskKey: input.taskKey,
			projectId: input.projectId,
			projectName: input.projectName,
			text: ruleProposal(
				input.owner.rule,
				input.owner.question,
				input.option.label,
			),
			prefer: input.option.action,
			asked: input.asked ?? false,
		}),
	);
};

export const useOffer = (taskKey: string) =>
	useSyncExternalStore(subscribe, () => offers).get(taskKey);
