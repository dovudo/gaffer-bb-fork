// A mirrored Hermes card as the decision card shows it (ADR 0071): the briefer's card fed from Hermes' review,
// no second briefer. Goal ← goal, Сейчас ← the recommendation's first sentence and what is left, the question and
// options ← the first decision (its default recommended), «Что проверено» ← verified, details ← done and the session.
import type { HermesCardView } from "../hermes/view.js";
import type { OwnerBrief } from "./decision-owner.js";
import { hermesPlain } from "./hermes-plain.js";

export const MAX_NOW = 240;
const MAX_LABEL = 60;
const MAX_OUTCOME = 140;

export const clip = (text: string, max: number) => {
	const flat = text.replace(/\s+/g, " ").trim();

	return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

export const firstSentence = (text: string) =>
	text.trim().match(/^[\s\S]*?[.!?…](?=\s|$)/)?.[0] ?? text.trim();

const option = (label: string, outcome = "") => ({
	label: clip(label, MAX_LABEL),
	outcome: clip(outcome, MAX_OUTCOME),
	action: "",
	message: "",
});

const questionOf = (view: HermesCardView) =>
	view.decisions[0]?.question ??
	(view.nextMessage.trim() !== ""
		? "Отправить Hermes предложенное сообщение?"
		: "Что ответить Hermes?");

const nowOf = (view: HermesCardView) =>
	[firstSentence(view.recommendation), view.remaining.trim()]
		.filter((part) => part !== "")
		.join(" ");

// The texts hermesOwner cuts, uncut, for the tooltips of the card (app/shared/tooltip): «Сейчас» and the labels
// and outcomes of the options, in the card's order.
export const hermesFull = (view: HermesCardView) => {
	const main = view.decisions[0];
	const flat = (text: string) => clip(text, Number.POSITIVE_INFINITY);

	if (main) {
		const labels = hermesPlain(questionOf(view), main.options).labels;

		return {
			now: flat(nowOf(view)),
			labels: labels.map(flat),
			outcomes: labels.map(() => ""),
		};
	}

	const send = view.nextMessage.trim() !== "";

	return {
		now: flat(nowOf(view)),
		labels: send ? ["Отправить предложенное"] : [],
		outcomes: send ? [flat(view.nextMessage)] : [],
	};
};

export const hermesOwner = (view: HermesCardView): OwnerBrief => {
	const main = view.decisions[0];
	const plain = hermesPlain(questionOf(view), main?.options ?? []);

	return {
		goal: view.goal.trim() || view.title,
		now: clip(nowOf(view), MAX_NOW),
		question: plain.question,
		options: main
			? plain.labels.map((label) => option(label))
			: view.nextMessage.trim() !== ""
				? [option("Отправить предложенное", view.nextMessage)]
				: [],
		recommended: main?.defaultIndex ?? 0,
		why: "",
		verified: view.verified ?? "",
		details: [
			view.done.trim() === "" ? "" : `Сделано: ${view.done.trim()}`,
			`Сессия Hermes ${view.sessionId} · ${view.source} · профиль ${view.profile} · ${view.statusLabel}`,
			...plain.originals,
		]
			.filter((line) => line !== "")
			.join("\n"),
		stale: false,
		staleReason: "",
		rule: null,
		appliedRule: null,
	};
};

// What each decision is set to before the owner picks: its default.
export const defaultPicks = (view: HermesCardView): Record<string, number> =>
	Object.fromEntries(
		view.decisions.map((item) => [item.id, item.defaultIndex]),
	);

// The card's message with each {{dN}} filled from the picks, as `review-send` would render it.
export const renderMessage = (
	view: HermesCardView,
	picks: Readonly<Record<string, number>>,
) =>
	view.nextMessage
		.replace(/\{\{(d\d+)\}\}/g, (all, id: string) => {
			const item = view.decisions.find((candidate) => candidate.id === id);
			const index = picks[id] ?? item?.defaultIndex;

			return item && index !== undefined ? (item.options[index] ?? all) : all;
		})
		.trim();

// What «Ответить» sends: the picks as choices when the message is the card's own, the edited text as it is.
export const choiceAnswer = (
	view: HermesCardView,
	picks: Readonly<Record<string, number>>,
	message: string,
) =>
	message.trim() === renderMessage(view, picks)
		? { choices: { ...picks }, text: null }
		: { choices: {}, text: message.trim() };

// The card's choice for option `index` of the first decision (null: the owner's own answer), the other decisions
// at `picks`: the picks it sends, the message as rendered or `edited`, and what «Ответить» sends. The card and
// «Принять все рекомендации» (ADR 0074) answer through it alike.
export const pickAnswer = (
	view: HermesCardView,
	picks: Readonly<Record<string, number>>,
	index: number | null,
	edited: string | null,
) => {
	const main = view.decisions[0];
	const current =
		main && index !== null ? { ...picks, [main.id]: index } : picks;
	const message = edited ?? renderMessage(view, current);

	return { current, message, answer: choiceAnswer(view, current, message) };
};
