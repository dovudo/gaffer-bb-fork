// Runs choice `index` of a Hermes task's Focus card (ADR 0094) through the card's own calls (hermesAnswer,
// hermesAct), as the task panel's Hermes card does.
import type { HermesCardView } from "../hermes/view.js";
import { answerHermes, HERMES_REFUSED, OPTION_GONE } from "./focus-answer.js";
import { hermesEntries } from "./focus-hermes.js";
import type { FocusWrites } from "./focus-model.js";

export const NEEDS_TEXT = "Этот вариант идёт с указанием: напиши его.";

type Port = Pick<FocusWrites, "hermesAnswer" | "hermesAct">;

const said = (done: { ok: boolean; message: string | null }) =>
	done.ok ? null : (done.message ?? HERMES_REFUSED);

// The owner's own words into the Hermes session.
export const replyHermes = async (port: Port, text: string) =>
	text.trim() === ""
		? NEEDS_TEXT
		: said(await port.hermesAnswer({}, text.trim()));

export const runHermes = async (
	port: Port,
	task: { key: string; title: string },
	view: HermesCardView,
	pick: { index: number; text: string },
): Promise<string | null> => {
	const entry = hermesEntries(task, view)[pick.index]?.pick;

	if (!entry) {
		return OPTION_GONE;
	}

	if ("decision" in entry) {
		return answerHermes(port, view, entry.decision);
	}

	if ("send" in entry) {
		return answerHermes(port, view, null);
	}

	return "reply" in entry
		? replyHermes(port, pick.text)
		: said(await port.hermesAct(entry.act));
};
