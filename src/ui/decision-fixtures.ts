// Stage actions and comments of live tasks (TPOPS-8 in ops `check`, TP-7 parked by an AI review outage), for tests.
import { type LayoutAction, Tone } from "../board/ui.js";
import type { BriefInput, BriefQuestion } from "./decision-types.js";

export const action = (
	effect: string,
	extra: Partial<LayoutAction> = {},
): LayoutAction => ({
	effect,
	label: effect,
	tone: Tone.Secondary,
	builtIn: false,
	needsComment: false,
	relabeled: false,
	retoned: false,
	...extra,
});

// ops v4, stage `check`: accept = goto done, rework = a new round in working.
export const OPS_CHECK = [
	action("accept", { label: "Accept", tone: Tone.Primary, target: "done" }),
	action("rework", { label: "Request changes", needsComment: true }),
	action("stop", { label: "Stop", target: "todo" }),
	action("backlog", { label: "To backlog", target: "backlog" }),
	action("cancel", {
		label: "Cancel",
		tone: Tone.Destructive,
		target: "canceled",
	}),
];

// claude-sol, stage `needs_human`.
export const SOL_PARKED = [
	action("answer", { tone: Tone.Primary, needsComment: true }),
	action("replan", { target: "planning" }),
	action("aiRetry", { target: "ai_review" }),
	action("evalRetry", { target: "evaluating" }),
	action("toReview", { target: "review" }),
	action("retry", { builtIn: true }),
	action("rebuild", { builtIn: true }),
	action("investigate", { builtIn: true }),
	action("cancel", { builtIn: true, tone: Tone.Destructive }),
];

export const TPOPS8_RESULT =
	"Проверка актуальности (main на 2026-11-13): задача актуальна, не сделана, но описание частично устарело. routeClassifiedEmailInternal нет; classification в схеме всё ещё literal rate_confirmation; T4-классификатор смержен, но не подключён. Новое: TRA-413 mail_triage уже принимает Gmail. Подробности в PROGRESS.md.";

export const TPOPS8_QUESTION: BriefQuestion = {
	id: 6,
	question:
		"Куда встраивать T5: в существующий TRA-413 mail_triage или делать отдельный routeClassifiedEmailInternal поверх классификатора T4? Оба пути дублируют приём.",
	blocking: false,
	answer: null,
	askedAt: 1_000,
	answeredAt: null,
	source: "builder",
};

export const TPOPS8: BriefInput = {
	parked: false,
	reason: null,
	actions: OPS_CHECK,
	questions: [TPOPS8_QUESTION],
	comments: [
		{ actor: "human", body: "проверить актуальность этой задачи!" },
		{ actor: "agent", body: TPOPS8_RESULT },
		{
			actor: "agent",
			body: `Agent question #6 (does not block): ${TPOPS8_QUESTION.question}`,
		},
	],
	conflict: false,
};

export const TP7: BriefInput = {
	parked: true,
	reason:
		"AI review did not run: the reviewer thread thr_x ended as timeout; codex: the thread ended as error",
	actions: SOL_PARKED,
	questions: [],
	comments: [],
	conflict: false,
};
