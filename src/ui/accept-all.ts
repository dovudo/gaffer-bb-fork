// «Принять все рекомендации» (ADR 0074, 0090): the Needs you tasks whose card already recommends an answer, one
// row each with what the guard (accept-guard.ts) needs to know about every option.
import { Column, type LayoutAction } from "../board/ui.js";
import type { HermesCardView } from "../hermes/view.js";
import { type AcceptHarm, harmOfAction, harmOfLabel } from "./accept-harm.js";
import { type AcceptGate, needsTaskPanel } from "./accept-look.js";
import { commentNeeded } from "./comment-needed.js";
import { type OwnerBrief, stageOptions } from "./decision-owner.js";
import { HermesMode, hermesMode } from "./hermes-mode.js";
import { kanbanColumnOf } from "./stage-column.js";

export const ACCEPT_ALL = "Принять все рекомендации";

export enum AcceptKind {
	Brief = "brief",
	Hermes = "hermes",
}

// `confirm`: the card asks a second press for it; `open`: only the task panel runs it; `harm`: what it does that
// cannot be taken back; `text`: it sends the agent a text the brief left empty.
export type AcceptOption = {
	label: string;
	outcome: string;
	confirm: boolean;
	open: boolean;
	harm: AcceptHarm | null;
	text: boolean;
};

export type AcceptRow = {
	key: string;
	title: string;
	kind: AcceptKind;
	question: string;
	options: AcceptOption[];
	recommended: number;
	// The stop's own gate (gateOf), whatever the option.
	gate: AcceptGate | null;
	// Why the brief says the task is stale, else null.
	stale: string | null;
};

type RecommendingRow = {
	stage: string;
	briefQuestion?: string | undefined;
	hermes?: { line: string } | undefined;
};

// A ready brief of the current stop (its question is on the row), or a parked mirrored Hermes card.
export const recommends = (row: RecommendingRow) =>
	Boolean(row.briefQuestion) ||
	(Boolean(row.hermes) && kanbanColumnOf(row) === Column.NeedsHuman);

// The button shows once at least two waiting tasks recommend an answer.
export const acceptAllShown = (rows: readonly RecommendingRow[]) =>
	rows.filter(recommends).length >= 2;

// A task whose row recommends an answer but whose card, read fresh, has none to run: no options.
export const emptyAcceptRow = (
	task: { key: string; title: string } & RecommendingRow,
): AcceptRow => ({
	key: task.key,
	title: task.title,
	kind: task.hermes ? AcceptKind.Hermes : AcceptKind.Brief,
	question: task.briefQuestion ?? task.hermes?.line ?? "",
	options: [],
	recommended: 0,
	gate: null,
	stale: null,
});

// A briefed task: the brief's options, each asking first as the card's «Ответить» would (stageOptions).
export const briefAcceptRow = (
	task: { key: string; title: string },
	owner: OwnerBrief,
	actions: readonly LayoutAction[],
	gate: AcceptGate | null = null,
): AcceptRow => {
	const stage = stageOptions(actions);

	return {
		...task,
		kind: AcceptKind.Brief,
		question: owner.question,
		options: owner.options.map((option) => {
			const action = actions.find((item) => item.effect === option.action);

			return {
				label: option.label,
				outcome: option.outcome,
				confirm:
					stage.find((item) => item.id === option.action)?.confirm ?? false,
				open: needsTaskPanel(actions, option.action),
				harm: action ? harmOfAction(action) : null,
				text:
					action !== undefined &&
					commentNeeded(action) &&
					option.message.trim() === "",
			};
		}),
		recommended: owner.recommended,
		gate,
		stale: owner.stale ? owner.staleReason : null,
	};
};

// A Hermes card that asks to choose: the options of its first decision, its default recommended.
export const hermesAcceptRow = (
	task: { key: string; title: string },
	view: HermesCardView,
): AcceptRow | null => {
	const main = view.decisions[0];

	if (
		!main ||
		main.options.length === 0 ||
		hermesMode(view) !== HermesMode.Choose
	) {
		return null;
	}

	return {
		...task,
		kind: AcceptKind.Hermes,
		question: main.question,
		options: main.options.map((label) => ({
			label,
			outcome: "",
			confirm: false,
			open: false,
			harm: harmOfLabel(label),
			text: false,
		})),
		recommended: main.defaultIndex,
		gate: null,
		stale: null,
	};
};
