import { HermesStage } from "../hermes/stages.js";
import { FollowUpState } from "../hermes/types.js";
import type { HermesCardView } from "../hermes/view.js";

// What a Hermes card asks of the owner now (ADR 0071).
export enum HermesMode {
	// Pick the options of Hermes' decisions (or send its message).
	Choose = "choose",
	// Hermes asked back or the message failed: the owner writes.
	Write = "write",
	// Hermes works on the message.
	Wait = "wait",
	// Hermes replied without a question: «Сделано» or «Ответить ещё».
	Check = "check",
	// Put off, done or not needed.
	Closed = "closed",
}

const CLOSED: readonly string[] = [
	HermesStage.Later,
	HermesStage.Done,
	HermesStage.Dismissed,
];

export const hermesMode = (view: HermesCardView): HermesMode => {
	if (CLOSED.includes(view.stage)) {
		return HermesMode.Closed;
	}

	if (
		view.stage === HermesStage.Hermes ||
		view.followUp.state === FollowUpState.Working
	) {
		return HermesMode.Wait;
	}

	if (view.stage === HermesStage.Check) {
		return HermesMode.Check;
	}

	return view.followUp.state === FollowUpState.None
		? HermesMode.Choose
		: HermesMode.Write;
};

const TITLES: Record<HermesMode, string> = {
	[HermesMode.Choose]: "Hermes: нужно ваше решение",
	[HermesMode.Write]: "Hermes спрашивает",
	[HermesMode.Wait]: "Hermes работает",
	[HermesMode.Check]: "Hermes ответил — проверьте",
	[HermesMode.Closed]: "Hermes",
};

const CLOSED_TITLES: Record<string, string> = {
	[HermesStage.Later]: "Hermes: отложено",
	[HermesStage.Done]: "Hermes: сделано",
	[HermesStage.Dismissed]: "Hermes: не нужно",
};

// The card's header line.
export const hermesTitle = (view: HermesCardView) => {
	const mode = hermesMode(view);

	if (mode === HermesMode.Closed) {
		return CLOSED_TITLES[view.stage] ?? TITLES[mode];
	}

	return mode === HermesMode.Write &&
		view.followUp.state === FollowUpState.Failed
		? "Сообщение не дошло до Hermes"
		: TITLES[mode];
};
