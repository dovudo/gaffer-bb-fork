// «Принять все рекомендации» (ADR 0074): the Needs you tasks whose card already recommends an answer, one row
// each, the recommended option checked unless the owner should look himself (AcceptLook).
import { Column, type LayoutAction } from "../board/ui.js";
import type { HermesCardView } from "../hermes/view.js";
import { type AcceptGate, AcceptLook, needsTaskPanel } from "./accept-look.js";
import { type OwnerBrief, stageOptions } from "./decision-owner.js";
import { HermesMode, hermesMode } from "./hermes-mode.js";
import { kanbanColumnOf } from "./stage-column.js";

export const ACCEPT_ALL = "Принять все рекомендации";
export const CHECK_YOURSELF = "проверьте сами";

export enum AcceptKind {
	Brief = "brief",
	Hermes = "hermes",
}

// `confirm`: the card asks a second press for it; `open`: only the task panel runs it.
export type AcceptOption = {
	label: string;
	outcome: string;
	confirm: boolean;
	open: boolean;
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
		options: owner.options.map((option) => ({
			label: option.label,
			outcome: option.outcome,
			confirm:
				stage.find((item) => item.id === option.action)?.confirm ?? false,
			open: needsTaskPanel(actions, option.action),
		})),
		recommended: owner.recommended,
		gate,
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
		})),
		recommended: main.defaultIndex,
		gate: null,
	};
};

// Why the owner should look at the row himself with option `index` picked, else null: the panel runs it as is.
export const lookOf = (row: AcceptRow, index: number): AcceptLook | null => {
	const option = row.options[index];

	if (!option || option.open) {
		return AcceptLook.Open;
	}

	return row.gate ?? (option.confirm ? AcceptLook.Confirm : null);
};

// Checked by default unless the owner should look at the recommended option himself.
export const checkedByDefault = (row: AcceptRow) =>
	lookOf(row, row.recommended) === null;
