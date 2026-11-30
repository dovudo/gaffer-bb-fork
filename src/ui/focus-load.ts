// The Focus decision card's data (ADR 0093, 0094), read fresh as «Принять все рекомендации» reads it (ADR 0074):
// the task, its questions, a Review task's decision packet (ADR 0084) and a mirrored task's Hermes card. An open
// question outside the Needs you lane gets the card's question brief too.
import type { BoardLayout, BoardRow, TaskDetail } from "../board/ui.js";
import { briefAcceptRow, hermesAcceptRow, recommends } from "./accept-all.js";
import { gateOf } from "./accept-look.js";
import { decisionOf } from "./decision-lane.js";
import { decisionBriefOf } from "./decision-of.js";
import { readyBrief } from "./decision-owner.js";
import type { DecisionBrief } from "./decision-types.js";
import type { CardModel, FocusReads } from "./focus-model.js";

export type CardRow = Pick<
	BoardRow,
	| "key"
	| "title"
	| "stage"
	| "review"
	| "hermes"
	| "briefQuestion"
	| "openQuestions"
>;

// The recommending row of a briefed task: the brief of its stop, ready, in the Needs you lane.
export const briefAcceptOf = (
	detail: TaskDetail,
	decision: DecisionBrief | null,
) => {
	const owner = readyBrief(decision?.owner);

	return decision && owner
		? briefAcceptRow(detail.task, owner, detail.actions, gateOf(detail))
		: null;
};

export const loadCardModel = async (
	reads: FocusReads,
	layout: BoardLayout | null,
	row: CardRow,
): Promise<CardModel> => {
	const [detail, questions, packet, hermes] = await Promise.all([
		reads.task(row.key),
		reads.questions(row.key),
		row.review ? reads.packet(row.key) : null,
		row.hermes ? reads.hermes(row.key) : null,
	]);
	const lane = decisionOf(detail, layout, questions);
	const open = (row.openQuestions ?? 0) > 0;
	const decision = lane ?? (open ? decisionBriefOf(detail, questions) : null);
	const accept = !recommends(row)
		? null
		: hermes
			? hermesAcceptRow(row, hermes)
			: briefAcceptOf(detail, lane);

	return { detail, decision, accept, packet, hermes };
};
