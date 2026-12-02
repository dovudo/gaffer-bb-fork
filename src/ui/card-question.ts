// The one Russian line a card in the Needs you lane shows instead of its stage chip ("Waiting for you: check"):
// a parked mirrored Hermes card's own line (ADR 0071), else a pending triage proposal (ADR 0063: the proposal is the
// card's decision, it gets no brief; its summary's first sentence), else the owner brief's question of the current stop
// (ADR 0069), else the open owner question, else the short form of the parked task's stop, else whether to take
// the result.
import { Column } from "../board/ui.js";
import { clipLine, firstSentences } from "./decision-happened.js";
import { AskKind, needsYouAsk } from "./needs-you-ask.js";
import { kanbanColumnOf } from "./stage-column.js";

const MAX_LINE = 100;

const SHORT: Readonly<Record<AskKind, string>> = {
	[AskKind.Outage]: "Сбой связи — Gaffer повторит сам",
	[AskKind.Question]: "Агент спрашивает",
	[AskKind.Checks]: "Проверки падают — дать агенту ещё раунд?",
	[AskKind.Findings]: "Ревью нашло проблемы — отправить исправлять?",
	[AskKind.Conflict]: "Конфликт слияния — разрешить?",
	[AskKind.Stalled]: "Работа встала — направить агента?",
	[AskKind.Budget]: "Бюджет токенов исчерпан — поднять и продолжить?",
	[AskKind.Other]: "Gaffer остановил задачу — запустить снова?",
};

export type CardQuestionRow = {
	stage: string;
	actions: readonly { effect: string }[];
	ownerQuestion?: { text: string; blocking: boolean } | undefined;
	briefQuestion?: string | undefined;
	stopReason?: string | undefined;
	hermes?: { line: string } | undefined;
	proposal?: { summary: string } | null | undefined;
};

const stopLine = (row: CardQuestionRow) => {
	const ask = needsYouAsk({
		reason: row.stopReason ?? null,
		actions: row.actions.map((action) => action.effect),
		conflict: false,
	});

	// The agent's own question is the best short form there is.
	return ask.kind === AskKind.Question ? ask.ask : SHORT[ask.kind];
};

const questionText = (row: CardQuestionRow): string => {
	const parked = kanbanColumnOf(row) === Column.NeedsHuman;
	return row.hermes && parked
		? row.hermes.line
		: row.proposal
			? `Взять в работу? ${firstSentences(row.proposal.summary, 1)[0] ?? ""}`.trim()
			: row.briefQuestion
				? row.briefQuestion
				: row.ownerQuestion
					? row.ownerQuestion.text
					: parked
						? stopLine(row)
						: "Принять результат?";
};

export const cardQuestion = (row: CardQuestionRow): string =>
	`❓ ${clipLine(questionText(row), MAX_LINE)}`;

// The same line uncut, for the tooltip of a clamped question (app/shared/tooltip).
export const cardQuestionFull = (row: CardQuestionRow): string =>
	`❓ ${clipLine(questionText(row), Number.POSITIVE_INFINITY)}`;
