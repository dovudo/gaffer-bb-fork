// The facts of the Focus decision card (ADR 0093): the goal line, «Что сделано» and «Что сейчас / почему
// остановилась», from data Gaffer keeps. The page and `bb gaffer-bb queue` read them alike.
import type { BoardRow } from "../board/ui.js";
import { happenedOf } from "./decision-happened.js";
import { readyBrief } from "./decision-owner.js";
import { doneFacts } from "./focus-facts.js";
import type { CardModel } from "./focus-model.js";
import { goalLine, nowOf } from "./focus-now.js";
import { hermesOwner } from "./hermes-card.js";

export type FocusFacts = { goal: string; done: string[]; now: string };

type FactsRow = Pick<BoardRow, "title" | "description" | "review">;

// A Hermes card's «Сейчас» (its recommendation and what is left) stands for the brief's.
const briefNowOf = (model: CardModel) =>
	readyBrief(model.detail.brief)?.now ??
	(model.hermes ? hermesOwner(model.hermes).now || null : null);

export const cardFacts = (row: FactsRow, model: CardModel): FocusFacts => {
	const { detail } = model;
	const brief = readyBrief(detail.brief);
	const marks = row.review?.marks ?? null;

	return {
		goal: goalLine(row, brief?.goal ?? null),
		done: doneFacts({
			done: model.packet?.done ?? [],
			happened: happenedOf(detail.comments),
			verified: brief?.verified ?? "",
			checks: detail.review?.packet.verify ?? [],
			criteria: marks ? { passed: marks.passed, total: marks.total } : null,
			commits: detail.review?.packet.commits ?? [],
			pr: detail.pr ?? null,
		}),
		now: nowOf({
			briefNow: briefNowOf(model),
			effectError: detail.effectError ?? null,
			review: Boolean(row.review),
			happened: model.decision?.happened ?? [],
		}),
	};
};
