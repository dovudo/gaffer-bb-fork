import { HermesStage } from "../../src/hermes/stages.js";
import { FollowUpState } from "../../src/hermes/types.js";
import type { HermesCardView } from "../../src/hermes/view.js";
import { BriefState } from "../../src/store/brief-state.js";
import type { CardModel, FocusWrites } from "../../src/ui/index.js";
import { recordedReview } from "../fakes/hermes-cli.js";
import { simDetail } from "../sim/acceptall-detail.js";

// The first card of the recorded Hermes review, waiting for the owner.
export const hermesView = (): HermesCardView => {
	const item = recordedReview().items[0];

	if (!item) {
		throw new Error("fixture has no item");
	}

	return { ...item, stage: HermesStage.Owner, missing: false, error: null };
};

// HRM-11 on the live screen: Hermes' last message did not reach it (the session asked for input).
export const failedHermes = (): HermesCardView => {
	const view = hermesView();

	return {
		...view,
		followUp: {
			...view.followUp,
			state: FollowUpState.Failed,
			error: "Input required; detached without cancelling.",
		},
	};
};

// A card model of a parked task with no brief: what the Focus card reads of `key`.
export const cardModel = (
	key: string,
	fields: Partial<CardModel> = {},
): CardModel => ({
	detail: {
		...simDetail(key, "needs_human", [], {
			state: BriefState.Failed,
			since: null,
			brief: null,
		}),
		brief: null,
	},
	decision: null,
	accept: null,
	packet: null,
	hermes: null,
	...fields,
});

export type Write = { call: string; args: unknown[] };

// FocusWrites that record each call and go through, unless `refuse` names the call.
export const recordingWrites = (refuse: string | null = null) => {
	const calls: Write[] = [];
	const said = (call: string, ...args: unknown[]) => {
		calls.push({ call, args });

		return call === refuse ? "refused" : null;
	};
	const writes: FocusWrites = {
		effect: async (name, comment) => said("effect", name, comment),
		answer: async (id, text) => {
			said("answer", id, text);

			return { delivery: "live" };
		},
		hermesAnswer: async (choices, text) => ({
			ok: said("hermesAnswer", choices, text) === null,
			message: null,
		}),
		hermesAct: async (act) => ({
			ok: said("hermesAct", act) === null,
			message: null,
		}),
		comment: async (text) => said("comment", text),
		start: async () => said("start"),
	};

	return { calls, writes };
};
